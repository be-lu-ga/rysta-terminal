import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Object3D, OrthographicCamera, Vector3 } from 'three'
import { frameStation, frameRibbon } from '../src/engine/camera.js'
import { createFold, createRibbon, FOLD_DURATION, formFor, recordAt, slotAt } from '../src/engine/ribbon.js'
import { brushedMetal } from '../src/engine/surface.js'
import { createDrive, createSignals } from '../src/engine/motion.js'
import { demoData } from '../src/demo.js'
import { applyRecap, cardRows, cents, classifyCapture, dailyActions, day, finishTimer, fresh, interpret, knowledgeLink, newTimer, pending, periodRange, periodRows, reviewSummary, shiftPeriod, studyResume, sum, timeLeft, todayTasks, validate } from '../src/data.js'

const date = '2026-12-31'
const fins = 240
const halfFins = fins / 2
const quarterFins = fins / 4
const links = fins / 3
const blades = fins / 24
test('local calendar periods start on Monday, span years and clamp month ends', () => {
  const bounds = (unit, anchor) => {
    const { start, end } = periodRange(unit, anchor)
    return [start, end]
  }
  assert.deepEqual(bounds('day', date), [date, date])
  for (const anchor of ['2026-12-28', date, '2027-01-03']) {
    assert.deepEqual(bounds('week', anchor), ['2026-12-28', '2027-01-03'])
  }
  assert.deepEqual(bounds('month', '2028-02-29'), ['2028-02-01', '2028-02-29'])
  assert.equal(shiftPeriod('month', '2028-01-31', 1), '2028-02-29')
  assert.equal(shiftPeriod('month', '2027-03-31', -1), '2027-02-28')
  assert.equal(shiftPeriod('day', date, 1), '2027-01-01')
  assert.equal(shiftPeriod('week', '2027-01-03', -1), '2026-12-27')
  assert.equal(shiftPeriod('day', '0001-01-01', -1), null)
  assert.equal(shiftPeriod('month', '9999-12-31', 1), null)
  assert.equal(periodRange('week', '9999-12-31').end, '9999-12-31')
})

test('one calendar window scopes tasks, archived focus, ledger weights and note search', () => {
  const d = fresh(date)
  const dates = ['2026-12-27', '2026-12-28', date, '2027-01-03', '2027-01-04']
  d.tasks = dates.map((date, i) => ({ ...d.tasks[0], date, id: `t${i}`, done: i % 2 === 0 }))
  d.notes = dates.map((date, i) => ({ text: `实验 ${i}`, date, id: `n${i}` }))
  d.sessions = dates.map((date, i) => ({ date, until: +new Date(`${date}T00:01`), minutes: 25, taskId: `t${i}` }))
  d.expenses = dates.map((date, i) => ({ date, id: `e${i}`, text: '午餐', category: i === 3 ? '其他' : '餐饮', cents: (i + 1) * 10 }))
  const snapshot = structuredClone(validate(d))
  const range = periodRange('week', date)
  const cards = (view, filters) => cardRows(d, view, filters, range)
  assert.deepEqual(cards('tasks', { task: 1 }).map(r => r.id), ['t1', 't3'])
  assert.deepEqual(cards('tasks', { task: 2 }).map(r => r.id), ['t2'])
  assert.deepEqual(cards('notes', { source: 'notes', search: '实验 3' }).map(r => r.id), ['n3'])
  assert.equal(cards('notes', { source: 'tasks', search: '' }).length, 3)
  assert.equal(cards('notes', { source: 'sessions', search: '电路' }).length, 3)
  assert.equal(periodRows(d.sessions, range).reduce((n, s) => n + s.minutes, 0), 75)
  assert.deepEqual(cards('expenses', { category: '餐饮' }).map(r => r.weight), [.75, .5])
  assert.equal(sum(cards('expenses', {})), 90)
  assert.equal(sum(periodRows(d.expenses, periodRange('day', date))), 30)
  assert.equal(sum(periodRows(d.expenses, periodRange('month', date))), 60)
  assert.equal(periodRows(d.notes, periodRange('month', '2028-02-29')).length, 0)
  assert.deepEqual(d, snapshot)
})

test('read-only assistant summaries match the day, week and month cards', () => {
  const d = demoData(date, true)
  const snapshot = structuredClone(d)
  for (const [period, tasks, minutes, amount, notes] of [
    ['本周', '4/10', 180, '135.30', 7], ['今日', '3/8', 60, '20.50', 4], ['本月', '4/9', 180, '236.80', 8]
  ]) {
    assert.ok(interpret(`${period}支出`, d, date).message.includes(`¥${amount}`))
    assert.deepEqual(interpret(`${period}简报`, d, date),
      { message: `${period}任务完成 ${tasks}，专注 ${minutes} 分钟，支出 ¥${amount}，随记 ${notes} 篇。` })
  }
  assert.deepEqual(d, snapshot)
})

test('smart capture classifies implicit bills and project notes without mutating input', () => {
  const bill = classifyCapture('午餐 18.50', date)
  assert.equal(bill.kind, 'expenses')
  assert.deepEqual({ text: bill.text, amount: bill.amount, category: bill.category, date: bill.date },
    { text: '午餐', amount: '18.50', category: '餐饮', date })
  const missingAmount = classifyCapture('中餐', date)
  assert.equal(missingAmount.kind, 'expenses')
  assert.deepEqual({ text: missingAmount.text, amount: missingAmount.amount, category: missingAmount.category },
    { text: '中餐', amount: '', category: '餐饮' })
  const task = classifyCapture('明天把实验记录整理成第三版', date)
  assert.equal(task.kind, 'tasks')
  assert.equal(task.text, '把实验记录整理成第三版')
  assert.equal(task.date, '2027-01-01')
  const note = classifyCapture('今天的实验观察：波形有噪声', date)
  assert.equal(note.kind, 'notes')
  assert.equal(note.text, '今天的实验观察：波形有噪声')
  assert.equal(note.date, date)
  const invalid = classifyCapture('电阻 0', date)
  assert.equal(invalid.kind, 'expenses')
  assert.equal(invalid.amount, '0')
  for (const [input, text, category] of [
    ['今天中餐花了18元', '中餐', '餐饮'],
    ['花了18元吃中餐', '吃中餐', '餐饮'],
    ['中餐，18元', '中餐', '餐饮'],
    ['打车 28块钱', '打车', '交通'],
    ['网购日用品 66', '网购日用品', '购物'],
    ['实验元件 12', '实验元件', '学习']
  ]) {
    const result = classifyCapture(input, date)
    assert.deepEqual([result.kind, result.text, result.category], ['expenses', text, category])
  }
  assert.equal(classifyCapture('外卖', date).kind, 'expenses')
  assert.equal(classifyCapture('别忘了周五前提交报告', date).kind, 'tasks')
  assert.equal(classifyCapture('安排下周汇报', date).kind, 'tasks')
})

test('spoken prices and payment phrases reach the editable bill, not a spending query', () => {
  const data = fresh(date), before = structuredClone(data)
  for (const [input, label, amount, category] of [
    ['今天中餐花了18元', '中餐', '18', '餐饮'],
    ['中餐 一共花了 18 块', '中餐', '18', '餐饮'],
    ['吃午饭18', '吃午饭', '18', '餐饮'],
    ['今天消费了29块', '其他', '29', '其他'],
    ['我刚在食堂花了￥１８．５０！', '食堂', '18.50', '餐饮'],
    ['中午饭一共十八块五', '中午饭', '18.5', '餐饮'],
    ['早饭，六块五毛', '早饭', '6.5', '餐饮'],
    ['中餐 5 元 5 角', '中餐', '5.5', '餐饮'],
    ['18块午饭', '午饭', '18', '餐饮'],
    ['一杯奶茶15', '奶茶', '15', '餐饮'],
    ['刚刚点了份外卖 16.80', '外卖', '16.80', '餐饮'],
    ['中午吃了碗牛肉面15', '牛肉面', '15', '餐饮'],
    ['买了杯拿铁，花了十九块九', '拿铁', '19.9', '餐饮'],
    ['今天坐地铁 3', '坐地铁', '3', '交通'],
    ['滴滴28块5', '滴滴', '28.5', '交通'],
    ['两块钱坐公交', '坐公交', '2', '交通'],
    ['昨晚点了外卖，实付 23.8 元', '外卖', '23.8', '餐饮'],
    ['复印资料 2元5角', '复印资料', '2.5', '学习'],
    ['买了耳机 ￥1,299.00', '耳机', '1299.00', '购物'],
    ['网购一百二', '网购', '120', '购物'],
    ['耳机一百零二元', '耳机', '102', '购物'],
    ['电影票：三十五元', '电影票', '35', '娱乐'],
    ['充话费50rmb', '充话费', '50', '其他']
  ]) {
    const result = interpret(input, data, date)
    assert.equal(result.type, 'capture', input)
    const bill = result.entry
    assert.deepEqual([bill.kind, bill.text, bill.amount, bill.category, bill.date],
      ['expenses', label, amount, category, input.startsWith('昨晚') ? '2026-12-30' : date], input)
  }
  assert.deepEqual(data, before)
})

test('campus purchases separate payment channels, quantities and colloquial prices', () => {
  const data = fresh(date)
  for (const [input, label, amount, category, when = date] of [
    ['昨天支付宝打车25元', '打车', '25', '交通', '2026-12-30'],
    ['上周五坐校车 2', '坐校车', '2', '交通', '2026-12-25'],
    ['前天跟同学吃午饭三十五', '跟同学吃午饭', '35', '餐饮', '2026-12-29'],
    ['帮我记一下，今天微信吃饭花了25元', '吃饭', '25', '餐饮'],
    ['我用微信付了15块买咖啡', '买咖啡', '15', '餐饮'],
    ['午饭盒饭25 微信支付', '午饭盒饭', '25', '餐饮'],
    ['一食堂盖浇饭12', '一食堂盖浇饭', '12', '餐饮'],
    ['一食堂一荤两素12', '一食堂一荤两素', '12', '餐饮'],
    ['手机话费 50', '手机话费', '50', '其他'],
    ['2号食堂自选餐刷了12块半', '2号食堂自选餐', '12.5', '餐饮'],
    ['点了2杯奶茶共26元', '2杯奶茶', '26', '餐饮'],
    ['2份炒饭20', '2份炒饭', '20', '餐饮'],
    ['两杯咖啡十八', '两杯咖啡', '18', '餐饮'],
    ['复印10页花了两块', '复印10页', '2', '学习'],
    ['自助打印五毛钱', '自助打印', '0.5', '学习'],
    ['澡堂 1元5分', '澡堂', '1.05', '其他'],
    ['超市买菜花了156块8毛', '超市买菜', '156.8', '购物'],
    ['瑞幸9块9', '瑞幸', '9.9', '餐饮'],
    ['晚饭整了份黄焖鸡 16', '晚饭整了份黄焖鸡', '16', '餐饮']
  ]) {
    const { type, entry } = interpret(input, data, date)
    assert.deepEqual([type, entry?.kind, entry?.text, entry?.amount, entry?.category, entry?.date],
      ['capture', 'expenses', label, amount, category, when], input)
  }
  assert.equal(interpret('记账 打印六角', data, date).entry.cents, 60)
  assert.equal(interpret('记账 打印一元零五分', data, date).entry.cents, 105)
})

test('income, refunds, transfers, plans and ambiguous prices are not recorded as expenses', () => {
  const data = fresh(date)
  for (const input of ['收到退款30元', '奖学金到账500元', '工资卡收入1000元', '支付宝转到微信15元',
    '这顿饭没花钱', '午餐没花18元', '午饭预算20元', '奶茶大概十几块', '咖啡不到十块钱',
    '2杯奶茶还没送到', '食堂3号窗口', '咖啡15元，打车20元', '这杯咖啡要18元吗？',
    '我想买耳机200元', '今天打印了12页', '奶茶 2杯', '上周一共花了2小时整理资料']) {
    const { type, entry } = interpret(input, data, date)
    assert.deepEqual([type, entry?.kind], ['capture', 'notes'], input)
  }
  for (const input of ['早餐2元15角', '奶茶 1.5块半', '咖啡 -5毛', '收到退款20元', '地铁3元，校车2元']) {
    assert.equal(interpret(`记账 ${input}`, data, date).type, undefined, input)
  }
})

test('natural spending inquiries keep their actual period and item or category filter', () => {
  const data = fresh(date)
  data.expenses = [
    { date, text: '打车', category: '交通', cents: 2300 },
    { date: '2026-12-30', text: '打车回家', category: '交通', cents: 1600 },
    { date: '2026-12-30', text: '地铁', category: '交通', cents: 200 },
    { date: '2026-12-30', text: '午餐', category: '餐饮', cents: 1850 },
    { date: '2026-12-25', text: '打车', category: '交通', cents: 2100 },
    { date: '2026-11-30', text: '食堂', category: '餐饮', cents: 800 }
  ]
  const before = structuredClone(data)
  for (const [input, summary] of [
    ['昨天打车花了多少？', '昨天打车共 1 笔支出，合计 ¥16.00。'],
    ['帮我查一下昨天的交通支出', '昨天交通共 2 笔支出，合计 ¥18.00。'],
    ['这个月我餐饮一共花了多少钱', '本月餐饮共 1 笔支出，合计 ¥18.50。'],
    ['上周消费了几笔', '上周共 1 笔支出，合计 ¥21.00。'],
    ['上个月的账单', '上月共 1 笔支出，合计 ¥8.00。'],
    ['帮我查一下支出', '今日共 1 笔支出，合计 ¥23.00。'],
    ['昨日支出', '昨天共 3 笔支出，合计 ¥36.50。'],
    ['我今天一共花了多少', '今日共 1 笔支出，合计 ¥23.00。']
  ]) assert.deepEqual(interpret(input, data, date), { message: summary }, input)
  assert.deepEqual(data, before)
})

