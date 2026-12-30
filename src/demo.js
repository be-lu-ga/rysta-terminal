import { day, fresh, id, knowledgeLink } from './data.js'

export function demoData(date, reduce) {
  const data = fresh(date, reduce)
  const ago = days => {
    const d = new Date(`${date}T12:00:00`)
    d.setDate(d.getDate() - days)
    return day(d)
  }

  const task = (text, done, important = false, days = 0) =>
    ({ id: id(), text, date: ago(days), done, important })
  const adc = task('记录 ADC 采样曲线', false, true)
  adc.source = knowledgeLink('https://rysta.pages.dev/knowledge/topics/signal-impedance-sampling#分阶段学习路径')
  const serial = task('跑通串口回传', true)
  const wiring = task('核对开发板原理图', true, false, 1)
  data.tasks.unshift(adc, serial)
  data.tasks.push(task('整理实验台和跳线', true), { ...task('复盘今天的测量误差', false), review: true },
    wiring, task('预约下周实验室', false, false, -1))

  const session = (days, time, minutes, linked) => {
    const date = ago(days)
    return { date, until: +new Date(`${date}T${time}:00`), minutes, taskId: linked.id }
  }
  data.sessions = [
    session(0, '14:35', 35, adc), session(0, '09:55', 25, serial),
    session(1, '20:20', 20, wiring), session(1, '16:15', 45, wiring),
    session(2, '19:30', 30, serial), session(3, '10:25', 25, adc)
  ]

  // Keep the whole ledger visible even on the first day of a month.
  const elapsed = Number(date.slice(-2)) - 1
  const bill = (days, category, text, cents) =>
    ({ id: id(), date: ago(Math.min(days, elapsed)), category, text, cents })
  data.expenses = [
    bill(0, '餐饮', '食堂午餐', 1650), bill(0, '交通', '地铁往返', 400),
    bill(1, '学习', '面包板与电阻包', 3680), bill(1, '餐饮', '冰美式', 800),
    bill(2, '其他', '自助洗衣', 1200), bill(3, '学习', '电路习题集', 5800),
    bill(4, '购物', '零件收纳盒', 2250), bill(5, '娱乐', '羽毛球场地', 1900),
    bill(6, '购物', '桌面台灯', 4800), bill(7, '餐饮', '图书馆晚餐', 1200)
  ]

  const note = (days, text) => ({ id: id(), date: ago(days), text })
  data.notes.unshift(
    note(0, 'ADC 采样手记\n电位器停在中点，连续记录 100 个样本。保留原始值，再叠一条 8 点滑动平均曲线，对照波动和延迟。'),
    note(0, '串口调试记录\n把时间戳、原始读数和滤波值排成三列，下一次直接导入表格。'))
  data.notes[0].source = adc.source
  data.notes.push(
    note(1, '原理图核对清单\n先记下开发板版本，再标出按键、指示灯和串口引脚。'),
    note(2, '错题本 · 节点电压法\n先标参考节点和电流方向，列完方程再代入数值。'),
    note(3, '实验台整理\n跳线按长度收好。常用电阻单独放一格，盒盖内侧贴色环表。'),
    note(5, '周末散步路线\n从图书馆出发，沿操场走两圈，再去食堂。'))
  return data
}
