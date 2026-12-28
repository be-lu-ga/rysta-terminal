import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera } from 'three'
import { frameStation, frameRibbon } from '../src/engine/camera.js'
import { createFold, createRibbon, FOLD_DURATION, formFor, recordAt, slotAt } from '../src/engine/ribbon.js'
import { createDrive, createSignals } from '../src/engine/motion.js'
import { demoData } from '../src/demo.js'
import { cardRows, cents, classifyCapture, day, finishTimer, fresh, interpret, newTimer, pending, periodRange, periodRows, reviewSummary, shiftPeriod, sum, timeLeft, todayTasks, validate } from '../src/data.js'

const date = '2026-12-31'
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

for (const view of ['expenses', 'notes']) {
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
      for (let i = 0; i < 144; i++) {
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
    if (view === 'notes') assert.ok(peak > .1, 'missing archive lift')
    assert.deepEqual(moving.poses, steady.poses)
  })
}

test('archive leaves daylight between consecutive sheets even with records', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  r.setRows([{ kind: 'notes', id: 'a' }], 'notes', '')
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

test('period travel is continuous across ring crossings and rotor sectors', () => {
  for (const view of ['tasks', 'focus']) {
    const signals = createSignals(144)
    signals.sync([], view, 'week', recordAt, { unit: 'week', direction: 1 })
    for (let frame = 0; frame < 45; frame++) {
      const angles = Array.from({ length: 144 }, (_, i) => signals.advance(i, 1 / 60, false, false, false).turn)
      angles.forEach((angle, i) => {
        assert.ok(Math.abs(angle - angles.at(i - 1)) < .27, `${view} breaks before slot ${i}`)
      })
    }
  }
})

for (const [view, near, far] of [
  ['tasks', [0, 72], [36, 108]], ['focus', [0, 48, 96], [24, 72, 120]],
  ['expenses', [141, 142, 143], [0, 1, 2]], ['notes', [0, 1, 5], [138, 142, 143]]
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
  const signals = createSignals(144)
  for (let i = 0; i < 20; i++) {
    signals.sync([], 'tasks', i, recordAt, { unit: 'month', direction: 1 })
    const { turn } = signals.advance(0, .05, false, false, false)
    assert.ok(Math.abs(turn) <= 1, `amplified turn: ${turn}`)
  }
})

test('each ledger reflection and archive lift passes once, then stays at rest', () => {
  for (const view of ['expenses', 'notes']) {
    const signals = createSignals(144)
    signals.sync([], view, 'month', recordAt, { unit: 'month', direction: 1 })
    const last = new Float32Array(144)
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
  for (let size = 1; size <= 144; size++) {
    const row = i => recordAt(i, size, 'expenses')
    if (size <= 48) {
      for (let i = 0; i < 144; i += 3) {
        assert.equal(row(i), row(i + 1))
        assert.equal(row(i), row(i + 2))
      }
    }
    for (let i = 0; i < size; i++) assert.equal(row(slotAt(i, size)), i)
  }
})
test('a category change at the same price sends a wave along the entire rung', () => {
  const signals = createSignals(144)
  const bill = { kind: 'expenses', id: 'lunch', weight: 1, cents: 100, accent: 0xff7b00 }
  const sync = () => signals.sync([bill], 'expenses', '2026-12', recordAt)
  sync()
  bill.accent = 0xb9e432
  sync()
  const pulses = [0, 1, 2].map(i => signals.advance(i, .2, false, false, false).pulse)
  assert.ok(pulses[0] > 0 && pulses.every(p => p === pulses[0]))
})
test('extraction shows a lifted sheet in screen space, then docks six actual fins to its edges', () => {
  for (const view of ['tasks', 'expenses', 'notes']) {
    const camera = new OrthographicCamera(-5.5, 5.5, 5, -5)
    const label = { style: {}, offsetWidth: 380, offsetHeight: 232 }
    const ribbon = createRibbon(camera, label)
    ribbon.setRows([{ kind: view, id: 'a' }], view, '')
    const weights = ribbon.advance(formFor(view), 0, true)
    const frame = dt => ribbon.update({ time: 0, dt, reduce: false, width: 770, height: 700,
      night: false, focus: {}, intro: 1, weights })
    frame(0)
    ribbon.select(0, 72)
    const m = ribbon.poses
    const j = 72 * 16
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
test('card extraction clears neighbors before unfolding, reverses and hands off one plate at a time', () => {
  for (const view of ['tasks', 'expenses', 'notes']) {
    const camera = new OrthographicCamera(-5.5, 5.5, 5, -5)
    const label = { style: {}, offsetWidth: 380, offsetHeight: 232 }
    const ribbon = createRibbon(camera, label)
    ribbon.setRows([{ kind: view, id: 'a' }, { kind: view, id: 'b' }], view, '')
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
    assert.ok(gap(start, early, view === 'notes' ? 32 : 27) > .12, `no clearance: ${view}`)
    assert.ok(sheetWidth(early, 26) < 1.55, `premature unfolding: ${view}`)
    assert.equal(Number(label.style.opacity), 0)
    const opened = draw(30)
    assert.equal(Number(label.style.opacity), 1)
    assert.ok(xSize(opened, 26) > 5)
    ribbon.select(1, 104)
    for (let i = 0; i < 55; i++) {
      const m = draw(1)
      assert.ok(Math.min(sheetWidth(m, 26), sheetWidth(m, 104)) < 1.55, `two open plates: ${view}`)
    }
    assert.ok(xSize(ribbon.poses, 104) > 5)
    ribbon.select(-1)
    const returning = draw(5)
    ribbon.select(1, 104)
    assert.ok(gap(draw(1), returning, 104) < 1, `jump on reversal: ${view}`)
    ribbon.select(-1)
    assert.deepEqual(draw(1, true), start)
    ribbon.select(0, 26)
    assert.equal(xSize(draw(1, true), 26), xSize(opened, 26))
  }
})
test('a card clears the viewport edges and keeps turning in the same direction', () => {
  for (const [view, slot] of [['expenses', 0], ['tasks', 103], ['notes', 143]]) {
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
test('fins travel before resizing and a route change preserves the actual pose', () => {
  const ribbon = createRibbon(new OrthographicCamera(), {})
  function draw(view, dt, reduce = false) {
    const weights = ribbon.advance(formFor(view), dt, reduce)
    ribbon.update({ time: 0, dt, reduce, width: 770, height: 700, night: false, focus: {}, intro: 1, weights })
    const sorted = ribbon.root.children[0].instanceMatrix.array
    for (let i = 30; i < sorted.length; i += 16) assert.ok(sorted[i] >= sorted[i - 16])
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
  ribbon.setRows([{ kind: 'notes', id: 'n' }], 'notes', '')
  const interrupted = draw('notes', 0)
  assert.ok(interrupted.every((v, i) => Math.abs(v - flying[i]) < .00001), 'jump on retarget')
  assert.ok(length(draw('notes', 0, true)) > 1)
})
test('moving targets do not flip fins in mid-air', () => {
  const ribbon = createRibbon(new OrthographicCamera(), {})
  const plates = ribbon.poses
  const previous = plates.slice()
  let time = 0
  for (const view of ['notes', 'focus', 'tasks', 'expenses', 'notes']) {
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
  const signals = createSignals(144)
  const task = { kind: 'tasks', id: 'task', done: false }
  const sync = () => signals.sync([task], 'tasks', 0, recordAt)
  sync()
  assert.equal(signals.advance(0, .3, false, false, false).level, 0)
  task.done = true
  sync()
  const start = signals.advance(0, .16, false, true, false)
  assert.ok(start.level > 0 && start.pulse > 0 && start.hot > 0)
  assert.equal(signals.advance(143, .16, false, false, false).level, 0)
  sync()
  assert.ok(signals.advance(0, .1, false, true, false).pulse > start.pulse)
  assert.equal(signals.advance(143, 0, true, false, true).lift, 1)
  signals.sync([{ kind: 'expenses', id: 'bill', weight: .25 }], 'expenses', '2026-12', recordAt)
  assert.equal(signals.advance(0, 0, true, false, false).level, .5)
  signals.sync([], 'notes', 'empty', recordAt)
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
  for (let n = 1; n <= 144; n++) {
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
test('task fins match the list filters and ignore the archive search', () => {
  const d = fresh(date)
  d.tasks.push({ ...d.tasks[0], id: 'past', date: '2026-12-29' })
  const tasks = (task, unit = 'all') => cardRows(d, 'tasks', { task, search: 'unrelated' }, periodRange(unit, date))
  assert.deepEqual([tasks(0, 'day'), tasks(1), tasks(0), tasks(2)].map(rows => rows.length), [4, 4, 5, 1])
  assert.equal(tasks(1).at(-1).id, 'past')
  assert.equal(tasks(2)[0].detail, '已完成')
})
test('only home uses the station camera; all fin shapes have independent framing', () => {
  assert.deepEqual(['home', 'tasks', 'focus', 'expenses', 'notes'].map(formFor),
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
test('looking across a model changes depth, keeps labels registered, and returns to rest', () => {
  for (const view of ['tasks', 'expenses', 'notes']) {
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
  for (const view of ['tasks', 'expenses', 'notes']) {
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
  for (const view of ['tasks', 'expenses', 'notes']) {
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

test('record status, length, category and monthly usage change the visible metal without changing slots', () => {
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
  assert.ok(frame('tasks', late).span > due.span)
  assert.ok(frame('tasks', { ...late, done: true }).span < due.span)
  const note = text => frame('notes', { kind: 'notes', text })
  assert.ok(note('实验记录'.repeat(200)).span > note('短文').span)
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

test('archived minutes fill six rotor blades per local hour and leave the timer scale alone', () => {
  const r = createRibbon(new OrthographicCamera(), {})
  const weights = r.advance('turbine', 0, true)
  const session = (hour, minutes) => ({ until: +new Date(2026, 11, 30, hour, 35), minutes })
  const draw = sessions => {
    r.setRows([], 'focus', 'week', null, { sessions })
    r.update({ time: 0, dt: 0, reduce: true, width: 770, height: 700, night: false,
      focus: { active: true, remaining: .4 }, intro: 1, weights })
    const spans = Array.from({ length: 144 }, (_, i) => Math.hypot(...r.poses.slice(i * 16, i * 16 + 3)))
    return { spans, ticks: r.root.children[3].instanceColor.array.slice() }
  }
  const empty = draw([])
  const filled = frame => frame.spans.flatMap((v, i) => v > empty.spans[i] + .001 ? [i] : [])
  const day = draw([session(9, 20), session(9, 10), session(23, 60)])
  assert.deepEqual(filled(day), [54, 55, 56, 138, 139, 140, 141, 142, 143])
  assert.deepEqual(day.ticks, empty.ticks)
  assert.deepEqual(filled(draw([session(0, 60), session(10, 120)])), [0, 1, 2, 60, 61, 62, 63, 64, 65])
  assert.deepEqual(draw([]), empty)
})