test('common expense aliases without a price still require an amount', () => {
  for (const [category, items] of [
    ['餐饮', ['早点', '早茶', '中饭', '午膳', '宵夜', '下午茶', '麻辣烫', '牛肉面', '零食']],
    ['餐饮', ['自选餐', '麻辣香锅', '煎饼', '小碗菜', '馄饨', '打饭', '蜜雪冰城', 'KFC']],
    ['交通', ['骑车', '共享单车', '公交车', '高铁票', '校车', '顺风车']],
    ['学习', ['复印', '打印费', '教材费', '学费', '自助打印', '报名费']],
    ['购物', ['快递费', '文创', '日用百货', '便利店', '小卖部']],
    ['娱乐', ['电影票', 'KTV', '视频会员']],
    ['其他', ['电费', '校园卡充值', '洗衣费', '热水费', '校医院']]
  ]) {
    for (const item of items) {
      const bill = classifyCapture(item, date)
      assert.deepEqual([bill.kind, bill.text, bill.amount, bill.category], ['expenses', item, '', category], item)
    }
  }
})

test('task phrasing before or after a day takes precedence over expense cues and quantities', () => {
  for (const [input, title, due] of [
    ['明天提醒我买药', '买药', '2027-01-01'],
    ['明天上午去买药', '上午去买药', '2027-01-01'],
    ['明天中午记得取快递', '中午取快递', '2027-01-01'],
    ['明天交实验总结', '交实验总结', '2027-01-01'],
    ['明天记得整理本周账单', '整理本周账单', '2027-01-01'],
    ['明天记得完成任务', '完成任务', '2027-01-01'],
    ['明天先做实验', '先做实验', '2027-01-01'],
    ['我需要明天交作业', '交作业', '2027-01-01'],
    ['明早背单词', '早上背单词', '2027-01-01'],
    ['明早九点开会', '早上九点开会', '2027-01-01'],
    ['明天下午三点提醒我买药', '下午三点买药', '2027-01-01'],
    ['下周五下午3点半提醒我提交报告', '下午3点半提交报告', '2027-01-08'],
    ['今晚19:30去图书馆', '晚上19:30去图书馆', date],
    ['我打算明天买杯咖啡', '买杯咖啡', '2027-01-01'],
    ['下礼拜一记得交网费', '交网费', '2027-01-04'],
    ['帮我记个待办：后天交电费', '交电费', '2027-01-02'],
    ['明天别忘了买2块开发板', '买2块开发板', '2027-01-01'],
    ['记得下周一去打印资料', '去打印资料', '2027-01-04'],
    ['周五前记得提交作业', '提交作业', '2027-01-01'],
    ['我得整理实验记录', '整理实验记录', date],
    ['待会儿帮我发邮件', '发邮件', date],
    ['明天要交话费50元', '交话费50元', '2027-01-01']
  ]) {
    const result = interpret(input, fresh(date), date)
    assert.equal(result.type, 'capture', input)
    assert.deepEqual([result.entry.kind, result.entry.text, result.entry.date], ['tasks', title, due], input)
  }
  const command = interpret('提醒我下周一交电费', fresh(date), date)
  assert.deepEqual([command.type, command.entry.text, command.entry.date], ['tasks', '交电费', '2027-01-04'])
  const quoted = interpret('提醒我“明天去图书馆”', fresh(date), date)
  assert.deepEqual([quoted.type, quoted.entry.text, quoted.entry.date], ['tasks', '去图书馆', '2027-01-01'])
})

test('unrelated descriptions, counts and technical numbers stay notes; spending questions stay read-only', () => {
  const data = fresh(date)
  for (const text of ['今天的中餐很好吃', '外卖还没到', '我喜欢喝茶', '今天花了两小时看书', '实验记录 4',
    '电阻值为100', '今天的温度是 25', '我买了两块电池', '开发板调试到凌晨2点', '奶茶店门口见',
    '今天花了20分钟看书', '花了两小时整理文档', '早点休息', '我花了3天完成作业',
    '今天发烧了', '交通很堵', '交易记录', '地铁 2 号线']) {
    const result = interpret(text, data, date)
    assert.equal(result.type, 'capture', text)
    assert.deepEqual([result.entry.kind, result.entry.text], ['notes', text], text)
  }
  for (const text of ['今天花了多少？', '本月消费了多少钱', '本周账单', '今天的支出', '本月花费', '本月开销', '本周支出统计']) {
    const result = interpret(text, data, date)
    assert.equal(result.type, undefined, text)
    assert.match(result.message, /0 笔支出/, text)
  }
  assert.match(interpret('本周任务概览', data, date).message, /本周任务完成/)
  assert.match(interpret('今天任务总结', data, date).message, /今日任务完成/)
  assert.match(interpret('查看今日简报', data, date).message, /今日任务完成/)
  assert.match(interpret('接下来先做什么', data, date).message, /建议先做/)
  assert.match(interpret('今天还有哪些待办', data, date).message, /今日还有/)
  assert.equal(classifyCapture('随记：中餐 18 元', date).kind, 'notes')
})

test('explicit billing uses the same prices and never confirms malformed or multiple prices', () => {
  const data = fresh(date)
  for (const text of ['记账 中饭十八块五', '支出 中饭 18块5', '花了十八元五角吃中饭', '帮我记一笔，午餐18.5']) {
    const result = interpret(text, data, date)
    assert.equal(result.type, 'expenses', text)
    assert.deepEqual([result.entry.category, result.entry.cents], ['餐饮', 1850], text)
  }
  for (const text of ['午餐 -10元', '中饭 1.234元', '午餐 10000000', '早餐 5元，午餐 18元',
    '咖啡 1e3元', '奶茶 18块567', '中餐 12,34元', '早餐 －１８元', '早餐 ￥-8', '地铁 3-5元']) {
    assert.equal(interpret(`记账 ${text}`, data, date).type, undefined, text)
    assert.ok(!classifyCapture(text, date).amount, text)
  }
})

test('daily actions filter unfinished work and include a review only when due', () => {
  const d = fresh(date)
  const task = (id, date, flags) => ({ id, date, text: id, important: false, done: false, ...flags })
  d.tasks = [task('today', date), task('late', '2026-12-30'), task('old', '2026-12-20', { review: true }),
    task('read', date, { review: true }), task('next', '2027-01-01', { review: true }),
    task('done', date, { review: true, done: true })]
  const before = structuredClone(validate(d))
  const ids = rows => rows.map(r => r.id)
  const { today, overdue, review } = dailyActions(d, date)
  assert.deepEqual(ids(today), ['today', 'read'])
  assert.deepEqual(ids(overdue), ['old', 'late'])
  assert.deepEqual(ids(review), ['old', 'read'])
  assert.deepEqual(ids(dailyActions(d, '2027-01-01').review), ['old', 'read', 'next'])
  assert.deepEqual(d, before)
  for (const bad of ['true', 0, null, {}]) {
    d.tasks[0].review = bad
    assert.throws(() => validate(d))
  }
})

test('a recap schedules just the chosen review from today, even for an older session', () => {
  const session = { date, until: +new Date(`${date}T18:00`), minutes: 25 }
  for (const [reviewDays, due] of [[1, '2028-02-29'], [3, '2028-03-02'], [7, '2028-03-06'], [14, '2028-03-13']]) {
    const d = fresh(date)
    d.sessions.push(session)
    const note = { text: '', date, source: 'https://rysta.pages.dev/learn/adc#input' }
    applyRecap(d, { session }, '2028-02-28', { note, reviewDays, reviewText: '采样误差' })
    assert.equal(validate(d).tasks.length, 5)
    assert.deepEqual(d.tasks[0], { id: d.tasks[0].id, date: due, text: '采样误差', review: true,
      done: false, important: false, source: note.source })
    assert.deepEqual(dailyActions(d, shiftPeriod('day', due, -1)).review, [])
    assert.deepEqual(dailyActions(d, due).review, [d.tasks[0]])
    assert.equal(d.notes.length, 2)
    assert.deepEqual(d.sessions, [session])
  }
})

test('two recaps cannot schedule the same pending review twice or partially save a conflict', () => {
  const d = fresh(date)
  const task = structuredClone(d.tasks[0])
  const session = { date, until: +new Date(`${date}T18:00`), minutes: 25, taskId: task.id }
  d.sessions.push(session)
  const note = { text: '', date, source: 'https://rysta.pages.dev/learn/adc' }
  const options = { note, reviewDays: 3, reviewText: '采样精度' }
  const save = changes => applyRecap(d, { session, task }, date, { ...options, ...changes })
  save()
  const before = structuredClone(d)
  assert.throws(() => save({ complete: true, note: { ...note, text: '草稿' }, reviewText: ' 采样精度 ' }), /已有相同复习/)
  assert.deepEqual(d, before)
  save({ reviewDays: 7 })
  save({ note: { ...note, source: 'https://rysta.pages.dev/learn/dac' } })
  assert.equal(validate(d).tasks.filter(t => t.review).length, 3)
})

test('a recap can just finish a task; invalid or stale choices leave the archive and tasks intact', () => {
  const d = fresh(date)
  const task = structuredClone(d.tasks[0])
  const session = { date, until: +new Date(`${date}T18:00`), minutes: 25, taskId: task.id }
  d.sessions.push(session)
  const before = structuredClone(d)
  const note = { text: '', date }
  const save = fields => applyRecap(d, { session, task }, date, { note, ...fields })
  assert.throws(() => save({}), /至少/)
  for (const reviewDays of [-1, 2, 1.5, 15, NaN]) {
    assert.throws(() => save({ complete: true, reviewDays, reviewText: task.text }), /间隔/)
  }
  assert.throws(() => save({ complete: true, reviewDays: 1, reviewText: '  ' }), /复习内容/)
  assert.deepEqual(d, before)
  save({ complete: true })
  assert.equal(d.tasks[0].done, true)
  assert.equal(d.tasks[0].sample, undefined)
  assert.equal(d.tasks.length, before.tasks.length)
  assert.deepEqual(d.notes, before.notes)
  assert.throws(() => save({ complete: true, nextTask: '新任务' }), /关联任务/)
  assert.equal(d.tasks.length, before.tasks.length)
  d.sessions = []
  assert.throws(() => save({ nextTask: '新任务' }), /专注记录/)
  assert.equal(d.tasks.length, before.tasks.length)
})

test('weekly review stays read-only and surfaces overdue work plus the next action', () => {
  const d = fresh(date)
  d.tasks = [
    { id: 'old', text: '补做旧实验', date: '2026-12-20', done: false, important: true },
    { id: 'next', text: '整理本周记录', date: '2027-01-01', done: false, important: false },
    { id: 'done', text: '完成本周测量', date: '2026-12-30', done: true, important: false }
  ]
  d.sessions = [{ date: '2026-12-29', until: 1, minutes: 25 }]
  d.expenses = [{ id: 'bill', text: '午餐', date: '2026-12-30', category: '餐饮', cents: 1800 }]
  d.notes = [{ id: 'note', text: '周报', date: '2026-12-28' }]
  const snapshot = structuredClone(d)
  const review = reviewSummary(d, date)
  assert.deepEqual([review.range.start, review.range.end], ['2026-12-28', '2027-01-03'])
  assert.deepEqual([review.tasks.length, review.done, review.minutes, review.total, review.activeDays], [2, 1, 25, 1800, 3])
  assert.deepEqual(review.overdue.map(task => task.id), ['old'])
  assert.equal(review.nextTask.id, 'old')
  assert.equal(review.topCategory.category, '餐饮')
  assert.deepEqual(d, snapshot)
})

test('demo records stay linked and fill the current ledger across month boundaries', () => {
  for (const date of ['2027-01-01', '2028-03-01', '2026-12-27']) {
    const data = validate(demoData(date, true))
    assert.equal(data.settings.reduce, true)
    assert.equal(data.timer.until, 0)
    assert.equal(todayTasks(data, date).length, 8)
    assert.equal(data.tasks.length, 10)
    assert.equal(data.notes.length, 8)
    assert.equal(data.sessions.length, 6)
    for (const session of data.sessions) {
      assert.equal(day(new Date(session.until)), session.date)
      assert.ok(data.tasks.some(task => task.id === session.taskId))
    }
    const ledger = cardRows(data, 'expenses', {}, periodRange('month', date))
    assert.equal(ledger.length, 10)
    assert.equal(sum(ledger), 23680)
    assert.ok(ledger.every(row => row.date <= date))
  }
})

test('category selection keeps monthly scale, date order and exact cents across years', () => {
  const data = fresh(date)
  data.expenses = [
    { id: 'a', text: '午餐', date: '2026-12-01', category: '餐饮', cents: 10 },
    { id: 'b', text: '车票', date, category: '交通', cents: 40 },
    { id: 'c', text: '午餐', date, category: '餐饮', cents: 20 },
    { id: 'd', text: '午餐', date: '2027-01-01', category: '餐饮', cents: 999999999 }
  ]
  const bills = (month, category) => cardRows(data, 'expenses', { category }, periodRange('month', `${month}-01`))
  const meals = bills('2026-12', '餐饮')
  assert.deepEqual(meals.map(r => [r.id, r.weight]), [['c', .5], ['a', .25]])
  assert.equal(sum(meals), 30)
  assert.equal(sum(bills('2026-12', '')), 70)
  assert.deepEqual(bills('2026-12', '学习'), [])
  assert.equal(sum(bills('2027-01', '餐饮')), 999999999)
  assert.deepEqual(bills('2027-02'), [])
})

