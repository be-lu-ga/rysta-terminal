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
  data.notes.forEach((row, index) => { row.id = `demo-note-${index}` })
  const resource = (days, type, text, url, tags, unread) => ({ id: id(), date: ago(days), type, text, url, tags, unread })
  data.resources = [
    resource(0, '视频', '傅里叶变换 · 从波形到频谱', 'https://www.3blue1brown.com/lessons/fourier-transforms/', ['信号处理', '3Blue1Brown'], true),
    resource(0, '工具', 'CircuitLab · 电路绘制与仿真', 'https://www.circuitlab.com/editor/', ['电路', '仿真'], false),
    resource(0, '网站', 'STM32F103C8 · 芯片手册与开发资料', 'https://www.st.com/en/microcontrollers-microprocessors/stm32f103c8.html', ['STM32', '嵌入式'], true),
    resource(0, '视频', '信号与系统 · MIT 公开课', 'https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/video_galleries/video-lectures/', ['信号处理', '公开课'], true),
    resource(1, '工具', 'Wokwi · 单片机在线仿真', 'https://wokwi.com/', ['嵌入式', '仿真'], false),
    resource(1, '论文', 'Attention Is All You Need', 'https://arxiv.org/abs/1706.03762', ['深度学习', 'Transformer'], true),
    resource(2, '视频', '线性代数的本质 · 向量', 'https://www.3blue1brown.com/lessons/vectors/', ['线性代数', '3Blue1Brown'], false),
    resource(3, '工具', 'GeoGebra · 三维绘图', 'https://www.geogebra.org/3d', ['线性代数', '可视化'], false),
    resource(4, '网站', 'MDN · JavaScript 开发文档', 'https://developer.mozilla.org/zh-CN/docs/Web/JavaScript', ['前端', 'JavaScript'], false),
    resource(5, '论文', 'Deep Residual Learning for Image Recognition', 'https://arxiv.org/abs/1512.03385', ['深度学习', '计算机视觉'], true),
    resource(6, '网站', 'KiCad · 原理图与 PCB 设计手册', 'https://docs.kicad.org/', ['电路', 'PCB'], true),
    resource(6, '视频', '微积分的本质 · 从圆的面积说起', 'https://www.3blue1brown.com/lessons/essence-of-calculus/', ['微积分', '3Blue1Brown'], false),
    resource(7, '论文', 'Adam: A Method for Stochastic Optimization', 'https://arxiv.org/abs/1412.6980', ['深度学习', '优化'], false),
    resource(8, '工具', 'Desmos · 函数图像与参数滑块', 'https://www.desmos.com/calculator', ['微积分', '可视化'], false),
    resource(9, '论文', 'Vision Transformer · 图像分块与识别', 'https://arxiv.org/abs/2010.11929', ['计算机视觉', 'Transformer'], true),
    resource(10, '网站', 'Arduino · 开发板与编程参考', 'https://docs.arduino.cc/', ['嵌入式', 'Arduino'], true)
  ]
  return data
}
