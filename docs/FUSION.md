# Rysta 的数字终端 / 01 研究与融合记录

## 基线

本记录针对本地 `_research/Rhine-Lab-Dashboard` 的 `585ddda` 和 `_research/YHMX` 的 `bf35653`，不推断上游其他版本。YHMX 运行证据来自交接简报；本轮只补查其代码结构，没有重跑既有导航和展台探针。Rhine 本轮在独立无头 Edge 上打开 `web/index.html`，没有启用原生后台或操作真实存档。

## 业务地景与独立环片

- 地景来源：[YHMX / Field Terminal](https://github.com/Yhmx6/YHMX/tree/bf356537acc4a16eaa1f3c57a5946316db4f0755)，Copyright (c) 2026 YHMX。上游 `NOTICE.txt` 将 JavaScript、着色器和程序化几何列入 MIT。`src/vendor/yhmx/` 保留 `kinetics.js`、`natural.js` 和 `architecture/` 中实体沙盘用到的模块；仅 `strata.js` 裁掉未用的全景入口。`public/licenses/YHMX-MIT.txt` 随 Vite 复制到 `dist/licenses/`。
- `src/engine/field.js` 在本应用的 Three.js 场景中组合五层剖面、站点机构和机位锚点。使用 `observatory`、`coast`、`array` 的实时动画，分别保留列车与升降机、桥上列车与水面反射、跟踪天线与驱动。YHMX 的三站是虚构地景，并非《终末地》游戏资产。未采用预渲染图、海报、音频、字体或上游站点 UI。
- Rhine 的日常页、`web/rhine-tokens.css`、`web/rhine-motif.js` 用于研究横向环带、信号色、固定环片身份和抽出动作；YHMX 的 `src/base.css` 和美术库色板用于对照三站配色。`src/engine/ribbon.js` 为独立的 Three.js 实现，不包含 Rhine 源码或贴图。144 片可组成任务环带、专注叶轮、48 组双螺旋和横档，或 6 列、24 排档案。超过 144 条时直接点模型会抽取代表记录，列表和卡片翻页仍能访问全部结果。

## 视觉与动效分工

整体风格以 Rhine 为准。对照 `web/rhine-tokens.css`、`web/rhine-daily.css` 的中性纸面、无衬线标题、等宽数据和反色联动，中央留给金属模型。导航分色沿用终端现有方案。

[Funkierry / the-masses-travels 7ea40ae](https://github.com/Funkierry/the-masses-travels/tree/7ea40aea1ff28f84c20d58eae5f30497b093517d) 只参考局部元素与 UI 动效：裁切角、刻度、半调、分层划入、构造线和长按测绘。不采用钴蓝主色、建筑长卷、印章和海报式排版。`F.` 使用自身 144 个逻辑片位，不是列表序号。未移植上游代码；按上游 `THIRD_PARTY_NOTICES.txt`，不打包或请求 `public/assets/game/` 的游戏贴图和音频。

## 源码与交互对照

| 关注点 | Rhine Terminal | YHMX | Rysta 的决定 |
| --- | --- | --- | --- |
| 宿主 | `src/RhineTerminal.cs` 将 C# 宿主和 WebView2 页面连接；`web/app.js` 的 `boot` 区分桌面接口与浏览器存储。 | `src/runtime.js` 读取站点配置、浏览器偏好和动效状态；静态站不要求原生进程。 | 静态客户端，Vite 构建，功能不依赖桌面桥。单独保留可选模型接口。 |
| 导航 | `web/rhine-pages.js` 按形态同步页面可见性；`rhine-rotate.js` 与 `rhine-access.js` 分别处理环心和时钟长按。 | 交接已验证导航盘、信息转盘、剖面、栏目和 hash 的联动。 | 顶部导航、可深链接侧栏、三维拆层热点走同一条 hash 路由。核心动作有可见入口，不要求发现长按。 |
| 视觉 | `web/rhine-motif.js` 为 240 片建立固定身份，按不同阵列插值；`rhine-orbit.js` 投影标注并做悬停联动。 | `src/architecture/diorama.js` 组合地形、站点和底座，用深度边缘等后处理组织剖面。 | 首页是纯 UI 每日工作台；进入业务页后按需加载地景与独立环片，两个模型不会叠画。 |
| 渲染 | 原生 WebGL2 + DOM/SVG，过场与访问手势分离。 | `src/engines.js` 汇出地形、展台和记录器；`src/renderer.js` 计算部件包围盒，允许工作线程独立绘制。 | 一个主线程 Three.js 正交镜头，静态件按几何体实例化；只保留当前场景，切站释放旧几何和材质。未引入 Worker 或全屏后处理。 |
| 日常与时长 | 打卡状态、游戏进程托管、手动撤销、历史档案分工；每日刷新基于游戏规则。 | 展台部件、海报和影像围绕当前站点切换；本机随记独立保存。 | 任务按本地日期分组；未完成不会被换日删除。计时归档跟随完成时间。不同站点只换场景，不分裂存档。 |
| 数据 | `web/app.js` 的 `enqueueSave` 按修订排队；`src/RhineTerminal.Storage.cs` 校验快照。 | `src/journal/records.js` 分离本地、公开和备份字段，校验日期与类型。 | `src/data.js` 校验版本、类型、ID、金额和日期；`src/main.js` 先写入再更新视图。导入先校验且需确认；存档异常进入只读。 |
| 助手 | `src/RhineTerminal.Assistant.cs` 区分回环请求和托管服务；`web/app.js` 浏览器分支明确禁用桌面助手。 | `src/runtime.js` 管理本地偏好和动态效果，随记可留在本机。 | `interpret` 只返回建议或待确认动作；`src/models.js` 可选只读模型调用，不向模型暴露命令执行器。 |

## 实测依据

- Rhine：1600 × 900、减少动效、临时 Edge 配置。日常统计从 0 到 1，重载保持 1。按住 `#rhine-rotate-hit` 约 1.15 秒后，`mobius/ui-daily` 变为 `dna/ui-ledger`；按住 `#time-access` 约 1.96 秒后变为 `turbine/ui-timed`。浏览器内助手开关禁用。该结果不代替 Windows 宿主、托盘、Watcher、自动更新或 Steam 集成验证。
- YHMX：按交接，已观察到启动、Worker、鼠标视差、`N/T/V`、栏目与 hash、`C` 拆件、数字键检视及海报暂停和拆版。简报在日志加载处截断，没有把原站的持久化或完整 UI 套件算作本轮通过。
- 新终端：`tests/browser.mjs` 记录 1440 × 900、390 × 844 截图，另测 320、375、430、768、920、1024、1280、1920 宽度下的布局。对比画布裁剪区域的颜色分布、边界、连续帧和拖动前后像素；另测确认写入、刷新、恢复、无效备份和模拟问答。
- 本机向量模型：独立临时 Ollama、本地模式、`nomic-embed-text:latest`。最初 `OLLAMA_KEEP_ALIVE=0` 下等待 60 秒超时；改为 `1m` 后 `/api/embed` 返回 200，耗时 8.67 秒，英文电路检索首条为傅里叶与模拟电路样例。没有据此断言中文召回率。未测试真实生成式回答。

## 边界

- 两份参考检出目录不进入产物。Rhine 的 `LICENSE` 为 GPL v3 文本；YHMX 的 `NOTICE.txt` 区分 MIT 软件、CC BY-NC 4.0 视觉和独立正文。本次仅复用上文列明的 MIT 软件。对外发布时仍需保留实际依赖各自的许可。
- 本机浏览器版没有系统托盘、后台进程监控、跨设备同步、游戏专属卡池、原站海报印刷或影像暗房。WebGL 2 不可用时仍可操作各业务模块。窄屏用底部导航，未验证实体手机性能。
- 单份 localStorage 适于小规模个人数据。标签页通过 `storage` 事件和写前快照比较降低覆盖风险，不提供跨窗口原子事务。没有加密或云端恢复；长期大容量随记应迁入 IndexedDB，迁移前先保留可验证备份。