for (const view of ['expenses', 'library']) {
  test(`${view} period changes keep the structure intact during motion and reversal`, () => {
    const moving = createRibbon(new OrthographicCamera(), {})
    const steady = createRibbon(new OrthographicCamera(), {})
    const rows = [{ kind: view, id: 'a', weight: .5 }]
    for (const ribbon of [moving, steady]) ribbon.setRows(rows, view, 'day')
    const draw = (ribbon, time) => ribbon.update({ time, dt: 1 / 60, reduce: false, width: 770,
      height: 700, night: false, focus: {}, intro: 1, weights: ribbon.advance(formFor(view), 0, true) })
    moving.setRows(rows, view, 'month', { unit: 'month', direction: 1 })
    let peak = 0
    for (let frame = 0; frame < 65; frame++) {
      if (frame === 22) moving.setRows(rows, view, 'day', { unit: 'day', direction: -1 })
      draw(moving, frame / 60)
      draw(steady, frame / 60)
      if (view === 'expenses') {
        assert.ok(moving.poses.every((v, i) => v === steady.poses[i]), `twisted or contracted helix at frame ${frame}`)
        continue
      }
      let previous
      for (let i = 0; i < fins; i++) {
        const j = i * 16
        const offset = moving.poses[j + 13] - steady.poses[j + 13]
        peak = Math.max(peak, offset)
        assert.ok(offset >= 0 && offset <= .16, `excessive archive lift: ${offset}`)
        if (i % 6) assert.ok(Math.abs(offset - previous) < .025, 'split between adjacent archive columns')
        previous = offset
        for (let k = 0; k < 16; k++) {
          if (k !== 13) assert.equal(moving.poses[j + k], steady.poses[j + k], 'archive sheet turned or slid sideways')
        }
      }
    }
    if (view === 'library') assert.ok(peak > .1, 'missing archive lift')
    assert.deepEqual(moving.poses, steady.poses)
  })
}

test('archive has receding diagonal lanes and each visible spine picks its own record', () => {
  const camera = new OrthographicCamera()
  const r = createRibbon(camera, {})
  r.setRows(Array.from({ length: fins }, (_, id) => ({ id, kind: 'library', text: '记录' })), 'library', '')
  const weights = r.advance('archive', 0, true)
  const half = frameRibbon(777 / 560, weights).span / 2
  Object.assign(camera, { left: -half, right: half, top: half * 560 / 777, bottom: -half * 560 / 777 })
  camera.updateProjectionMatrix()
  r.update({ time: 0, dt: 0, reduce: true, width: 777, height: 560, night: false, focus: {}, intro: 1, weights })
  camera.updateMatrixWorld()
  const [x, y] = r.anchor(0)
  const [across, down] = r.anchor(1)
  const [back, up] = r.anchor(fins - 6)
  assert.ok(across > x && down > y && back - x > .3 && y - up > .2, 'archive rows read as a flat grid')
  assert.ok(Math.abs(x + r.anchor(fins - 1)[0] - 1) < .001, 'first and last rows are off centre')
  for (let i = 0; i < fins; i++) {
    const [u, v] = r.anchor(i)
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1, `offscreen spine at ${i}`)
    assert.deepEqual(r.hit(u * 2 - 1, 1 - v * 2), { slot: i, row: i }, `wrong spine at ${i}`)
  }
})

test('archive leaves daylight between consecutive sheets even with records', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  r.setRows([{ kind: 'library', id: 'a', text: '长'.repeat(4000) }], 'library', '')
  const weights = r.advance('archive', 0, true)
  for (let t = 0; t < 12; t += .5) {
    r.update({ time: t, dt: .5, reduce: false, width: 770, height: 700, night: false, focus: {}, intro: 1, weights })
    const m = r.poses
    for (let i = 0; i < m.length - 96; i += 16) {
      // Project onto the normal to the long edge, not onto screen Y.
      const gap = (x, y) => Math.abs(m[i] * y - m[i + 1] * x)
      const spacing = gap(m[i + 108] - m[i + 12], m[i + 109] - m[i + 13])
      const face = gap(m[i + 4], m[i + 5]) + gap(m[i + 8], m[i + 9])
      assert.ok(face < spacing * .88, `archive fills ${Math.round(100 * face / spacing)}% of row pitch`)
    }
  }
})

test('long notes remain valid and captureable', () => {
  const text = `随记：${'长'.repeat(5000)}`
  assert.equal(classifyCapture(text, '2026-12-31').kind, 'notes')
  const data = fresh('2026-12-31')
  data.notes = [{ id: 'long-note', date: '2026-12-31', text: '长'.repeat(20000) }]
  assert.equal(validate(data).notes[0].text.length, 20000)
  data.notes[0].text += '超出'
  assert.throws(() => validate(data))
})

test('period travel is continuous across ring crossings and rotor sectors', () => {
  for (const view of ['tasks', 'focus']) {
    const signals = createSignals(fins)
    signals.sync([], view, 'week', recordAt, { unit: 'week', direction: 1 })
    for (let frame = 0; frame < 45; frame++) {
      const angles = Array.from({ length: fins }, (_, i) => signals.advance(i, 1 / 60, false, false, false).turn)
      angles.forEach((angle, i) => {
        assert.ok(Math.abs(angle - angles.at(i - 1)) < .27, `${view} breaks before slot ${i}`)
      })
    }
  }
})

for (const [view, near, far] of [
  ['tasks', [0, halfFins], [quarterFins, quarterFins * 3]],
  ['focus', [0, fins / 3, fins * 2 / 3], [fins / 6, halfFins, fins * 5 / 6]],
  ['expenses', [fins - 3, fins - 2, fins - 1], [0, 1, 2]],
  ['library', [0, 1, 5], [fins - 6, fins - 2, fins - 1]]
]) {
  test(`period motion follows ${view} geometry, reverses in place and settles`, () => {
    const r = createRibbon(new OrthographicCamera(), {})
    const steady = createRibbon(new OrthographicCamera(), {})
    const weights = r.advance(formFor(view), 0, true)
    r.setRows([], view, 'day')
    steady.advance(formFor(view), 0, true)
    steady.setRows([], view, 'day')
    const draw = (dt, model = r, reduce = false) => {
      model.update({ time: 0, dt, reduce, width: 770, height: 700, night: false, focus: {}, intro: 1, weights })
      // Contacts retain logical slot order, unlike the depth-sorted plate colours.
      return view === 'expenses' ? model.root.children[1].instanceColor.array.slice() : model.poses.slice()
    }
    const stride = view === 'expenses' ? 3 : 16
    const delta = (a, b, i) => Math.max(...a.slice(i * stride, (i + 1) * stride).map((n, j) => Math.abs(n - b[stride * i + j])))
    draw(0)
    r.setRows([], view, 'month', { unit: 'month', direction: 1 })
    const first = draw(.13)
    const start = draw(.13, steady)
    assert.ok(near.every(i => delta(first, start, i) > .025), `wrong leading group: ${view}`)
    assert.ok(far.every(i => delta(first, start, i) < .001), `trailing group moved too early: ${view}`)
    r.setRows([], view, 'day', { unit: 'day', direction: -1 })
    assert.deepEqual(draw(0), first)
    const reversed = draw(.1)
    const base = draw(.1, steady)
    assert.ok(far.every(i => delta(reversed, base, i) > .025), `wrong reverse group: ${view}`)
    const end = draw(1)
    assert.deepEqual(end, draw(1, steady), view)
    r.setRows([], view, 'week', { unit: 'week', direction: 1 })
    draw(.15)
    draw(.15, steady)
    assert.deepEqual(draw(0, r, true), draw(0, steady, true))
  })
}

test('rapid calendar steps do not amplify the plate turn', () => {
  const signals = createSignals(fins)
  for (let i = 0; i < 20; i++) {
    signals.sync([], 'tasks', i, recordAt, { unit: 'month', direction: 1 })
    const { turn } = signals.advance(0, .05, false, false, false)
    assert.ok(Math.abs(turn) <= 1, `amplified turn: ${turn}`)
  }
})

test('each ledger reflection and archive lift passes once, then stays at rest', () => {
  for (const view of ['expenses', 'library']) {
    const signals = createSignals(fins)
    signals.sync([], view, 'month', recordAt, { unit: 'month', direction: 1 })
    const last = new Float32Array(fins)
    const falling = new Set()
    for (let frame = 0; frame < 54; frame++) {
      for (let i = 0; i < last.length; i++) {
        const { turn } = signals.advance(i, 1 / 60, false, false, false)
        if (turn < last[i]) falling.add(i)
        if (falling.has(i)) assert.ok(turn <= last[i] + 1e-6, `second peak: ${view} slot ${i}`)
        last[i] = turn
      }
    }
    assert.equal(falling.size, last.length)
    assert.ok(last.every(v => v === 0))
  }
})

test('ledger reflection crosses both strands in projection despite depth sorting', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const weights = r.advance('helix', 0, true)
  r.setRows([], 'expenses', 'day')
  r.setRows([], 'expenses', 'month', { unit: 'month', direction: 1 })
  const plates = r.root.children[0]
  for (const expected of [-1, 0, 1]) {
    r.update({ time: 0, dt: .205, width: 770, height: 700, focus: {}, intro: 1, weights })
    const lit = []
    const light = plates.geometry.getAttribute('ledgerLight')
    for (let i = 0; i < plates.count; i++) {
      if (light.getX(i) > .75) lit.push(plates.instanceMatrix.array[i * 16 + 12])
    }
    assert.ok(lit.length >= 9 && lit.length < 54, 'missing or over-wide reflection')
    const x = lit.reduce((sum, v) => sum + v, 0) / lit.length
    assert.ok(Math.abs(x - expected * 3.5) < .5, `misaligned reflection: ${x}`)
  }
})

test('ledger rungs share one bill until individual plates are needed', () => {
  for (let size = 1; size <= fins; size++) {
    const row = i => recordAt(i, size, 'expenses')
    if (size <= links) {
      for (let i = 0; i < fins; i += 3) {
        assert.equal(row(i), row(i + 1))
        assert.equal(row(i), row(i + 2))
      }
    }
    for (let i = 0; i < size; i++) assert.equal(row(slotAt(i, size)), i)
  }
})
test(`the monthly budget covers all ${links} links along a three-turn helix`, () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const weights = r.advance('helix', 0, true)
  const draw = usage => {
    r.setRows([], 'expenses', '', null, { usage })
    r.update({ time: 0, dt: 0, reduce: true, width: 770, height: 700, focus: {}, intro: 1, weights })
    return r.root.children[0].instanceColor.array.slice()
  }
  const base = draw(0)
  for (const [usage, expected] of [[.5, links / 2], [1, links], [1.1, links]]) {
    const colors = draw(usage)
    assert.equal(colors.filter((value, i) => i % 3 === 0 && value !== base[i]).length, expected)
  }
  const axis = [12, 13, 14].map(i => r.poses[i] - r.poses[(fins - 3) * 16 + i])
  assert.ok(Math.abs(Math.hypot(...axis) - 10.2) < .001 && Math.abs(axis[2]) < .001)
})
test('a category change at the same price sends a wave along the entire rung', () => {
  const signals = createSignals(fins)
  const bill = { kind: 'expenses', id: 'lunch', weight: 1, cents: 100, accent: 0xff7b00 }
  const sync = () => signals.sync([bill], 'expenses', '2026-12', recordAt)
  sync()
  bill.accent = 0xb9e432
  sync()
  const pulses = [0, 1, 2].map(i => signals.advance(i, .2, false, false, false).pulse)
  assert.ok(pulses[0] > 0 && pulses.every(p => p === pulses[0]))
})
test('a nearby fin reaches the reader sooner; a distant fin stays on the track during the approach', () => {
  const arrival = slot => {
    const r = createRibbon(new OrthographicCamera(-5.5, 5.5, 5, -5), { style: {}, offsetWidth: 380, offsetHeight: 232 })
    r.setRows([{ kind: 'tasks' }], 'tasks', '')
    const weights = r.advance('mobius', 0, true)
    const draw = () => r.update({ time: 0, dt: .01, reduce: false, width: 770, height: 700, focus: {}, intro: 1, weights })
    draw()
    r.select(0, slot)
    for (let ms = 10; ms <= 1000; ms += 10) {
      const { card } = draw()
      if (ms === 230 && slot === quarterFins) {
        const p = slot * 16
        assert.ok(r.poses[p + 14] < 3, 'fin left the track before reaching the pickup point')
      }
      if (card === 'open') return ms
    }
    assert.fail('unreadable after a second')
  }
  assert.ok(arrival(quarterFins) - arrival(0) >= 120, 'near and far extractions have the same rhythm')
})
test('the task fin stops on the outer bend beside its row before unfolding toward the reader', () => {
  const camera = new OrthographicCamera(-9, 9, 4.5, -4.5)
  const r = createRibbon(camera, { style: {}, offsetWidth: 480, offsetHeight: 306 })
  r.setRows([{ kind: 'tasks' }], 'tasks', '')
  const weights = r.advance('mobius', 0, true)
  const draw = (reduce = false) => {
    const reading = r.advancePickup(.01, reduce)
    r.update({ time: 0, dt: .01, reduce, width: 1440, height: 720, focus: {}, intro: 1, weights, reading })
    return reading
  }
  const advanceTo = flight => {
    for (let i = 0; i < 100; i++) if (draw().flight >= flight) return
    assert.fail('fin never left its slot')
  }
  for (const side of [-1, 1]) for (const y of [-1.5, 1.5]) {
    r.select(-1)
    draw(true)
    // A single right-hand column can refer to a fin on the opposite lobe.
    const slot = side > 0 ? 145 : 101
    const j = slot * 16
    r.select(0, slot, { side, y, edge: 5.1 })
    advanceTo(0)
    const x = r.poses[j + 12]
    assert.ok(side * x > 4.5, `picked up at x=${x} instead of the ${side < 0 ? 'left' : 'right'} bend`)
    assert.ok(Math.abs(r.poses[j + 13] - y) < .35, 'pickup ignored the height of the row')
    advanceTo(.29)
    assert.ok(side * r.poses[j + 12] > 4 && r.poses[j + 14] > 3, 'sheet left the bend before it unfolded')
    draw(true)
    assert.equal(r.poses[j + 12], 0)
    assert.equal(r.poses[j + 13], 0)
  }
})
test('extraction shows a lifted sheet in screen space, then docks six actual fins to its edges', () => {
  for (const view of ['tasks', 'expenses', 'library']) {
    const camera = new OrthographicCamera(-5.5, 5.5, 5, -5)
    const label = { style: {}, offsetWidth: 380, offsetHeight: 232 }
    const ribbon = createRibbon(camera, label)
    ribbon.setRows([{ kind: view, id: 'a' }], view, '')
    const weights = ribbon.advance(formFor(view), 0, true)
    const frame = dt => ribbon.update({ time: 0, dt, reduce: false, width: 770, height: 700,
      night: false, focus: {}, intro: 1, weights })
    frame(0)
    ribbon.select(0, halfFins)
    const m = ribbon.poses
    const j = halfFins * 16
    let airborne = 0
    for (let i = 0; i < 45; i++) {
      frame(.02)
      const area = Math.abs(m[j] * m[j + 5] - m[j + 1] * m[j + 4]) * 70 ** 2
      if (m[j + 13] * 70 > 75 && area > 3600 && !Number(label.style.opacity)) airborne++
    }
    assert.ok(airborne >= 4, `${view}: lifted plate visible for only ${airborne} frames`)
    for (const side of [-1, 1]) {
      for (let rank = 1; rank <= 3; rank++) {
        const k = j + side * rank * 16
        assert.ok(Math.abs(m[k + 12]) * 70 > 190 && m[k + 14] > 4, `${view}: missing edge fin ${side * rank}`)
      }
    }
  }
})
// Track airborne fragments in launch order, independent of the sorted metal draw.
const shardPoses = r => r.debris.flatMap(part => part.matrix.elements)

function openReader(view) {
  const label = { style: {}, offsetWidth: 480, offsetHeight: 306 }
  const r = createRibbon(new OrthographicCamera(-9, 9, 5, -5), label)
  r.setRows(Array.from({ length: 8 }, (_, id) => ({ kind: view, id })), view, '')
  const weights = r.advance(formFor(view), 0, true)
  const draw = (frames = 1, reduce = false) => {
    for (let i = 0; i < frames; i++) r.update({ time: 0, dt: .02, reduce,
      width: 1440, height: 800, focus: {}, intro: 1, weights })
  }
  draw()
  r.select(4, halfFins)
  draw(70)
  return { r, label, draw }
}

for (const view of ['tasks', 'expenses', 'library']) {
  test(`${view} keeps the break and fragments exposed above or beside a phone reader`, () => {
    for (const [width, height, modelWidth, modelHeight] of [[320, 400, 320, 112], [844, 304, 394, 304]]) {
      const side = width !== modelWidth
      const label = { style: {}, offsetWidth: side ? 422 : 284, offsetHeight: 280 }
      const camera = new OrthographicCamera()
      const r = createRibbon(camera, label)
      r.setRows(Array.from({ length: fins }, (_, id) => ({ kind: view, id })), view, '')
      const weights = r.advance(formFor(view), 0, true)
      const unit = frameRibbon(modelWidth / modelHeight, weights).span / modelWidth
      camera.right = width * unit / 2
      camera.left = -camera.right
      camera.top = height * unit / 2
      const reader = { modelWidth, modelHeight, cardX: side ? modelWidth / 2 : 0, cardY: side ? 0 : modelHeight / 2 }
      for (const slot of [0, quarterFins, halfFins, quarterFins * 3 - 1, fins - 1]) {
        r.select(slot, slot)
        r.update({ time: 0, dt: 0, reduce: true, width, height, focus: {}, intro: 1, weights, reader })
        const [u, v] = r.project(slot)
        assert.ok(Math.abs((u - .5) * width - reader.cardX) < .01 && Math.abs((v - .5) * height - reader.cardY) < .01)
        const visible = r.debris.filter(({ matrix }) => {
          const x = width / 2 + matrix.elements[12] / unit, y = height / 2 - matrix.elements[13] / unit
          return x > 0 && x < modelWidth && y > 0 && y < modelHeight
        })
        assert.ok(visible.length >= 10, `${slot}: only ${visible.length} fragments clear of the card`)
      }
    }
  })
  test(`${view} previews a second plate without lifting the reader or losing the pick`, () => {
    const { r, label, draw } = openReader(view)
    const idle = openReader(view)
    const text = label.style.transform
    const [u, v] = r.project(quarterFins)
    const x = u * 2 - 1, y = 1 - v * 2
    r.hover(2, quarterFins, x, y)
    draw(12)
    idle.draw(12)
    const rise = slot => (r.poses[slot * 16 + 13] - idle.r.poses[slot * 16 + 13]) * 80
    assert.ok(rise(quarterFins) > 5 && rise(quarterFins) > rise(quarterFins + 1), 'missing local lift')
    assert.ok(r.order.find(p => p.slot === quarterFins).light > .7, 'missing silver highlight')
    assert.equal(rise(halfFins), 0)
    assert.equal(label.style.transform, text)
    assert.deepEqual(r.hit(x, y, true), { slot: quarterFins, row: 2 })
    r.hover(-1)
    draw(45)
    idle.draw(45)
    assert.deepEqual(r.poses, idle.r.poses)
    r.hover(2, quarterFins, x, y)
    draw(1, true)
    idle.draw(1, true)
    assert.ok(r.poses.every((v, i) => v === idle.r.poses[i]), 'reduced-motion hover moved the metal')
    assert.ok(r.order.find(p => p.slot === quarterFins).light > .7)
  })
  test(`${view} fragments dodge the mouse locally, coast on leave and settle into the same drift`, () => {
    const { r, label, draw } = openReader(view)
    const idle = openReader(view)
    const text = label.style.transform
    const [x, y] = r.debris[0].matrix.elements.slice(12)
    const near = () => r.hover(-1, -1, (x - .32) / 9, y / 5)
    const delta = (i, k) => r.debris[i].matrix.elements[k] - idle.r.debris[i].matrix.elements[k]
    near()
    draw(3)
    idle.draw(3)
    const pushed = delta(0, 12)
    assert.ok(pushed * 80 > 2, 'no repulsion in empty space near a fragment')
    assert.ok(Math.abs(delta(0, 2)) > .005, 'fragment did not tilt')
    assert.ok(r.debris.some((_, i) => Math.abs(delta(i, 12)) < pushed * .1), 'whole spray moved together')
    r.hover(-1)
    draw()
    idle.draw()
    assert.ok(delta(0, 12) > pushed, 'fragment lost momentum on leave')
    assert.equal(label.style.transform, text)
    draw(60)
    idle.draw(60)
    assert.deepEqual(shardPoses(r), shardPoses(idle.r))
    near()
    draw(1, true)
    idle.draw(1, true)
    assert.deepEqual(shardPoses(r), shardPoses(idle.r))
  })
  test(`${view} camera turns towards the picked fin before handoff and settles on the next sheet`, () => {
    const { r, draw } = openReader(view)
    const [u, v] = r.project(24)
    const dir = new Vector3(2 * u - 1, 1 - 2 * v, 0).normalize()
    const center = () => {
      const object = new Object3D()
      r.lens.apply(object)
      return object.position
    }
    const bend = view === 'tasks' ? { side: 1, y: 1, edge: 5.1 } : undefined
    r.select(1, 24, bend)
    let last = center()
    for (let i = 0; i < 55; i++) {
      draw()
      const at = center()
      if (i === 22) assert.ok(-at.dot(dir) * 80 > 20, 'camera came home instead of following the next pick')
      assert.ok(at.distanceTo(last) * 80 < 18, `camera jumped at frame ${i}`)
      last = at
    }
    draw(50)
    assert.ok(center().distanceTo(last) * 80 < 1, 'camera kept panning after print')
  })
}

test('pinning a preview seats all six tabs once without moving the text', () => {
  const camera = new OrthographicCamera(-5.5, 5.5, 5, -5)
  const label = { style: {}, offsetWidth: 380, offsetHeight: 232 }
  const r = createRibbon(camera, label)
  r.setRows([{ kind: 'library', id: 'a' }], 'library', '')
  const weights = r.advance('archive', 0, true)
  const draw = (pinned, reduce = false, dt = .02) => r.update({ time: 0, dt, reduce, pinned,
    width: 770, height: 700, focus: {}, intro: 1, weights })
  draw(false, true)
  r.select(0, halfFins)
  draw(false, true)
  for (let i = 0; i < 60; i++) draw(false)
  const reader = () => r.poses.slice((halfFins - 3) * 16, (halfFins + 4) * 16)
  const settled = shardPoses(r)
  const rest = reader()
  const text = label.style.transform
  const moved = new Set()
  let kick = 0
  for (let i = 0; i < 25; i++) {
    const state = draw(true)
    assert.equal(label.style.transform, text)
    const shards = shardPoses(r)
    for (let x = 12; x < shards.length; x += 16) kick = Math.max(kick, Math.abs(shards[x] - settled[x]) * 70)
    for (const slot of [halfFins - 3, halfFins - 2, halfFins - 1, halfFins + 1, halfFins + 2, halfFins + 3]) {
      const x = slot * 16 + 12
      if (Math.abs(r.poses[x] - rest[x - (halfFins - 3) * 16]) * 70 > 2) {
        assert.ok(state.moving)
        moved.add(slot)
      }
    }
  }
  assert.equal(moved.size, 6, 'pinning a preview left the metal tabs motionless')
  assert.ok(kick > 2, 'pinning a preview left the fragments motionless')
  r.select(0)
  assert.equal(draw(true).moving, true)
  assert.deepEqual(reader(), rest)
  draw(false)
  assert.equal(draw(true, true).moving, false)
  assert.deepEqual(reader(), rest)
  draw(false)
  for (let i = 0; i < 7; i++) draw(true)
  const caught = shardPoses(r)
  r.select(-1)
  draw(true, false, 0)
  assert.deepEqual(shardPoses(r), caught, 'closing mid-catch snapped the fragments back')
})
for (const view of ['tasks', 'expenses', 'library']) {
  test(`${view} fragments and background keep their initial drift speed while the text stays still`, () => {
    const label = { style: {}, offsetWidth: 480, offsetHeight: 306 }
    const r = createRibbon(new OrthographicCamera(-9, 9, 5, -5), label)
    r.setRows([{ kind: view }], view, '')
    const weights = r.advance(formFor(view), 0, true)
    const draw = (reduce = false) => r.update({ time: 0, dt: .04, reduce,
      width: 1440, height: 800, focus: {}, intro: 1, weights })
    r.select(0, halfFins)
    for (let i = 0; i < 34; i++) draw()
    const text = label.style.transform
    const centers = () => r.debris.map(part => new Vector3().setFromMatrixPosition(part.matrix).multiplyScalar(80))
    const origin = centers()
    // Compare equal time windows across the whole wave, so a single turning point cannot look like a slowdown.
    const sample = () => {
      const start = r.poses.slice(), before = centers(), angles = r.debris.map(part => part.matrix.elements[0])
      for (let i = 0; i < 13; i++) {
        assert.ok(draw().moving, 'reader stopped after the launch')
        assert.equal(label.style.transform, text)
      }
      const after = centers()
      assert.ok(after.every((v, i) => v.distanceTo(origin[i]) < 44), 'a fragment left the break')
      assert.ok(r.debris.some((part, i) => Math.abs(part.matrix.elements[0] - angles[i]) > .005), 'no rocking')
      const drift = after.map((v, i) => v.sub(before[i]))
      let metal = 0
      for (let j = 13; j < start.length; j += 16) metal = Math.max(metal, Math.abs(r.poses[j] - start[j]) * 80)
      return { metal, drift, fragments: drift.reduce((sum, v) => sum + v.length(), 0) / drift.length }
    }
    const initial = sample()
    assert.ok(initial.metal > 1 && initial.metal < 18, `background motion: ${initial.metal}px`)
    assert.ok(initial.drift.every(v => v.length() < 26), 'a fragment flew away')
    assert.ok(initial.drift.some(v => v.y > 2) && initial.drift.some(v => v.y < -2), 'floating as one rigid group')
    for (let i = 0; i < 12; i++) {
      const { metal, fragments } = sample()
      assert.ok(Math.abs(metal / initial.metal - 1) < .1, `background pace: ${initial.metal} → ${metal}`)
      assert.ok(Math.abs(fragments / initial.fragments - 1) < .3, `fragment pace: ${initial.fragments} → ${fragments}`)
    }
    assert.equal(draw(true).moving, false)
    const still = shardPoses(r), background = r.poses.slice()
    assert.equal(draw(true).moving, false)
    assert.deepEqual(shardPoses(r), still)
    assert.deepEqual(r.poses, background)
  })
  test(`${view} splits the nearest fins into separate coated pieces and rejoins them on return`, () => {
    const r = createRibbon(new OrthographicCamera(-9, 9, 5, -5), { style: {}, offsetWidth: 480, offsetHeight: 306 })
    r.setRows([{ kind: view }], view, '')
    const weights = r.advance(formFor(view), 0, true)
    const plates = r.root.children[0]
    const draw = () => {
      r.update({ time: 0, dt: 0, reduce: true, width: 1440, height: 800, focus: {}, intro: 1, weights })
      const groups = new Map()
      let previous = -Infinity
      for (let i = 0; i < plates.count; i++) {
        const block = new Matrix4()
        plates.getMatrixAt(i, block)
        assert.ok(block.elements[14] >= previous, 'metal pieces are out of depth order')
        previous = block.elements[14]
        const slot = r.order[i].slot
        if (!groups.has(slot)) groups.set(slot, [])
        groups.get(slot).push(block)
      }
      return groups
    }
    r.select(0, halfFins)
    const groups = draw()
    assert.equal(groups.get(-1)?.length, 12, 'flying fragments bypass the coated metal draw')
    assert.ok(plates.material.transparent && !plates.material.depthWrite)
    const offsets = view === 'tasks' ? [4, 5, 6, 7] : view === 'expenses' ? [6, 9, 12, 15] : [6, 12, 18, 24]
    for (const sign of [-1, 1]) {
      const track = offsets.map(d => groups.get(halfFins + sign * d))
      assert.deepEqual(track.map(g => g.length), [5, 4, 3, 2])
      for (const [rank, blocks] of track.entries()) {
        const origin = new Matrix4().fromArray(r.poses, (halfFins + sign * offsets[rank]) * 16)
        const centers = blocks.map(m => new Vector3().setFromMatrixPosition(m))
        assert.equal(new Set(centers.map(v => v.toArray().join())).size, blocks.length)
        assert.ok(blocks.every(m => m.determinant() > 0 && m.determinant() < origin.determinant() * .8), 'intact fin beneath pieces')
        const total = blocks.reduce((sum, m) => sum + m.determinant(), 0)
        assert.ok(Math.abs(total / origin.determinant() - 1) < .001, 'lost metal when splitting')
      }
    }
    assert.equal(groups.get(halfFins).length, 1)
    assert.equal(groups.get(95).length, 1)
    r.select(0, 0)
    const start = draw()
    assert.equal(start.get(fins - 1).length > 1, view === 'tasks', 'only the ring joins across the seam')
    assert.equal(start.get(halfFins + offsets[0]).length, 1)
    r.select(-1)
    const closed = draw()
    assert.equal(closed.size, fins)
    assert.equal(plates.count, fins)
    assert.ok([...closed.values()].every(g => g.length === 1))
  })
  test(`${view} gives neighboring cuts varied thickness instead of identical strips`, () => {
    const r = createRibbon(new OrthographicCamera(-9, 9, 5, -5), { style: {}, offsetWidth: 480, offsetHeight: 306 })
    r.setRows([{ kind: view }], view, '')
    const weights = r.advance(formFor(view), 0, true)
    r.select(0, halfFins)
    r.update({ time: 0, dt: 0, reduce: true, width: 1440, height: 800, focus: {}, intro: 1, weights })
    const slot = halfFins + (view === 'tasks' ? 4 : 6)
    const shapes = r.root.children[0].geometry.getAttribute('fracture')
    const polyShapes = r.root.children[0].geometry.getAttribute('polyShape')
    const thickness = r.order.filter(piece => piece.slot === slot).map(piece => {
      const matrix = piece.matrix.elements
      return Math.hypot(matrix[4], matrix[5], matrix[6]).toFixed(4)
    })
    const jagged = r.order.map((piece, index) => piece.slot === slot ? [
      shapes.getX(index), shapes.getY(index), shapes.getZ(index), shapes.getW(index)
    ].map(value => value.toFixed(4)).join(',') : '').filter(Boolean)
    const sides = r.order.map((piece, index) => piece.slot === slot ? polyShapes.getX(index) : 0).filter(Boolean)
    assert.ok(new Set(thickness).size > 1, 'all neighboring pieces have identical thickness')
    assert.ok(jagged.some(shape => shape !== '0.0000,0.0000,0.0000,0.0000'), 'all neighboring pieces keep rectangular silhouettes')
    assert.ok(new Set(jagged).size > 1, 'all neighboring pieces share one silhouette')
    assert.ok(sides.every(value => value >= 3 && value <= 6) && new Set(sides).size > 1, 'all neighboring pieces use one polygon type')
  })
  test(`dragging a ${view} card pulls the fragments and nearby metal, then releases both`, () => {
    const camera = new OrthographicCamera(-9, 9, 5, -5)
    const make = () => {
      const ribbon = createRibbon(camera, { style: {}, offsetWidth: 480, offsetHeight: 306 })
      ribbon.setRows([{ kind: view }], view, '')
      ribbon.advance(formFor(view), 0, true)
      ribbon.select(0, halfFins)
      return ribbon
    }
    const r = make(), idle = make()
    const weights = r.advance(formFor(view), 0, true)
    const draw = (reduce = false) => {
      const frame = { time: 0, dt: .02, reduce, width: 1440, height: 800, focus: {}, intro: 1, weights }
      idle.update(frame)
      return r.update(frame)
    }
    draw(true)
    const debris = r.debris
    const still = shardPoses(r)
    const center = (m, i) => new Vector3().fromArray(m, i * 16 + 12)
    // Cancel the camera against an untouched model at the same point in its drift.
    r.lens.aim(.8, -.45, true)
    for (let i = 0; i < 60; i++) draw()
    const turn = new Matrix4().fromArray(r.poses).multiply(new Matrix4().fromArray(idle.poses).invert())
    const rest = shardPoses(idle)
    const shards = shardPoses(r)
    for (let i = 0; i < debris.length; i++) {
      const expected = new Matrix4().fromArray(rest, i * 16).premultiply(turn)
      assert.ok(expected.elements.every((v, j) => Math.abs(v - shards[i * 16 + j]) < .0001),
        'fragment stayed aligned to the screen as the metal turned')
    }
    r.lens.aim()
    for (let i = 0; i < 60; i++) draw()
    for (const sign of [1, -1]) {
      r.pull(sign * .6)
      draw()
      const poses = idle.poses
      const cancel = new Matrix4().fromArray(poses).multiply(new Matrix4().fromArray(r.poses).invert())
      const shift = (before, after, i) => sign * 80 * (center(after, i).applyMatrix4(cancel).x - center(before, i).x)
      const displaced = shardPoses(r)
      const baseline = shardPoses(idle)
      const drift = debris.map((_, i) => shift(baseline, displaced, i))
      assert.ok(drift.filter(px => px > 3).length >= 8, 'fragments only followed the camera')
      assert.ok(Math.max(...drift) - Math.min(...drift) > 2, 'fragments moved as a rigid group')
      const near = halfFins + (view === 'library' ? 6 : 4)
      const middle = halfFins + (view === 'library' ? 24 : view === 'expenses' ? 12 : 9)
      const follow = shift(poses, r.poses, near)
      const tail = shift(poses, r.poses, middle)
      assert.ok(follow > 14 && tail > 2 && tail < follow * .75, `weak local pull: ${follow} → ${tail}px`)
      assert.ok(Math.abs(shift(poses, r.poses, 36)) < .01, 'pull reached the far side')
    }
    r.pull(null)
    assert.ok(draw().moving)
    for (let i = 0; i < 40; i++) draw()
    assert.equal(draw().moving, true)
    assert.deepEqual(shardPoses(r), shardPoses(idle))
    assert.deepEqual(r.poses, idle.poses)
    r.pull(.6)
    assert.equal(draw(true).moving, false)
    assert.deepEqual(shardPoses(r), still)
  })
}
test('metal inlays stay at the edge instead of drawing stripes across the face', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  for (const view of ['tasks', 'expenses', 'library', 'focus']) {
    r.setRows([{ kind: view, weight: 1 }], view, '')
    r.update({ time: 0, dt: 0, reduce: true, width: 770, height: 700, focus: {}, intro: 1,
      weights: r.advance(formFor(view), 0, true) })
    const local = new Matrix4().fromArray(r.poses, 16).invert()
    for (const mark of r.root.children.slice(1, 3)) {
      const m = new Matrix4()
      mark.getMatrixAt(1, m)
      m.premultiply(local)
      for (const axis of [1, 2]) {
        const extent = Math.abs(m.elements[axis * 5]) / 2
        const offset = Math.abs(m.elements[12 + axis])
        assert.ok(offset - extent > 0 && offset + extent <= .51, `${view} inlay crosses the flat`)
      }
    }
  }
})
test('brushed metal keeps its studio lighting independent of view-space position', () => {
  const material = brushedMetal()
  const shader = {
    uniforms: {},
    vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>',
    fragmentShader: '#include <roughnessmap_fragment>\n#include <opaque_fragment>'
  }
  material.onBeforeCompile(shader)
  assert.doesNotMatch(shader.fragmentShader, /vViewPosition\.[xy]/)
  assert.doesNotMatch(shader.fragmentShader, /float tool = dot\(millPoint/)
  assert.match(shader.fragmentShader, /vec3 n = normalize\(normal\)/)
  assert.match(shader.vertexShader, /attribute vec4 fracture/)
  assert.match(shader.vertexShader, /attribute vec2 polyShape/)
})
test('fragments leave in waves, follow the break across a single-column pan and gather on return', () => {
  const camera = new OrthographicCamera(-9.2, 9.2, 4.3, -4.3)
  const r = createRibbon(camera, { style: {}, offsetWidth: 480, offsetHeight: 306 })
  const debris = r.debris
  const weights = r.advance('mobius', 0, true)
  r.setRows([{ kind: 'tasks' }], 'tasks', '')
  const draw = (dt, shift = 0, reduce = false) => {
    const reading = r.advancePickup(dt, reduce)
    r.update({ time: 0, dt, reduce, width: 920, height: 430, focus: {}, intro: 1, weights, reading, shift })
    return debris.length
  }
  draw(0, 0, true)
  r.select(0, 24, { side: 1, y: 0, edge: 5.52, single: true })
  const launch = Array.from({ length: 55 }, () => draw(.02))
  const settled = launch.at(-1)
  assert.ok(settled > 0 && launch.some(n => n > 0 && n < settled), 'all fragments popped in together')
  const rest = shardPoses(r)
  draw(0, -150)
  for (let i = 0; i < settled; i++) {
    const x = i * 16 + 12
    assert.ok(Math.abs(debris[i].matrix.elements[12] - rest[x] + 3) < .001, 'fragment detached from the panning ring')
  }
  r.select(-1)
  const returning = Array.from({ length: 25 }, () => draw(.02))
  assert.ok(returning[0] && returning.some(n => n > 0 && n < settled), 'fragments vanished on release')
  assert.equal(returning.at(-1), 0)
  r.select(0, 24, { side: 1, y: 0, edge: 5.52, single: true })
  assert.equal(draw(0, 0, true), settled)
})
test('the end links of a zoomed mobile ledger scatter fragments into view before print', () => {
  const width = 390, height = 244
  const camera = new OrthographicCamera()
  const r = createRibbon(camera, { style: {}, offsetWidth: 354, offsetHeight: 280 })
  const weights = r.advance('helix', 0, true)
  camera.right = frameRibbon(width / height, weights).span / 2
  camera.left = -camera.right
  camera.top = camera.right * height / width
  r.setRows([{ kind: 'expenses' }], 'expenses', '')
  const debris = r.debris
  const draw = reduce => r.update({ time: 0, dt: .02, reduce, width, height, focus: {}, intro: 1, weights })
  for (const slot of [9, 183]) {
    r.select(-1)
    draw(true)
    r.select(0, slot)
    for (let i = 0; i < 26; i++) draw(false)
    let visible = 0
    for (let i = 0; i < debris.length; i++) {
      const m = debris[i].matrix.elements
      if (Math.abs(m[12]) < camera.right && Math.abs(m[13]) < camera.top) visible++
    }
    assert.ok(visible >= 4, `only ${visible} fragments in view at link ${slot}`)
  }
})
test('picking another fin gives the old card a full return while paging stays quick', () => {
  const r = createRibbon(new OrthographicCamera(), { style: {} })
  r.setRows([{ kind: 'tasks' }, { kind: 'tasks' }], 'tasks', '')
  const returnTime = (row, slot) => {
    r.select(0, 26)
    r.advancePickup(0, true)
    r.select(row, slot)
    for (let ms = 10; ms <= 600; ms += 10) {
      if (r.advancePickup(.01, false).slot !== 26) return ms
    }
    assert.fail('old card never returned')
  }
  const close = returnTime(-1)
  assert.ok(close >= 470 && close <= 490)
  assert.equal(returnTime(1, 104), close)
  assert.ok(returnTime(1) <= 250)
})
test('card extraction clears neighbors before unfolding, reverses and hands off one plate at a time', () => {
  for (const view of ['tasks', 'expenses', 'library']) {
    const camera = new OrthographicCamera(-5.5, 5.5, 5, -5)
    const label = { style: {}, offsetWidth: 380, offsetHeight: 232 }
    const ribbon = createRibbon(camera, label)
    ribbon.setRows([{ kind: view, id: 'a' }, { kind: view, id: 'b' }], view, '')
    const debris = ribbon.debris
    const draw = (frames, reduce = false) => {
      for (let i = 0; i < frames; i++) {
        const weights = ribbon.advance(formFor(view), .02, reduce)
        ribbon.update({ time: 0, dt: .02, reduce, width: 770, height: 700, night: false, focus: {}, intro: 1, weights })
      }
      return ribbon.poses.slice()
    }
    const offset = slot => slot * 16
    const xSize = (m, slot) => Math.hypot(...m.slice(offset(slot), offset(slot) + 3))
    // Compare against an untouched fin of the same lane, excluding camera magnification.
    const sheetWidth = (m, slot) => xSize(m, slot) * xSize(start, 62) / xSize(m, 62)
    const gap = (a, b, slot) => Math.hypot(...[12, 13, 14].map(k => a[offset(slot) + k] - b[offset(slot) + k]))
    const start = draw(1, true)
    ribbon.select(0, 26)
    const early = draw(12)
    assert.ok(gap(start, early, view === 'library' ? 32 : 27) > .12, `no clearance: ${view}`)
    assert.ok(sheetWidth(early, 26) < 1.55, `premature unfolding: ${view}`)
    assert.equal(Number(label.style.opacity), 0)
    draw(8)
    const burstStart = shardPoses(ribbon)
    draw(5)
    const burstEnd = shardPoses(ribbon)
    assert.ok(burstStart.some((value, i) => i % 16 === 12 && Math.abs(value - burstEnd[i]) > .001),
      `${view}: pickup debris did not scatter during the launch`)
    const opened = draw(17)
    assert.equal(Number(label.style.opacity), 1)
    assert.ok(xSize(opened, 26) > 5)
    assert.ok(debris.length, `${view}: pickup debris stayed hidden`)
    assert.ok(shardPoses(ribbon).some((value, i) => i % 16 === 12 && Math.abs(value) > .05),
      `${view}: pickup debris stayed at the origin`)
    ribbon.select(1, 104)
    for (let i = 0; i < 55; i++) {
      const m = draw(1)
      if (!i) assert.ok(debris.length, `${view}: the outgoing fragments disappeared before the sheet returned`)
      if (i === 2) assert.ok(label.style.opacity > 0 && label.style.opacity < 1, `${view}: outgoing text vanished on pick`)
      assert.ok(Math.min(sheetWidth(m, 26), sheetWidth(m, 104)) < 1.55, `two open plates: ${view}`)
    }
    assert.ok(xSize(ribbon.poses, 104) > 5)
    ribbon.select(-1)
    const returning = draw(5)
    ribbon.select(1, 104)
    assert.ok(gap(draw(1), returning, 104) < 1, `jump on reversal: ${view}`)
    ribbon.select(-1)
    assert.deepEqual(draw(1, true), start)
    assert.equal(debris.length, 0, `${view}: pickup debris stayed after return`)
    ribbon.select(0, 26)
    assert.equal(xSize(draw(1, true), 26), xSize(opened, 26))
  }
})
test('a card clears the viewport edges and keeps turning in the same direction', () => {
  for (const [view, slot] of [['expenses', 0], ['tasks', 103], ['library', fins - 1]]) {
    const camera = new OrthographicCamera()
    const ribbon = createRibbon(camera, { style: {}, offsetWidth: 388, offsetHeight: 244 })
    const width = 1080, height = 428
    const weights = ribbon.advance(formFor(view), 0, true)
    camera.right = frameRibbon(width / height, weights).span / 2
    camera.left = -camera.right
    camera.top = camera.right * height / width
    ribbon.setRows([{ kind: view, weight: 1 }], view, '')
    let previous
    for (let k = 0; k < 65; k++) {
      if (k === 1) ribbon.select(0, slot)
      if (k === 39) ribbon.select(-1)
      ribbon.update({ time: 1.2 + k / 50, dt: .02, reduce: !k, width, height, night: false, focus: {}, intro: 1, weights })
      const m = ribbon.poses.slice(slot * 16, slot * 16 + 16)
      for (const d of [0, 1]) {
        const half = (Math.abs(m[d]) + Math.abs(m[4 + d]) + Math.abs(m[8 + d])) / 2
        assert.ok(Math.abs(m[12 + d]) + half < (d ? camera.top : camera.right), `clipped ${view} at ${k}`)
      }
      const axis = [m[0], m[1], m[2]].map(v => v / Math.hypot(m[0], m[1], m[2]))
      if (previous) assert.ok(axis.reduce((s, v, i) => s + v * previous[i], 0) > .5, `flipped ${view} at ${k}`)
      previous = axis
    }
  }
})
test('clutch responds to the timer, holds the paused angle, and respects reduced motion', () => {
  const drive = createDrive()
  assert.equal(drive({}, .1, false).phase, 'idle')
  const run = { running: true, active: true }
  const first = drive(run, .05, false)
  const spun = drive(run, .38, false)
  assert.ok(spun.pitch > first.pitch && spun.angle > first.angle)
  const hold = drive({ active: true }, 1, false)
  assert.equal(hold.phase, 'paused')
  assert.equal(hold.angle, spun.angle)
  assert.ok(hold.pitch < spun.pitch)
  assert.equal(drive(run, 1, true).angle, hold.angle)
  assert.equal(drive({ finished: true }, .1, true).phase, 'finished')
  assert.equal(drive({}, .1, true).pitch, 0)
})
test('the running rotor cruises at one revolution per minute', () => {
  const drive = createDrive()
  const run = () => drive({ running: true }, 1 / 30, false).angle
  for (let i = 0; i < 60; i++) run()
  const start = run()
  assert.ok(Math.abs(run() - start - 2 * Math.PI / 1800) < .00001)
})
function rotorFixture() {
  const r = createRibbon(new OrthographicCamera(), {})
  r.setRows([], 'focus', '')
  const weights = r.advance('turbine', 0, true)
  const ticks = r.root.children[3].instanceMatrix.array
  const length = (m, i) => Math.hypot(...m.slice(i * 16, i * 16 + 3))
  return {
    draw: (focus, dt, reduce = false) => r.update({ time: 0, dt, reduce, width: 770, height: 700, focus, intro: 1, weights }),
    blade: i => length(r.poses, i),
    angle: i => Math.atan2(r.poses[i * 16 + 13], r.poses[i * 16 + 12]),
    mark: i => length(ticks, i)
  }
}
test('rotor opens in banks, locks the scale while paused and releases without losing its angle', () => {
  const { draw, blade, mark, angle } = rotorFixture()
  const run = { active: true, running: true, remaining: .7 }, pause = { ...run, running: false }
  draw({}, 0)
  const rest = mark(0), base = [blade(0), blade(8)]
  draw(run, .16)
  assert.ok(blade(0) - base[0] > blade(8) - base[1] + .08, 'blades opened in unison')
  draw(run, 1)
  const heading = angle(0)
  assert.ok(draw(pause, .07).moving)
  assert.equal(draw(pause, 1.5).moving, false)
  assert.ok(mark(0) > rest + .1 && mark(1) < rest, 'scale did not clamp on pause')
  assert.ok(Math.abs(angle(0) - heading) < 1e-6)
  const held = mark(0)
  draw(run, .08)
  assert.ok(mark(0) < held && mark(0) > rest && Math.abs(angle(0) - heading) < .003)
  draw(run, 1)
  assert.ok(angle(0) < heading)
  assert.equal(mark(0), rest)
  draw(pause, 0, true)
  assert.equal(mark(0), held)
  assert.equal(draw(run, 0, true).moving, false)
  assert.equal(mark(0), rest)
})
test('the completion pulse couples each fixed hour mark to the blades passing underneath', () => {
  const { draw, mark, blade, angle } = rotorFixture()
  draw({ running: true, active: true, remaining: .01 }, 10)
  draw({}, 1.5)
  const rest = mark(0), base = Array.from({ length: fins }, (_, i) => blade(i))
  const peaks = []
  for (let t = 0; t < 2.4; t += .04) {
    draw({ finished: true, finishAge: t }, .04)
    for (const slot of [0, quarterFins, halfFins, quarterFins * 3]) {
      if (mark(slot) < rest + .08 || peaks.includes(slot)) continue
      const below = base.findIndex((_, i) => Math.cos(angle(i) - Math.PI / 2 + slot * 2 * Math.PI / fins) > .9998)
      assert.ok(below >= 0 && blade(below) > base[below] + .04, `missed the moving blade at ${slot}`)
      peaks.push(slot)
    }
  }
  assert.deepEqual(peaks, [0, quarterFins, halfFins, quarterFins * 3], 'missing clockwise mechanical handoff')
  assert.equal(mark(0), rest)
  draw({ finished: true, finishAge: .3 }, 0, true)
  assert.equal(mark(0), rest)
  assert.equal(draw({}, 0).moving, false)
})
test('fins travel before resizing and a route change preserves the actual pose', () => {
  const ribbon = createRibbon(new OrthographicCamera(), {})
  function draw(view, dt, reduce = false) {
    const weights = ribbon.advance(formFor(view), dt, reduce)
    ribbon.update({ time: 0, dt, reduce, width: 770, height: 700, night: false, focus: {}, intro: 1, weights })
    const sorted = ribbon.root.children[0].instanceMatrix.array
    for (let i = 30; i < ribbon.root.children[0].count * 16; i += 16) assert.ok(sorted[i] >= sorted[i - 16])
    return ribbon.poses.slice()
  }
  const length = m => Math.hypot(m[0], m[1], m[2])
  ribbon.setRows([], 'tasks', 0)
  const start = draw('tasks', 0, true)
  ribbon.reset(false)
  ribbon.setRows([], 'expenses', '')
  const flying = draw('expenses', .52)
  assert.notEqual(flying[12], start[12])
  assert.ok(Math.abs(length(flying) - length(start)) < .001, 'resized before reaching the helix')
  ribbon.reset(false)
  ribbon.setRows([{ kind: 'library', id: 'n' }], 'library', '')
  const interrupted = draw('library', 0)
  assert.ok(interrupted.every((v, i) => Math.abs(v - flying[i]) < .00001), 'jump on retarget')
  assert.ok(length(draw('library', 0, true)) > 1)
})
test('moving targets do not flip fins in mid-air', () => {
  const ribbon = createRibbon(new OrthographicCamera(), {})
  const plates = ribbon.poses
  assert.equal(plates.length, fins * 16)
  const previous = plates.slice()
  let time = 0
  for (const view of ['library', 'focus', 'tasks', 'expenses', 'library']) {
    ribbon.reset(false)
    ribbon.setRows([{ kind: view, weight: 1 }], view, '')
    for (let frame = 0; frame <= 75; frame++) {
      const dt = frame ? .02 : 0
      time += dt
      const weights = ribbon.advance(formFor(view), dt, time === 0)
      ribbon.update({ time, dt, reduce: false, width: 780, height: 700, night: false,
        focus: { running: true, remaining: 1 }, intro: Math.min(1, time / .92), weights })
      for (let i = 0; i < plates.length; i++) {
        if (time && i % 16 < 12 && Math.abs(plates[i] - previous[i]) > .42) {
          assert.fail(`fin ${Math.floor(i / 16)} flipped en route to ${view} on frame ${frame}`)
        }
      }
      previous.set(plates)
    }
  }
})
test('record waves respond to edits, not repainting or the passage of time', () => {
  const signals = createSignals(fins)
  const task = { kind: 'tasks', id: 'task', done: false }
  const sync = () => signals.sync([task], 'tasks', 0, recordAt)
  sync()
  assert.equal(signals.advance(0, .3, false, false, false).level, 0)
  task.done = true
  sync()
  const start = signals.advance(0, .16, false, true, false)
  assert.ok(start.level > 0 && start.pulse > 0 && start.hot > 0)
  assert.equal(signals.advance(fins - 1, .16, false, false, false).level, 0)
  sync()
  assert.ok(signals.advance(0, .1, false, true, false).pulse > start.pulse)
  assert.equal(signals.advance(fins - 1, 0, true, false, true).lift, 1)
  signals.sync([{ kind: 'expenses', id: 'bill', weight: .25 }], 'expenses', '2026-12', recordAt)
  assert.equal(signals.advance(0, 0, true, false, false).level, .5)
  signals.sync([], 'library', 'empty', recordAt)
  assert.equal(signals.advance(0, 0, true, false, false).level, 0)
})
test('fins reverse in flight without teleporting, and reduced motion snaps all slots', () => {
  const fold = createFold()
  const partial = fold.advance('helix', .3, false).helix
  assert.ok(partial > 0 && partial < 1)
  const midway = fold.weights.slice()
  fold.advance('archive', 0, false)
  assert.deepEqual(fold.weights, midway)
  assert.equal(fold.advance('archive', 0, true).archive, 1)
  assert.ok(fold.weights.every((weight, i) => weight === Number(i % 3 === 1)))
  const mid = fold.advance('turbine', .45, false)
  assert.ok(mid.turbine > 0 && mid.turbine < 1)
  assert.deepEqual(fold.advance('mobius', 0, false), mid)
  assert.deepEqual(fold.advance('mobius', 0, true), { helix: 0, archive: 0, turbine: 0 })
  assert.equal(recordAt(3, 0), -1)
  for (let n = 1; n <= fins; n++) {
    for (let row = 0; row < n; row++) assert.equal(recordAt(slotAt(row, n), n), row)
  }
})
test('fold duration is bounded and retargeting keeps the current pose', () => {
  const fold = createFold()
  const half = fold.advance('helix', FOLD_DURATION / 2, false).helix
  assert.ok(half > 0 && half < 1)
  const pose = fold.weights.slice()
  fold.advance('archive', 0, false)
  assert.deepEqual(fold.weights, pose)
  fold.advance('archive', FOLD_DURATION, false)
  assert.equal(fold.done, true)
  assert.ok(FOLD_DURATION < 1.45)
})
test('travel leads resizing without a dead stop between the two phases', () => {
  const forms = ['mobius', 'helix', 'archive', 'turbine']
  for (const from of forms) for (const to of forms) {
    if (from === to) continue
    const path = `${from} → ${to}`
    const fold = createFold()
    fold.advance(from, 0, true)
    let previous = 0
    for (let step = 1; step <= 16; step++) {
      fold.advance(to, FOLD_DURATION / 20, false)
      const poses = Array.from({ length: fins }, (_, i) => fold.motion(i))
      const mean = key => poses.reduce((sum, p) => sum + p[key], 0) / fins
      const travel = mean('travel'), size = mean('size')
      if (step === 10) assert.ok(travel > size + .4, `lost the two phases: ${path}`)
      if (step >= 7) assert.ok(travel + size - previous > .035, `stall at ${step * 5}%: ${path}`)
      previous = travel + size
    }
  }
})
test('ledger bridges narrow before reaching the rack and the centre files unfold first', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const draw = (view, dt, reduce = false) => r.update({ time: 0, dt, reduce, width: 778, height: 698,
    focus: {}, intro: 1, weights: r.advance(formFor(view), dt, reduce) })
  r.setRows([{ kind: 'expenses', weight: 1 }], 'expenses', '')
  draw('expenses', 0, true)
  r.reset(false)
  r.setRows([], 'library', '')
  // The first visible frame can be just past halfway on a high-refresh display.
  draw('library', FOLD_DURATION * .502)
  draw('library', FOLD_DURATION * .098)
  const files = r.root.children[4]
  const height = slot => {
    const i = r.order.findIndex(p => p.slot === slot) * 16
    return Math.hypot(...files.instanceMatrix.array.subarray(i + 4, i + 7))
  }
  assert.ok(new Vector3().fromArray(r.poses, (halfFins + 2) * 16 + 4).length() < .1, 'tall rung crossed the rack')
  assert.ok(files.visible && height(halfFins) > .2 && height(0) === 0, 'all files appeared together')
  draw('library', FOLD_DURATION * .4)
  assert.ok(height(0) > .99 && height(halfFins) > .99)
})
test('the archive opens from the middle rows and retracts symmetrically from both ends', () => {
  const fold = createFold()
  for (const target of ['archive', 'mobius']) {
    fold.advance(target, FOLD_DURATION * .25, false)
    for (let col = 0; col < 6; col++) {
      const edge = fold.motion(col), centre = fold.motion(halfFins - 6 + col)
      assert.deepEqual(edge, fold.motion(fins - 6 + col))
      assert.deepEqual(centre, fold.motion(halfFins + col))
      assert.equal(centre.travel > edge.travel, target === 'archive')
    }
    fold.advance(target, FOLD_DURATION, false)
    for (let i = 0; i < fins; i++) assert.deepEqual(fold.motion(i), { travel: 1, turn: 1, size: 1 })
  }
})
test('cards follow the ledger month, archive source, task links and search without changing a v1 save', () => {
  const d = fresh(date)
  d.expenses.push(...[date, '2026-12-30', '2027-01-01'].map((date, i) =>
    ({ date, id: String(i), text: '午餐', category: '餐饮', cents: 100 * (i + 1) })).reverse())
  d.sessions.push({ date, until: Date.now(), minutes: 15, taskId: d.tasks[0].id })
  const snapshot = structuredClone(validate(d))
  const ledger = cardRows(d, 'expenses', {}, periodRange('month', date))
  assert.deepEqual(ledger.map(r => r.weight), [.5, 1])
  assert.equal(ledger[0].detail, '餐饮 · ¥1.00')
  const archive = source => cardRows(d, 'notes', { source, search: '电路' })
  assert.equal(archive('notes').length, 1)
  assert.equal(archive('tasks')[0].id, d.tasks[0].id)
  assert.equal(archive('sessions')[0].text, d.tasks[0].text)
  assert.deepEqual(d, snapshot)
  d.settings.field = false
  validate(d)
  d.settings.field = 1
  assert.throws(() => validate(d))
})
test('knowledge links preserve real article sections and discard query parameters', () => {
  const base = 'https://rysta.pages.dev'
  const path = '/c/pta/2026-t2-第三次机考/函数题/6-5 find_days-最少天数达标区间'
  const source = encodeURI(`${base}${path}#题目`)
  assert.equal(knowledgeLink(` ${base}${path}?from=search#题目 `), source)
  assert.equal(knowledgeLink(source), source)
  assert.equal(knowledgeLink(`${base}/knowledge/topics/interrupt-and-concurrency#key-hold`),
    `${base}/knowledge/topics/interrupt-and-concurrency#key-hold`)
  for (const input of [undefined, null, 123, {}, '', base, `${base}/#home`, '/concepts/dma',
    'javascript:alert(1)', 'http://rysta.pages.dev/a', 'https://rysta.pages.dev.example.com/a',
    'https://a@rysta.pages.dev/a', `${base}:9000/a`, `${base}/%ZZ`, `${base}/a#%ff`,
    `${base}/a/../b`, `${base}//example.org`, `${base}/%2Fexample.org`, `${base}/%0A`,
    `${base}/a\\b`, `${base}/${'字'.repeat(250)}`, `${base}/${'a'.repeat(2048)}`]) {
    assert.equal(knowledgeLink(input), '', String(input))
  }
})
test('linked focus keeps its original section and legacy sessions can use their task source', () => {
  const d = fresh(date), task = d.tasks[0]
  const source = encodeURI('https://rysta.pages.dev/c/pta/函数题/6-5 find_days#题目')
  task.source = d.notes[0].source = source
  d.timer = newTimer(25, task.id)
  d.timer.until = +new Date(`${date}T12:00`)
  assert.ok(finishTimer(d, d.timer.until))
  assert.equal(d.sessions[0].source, source)
  const find = (source, search) => cardRows(d, 'notes', { source, search })
  for (const kind of ['tasks', 'notes', 'sessions']) {
    assert.equal(find(kind, '函数题')[0].source, source)
    assert.equal(find(kind, 'FIND_days#题目')[0].source, source)
    assert.equal(find(kind, source)[0]?.source, source, 'pasting the copied section URL should find the record')
  }
  d.sessions.push({ date, minutes: 25, until: d.sessions[0].until - 3600000, taskId: task.id })
  task.source = 'https://rysta.pages.dev/concepts/ring-buffer'
  assert.deepEqual(find('sessions', '').map(row => row.source), [source, task.source])
  d.tasks.shift()
  assert.equal(find('sessions', '题目')[0].source, source)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(d))), d)
})
test('backup validation rejects invalid knowledge links even on archived sessions', () => {
  for (const kind of ['tasks', 'notes', 'sessions']) {
    const d = fresh(date)
    d.sessions.push({ date, minutes: 25, until: 0 })
    for (const value of [null, 1, '', 'javascript:alert(1)', 'https://example.org/page']) {
      d[kind][0].source = value
      assert.throws(() => validate(d))
    }
  }
})
test('home prioritizes real overdue work, then important tasks, study progress and ordinary work', () => {
  const d = fresh(date)
  const source = 'https://rysta.pages.dev/learn/example#one'
  const task = (id, fields) => ({ id, text: id, date, done: false, important: false, ...fields })
  const ordinary = task('ordinary')
  const study = task('study', { source })
  const important = task('important', { important: true })
  const late = task('late', { date: '2026-12-30', review: true })
  const oldest = task('oldest', { date: '2026-12-29', source: `${source}-other` })
  d.tasks.push(ordinary, study, important, late, oldest, task('future', { date: '2027-01-01', important: true }))
  d.notes.unshift({ id: 'note', date, text: '上次进度', source })
  const next = () => dailyActions(d, date).next
  const before = structuredClone(d)
  assert.equal(next()?.task?.id, oldest.id)
  assert.equal(next().source, oldest.source)
  assert.equal(next().note, undefined)
  assert.deepEqual(d, before)
  for (const row of [oldest, late, important, study, ordinary]) {
    assert.equal(next().task.id, row.id)
    assert.equal(next().source, row.source)
    if (row === study) assert.equal(next().note.id, 'note')
    row.done = true
  }
  assert.equal(next().task, undefined)
  assert.equal(next().source, source)
  d.notes.shift()
  assert.equal(next(), null)
})
test('study resume prefers an active task, then today, recent focus and the latest overdue date', () => {
  const d = fresh(date)
  assert.equal(studyResume(d, date), null)
  const [a, b, c, done] = d.tasks
  for (const row of d.tasks) row.source = `https://rysta.pages.dev/learn/example#${row.id}`
  c.date = '2026-12-30'
  assert.equal(studyResume(d, date).task.id, a.id)
  d.sessions.push({ date: c.date, minutes: 25, until: 0, taskId: b.id })
  assert.equal(studyResume(d, date).task.id, b.id)
  d.timer = { ...newTimer(25, done.id), until: +new Date(`${date}T11:30`) }
  assert.equal(studyResume(d, date).task.id, done.id)
  d.timer.until = 0
  d.timer.remaining -= 1000
  assert.ok(studyResume(d, date).active)
  assert.equal(studyResume(d, date).source, done.source)
  d.timer = newTimer(25)
  a.date = '2026-12-28'
  b.date = '2027-01-01'
  assert.equal(studyResume(d, date).task.id, c.id)
  assert.equal(studyResume(d, date).active, false)
})
test('study resume matches exact sections and ignores future records without changing their order', () => {
  const d = fresh(date)
  const source = 'https://rysta.pages.dev/learn/example#one'
  const other = 'https://rysta.pages.dev/learn/example#two'
  d.notes = [{ id: 'n0', date: '2027-01-01', text: '明天', source: other }]
  d.sessions = [{ date: '2027-01-01', minutes: 25, until: 0, source }]
  assert.equal(studyResume(d, date), null)
  d.notes.push({ id: 'n1', date, text: '最新', source }, { id: 'n2', date, text: '较早', source })
  d.sessions.push({ date: '2026-12-29', minutes: 15, until: 0, source: other },
    { date: '2026-12-30', minutes: 30, until: 0, source })
  const before = structuredClone(d)
  const result = studyResume(d, date)
  assert.ok(!result.task && !result.active)
  assert.equal(result.note.id, 'n1')
  assert.equal(result.session.minutes, 30)
  assert.deepEqual(d, before)
  d.sessions[1].date = date
  d.notes[1].date = d.notes[2].date = '2026-12-30'
  assert.equal(studyResume(d, date).source, other)
  assert.ok(!studyResume(d, date).note)
})
test('task fins match the list filters and ignore the archive search', () => {
  const d = fresh(date)
  d.tasks.push({ ...d.tasks[0], id: 'past', date: '2026-12-29' })
  const tasks = (task, unit = 'all') => cardRows(d, 'tasks', { task, search: 'unrelated' }, periodRange(unit, date))
  assert.deepEqual([tasks(0, 'day'), tasks(1), tasks(0), tasks(2)].map(rows => rows.length), [4, 4, 5, 1])
  assert.equal(tasks(1).at(-1).id, 'past')
  assert.equal(tasks(2)[0].detail, '已完成')
})
test('collection owns the archive; all fin shapes have independent framing', () => {
  assert.deepEqual(['home', 'tasks', 'focus', 'expenses', 'library'].map(formFor),
    ['station', 'mobius', 'turbine', 'helix', 'archive'])
  const params = { tilt: .6, zoom: 1.2, open: 1, aspect: 1.2, field: true }
  const initial = frameStation(params)
  const fold = createFold()
  for (const form of ['mobius', 'helix', 'archive', 'turbine']) {
    const pose = frameRibbon(params.aspect, fold.advance(form, 0, true))
    assert.equal(pose.tilt, 0)
    assert.equal(pose.center, 0)
    assert.ok(pose.span > 7)
  }
  assert.deepEqual(frameStation(params), initial)
  assert.ok(frameStation({ ...params, open: 0 }).span < initial.span)
})
test('the camera does not jerk at the midpoint of a fold', () => {
  const span = helix => frameRibbon(1.2, { turbine: 0, archive: 0, helix }).span
  const deltaBefore = span(.5) - span(.49)
  const deltaAfter = span(.51) - span(.5)
  assert.ok(Math.abs(deltaBefore - deltaAfter) < .001)
})
test('the outer archive rows clear the frame as the running rotor unfolds', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const width = 541, height = 870
  const draw = (view, dt, reduce = false) => {
    const weights = r.advance(formFor(view), dt, reduce)
    r.update({ time: 0, dt, reduce, width, height, focus: { running: true, active: true }, intro: 1, weights })
    return frameRibbon(width / height, weights).span / 2
  }
  r.setRows([], 'focus', '')
  draw('focus', 0, true)
  draw('focus', 10)
  r.reset(false)
  r.setRows([{ kind: 'library', text: '长'.repeat(4000) }], 'library', '')
  for (let frame = 1; frame <= 72; frame++) {
    const half = draw('library', FOLD_DURATION / 72), m = r.poses
    for (let j = 0; j < m.length; j += 16) {
      const edge = Math.abs(m[j + 12]) + (Math.abs(m[j]) + Math.abs(m[j + 4]) + Math.abs(m[j + 8])) / 2
      assert.ok(edge < half, `clipped archive fin ${j / 16} on frame ${frame}`)
    }
  }
})
test('hover tilt reaches the next fin after the target and returns without tilting distant fins', () => {
  for (const view of ['tasks', 'expenses', 'library', 'focus']) {
    const r = createRibbon(new OrthographicCamera(-9, 9, 5, -5), {})
    const weights = r.advance(formFor(view), 0, true)
    r.setRows(Array.from({ length: fins }, (_, id) => ({ id, kind: view })), view, '')
    const draw = () => r.update({ time: 0, dt: .02, reduce: false, width: 1440, height: 800, focus: {}, intro: 1, weights })
    // Hold the ledger still and isolate local rotation from the lens.
    const point = slot => {
      if (view === 'focus') r.hoverRotor(slot)
      else r.hover(slot, slot, 0, 0)
      r.lens.aim()
    }
    point(0)
    draw()
    const start = r.poses.slice()
    const changed = slot => r.poses.subarray(slot * 16 + 4, slot * 16 + 12)
      .some((v, i) => Math.abs(v - start[slot * 16 + 4 + i]) > .00001)
    const next = halfFins + (view === 'library' ? 6 : view === 'expenses' ? 3 : 1)
    point(halfFins)
    draw()
    assert.ok(changed(halfFins) && !changed(next), `${view} lifted in unison`)
    for (let i = 0; i < 10; i++) draw()
    assert.ok(changed(next) && !changed(quarterFins), `${view} missed the local wave`)
    point(0)
    for (let i = 0; i < 50; i++) draw()
    assert.ok(!changed(next) && !changed(halfFins), `${view} did not settle`)
  }
})
test('looking across a model changes depth, keeps labels registered, and returns to rest', () => {
  for (const view of ['tasks', 'expenses', 'library']) {
    const camera = new OrthographicCamera()
    const label = { style: {}, offsetWidth: 388, offsetHeight: 244 }
    const r = createRibbon(camera, label)
    const weights = r.advance(formFor(view), 0, true)
    const width = 778, height = 698
    camera.right = frameRibbon(width / height, weights).span / 2
    camera.left = -camera.right
    camera.top = camera.right * height / width
    r.setRows(Array.from({ length: 8 }, (_, id) => ({ id, kind: view })), view, '')
    const frame = reduce => r.update({ time: 0, dt: .02, reduce, width, height, night: false,
      focus: {}, intro: 1, weights })
    frame(true)
    const start = r.poses.slice()
    // Hold the record to pause the ledger's independent rotation.
    r.hover(1, slotAt(1, 8), .9, .6)
    for (let i = 0; i < 40; i++) frame(false)
    const moved = () => r.poses.some((v, i) => i % 16 === 14 && Math.abs(v - start[i]) > .12)
    assert.ok(moved(), `no depth change: ${view}`)
    const j = slotAt(1, 8) * 16
    assert.deepEqual(r.anchor(1), [.5 + r.poses[j + 12] / (2 * camera.right), .5 - r.poses[j + 13] / (2 * camera.top)])
    r.select(1)
    for (let i = 0; i < 55; i++) frame(false)
    assert.ok(Math.abs(r.poses[j] * width / (2 * camera.right) - label.offsetWidth) < .01)
    assert.equal(r.poses[j + 12], 0)
    assert.equal(r.poses[j + 13], 0)
    r.select(-1)
    r.hover(-1, -1, -.8, .4)
    frame(true)
    assert.deepEqual(r.poses, start)
  }
})
test('inspection zoom holds its anchor, pans, survives reading and resets on a new form', () => {
  for (const view of ['tasks', 'expenses', 'library']) {
    const camera = new OrthographicCamera(-5.5, 5.5, 5, -5)
    const label = { style: {}, offsetWidth: 428, offsetHeight: 264 }
    const r = createRibbon(camera, label)
    r.setRows(Array.from({ length: 8 }, (_, id) => ({ id, kind: view })), view, '')
    const weights = r.advance(formFor(view), 0, true)
    const draw = (reduce = true) => r.update({ time: 0, dt: .02, reduce, width: 770, height: 700,
      night: false, focus: {}, intro: 1, weights })
    draw()
    const [x, y] = r.anchor(2)
    const [a, b] = r.anchor(5)
    const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < .0001, `${actual} != ${expected}`)
    r.lens.zoomBy(1.7, 2 * x - 1, 1 - 2 * y)
    r.hover(2)
    draw(false)
    assert.ok(r.lens.scale > 1 && r.lens.scale < 1.7)
    r.hover(-1)
    draw()
    close(r.anchor(2)[0], x)
    close(r.anchor(2)[1], y)
    close(r.anchor(5)[0], x + (a - x) * 1.7)
    close(r.anchor(5)[1], y + (b - y) * 1.7)
    r.lens.zoomBy(1, 0, 0, .04, -.04, true)
    draw()
    close(r.anchor(2)[0], x + .02)
    close(r.anchor(2)[1], y + .02)
    r.select(2)
    draw()
    const j = slotAt(2, 8) * 16
    close(r.poses[j] * 70, label.offsetWidth)
    close(r.poses[j + 12], 0)
    r.select(-1)
    draw()
    close(r.anchor(2)[0], x + .02)
    r.lens.zoomBy(100)
    draw()
    assert.equal(r.lens.scale, 2.8)
    r.lens.zoomBy(0)
    draw()
    close(r.anchor(5)[0], a)
    close(r.anchor(5)[1], b)
    r.lens.zoomBy(2)
    draw()
    r.reset(false)
    assert.equal(r.lens.scale, 1)
  }
})
test('retrieval pushes into the selected region before the paper opens', () => {
  const r = createRibbon(new OrthographicCamera(-5.5, 5.5, 5, -5), { style: {}, offsetWidth: 428, offsetHeight: 264 })
  const weights = r.advance('mobius', 0, true)
  r.setRows([{ kind: 'tasks' }], 'tasks', '')
  const draw = dt => r.update({ time: 0, dt, reduce: false, width: 770, height: 700, night: false, focus: {}, intro: 1, weights })
  const length = () => Math.hypot(...r.poses.slice(0, 3))
  draw(0)
  const base = length()
  r.select(0, 34)
  for (let i = 0; i < 16; i++) draw(.02)
  assert.ok(length() > base * 1.22, 'no optical push before pickup')
})
test('zooming over empty corners keeps the model in reach on tall and wide canvases', () => {
  for (const view of ['tasks', 'expenses', 'library']) {
    const camera = new OrthographicCamera()
    const r = createRibbon(camera, {})
    r.setRows([], view, '')
    const weights = r.advance(formFor(view), 0, true)
    for (const [width, height] of [[541, 870], [1344, 415], [320, 244]]) {
      camera.right = frameRibbon(width / height, weights).span / 2
      camera.left = -camera.right
      camera.top = camera.right * height / width
      const draw = () => r.update({ time: 0, dt: .02, reduce: true, width, height,
        night: false, focus: {}, intro: 1, weights })
      for (const x of [-1, 1]) for (const y of [-1, 1]) {
        r.lens.reset()
        draw()
        r.lens.zoomBy(3, x, y)
        draw()
        let visible = 0
        for (let i = 12; i < r.poses.length; i += 16) {
          if (Math.abs(r.poses[i]) < camera.right && Math.abs(r.poses[i + 1]) < camera.top) visible++
        }
        assert.ok(visible >= 5, `${view} at ${width}x${height} (${x}, ${y}): ${visible} visible`)
      }
    }
  }
})
test('local date boundary and unfinished tasks', () => {
  const data = fresh(date)
  const action = interpret('添加任务 明天复习', data, date)
  assert.equal(action.entry.date, '2027-01-01')
  data.tasks.push(action.entry)
  assert.equal(todayTasks(data, date).length, 4)
  assert.equal(pending(data, date).length, 3)
  assert.equal(pending(data, '2027-01-01').length, 4)
})
test('money remains integer cents; malformed and negative amounts are rejected', () => {
  assert.equal(sum([{ cents: cents('0.10') }, { cents: cents('0.2') }]), 30)
  for (const input of ['0', '-1', '1.234', '1e5', '10000000', 'a']) assert.throws(() => cents(input))
  const d = fresh()
  assert.equal(interpret('记账 午餐 18.5 元', d).entry.cents, 1850)
  assert.equal(interpret('记账 16 地铁', d).entry.category, '交通')
  assert.equal(interpret('记账 午餐 -10', d).type, undefined)
  assert.equal(interpret('记账 书 1.234', d).type, undefined)
})
test('assistant does not write or guess an ambiguous target', () => {
  const data = fresh(date), snapshot = structuredClone(data)
  assert.equal(interpret('完成任务 阅读', data, date).id, data.tasks[2].id)
  assert.equal(interpret('专注 121 分钟', data).type, undefined)
  assert.equal(interpret('随记 明天见', data).type, 'notes')
  assert.deepEqual(data, snapshot)
  data.tasks.push({ ...data.tasks[2], id: 'second' })
  assert.equal(interpret('完成 阅读', data, date).type, undefined)
})
test('timer records once, on the local completion day even after reload', () => {
  const d = fresh(date)
  const end = +new Date(2026, 11, 31, 23, 59)
  d.timer.until = end
  assert.equal(timeLeft(d.timer, end - 1000), 1000)
  assert.equal(finishTimer(d, end - 1000), false)
  assert.equal(finishTimer(d, end + 3600000), true)
  assert.equal(finishTimer(d, end + 3600001), false)
  assert.deepEqual(d.sessions, [{ date: day(new Date(end)), minutes: 25, until: end }])
  assert.equal(d.timer.remaining, 1500000)
})
test('task-linked focus exposes remaining progress and archives its task id', () => {
  const d = fresh(date)
  const taskId = d.tasks[0].id
  const start = +new Date(2026, 11, 31, 12, 0)
  d.timer = newTimer(25, taskId)
  d.timer.until = start + 90000
  assert.equal(timeLeft(d.timer, start + 30000), 60000)
  assert.equal(timeLeft(d.timer, start + 30000) / (d.timer.minutes * 60000), .04)
  assert.equal(finishTimer(d, start + 90000), true)
  assert.equal(d.sessions[0].taskId, taskId)
  assert.equal(d.timer.taskId, undefined)
})
test('backup validation refuses invalid IDs, dates, flags and timer fields', () => {
  assert.deepEqual(validate(JSON.parse(JSON.stringify(fresh(date)))).format, 'PIRTEN/1')
  for (const mutate of [
    d => { d.tasks[0].id = '"onclick="' }, d => { d.notes[1].id = d.tasks[0].id },
    d => { d.tasks[0].date = '2026-02-29' }, d => { d.settings.scene = 4 },
    d => { d.timer.remaining = -3 }, d => { d.tasks[0].important = 'no' },
    d => { d.timer.minutes = 121 }, d => { d.timer.taskId = 'bad id' },
    d => { d.sessions = [null] }, d => { d.sessions[0] = { date, minutes: 25, until: 0, taskId: 'bad id' } }
  ]) {
    const d = fresh(date)
    mutate(d)
    assert.throws(() => validate(d))
  }
})

test('新增同状态任务或不同类型收藏时，色段跟随可见记录，清空后恢复银色', () => {
  for (const view of ['tasks', 'library']) {
    const r = createRibbon(new OrthographicCamera(), {})
    const weights = r.advance(formFor(view), 0, true)
    const draw = rows => {
      r.setRows(rows, view, '', null, { date })
      r.update({ time: 0, dt: 0, reduce: true, width: 778, height: 698, focus: {}, intro: 1, weights })
      const colors = []
      for (const { slot, color } of r.order) colors[slot] = color.getHex()
      return colors
    }
    const empty = draw([])
    const rows = ['电路', '信号', '测量'].map((text, id) => ({ kind: view, date, text, id, type: ['论文', '网站', '视频'][id] }))
    const one = draw(rows.slice(0, 1)), three = draw(rows)
    assert.notDeepEqual(three, one, view)
    const hues = new Set()
    for (const i of rows.keys()) {
      const slot = slotAt(i, rows.length)
      const color = three[slot]
      const red = color >> 16, green = color >> 8 & 255, blue = color & 255
      assert.ok(view === 'tasks' ? green - blue > 24 : Math.abs(red - green) > 24, `${view}: ${slot}`)
      hues.add(Math.sign(red - green))
    }
    if (view === 'library') assert.equal(hues.size, 2, '收藏色段只有同一种色调')
    assert.deepEqual(draw(rows.slice(0, 1)), one)
    assert.deepEqual(draw([]), empty)
  }
})

test('task ring colours stay continuous across bends, status changes and the seam', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const weights = r.advance('mobius', 0, true)
  const tasks = [{ date }, { date, done: true }, { date: '2026-12-30' }]
  for (const rows of [[], tasks]) for (const night of [false, true]) {
    r.setRows(rows, 'tasks', '', null, { date })
    r.update({ time: 0, dt: 0, reduce: true, width: 778, height: 698, night, focus: {}, intro: 1, weights })
    const colors = []
    for (const { slot, color } of r.order) colors[slot] = color.clone().convertLinearToSRGB().toArray()
    for (let i = 0; i < fins; i++) {
      const prev = colors.at(i - 1)
      assert.ok(colors[i].every((c, j) => Math.abs(c - prev[j]) < .1), `abrupt colour at task fin ${i}`)
    }
  }
})

test('record status, reading state, category and monthly usage change the visible metal without changing slots', () => {
  const frame = (view, row, usage) => {
    const r = createRibbon(new OrthographicCamera(), {})
    r.setRows([row], view, '', null, { date, usage })
    r.update({ time: 0, dt: 0, reduce: true, width: 770, height: 700, night: false,
      focus: {}, intro: 1, weights: r.advance(formFor(view), 0, true) })
    const j = (view === 'expenses' ? 2 : 1) * 16
    return { span: Math.hypot(...r.poses.slice(j, j + 3)), positions: r.poses,
      tint: r.root.children[0].instanceColor.array }
  }
  const late = { date: '2026-12-30', kind: 'tasks' }
  const due = frame('tasks', { ...late, date })
  const overdue = frame('tasks', late), done = frame('tasks', { ...late, done: true })
  for (const task of [overdue, done]) {
    assert.deepEqual(task.positions, due.positions, 'task status changed the ring contour')
    assert.notDeepEqual(task.tint, due.tint)
  }
  assert.notDeepEqual(overdue.tint, done.tint)
  const resource = unread => frame('library', { type: '网站', unread })
  assert.ok(resource(true).span > resource(false).span)
  const bill = (accent, weight = 1, usage) => frame('expenses', { kind: 'expenses', accent, weight }, usage)
  const meal = bill(0xb68a67), train = bill(0x536573)
  assert.deepEqual(meal.positions, train.positions)
  assert.notDeepEqual(meal.tint, train.tint)
  assert.ok(meal.span > bill(0xb68a67, .25).span)
  const partial = bill(0xb68a67, 1, .5), full = bill(0xb68a67, 1, 1)
  assert.deepEqual(partial.positions, meal.positions)
  assert.notDeepEqual(partial.tint, meal.tint)
  assert.notDeepEqual(partial.tint, full.tint)
  assert.notDeepEqual(full.tint, bill(0xb68a67, 1, 1.01).tint)
})

test('archived minutes fill ten rotor blades per local hour and leave the timer scale alone', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const weights = r.advance('turbine', 0, true)
  const session = (hour, minutes) => ({ until: +new Date(2026, 11, 30, hour, 35), minutes })
  const draw = sessions => {
    r.setRows([], 'focus', 'week', null, { sessions })
    r.update({ time: 0, dt: 0, reduce: true, width: 770, height: 700, night: false,
      focus: { active: true, remaining: .4 }, intro: 1, weights })
    const spans = Array.from({ length: fins }, (_, i) => Math.hypot(...r.poses.slice(i * 16, i * 16 + 3)))
    return { spans, ticks: r.root.children[3].instanceColor.array.slice() }
  }
  const empty = draw([])
  const filled = frame => frame.spans.flatMap((v, i) => v > empty.spans[i] + .001 ? [i] : [])
  const day = draw([session(9, 20), session(9, 10), session(23, 60)])
  assert.deepEqual(filled(day), [...Array.from({ length: blades / 2 }, (_, i) => 9 * blades + i), ...Array.from({ length: blades }, (_, i) => 23 * blades + i)])
  assert.deepEqual(day.ticks, empty.ticks)
  assert.deepEqual(filled(draw([session(0, 60), session(10, 120)])), [...Array.from({ length: blades / 2 }, (_, i) => i), ...Array.from({ length: blades }, (_, i) => 10 * blades + i)])
  assert.deepEqual(draw([]), empty)
  const ticks = r.root.children[3].instanceMatrix.array
  for (let i = 0; i < fins; i++) {
    assert.equal(Math.hypot(ticks[i * 16], ticks[i * 16 + 1]) > .15, i % (fins / 12) === 0)
  }
  draw(Array.from({ length: 24 }, (_, hour) => session(hour, hour + 1)))
  for (let hour = 0; hour < 24; hour++) {
    for (const slot of [hour * blades, hour * blades + blades - 1]) {
      assert.deepEqual(r.hoverRotor(slot), { hour, minutes: hour + 1 })
    }
  }
})
