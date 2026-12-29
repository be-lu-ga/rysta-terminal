# Rysta 的数字终端 V0.2 · Project Observatory 交接

## 2026-12-29 v0.2.1 稳定性版本（已发布）

### 1. 当前总目标与验收标准
用户要求「开始 v0.2.1」：统一品牌、保护存档、接入自动发布、改善手机输入和待机性能、稳定随记回归；本机验收以构建、生产界面测试、冲突与恢复测试及压力采样通过为准，真机及线上另验。

### 2. 已完成改动清单
- 用户已确认品牌首字母是 R。英文依次为 R、y、s、t、a，接一个空格和「的数字终端」。`index.html`、`src/models.js`、`src/ui.js`、`README.md`、`HANDOFF.md`、`docs/DEPLOY.md`、`docs/EXPERIENCE.md`、`docs/FUSION.md`、`docs/OBSERVATORY.md`、`docs/Rysta网站部署_成果总结_20261229.md`、`tests/github.test.js` 统一名称和相关示例。`src/main.js` 的 `backup` 沿用 `Rysta-YYYY-MM-DD.json`，包名 `rysta-digital-terminal`，版本 0.2.1。
- `src/storage.js` 的 `writeIndexed/loadSnapshot/writeLocal` 在同一读写事务比对版本并提交，兼容存储用原文比较和可用的 Web Locks，处理初始化、迁移失败、只读及重试。`src/main.js` 的 `load/syncStorage/change/tick` 接入保护、冲突刷新及待机停写。`index.html` 和 `src/style.css` 调整软键盘视口与移动输入字号。
- `tests/storage.mjs`、`tests/journey.mjs`、`tests/gestures.mjs`、`tests/assistant.mjs`、`tests/browser.mjs` 检查并发、恢复、计时、随记、触摸、名称及导出。新增 `tests/preview.mjs`、`tests/soak.mjs` 和 `.github/workflows/release.yml`，脚本 `npm run verify`、`npm run test:soak`，部署步骤见 `docs/DEPLOY.md` 第 6 节。

### 3. 已运行验证与真实结果
- 改前复现其他窗口先保存的记录被覆盖、降级连续保存报「存档已更新，请核对后重试。」、`mobile editor text is smaller than 16px`、`idle timer rewrote 12 attributes`；迁移中断一度错入「只读模式」。最终 `npm run verify` 退出 0，73 项单测、1690 模块构建、工作台和 13 组浏览器检查通过，`git diff --check` 仅换行告警。独立 `storageChecks`、`journey` 各连续通过 3 次，后增的迁移中断、导出原文内容比对及重试也通过。`npm ci --dry-run --ignore-scripts --no-audit --no-fund --offline` 通过。
- `npm run test:soak` 136 秒 144 次切换，任务首尾 33.3 FPS，回收后堆 6.09/6.46/6.50/6.61 MiB，无活动画布上下文丢失。1440/390/320 三档品牌、设置、窄屏保存命中通过，截图 `.work/v021-*-home.png` 和 `.work/v021-*-editor.png`。Wrangler 4.171.1 本地 Functions 编译成功，工作流 YAML 解析通过，版本判断放行 v0.2.1、拒绝 v0.2.0 和 v0.2.1-preview。
- 2026-12-29 续查：4317 仅监听 `127.0.0.1`，演示页 HTTP 200，版本 `V.0.2.1`。独立 Edge 触屏模拟在 320×280、390×350、844×185、667×170 的缩小视口下编辑百行随记，使用 34/21 px 底部安全区；保存按钮可滚动到安全区上方并点按，正文按现有首尾去空白规则回读一致，编辑时聚焦正文，保存后返回原记录，无横向溢出、页面异常或本地存储写入。未检测到可测试的实体手机；模拟不替代真实软键盘及读屏。
- 同日通过 `gh api` 只读核对：远端 `master` 为 `3d3dc37`，仅有 `v0.2.0` 标签。Actions 已启用，远端工作流、环境、标签规则集均为 0；`production` 尚不存在，环境密钥查询 HTTP 404，仓库级也未发现第 6 节的两个 Cloudflare 密钥名。当时尚未验证远端作业、真实显存峰值或线上 v0.2.1，也尚未提交、打标签、推送或部署；后续发布结果见下一段。
- 发布结果（2026-12-29 后续）：v0.2.1 已发布，标签指向 `280ed09`（功能/发布提交 `89a4957`，其后为测试稳健性提交 `475767a`、`20b3acb`、`280ed09`）。`master` Actions 运行 `52436835072`（6 分 44 秒）与 `v0.2.1` 标签 Actions 运行 `52437793131`（5 分 11 秒）的 verify 均通过。`production` 仍缺 `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN`，标签流水线的 deploy 步骤按守卫跳过；已用本机 `wrangler@4.171.1` 手动部署同一构建到 <https://rysta-terminal.pages.dev>（部署 `511687c5`），Edge 复核 2026 年 167 次贡献、26 个活跃日、热力图 26/365 有色格，2025 年为 0，无控制台错误、无横向溢出。

### 4. 发布后剩余事项
1. 线上地址为 <https://rysta-terminal.pages.dev/>，仓库为 <https://github.com/be-lu-ga/rysta-terminal>；`master` 跟踪 `origin/master`，发布标签 `v0.2.1` 指向 `280ed09`。
2. 在 GitHub 仓库的 `production` 环境填入 `CLOUDFLARE_ACCOUNT_ID` 与 `CLOUDFLARE_API_TOKEN` 后，推送与 `package.json` 一致的版本标签即可由流水线自动部署；两项密钥由用户在 GitHub 填写，不索要原文。配置前继续按 `docs/DEPLOY.md` 第 5 节手动部署。
3. 仍需在实体 Android/iOS 设备上补做软键盘、安全区与读屏检查；本次已通过桌面/移动视口的浏览器冒烟与线上热力图复核，未检测到可测试的实体手机。

### 5. 关键约束与已排雷结论
不要改线上项目标识、域名、GitHub 地址、旧存储键或 `PIRTEN/1` 备份格式。保持演示隔离，不用个人存档做测试，禁止未经同意开放局域网；保留 `AGENTS.md` 和只读参考目录。以下为历史。

## 2026-12-29 成长档案 ⑤ 年度成长洞察（功能验收通过，全站回归已通过）

### 1. 当前总目标与验收标准
用户已明确授权「开始」⑤。在本地年度热力图下自动展示最活跃月份、单日专注高峰、消费趋势和最长连续活跃区间，点选定位月报或日时间轴；正确处理并列、闰日、部分月份与空数据，保持演示隔离和 GitHub 独立。

### 2. 已完成改动清单
- `src/growth.js` 的 `recordHigh/summarize` 按日期顺序保留最早并列纪录和并列数，复用日活动和专注分钟汇总，计算所选年份最近两个已结束月份的支出差额。`src/growth-view.js` 的 `yearInsights/difference/paint` 及点击处理接入指标、选择和目标标题焦点。`src/style.css` 新增 `.year-insights/.insight-list` 四列与双列布局、长金额适配。
- `tests/journey.mjs` 在暂停和恢复后等待计时按钮完成状态切换，再读取存档，消除异步 IndexedDB 写入竞态。
- `tests/growth.test.js` 新增两组年度洞察统计用例。`tests/growth.mjs` 的 `checkInsights/checkMonthly/growthFallback` 补四种跳转、键盘焦点、触控、切年、空数据、大额和 GitHub 隔离检查。已同步 `README.md`、`docs/OBSERVATORY.md`。未改计时、存储、三维模型或个人数据。

### 3. 已运行验证与真实结果
- 改前新用例 `Cannot read properties of undefined (reading 'busiest')`、`0 !== 4`；中途复现 `insight amount wrapped at 1140px`。最终 `npm test` 70/70、`npm run build` 1690 模块通过。开发版 `growthChecks/growthFallback` 通过；9 档 320 至 1440px 演示及大额未见断行或溢出。隔离 Edge 在 1440、390、320 明暗各测四个入口，24 次标题焦点可见，画布像素非空，无个人存储写入。`git diff --check -- README.md src/style.css` 仅换行提示。未验真机和人工视觉签收，未提交或部署。
- 4318 生产预览 `tests/browser.mjs` 全套通过：工作台、周期、近景、编辑、计时、存储、成长页等 14 组均通过；`journey` 的暂停/恢复计时断言已稳定为 `65000`，暂停后 `until` 为 0。4318 已关。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。⑤ 已完成，无待续功能。演示 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`，热力图下方；整页 `.work/growth-insights-{1440,390,320}-{light,dark}.png`，局部同名前缀 `-detail.png`。
2. 若用户提出新需求，先按当前工作树和本节验证结果继续；计时回归已修复，无需重复修改。

### 5. 关键约束与已排雷结论
本节覆盖旧「⑤ 未授权」。不把未完成任务计作活动，不将本月与已结束整月相比较，两个比较月都没记支出则不显示变化。并列按自然日取最早，连续区间定位首日。`?demo=1` 不会读写个人存档，计时读库验证必须用临时上下文的普通页面。保留原有未提交工作、只读参考库及 `AGENTS.md`。下方为历史。

## 2026-12-29 成长档案 ③ 年度活动热力图、④ 右侧月报（已完成本地验收）

### 1. 当前总目标与验收标准
按授权先精修年度活动热力图，再完善右侧月报；日期预览与山脊双向联动但不改变选择，报告保留金额、环比与业务跳转，兼容明暗、窄屏、触控、键盘、减少动态及无 WebGL。

### 2. 已完成改动清单
- `src/growth.js` 的 `summarize/annualReport/growthShowcaseReport` 生成每月逐日序列，区分已知零、未来和缺失贡献；全年演示没有上年对照，个人记录仍跨年比较。
- `src/growth-view.js` 的 `daySummary/previewDay/restoreDay/previewMonth/selectMonth/centerDay/paint/plot` 增加逐日摘要、选中与预览月强调、对数分级、覆盖范围末端遮罩和无数据读数。`monthTrend/monthReport/historyRows` 增加逐日小图、任务分段条、专注前三名及占比、带类型图标和日期的时间轴。`src/style.css` 同步热力图间距、月份刻度、逐列显现、触控尺寸、金额列与时间轴。
- `tests/growth.mjs` 的 `checkHeat/checkMonthly/growthChecks/growthFallback` 与 `tests/growth.test.js` 新增联动、居中、退场、闰日、跨年、缺失贡献、空月、无任务和大额等检查。`tests/assistant.mjs` 仅补等待写入失败提示或成功关闭弹窗，保留原始数据断言，未改助手与存储业务。同步 `README.md`、`docs/OBSERVATORY.md`。本地 `.work/growth-detail.mjs` 采集截图，`.work/growth-showcase-check.mjs` 使用 `growth-linked-*` 新前缀。

### 3. 已运行验证与真实结果
- 初测悬停七月仍为 `12 月 · 45 次`，触屏格宽 15px；改后 20px，演示五档日期 112/129/59/44/21。另复现 901px 点 07-20 自动居中后误预览 08-10、320/901px 九位数金额断行、缺失月份有零值点，均修正。模拟快照至 2 月，后十个月点位像素均为背景色。
- `npm test` 68/68；`npm run build` 1690 模块成功。4318 Vite `preview()` 运行 `tests/browser.mjs`，前两次分别在 `assistantChecks` 备份恢复读到旧随记、`smartCaptureChecks` 的 `notes.some(...)` 失败，补等待后单跑两项通过。第三次 `tests/journey.mjs:141` 报 `1500000 !== 65000`，未改计时或该用例。最后同一生产构建完整复跑工作台和其余 13 组全部通过，预览已关闭。该计时测试有间歇性风险。
- `node .work/growth-detail.mjs` 在生产预览采集 1440/390/320 两主题整页及日期状态，无检测到的横向溢出，星期偏差 0px。`node .work/growth-showcase-check.mjs` 三档 36 次山脊点选、180 组标注、像素、上下文丢失与恢复、演示隔离通过；`node .work/year-check.mjs` 明暗、局部提亮、停绘、24 次释放通过。`git diff --check -- src/style.css README.md` 只有换行提示。未验实体手机、真实读屏、人工视觉签收或 GitHub 实时服务；未提交或部署。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。③④ 已完成，无待续实现，等用户新反馈。体验 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`；截图 `.work/growth-detail-{1440,390,320}-{light,dark}.png`，同名前缀 `-day.png` 为七月预览或选日。
2. 若用户要求排查计时回归，先复现 `tests/journey.mjs:141` 点击暂停后立刻读取 IndexedDB 的时序，确认 UI 与事务完成先后；不要放宽 65000 的断言。

### 5. 关键约束与已排雷结论
⑤ 年度成长洞察未授权。日历按日期对应月份而非对齐周列和山脊像素；自动居中会产生 `pointerover`，故仅用 `pointermove` 与键盘焦点预览。保留现有山脊几何、四业务模型、演示隔离、用户存档、只读参考库、AGENTS.md 和全部原工作树修改。下方为历史。

## 2026-12-28 成长档案 ③ 年度活动热力图、④ 右侧月报（历史授权）

### 1. 当前总目标与验收标准
用户在推荐「先精修③，再重构④」后明确回复「开始吧」。按顺序完成这两项，无需再次询问是否开始。③ 优化下方年度活动热力图的方格间距、色阶、月份刻度，选中月份时适度淡化其他月份；与上方山脊联动，悬停日期显示当天活动摘要，增加轻量逐列显现。④ 右侧月报保留准确金额、数值与环比，增加小型趋势图、分段任务完成率，优化专注投入排行和历史时间轴层级。桌面、窄屏、明暗主题、触控、键盘及减少动态可用，悬停不改变已选日期、月份与月报。

### 2. 已完成改动清单
本次只更新 `HANDOFF.md` 的任务范围，③④ 尚未改源码。①② 已完成，见下节。现有 `src/growth-view.js` 的 `paint/selectMonth/centerDay/previewMonth/monthReport/historyRows`、`src/style.css` 的 `.heat-*`、`.monthly`、`.study-rank`、`.history` 及 `src/growth.js` 的月度与每日统计可复用。已有月日点选联动、选日居中与方向键操作，不要重复开发。

### 3. 已运行验证与真实结果
③④ 尚未运行验证。下方所有通过结果均属于之前的山脊版本，不代表本次验收。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。阅读上述关键代码和 `tests/growth.mjs`、`tests/growth.test.js`，从 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth` 采集桌面、手机基线。先补 ③ 的悬停预览、退出恢复、月份弱化、键盘和减少动态检查，再实施 ③。
2. ③ 验证通过后做 ④，覆盖空月、跨年环比、无任务、大额支出和 GitHub 仅有贡献数据的情况，保留原有业务跳转。不要杜撰缺失月份或将缺失贡献当作零。
3. `npm test`、`npm run build`、生产预览浏览器回归、1440/390/320 两主题截图及山脊点选和回退检查。新会话直接执行，不停在重新提案。

### 5. 关键约束与已排雷结论
此节覆盖下方「未获授权做建议 3–5」：③④ 已授权，⑤ 年度成长洞察未授权。保留上方山脊造型、刻度与动效，联动复用现有预览；周列与等宽月轴按日期映射，不强行拉齐像素。个人存档、演示隔离、只读参考库、四业务模型与原有未提交工作保持不动。下方为历史。

## 2026-12-28 成长山脊细引线与交互动效

### 1. 当前总目标与验收标准
用户在上移月份、坡脚淡化与前后坡调为 2:1 后又同意建议 1+2：去掉常驻方框，以细引线、圆点和浮动数字标注，悬停提亮局部网格，切换指标连续起伏；保留精确读数、手机点选与二维回退。本轮已通过本地验收，待用户观感。

### 2. 已完成改动清单
- `src/growth-view.js` 的 `plot/placeLabels` 使用独立数字字重与动态引线，优先避开其他点、标签及引线；预览月份单独传入场景。`src/style.css` 的 `.year-annotations` 去掉框与底板，采用文字衬光、短引线及分色标记。
- `src/engine/year.js` 的 `ridgeMaterial/createYearScene/update/draw` 用 12 个网格权重做 160ms 局部提亮与恢复，纯提亮帧不重新计算地形。轮廓与热度从屏幕当前状态平滑插值，440ms 过渡加最多 80ms 月份错峰，减少动态时立即到位，静止停绘。
- `tests/growth.mjs` 的 `checkScale/growthChecks` 验证引线位置和取消边框，等待首帧坐标。`.work/year-check.mjs` 增加局部亮度与动画反切检查，`.work/growth-showcase-check.mjs` 补标签盖点、引线穿字检查和 `growth-leaders-*` 截图。

### 3. 已运行验证与真实结果
改前 `missing or non-local grid illumination`，亮度变化像素为零，反切 Y 从 155.83 跳到 220，`value labels should have fine leaders aligned with their markers, without boxes`。迭代发现 320px 引线穿字、并行测试首帧 `SyntaxError: "undefined" is not valid JSON`，均已处理。`npm test` 67/67，Vite `build()` 成功，4318 生产 `growthChecks/growthFallback` 通过，预览已关闭。`node .work/year-check.mjs` 通过明暗、停绘和释放；两档深色局部提亮 1847/608 像素，区域外 0，反切首帧连续。实际悬停稳定后截图变化，移开恢复后逐通道差值大于 1 的数量为 0。最终 `node .work/growth-showcase-check.mjs` 在 1440/390/320 三档 36 次点选、180 组标注、WebGL 丢失恢复与演示隔离通过。`git diff --check -- src/style.css` 仅换行提示。未重跑其他业务页浏览器套件、未测真机、未提交部署。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`，当前 1+2 已完成，勿重复实现。根据用户新反馈继续。
2. 体验 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`，看 `.work/growth-leaders-{desktop,mobile,narrow}-plot.png` 和 `-cents.png`。可悬停 7 月、连续切换支出和随记。若需全站复验运行 `npm run test:ui`。

### 5. 关键约束与已排雷结论
悬停不切换月报，点选才切换；保留 30% 总纵深、前后坡 2:1、Z=0 山脊、月份上移和坡脚渐隐。截图对比先等进场和悬停动画结束，比较像素而非 PNG 字节；不能用画布宽度判定首帧坐标存在。未获授权做建议 3–5，未改绿色日历、个人存档、四业务模型或参考检出。保留原工作树的大量未提交修改与 `AGENTS.md`。下方为历史。

## 2026-12-28 成长山脊月份上移与前后坡平衡

1. **当前总目标与验收标准**：用户选「1+3」，坡脚再淡一点，月份靠近山脚，调整前后坡透视，不改变数据点与刻度对齐、交互和总纵深。
2. **已完成改动清单**：`src/engine/year.js` 的 `ridgeMaterial` 提前淡出前沿，`renderProfile` 保留 30% 总纵深，前后坡从 3:1 改为 2:1。`src/style.css` 的 `--month-lift` 将月份上移 10px（≤900px 上移 16px），辅助线相应缩短。`tests/growth.mjs` 的 `checkScale/checkRidgeFoot` 检查间距与坡脚色差，`.work/growth-showcase-check.mjs` 改用 `growth-balanced-*` 截图名。
3. **已运行验证与真实结果**：改前 `month centre is 49px below zero`，手机 54px，改后分别 39/38px。桌面浅色坡脚色差 9.24→5.67。六档宽度逐月按钮上中下命中通过。`npm test` 67/67、`npm run build`、4318 生产预览 `growthChecks/growthFallback`、`node .work/year-check.mjs`、`node .work/growth-showcase-check.mjs` 通过；预览已关。这次未重跑其他模块的浏览器回归，未验真机，未提交或部署。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。待反馈；看 `.work/growth-balanced-comparison.png`、`.work/growth-balanced-{desktop,mobile,narrow}-plot.png` 或 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`。
5. **关键约束与已排雷结论**：山脊保持 Z=0，网格采样与坡面纵深分开。按钮使用画布底部空白区，手机仍高 44px。下方绿色日历、个人存档及其他模型不动。以下为历史。

## 2026-12-28 成长山脊月份轴上方的深色带

1. **当前总目标与验收标准**：消除彩色山脊靠近 `01–12` 的密集色带，保留线框透视、圆点、刻度及月报交互，空月份不铺蓝色底网。
2. **已完成改动清单**：`src/engine/year.js` 的 `ridgeMaterial` 按前后位置和坡面高度淡出前沿网格，零值处只保留曲线和圆点。`tests/growth.mjs` 新增 `checkRidgeFoot` 比较实拍画布坡脚和坡面的对比度。`.work/growth-showcase-check.mjs` 使用 `growth-soft-*` 截图名，保留 `growth-aligned-*` 原图。
3. **已运行验证与真实结果**：改前 `dense band above months: slope=21.120738636363637, foot=36.82420183982684`，改后桌面浅色为 22.95 / 9.24。`npm test` 67/67，`npm run build`、4318 生产预览 `tests/browser.mjs` 全套、`node .work/year-check.mjs` 和 `node .work/growth-showcase-check.mjs` 均通过。1440/390/320 三档共 36 次点选、180 组标注；另测 1440/390 明暗主题的空月份。预览已关，未测实体手机，未提交或部署。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。待反馈；看 `.work/growth-foot-comparison.png`、`.work/growth-soft-{desktop,mobile,narrow}-plot.png` 或 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`。
5. **关键约束与已排雷结论**：只按纵深淡出会削弱深色主题冷色和窄屏暖色。保留校准后的坐标与 30% 纵深，未改下方绿色日历、存档、四模型或参考目录。以下为历史。

## 2026-12-28 成长档案方案 ② 彩色线框与精确读数

### 1. 当前总目标与验收标准
用户选中第二种纯彩色线框；保留山坡透视，圆点须垂直对齐月份、数值高度与等距整刻度匹配，标明最低/峰值/选中，支持悬浮读数和明确的月份激活态。桌面、窄屏及二维回退可用，月报交互不变。

### 2. 已完成改动清单
- `src/growth.js` 的 `ridgeScale/ridgeProfile` 生成整步长刻度、按轴上限归一化。`src/engine/year.js` 的 `ridgeMaterial/createYearScene/renderProfile/resize` 接入方案 ② 网格和热力线色，数据山脊固定于 Z=0，前后坡面保留 30% 纵深、方向偏移与透视，圆点以像素定径，`monthPoints` 是实际圆点而非旧的斜线中点。
- `src/growth-view.js` 的 `plot/placeLabels/monthAt` 和 `src/style.css`：月份和画布共列，纵轴与网格统一，最低、峰值、选中标注及悬停/键盘预览浮层和辅助线，选中月份强调色加短横线。二维热力曲线有 12 个点。`README.md`、`docs/OBSERVATORY.md` 已同步。
- `tests/growth.test.js`、`tests/growth.mjs` 新增 `ridgeScale` 和 `checkScale`、浮层等回归。`.work/year-check.mjs` 和 `.work/growth-showcase-check.mjs` 更新线框判据与截图名。`.work/growth-directions.mjs` 及 `.work/growth-directions-{1440,390}.png` 仅为此前三版对比，脚本依赖旧着色器，不再适用。

### 3. 已运行验证与真实结果
改前 `month alignment errors`，旧命中点为坡面中点，不可当作旧圆点位置。中间复现二维回退把按钮行计入图高、浮层首帧空文本，已处理。最终 `npm test` 67/67；Vite `build()` 成功，4318 生产预览 `growthChecks`、`growthFallback` 通过，预览已关闭。三维 1440、390 和二维 390 档逐月坐标误差小于 1 CSS px。`node .work/year-check.mjs` 两档两主题像素、归零、停绘、24 次释放通过；`node .work/growth-showcase-check.mjs` 1440/390/320 共 36 次点选、180 组标注、WebGL 恢复和演示隔离通过。`git diff --check -- src/style.css` 仅换行提示。本次新方案未重跑全站其他模块、未测实体手机、待用户观感。未提交或部署。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`，当前需求已完成，勿重做；以用户新反馈为准。
2. 本机 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`。最新截图 `.work/growth-aligned-{desktop,mobile,narrow}-plot.png` 与同名前缀 `-cents.png`。若要全站复验，运行 `npm run test:ui`。

### 5. 关键约束与已排雷结论
轴线与绘图区上下各留 32px，网格绝对定位须指定行列终点，避免延伸到月份行。用户最新要求覆盖旧「斜向命中」：按校准后的月份列定位，只有坡面参与透视；不能恢复旧版整图斜视、整面热力填色或黑底月份。个人存档、普通演示、四个模型、AGENTS.md 和参考检出保持不动，禁止覆盖已有未提交工作。下文均为历史。

## 2026-12-28 增强成长山脊等高线

1. **目标与验收**：用户反馈「现在的版本体现不出透视感，建议加回等高线」。保留 3B 斜视、30% 纵深、数据与热力色，桌面和手机均能看清主次等高线。
2. **改动**：`src/engine/year.js` 的 `renderProfile` 按实际山体高度归一化，`ridgeMaterial` 使用 12 级等高线、每 3 级加粗，近实远淡并勾勒前沿。同步 `docs/OBSERVATORY.md`、`.work/year-check.mjs` 和 `.work/growth-showcase-check.mjs`。
3. **验证**：旧版 `indistinct contours on the upper slopes: 0`；新版 `node .work/year-check.mjs` 两档高坡列可见线条中位数为浅色 8、深色 10，动画、停绘和释放通过。`npm test` 66/66、`npm run build`、4318 生产 `growthChecks/growthFallback`、`node .work/growth-showcase-check.mjs` 三档通过。此次材质修改后未重跑其他业务页全套，未验实体设备。
4. **下一步**：`git status --short --branch --untracked-files=all`。体验 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`；新图 `.work/growth-contours-{desktop,mobile,narrow}-plot.png`，`growth-fixed-*` 为修改前。待用户反馈。
5. **约束**：等高线按坡面空间高度生成，保留斜向命中、热力色和二维回退；不要重做演示数据或改个人存档。下方为历史。

## 2026-12-28 成长演示页错位与标注修复

1. **当前总目标与验收标准**：直达 `?demo=1&growth-demo=1#growth` 只显示成长档案，图表、月报、时间轴同步，桌面和手机三维及二维标注不裁切，金额单位一致。
2. **已完成改动清单**：`src/growth.js` 的 `growthShowcaseReport` 补上演示支出标题；`src/growth-view.js` 的 `plot/placeLabels` 统一三维和二维标注、金额、避让，`monthAt` 在回退时使用平面坐标。`src/engine/year.js` 的 `createYearScene` 传出投影点、预留顶部空间；`src/style.css` 分开刻度和画布。`tests/growth.test.js`、`tests/growth.mjs` 补标题、原链接和标注回归；`.work/growth-showcase-check.mjs` 为本地检查脚本。
3. **已运行验证与真实结果**：修前 `historyRows` 报 `Cannot read properties of undefined (reading 'length')`，启动被中断，`body` 没有进入 `growth`，桌面图宽仅 83 px。另复现峰值标签上沿 -16 px、二维标签重叠、支出显示整数分。修复后 `npm test` 66/66、Vite 构建及 4318 生产 `tests/browser.mjs` 全套通过（含上轮失败的 `journey`，未改计时逻辑或用例），预览已关闭。`node .work/year-check.mjs` 通过；`node .work/growth-showcase-check.mjs` 在 1440/390/320 px 验证 36 次逐月点选、180 组标注、截图像素、上下文恢复和演示隔离通过。未验实体手机、用户观感。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本次修复已验收，等待反馈。体验 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth`；以 `.work/growth-fixed-desktop.png`、`.work/growth-fixed-mobile.png` 为准，下方 `growth-showcase-*.png` 为故障画面。
5. **关键约束与已排雷结论**：首屏异常会被 `boot().catch` 接住，单查 `pageerror` 和页面总宽度会漏报，须检查 `body[data-view=growth]`、首页隐藏、时间轴和标签边界。全年数据仅用于成长演示，未改普通演示、个人存档、四模型和参考目录。下方均为历史。

## 2026-12-28 成长热力山脊正式接入

### 1. 当前总目标与验收标准
按用户意见把年度成长图改为“数值热力”主语义，并提供 `?demo=1&growth-demo=1#growth` 全年展示数据：山面按高度冷蓝→黄→橙→暗红填色，网格降为月份主线与低透明度等高线，12 月圆点、峰/低/当前数值、参考刻度和斜向命中均可用；桌面、手机、无 WebGL 回退和现有月报交互通过。

### 2. 已完成改动清单
`src/engine/year.js` 接入 3B 斜向透视、30% 前后纵深、热力 Shader、12 个圆点、峰值放大、选中参考线和屏幕投影命中；`src/growth-view.js` 增加标注/刻度 DOM、热力 SVG 回退和 `scene.monthAt`；`src/growth.js` 增加 `ridgeHeatColor` 与 `growthShowcaseReport`；`src/main.js` 接入成长展示参数；`src/style.css` 增加图表叠加层；`tests/growth.test.js`、`tests/growth.mjs` 和 `.work/year-check.mjs` 同步回归判据；`docs/OBSERVATORY.md` 更新视觉口径。

### 3. 已运行验证与真实结果
`npm test` 66/66；`npm run build` 成功；`node .work/year-check.mjs` 930/280 两档、明暗主题、归零动画、停绘、24 次资源释放和斜向命中通过；生产预览下 `growthChecks`、`growthFallback` 通过，展示数据桌面峰值 87、390 px 无横向溢出。完整 `npm run test:ui` 已运行但在成长页之前的既有 `tests/journey.mjs` 计时断言中止，当前报错为 `1500000 !== 65000`，未触达成长检查；未验真机或人工视觉签收。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`，体验 `http://127.0.0.1:4317/?demo=1&growth-demo=1#growth` 和 `.work/growth-showcase-desktop.png`、`.work/growth-showcase-mobile.png`。
2. 若要继续视觉微调，先确认热力色阶、标签密度和山脊高度；不要恢复十层金属材质或等宽 `monthAt`。

### 5. 关键约束与已排雷结论
纵深基准 5.9，正式版保留 30% Z 轴、斜视后峰顶与前沿月份横坐标不同，必须用投影线段命中；保留悬停、键盘、点选、减少动态、静止停绘、二维回退、主题和资源释放。不要改个人存档、演示记录、其他四模型、只读参考库和 `AGENTS.md`。下方均为历史。

## 2026-12-28 斜向线框山脊前后纵深（已收至 30%）

1. **目标与验收**：用户更正「我指的是前后的宽度」。3B 斜向透视不变，收窄 Z 轴前后山脚，不缩左右、不改峰肩。下方 B1/B2/B3 非用户意图。
2. **改动**：`.work/wire-scene.js` 围绕 `spine / rows` 缩放 Z 轴，锁定原版投影比例并居中。`.work/wire-build.mjs`、`.work/wire-review.mjs` 添加 `--depth`；`.work/wire-depth.html` 支持原版、60%、40% 及 25% 至 100% 滑杆。截图 `.work/wire-D{100,60,40}-{960,390,320}.png`。未改正式应用。
3. **验证**：`node .work/wire-build.mjs --depth`、`node .work/wire-review.mjs --depth` 通过，三个尺寸下 193 个山脊点三维坐标与 3B 一致，像素、12 个月的标点和按钮点选通过。960 桌面中央前后底边投影距离约 183 / 98 / 62 px。额外三档六个滑杆值未见裁边、刻度重叠或溢出。未跑正式应用测试。
4. **下一步**：`git status --short --branch --untracked-files=all`。用户说「再收一点」后，`.work/wire-depth.html` 已默认 30%（D30，Z 轴总深 1.77），桌面投影约 46 px，`.work/wire-D30-{960,390,320}.png`。上述构建及浏览器检查已含 D30 重跑通过，未改正式应用，待用户确认。
5. **约束**：以原 3B 为基准，取值是保留原始纵深 5.9 的比例，不是扣除比例。正式接入注意下方 3B 的命中、读数、回退及验收约束。

## 2026-12-28 斜向线框山脊调宽（误解，已作废）

1. **目标与验收**：用户选 3B 斜向透视，反馈「山有点太宽了导致视觉不协调」。比较整体收窄与单峰收窄，机位、数据和每月标点高度不动。
2. **改动**：`.work/wire-scene.js`、`.work/wire-build.mjs`、`.work/wire-review.mjs` 新增 `--width` 预览流程。打开 `.work/wire-width.html`，可调「整体宽度 / 峰肩收窄」。原版 100% / 0，B1 80% / 0，B2 100% / 70，另存混合样张 85% / 70。截图 `.work/wire-{B1,B2,B3}-{960,390,320}.png`。未改正式页。
3. **验证**：已修正山脚负零附近幂运算导致 NaN、轮廓变化触发取景偏移 1 px。`node .work/wire-build.mjs --width`、`node .work/wire-review.mjs --width` 通过，三档四组逐月标点和按钮点选、像素、最高点及标点高度均通过。另测七档最窄设置 × 七档峰肩，49 组正常。仅参考图，未重跑正式应用测试。
4. **下一步**：`git status --short --branch --untracked-files=all`。机位已选，不再重问正视或斜视。结合用户选定的宽度和峰肩取值继续，未指定时先核对 B1/B2 或滑杆值。
5. **约束**：保留原 `.work/wire-preview.html` 和三组原图，不把预览模拟数据写入应用。正式接入需遵守下节的命中、回退、测试等约束。

## 2026-12-28 成长山脊 ③ 线框加强透视（已选 3B）

1. **目标与验收**：用户「目前偏向第三，但是参考图的透视偏弱」。沿用下方 12 个月模拟值和 `ridgeProfile`，比较正视收拢与左前方斜视，明显近大远小且月份可读可点。
2. **改动**：仅本地 `.work/wire-scene.js`、`.work/wire-build.mjs`、`.work/wire-review.mjs`。离线交互 `.work/wire-preview.html`，参考图 `.work/wire-A-960.png`（3A 正视）、`.work/wire-B-960.png`（3B 斜视），另有 `390`、`320` 两档。正式页未改。
3. **验证**：原图 `node .work/wire-review.mjs --original` 前缘与上部轮廓可见宽度比约 0.99。`node .work/wire-build.mjs`、`node .work/wire-review.mjs` 通过，桌面 3A、3B 前后底边宽度比分别 1.75、1.46。三档两机位像素、边界、7 月最高、月份点选通过；单独点击菱形标点 72/72 正确。未重跑应用测试。
4. **下一步**：`git status --short --branch --untracked-files=all`。结合用户选择继续，若仍未确定先展示 3A、3B。选定后只改成长图表，先补对应断言，再跑单测、构建、浏览器回归及桌面与手机像素检查。
5. **约束**：透视使峰顶与前沿刻度横坐标不同；正式接入要同步 `src/growth-view.js` 的 `monthAt` 与刻度、读数，不能只替换材质或沿用等宽命中。保留下方交互及数据边界。不要放开 Vite 对 `.work` 的访问限制。

## 2026-12-28 成长山脊三方案参考图（历史）

### 1. 当前总目标与验收标准
用户先认为光滑版像塑料薄膜，再明确评价十层切削版“更丑了”，最新要求“3个方向都给我参考图”。先对比同一组月度数据的三种表现，选择前不再改正式页面。

### 2. 已完成改动清单
用临时 Playwright 页面调用现有 `src/growth.js` 的 `ridgeProfile` 和 Three.js，生成 `.work/ridge-ref-1.png`（自然地形沙盘）、`.work/ridge-ref-2.png`（纵向独立金属薄片）、`.work/ridge-ref-3.png`（极简三维线框）。没有修改应用源码，正式页仍是上次被否定的十层版，未回退、提交或部署。

### 3. 已运行验证与真实结果
本机 4317 的独立 Edge 页面用相同机位、相同月度模拟值 `[9,18,12,30,16,23,44,21,13,28,36,17]` 渲染，三张 1920×606 PNG 非空，缩小采样的深色像素分别 7511、7195、1763。本次仅做参考图，未重跑应用测试。上轮结果见下。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。若用户仅说继续，请先展示上述三张图并询问选择；若有明确编号，按本节对应关系接手。
2. 选定后只修改成长图表，先补对应图形断言，再跑单测、构建、浏览器回归及桌面与手机像素检查。

### 5. 关键约束与已排雷结论
三个方向是并列候选，尚未选定。② 指竖向独立薄片，不是已经被否定的水平切层。保留月度锚点、悬停、键盘、点选、减少动态、停绘、二维回退和现有存档。不要改其他四个模型或演示数据。` .work/year-check.mjs` 中的暗槽比例仅适用于上一版。

## 2026-12-28 山脊去覆膜质感（用户已否定）

1. **目标与验收**：保留年度山脊及月度标点，去掉连续塑料膜式反光与大面积选中染色，改为可见的金属切层。
2. **改动**：`src/engine/year.js` 的 `ridgeMetal/createYearScene` 改为十层实体台阶网格，分开处理亮边、拉丝侧壁、槽底和细指示线。同步 `docs/OBSERVATORY.md` 和本地 `.work/year-check.mjs` 材质像素判据。
3. **验证**：改前 `broad accent washes over the slope`。改后同组 930 px 浅色测试选中色像素 11347→733，峰值与各月采样高度未变。`npm test` 64/64，Vite 构建、4318 生产 `growthChecks/growthFallback`、`.work/ridge-review.mjs` 八档布局和 `.work/year-check.mjs` 明暗双尺寸通过。4318 已关。仅改山脊材质后未重跑其他业务页全套，未验实体设备和用户观感。
4. **下一步**：`git status --short --branch --untracked-files=all`。看 `.work/ridge-1440-light.png` 或 `.work/ridge-390-dark.png`，等待用户对切层质感反馈；`.work/ridge-smooth-1440.png` 仅为修改前对照。
5. **边界**：不改月度数据、演示数据、热力图和其它业务页的 `brushedMetal`。上一节之前的年度曲面已被替换。

## 2026-12-28 成长档案改用三维山脊（已通过本地验收）

1. **目标与验收**：用户选择方案 ①，年度金属山脊取代月柱。每月菱形标点对齐真实统计，悬停预览，点选切换月报，保留触屏、键盘与无 WebGL 回退。
2. **改动**：`src/growth.js` 的 `ridgeProfile` 供三维和二维轮廓共用；`src/engine/year.js` 的 `createYearScene/ridgeMetal` 绘制折面、等高线与标点；`src/growth-view.js` 的 `plot/previewMonth/monthAt`、`src/style.css` 接入读数与选择。补 `tests/growth.test.js`、`tests/growth.mjs`、`README.md`、`docs/OBSERVATORY.md`。本地检查脚本 `.work/year-check.mjs`、`.work/ridge-review.mjs`。
3. **验证**：旧版悬停无读数、回退无轮廓。初版着色器报 `'active' : Illegal use of reserved word`，改名后通过。`npm test` 64/64，`npm run build` 成功，4318 生产预览 `tests/browser.mjs` 全套和 `.work/ridge-review.mjs` 通过，预览已关闭。桌面和触屏模拟逐月点选、八档宽度、丢失与恢复 WebGL、动效、停绘、24 次释放和 `.work/ink-check.mjs` 48 组通过。未做实体手机或人工视觉签收。
4. **下一步**：`git status --short --branch --untracked-files=all`。体验 `http://127.0.0.1:4317/?demo=1#growth`，等待用户观感反馈。全年模拟多峰见 `.work/ridge-1440-light.png`、`.work/ridge-390-dark.png`。
5. **边界**：本地与 GitHub 两页沿用同一视图，数据仍分开。当前演示记录集中在 12 月，单峰正常；多峰截图仅使用独立测试数据。未改个人存档、演示数据或 GitHub 网络逻辑。下文月柱说明为历史。

## 2026-12-28 改名、三维数据、成长档案和视觉精修（已通过本地验收）

### 1. 当前总目标与验收标准

将站点定名为「Rysta 的数字终端」，完成方向 ② 三维数据可视化、③ 个人成长档案、④ 视觉与动效精修和 `@be-lu-ga` 的 GitHub 热力图；保留四卡首页与旧存档，模型、列表、预算和月报口径一致，桌面与手机模拟、异常输入、断网与无 WebGL 回退均可用。

### 2. 已完成改动清单

- 本次接手前已有：`index.html`、`package.json`、`package-lock.json`、`public/mark.svg`、`public/favicon.svg`、`src/models.js`、`src/main.js`、`src/ui.js` 的改名、导航及路由；`src/scene.js`、`src/engine/motion.js`、`src/engine/ribbon.js` 的逾期与完成状态、分类和相对金额、归档小时分钟与叶轮悬停、随记字数映射；`src/growth.js`、`src/growth-view.js`、`src/engine/year.js`、`src/style.css` 的月柱、热力图、月报和时间轴；`src/github.js`、`vite.config.js`、`public/github-2026.json` 及 `tests/github.test.js` 的同源日历和快照。未重做这些模块。
- 本轮 `src/data.js` 的 `categoryColors/ledgerSummary/cardRows/validate` 共用六类颜色、按今天标记逾期、核验可选整数分 `settings.budget`。`src/main.js` 的 `paintEntries/popup/saveForm/actions.budget`、`src/ui.js` 的 `panelShell/entries/slip/paperFields/cassette`、`src/style.css`、`src/engine/ribbon.js` 的 `setRows/update` 接入月预算、未保存提醒、剩余或超支、单链 48 节使用率与分类配色。账本标题滑杆按钮设置每月同一限额，留空关闭；只在月视图显示，分类筛选不改变全月读数。
- `src/growth-view.js` 的 `selectMonth/centerDay/changeYear/loadGitHub/fallback/dispose` 让本地/GitHub 保留可用选日，缩放窗口重定位，重试失败仍标明快照日期，失去 WebGL 时更新二维月柱。`src/style.css` 补星期刻度、窄屏统计和提示框避让。
- `tests/growth.test.js`、`tests/logic.test.js`、`tests/ledger.mjs` 补逾期、预算边界、模型着色和金额检查；`tests/growth.mjs` 新增 `growthChecks/growthFallback` 并在 `tests/browser.mjs` 注册；`tests/editing.mjs` 等待计时状态确认后读取 IndexedDB。同步 `README.md`、`docs/EXPERIENCE.md`、`docs/OBSERVATORY.md`、`docs/FUSION.md`。未提交、推送或部署。

### 3. 已运行验证与真实结果

- 接手 `npm test` 61/62，`Missing expected exception.`；追加复现：预算、逾期、模型三个用例全红，账本无预算入口，成长切换来源丢选日 `0 !== 1`。修复后 `npm test` 63/63，`npm run build` 1690 模块成功，`git diff --check` 仅 LF/CRLF 提示。
- 首轮生产回归 `tests/editing.mjs` 的 `interruptedScene` 报 `assert.ok((await stored(page)).timer.until)`，读取值为 0；单独运行同样复现。保持场景阻塞、等待按钮切换后确认已写入。更新测试等待条件后，在 4318 通过 Vite `preview()` 对构建产物运行 `tests/browser.mjs`，工作台和后续 13 组全部通过，预览已关闭。4317 开发服务已在线。
- `node .work/ink-check.mjs` 六档宽度 × 两主题 × 四页 48 组通过，标记与模型重叠 0。`node .work/year-check.mjs` 930/280 两档两主题像素、交互、停绘与 24 次释放通过。`node .work/model-activity.mjs` 桌面和手机模拟通过。成长页 320 至 1440 十档检查无横向溢出。截图 `.work/growth-desktop.png`、`.work/github-mobile.png`、`.work/rysta-ledger-1440.png`、`.work/rysta-ledger-390.png`。
- 公开日历核对 2026-12-28 快照为 160 次贡献、25 个活跃日。本轮本机直连 `TimeoutError`，同源服务收到 504，实测快照回退；在线替换用模拟 HTML 验证，本轮未实测直连成功。未做实体设备、实际读屏、人工视觉签收和真实模型测试。

### 4. 未完成事项与下一步第一条指令

1. `git status --short --branch --untracked-files=all`。此次功能及本地验收已完成，不重复开发。体验 `http://127.0.0.1:4317/?demo=1#growth`、`#github`、`#expenses`。
2. 网络可用时可在 `#github` 点击刷新，核实来源变为「GitHub 公开日历」。纯静态 `dist/` 不带 Vite 接口，部署前须另提供同源服务才能在线更新。待真机和用户体验反馈。

### 5. 关键约束与已排雷结论

- 上一轮用户明确更正「是@be-lu-ga」，不要使用简报最初的 `be-gu-la`。只有打开 GitHub 视图才请求贡献，不发私人记录和令牌；其他年份请求失败不可显示为零。个人年度活动排除未改动的示例及未来记录，演示模式保留样例。
- 保留 IndexedDB `pirten.local`、兼容键 `pirten.local.v1` 和格式 `PIRTEN/1`。原工作树已有大量未提交文件，禁止清理覆盖；不改 `AGENTS.md`、只读参考目录和用户存档。下方为历史记录。

## 2026-12-28 本地助手口语识别（最新，已验收）

### 1. 当前总目标与验收标准

按用户要求查阅中文记账、校园消费和待办表达，在本地识别消费项目、口语金额、日期和任务，区分查询与随记，确认前不写入；逻辑、构建和完整浏览器回归均通过。

### 2. 已完成改动清单

- `src/data.js`：`expenseTerms`、`priceAmount`、`parseExpense` 统一账单分类和金额识别，支持中文数字、全角价格、块/毛/角/分、份数与页数、支付方式、校园场景及相对日期，防止将退款、到账、转账和不明确的多笔金额误作一笔支出。
- `src/data.js`：`dateFor`、`parseTask`、`classifyCapture`、`interpret` 识别口语前缀、日期前后提示、钟点及礼拜写法，修正跨周日期与「花了」误判；查账按日期、分类或项目文字筛选。
- `tests/logic.test.js`：补充日常口语、校园项目、异常金额、多笔、时间、非支出、查账范围和只读用例。`tests/assistant.mjs` 的 `smartCaptureChecks` 验证底栏预填、取消、未确认不写入。

### 3. 已运行验证与真实结果

- 修改前用 `node --test --test-name-pattern=... tests/logic.test.js` 复现；浏览器最初 `page.waitForSelector: Timeout 7000ms exceeded`，等待账单表单。另复现「昨天打车花了多少」误报今日 ¥23 而非昨天 ¥16。已修复。
- 最终 `npm test` 52/52，`npm run build` 成功，`git diff --check -- src/data.js tests/logic.test.js` 无空白错误，仅 LF/CRLF 提示。Vite `preview()` 在 4318 运行构建产物，`BASE_URL=http://127.0.0.1:4318/` 执行 `tests/browser.mjs`，工作台及后续 11 组全通过，临时预览已关闭。4317 演示页 HTTP 200。未做真机或语音采集测试。

### 4. 未完成事项与下一步第一条指令

1. `git status --short --branch --untracked-files=all` 核对当前工作树。本次请求已完成，无遗留失败，不重复改动。
2. 可在 `http://127.0.0.1:4317/?demo=1` 试「2份炒饭20」「自助打印五毛」「明早九点开会」「上周交通支出」。如用户再给漏识别原句，先在 `tests/logic.test.js` 复现，再改同一入口。

### 5. 关键约束与已排雷结论

- 仍为本地规则，不调用云端模型。参考一木记账、蜜蜂记账、滴答清单及高校校园卡和食堂公开用例，未引入第三方代码。时间保留在任务标题，不触发闹钟；存档只记录支出，暂不拆多笔，不增加账户或收入。项目查询只匹配已存项目文本，分类按现有六类。
- 保留原有其他未提交文件及下方历史记录。不要修改只读参考目录、用户存档或 `AGENTS.md`；浏览器验证继续用隔离上下文。

## 2026-12-28 IndexedDB 回归收尾（本次续作已完成）

- `src/main.js`：提交事件入口同步锁定保存按钮，避免 IndexedDB 写入较慢时双击重复创建记录；事务成功或失败后恢复按钮，失败仍保留输入。
- `tests/journey.mjs`、`tests/ledger.mjs`、`tests/storage.mjs`：等待真实异步状态后再断言，覆盖撤销收据、重复提交、迁移写入和空间不足保留输入。
- 验证：`npm test` 43/43；`npm run build` 通过；`npm run test:ui` 的工作台、周期、近景、编辑、任务旅程、触控、账本、助手、回顾、存储迁移十组全部通过；`git diff --check` 无空白错误；`http://127.0.0.1:4317/` 返回 200。

## 2026-12-28 卡片信息密度（本次续作已完成）

- `src/ui.js`：`cassette` 增加按任务、账目、随记、专注区分的档案字段，主文本旁加入日期、状态、类别、金额/占比、字数等信息列。
- `src/style.css`：卡片采用主文案 + 档案数据列布局，增加档案签、状态分隔线和账目占比条；窄屏收紧信息列并保留正文滚动与底部操作区。
- 参考只读对照 Rhine 的分区数据块与 YHMX 的编号/类型/元信息卡片；未改数据格式和交互契约。当前工作区 `4320` 预览的桌面/320 px 检查无横向溢出，完整 UI 回归十组通过。

## 2026-12-28 长期使用闭环（最新）

- 首页新增「本周回顾」入口：只读汇总自然周任务完成率、专注分钟、支出、记录密度、逾期待办和下一步任务；可直接跳转到本周任务或全部待办，不新增存档字段。
- `src/data.js` 新增 `reviewSummary`，`src/ui.js` 新增 `reviewDialog`，`src/main.js` 接入 `review` / `review-go`，`index.html`、`src/style.css` 增加入口和弹窗样式。
- `tests/logic.test.js` 新增只读与逾期排序用例，`tests/review.mjs` 接入 `tests/browser.mjs`。`npm test` 43/43、`npm run build`、`npm run test:ui`（含 `reviewChecks`）均通过。

## 1. 当前总目标与验收标准

**2026-12-28 近景筛选与卡片（最新）**：手动放大、固定抽卡及两者叠加时，日周月、全部、任务状态与翻期可点，结果数量、模型与阅读卡一致，保留手动倍率。卡头抽卡、正文编辑、卡内勾选与撤销可用，窄屏不挤压工具。

**2026-12-28 列表让位动画（最新）**：手动放大和固定抽卡时左右记录按实际位置依次向外滑、缩小并淡出，复位逆序返回。动画中模型不被挡、筛选可用，随记悬停、手机、减少动态和快速复位不退化。

**2026-12-28 放大避让侧栏（最新，覆盖下方旧近景规则）**：手动放大和全景固定抽卡均可使用原侧栏空间，连续翻页和收回时模型不被侧栏截断。保留随记悬停预览、搜索、周期、焦点、手机布局及手动近景复位。

**2026-12-28 双螺旋亮银反光（最新）**：用户反馈“只感觉到了暗光”。切期应以提亮为主，保持螺旋姿态、其余模型和近景交互。

**2026-12-28 四形态与近景（当前，覆盖下方历史）**：账本反光在明暗主题均可辨，档案片间留白，环带和叶轮切期无分组断点；桌面手动放大可使用原侧栏空间，复位保留滚动位置，手机列表、计时、抽卡和减少动态正常。

**2026-12-28 双螺旋与阵列自然切期（最新）**：用户反馈双螺旋像突然收紧、阵列不自然。保持螺旋半径与自转不变，档案沿纵深逐排轻抬回落，反切不跳动，不改任务环和专注叶轮。下方“轴向旋合、分列翻页”为旧版。

**2026-12-28 触控补验**：在下述四种周期动作基础上，手机选中和未选中的周期按钮均高 44 px，测绘在点击与渲染同帧时正常展开和清除。第 4 节的演示入口与待签收项仍适用。

**2026-12-28 分形态周期动作（最新，覆盖下方历史）**：按用户要求去掉首页与模型的可见涟漪线，周期切换时四种模型分别沿轨翻片、光圈开合、轴向旋合、分列翻页，反切、计时、抽卡与减少动态不退化。

**2026-12-28 金属与周期交互（最新）**：保留四个模型的几何、机位、半透明镀膜与现有数据语义，提升金属反射层次，日周月切换时控件、内容和模型同步响应；快速反向切换、减少动态、抽卡、待机停绘和计时均正常。

**2026-12-28 卡片与周期（最新）**：细化工作台、两侧记录卡、专注历史和阅读卡。任务、专注、账本、随记都可按日、自然周和自然月查看，首页数字与对应列表、模型和抽卡一致，不改变存档和运行中计时。

**最新进度（优先于下方历史记录）**：用户要求核实实际进度并继续执行 `docs/EXPERIENCE.md`。V0.2 目标是在保留工作台和四种金属模型的前提下，编辑不丢稿、计时不重复归档、抽卡与筛选不串记录、触屏和键盘可操作；核心流程已通过本地自动化，待真机、读屏及用户体验签收，未发布。

按最新反馈，整体只以 Rhine Terminal 为视觉基准，《众生行记》仅参考元素与 UI 动效；保留首页工作台和四个金属模型，默认底图无钴蓝长卷、图纸不染色，标记不压模型，缩放、抽卡、计时及手机布局不退化。

**2026-12-27 首页工作台与专注单主操作（当前最新）：**

- `index.html`、`src/style.css`、`src/ui.js`：首页改为四张彩色信息卡工作台，展示任务完成度、专注节奏、本月账本和随记档案；加入轻量错落入场、卡片抬升和状态脉冲。
- `src/main.js`：Three.js 场景改为业务页动态导入，首页冷启动不请求 `scene/three/field/island` 资源；返回首页后停止场景渲染。首页快捷入口仍可进入四个业务模块。
- `index.html`、`src/ui.js`：专注页删除导轨时间和右侧重复计时器，中心只留一套时间/启停，右侧只显示时长信息与历史，标题栏保留唯一设置按钮。
- `tests/browser.mjs`：重写为首页无 3D、按需加载、专注单主操作和移动端布局验收。

## 2. 已完成改动清单

**近景筛选与卡片**：`src/scene.js` 的 `render` 统一在全宽前保留工具栏高度，`src/style.css` 让 `.magnified` 和 `.reading` 共用顶部筛选栏，调整卡头、明暗标题签、翻页与窄屏读数。`index.html`、`src/main.js` 的 `paintEntries/showCard/turnCard/keydown`、`src/ui.js` 的 `taskCheck/entries/panelShell/slip/cassette` 增加状态计数、整行卡头抽卡、上下键定位及卡内勾选。只读对照 Rhine、YHMX、WulingWebsite 和《众生行记》，未改参考检出、依赖或存档格式。`tests/periods.mjs` 新增 `zoomFilters` 并接入 `tests/browser.mjs`，同步 README、OBSERVATORY。本地 `.work/filter-cards.mjs` 负责录制与跨宽度核验。未提交或推送。

**让位动画**：`src/scene.js` 的 `staggerRails/render` 在进入全宽时按可见行到模型水平中线的距离赋予 0 至 90 ms 延迟。`src/style.css` 的桌面 `#panel.docked`、`.port`、`.stage` 规则让记录向外滑出 78% 并缩至 86%，300 ms 滑出、230 ms 淡出、420 ms 逆序回归。模型从第一帧接管点击，顶部筛选 280 ms 入场，图纸底板限制在绘图区。`tests/browser.mjs` 的 `checkRetreat/previewNote/inspectModel` 验证交错、位移和连续翻页。未改业务数据或参考检出，未提交或推送。

**放大避让侧栏**：只读对照 Rhine `web/rhine-motif.js` 的 `readingViewport/advanceRetrieval`、`rhine-orbit.js` 的 `layoutSpecimenFrame` 和 `rhine-daily.css` 的单侧避让。`src/engine/ribbon.js` 的 `advancePickup/update` 先取得抽卡进度，`src/scene.js` 的 `render/select` 在投影前区分悬停、固定阅读和手动近景，停绘后重置抽卡计时基准。`src/style.css` 桌面固定抽卡使用全宽绘图，隐藏两侧记录，筛选停在上方；`src/main.js` 的 `showCard/readyToRead/ejectCard` 处理占位和归位后焦点。更新 `tests/browser.mjs`、`tests/editing.mjs`、`README.md`、`docs/OBSERVATORY.md` 和本交接。`.work/gutter-check.mjs`、`.work/dock-motion.mjs` 仅本地。未改用户存档、依赖和参考检出，未提交或推送。

**亮银反光**：`src/engine/surface.js` 的 `brushedMetal` 去掉切期暗带，在高光压缩后补入冷银反光、片面和倒角白光。更新 `docs/OBSERVATORY.md` 和本地 `.work/compare-glints.mjs`，不再用绝对差代替提亮。

**四形态与近景**：只读复查 Rhine `web/rhine-motif.js` 的 `rl_finTransform`、`uLedgerSweep`、`dnaTargetRecords`、`turbineRecords`。`src/engine/motion.js` 的 `periodOrder/createSignals` 改用周期延迟和单峰缓动。`src/engine/ribbon.js` 的 `update` 和 `src/engine/surface.js` 的 `brushedMetal` 增加与实例排序一致的 `ledgerLight` 反射、固定档案排距并减薄、环片连续滚转和三组叶轮错峰；未改计时、数据映射和双链半径。`src/scene.js` 的 `resize/render` 保持全景像素尺度，侧栏收起时扩展画布并补偿单栏偏移。`src/style.css`、`index.html`、`src/main.js` 的 `railsHidden/projectRows/linkRow/ejectCard` 处理全宽图版、焦点、提示及隐藏列表滚动。更新 `tests/logic.test.js`、`tests/browser.mjs`、`tests/journey.mjs`、`README.md`、`docs/OBSERVATORY.md`。无依赖、存档、参考仓库改动，未提交或推送。

**自然切期**：只读对照 Rhine `rhine-pages.js` 的 `syncHelix`、`rhine-motif.js` 的 `dnaTargetRecords/turbineRecords` 和 YHMX `src/paper-rack.js` 的 `sort`。`src/engine/motion.js` 的 `periodOrder/createSignals` 按行错峰、使用单峰缓动和统一反切时间，账本横档随反光依次更新。`src/engine/ribbon.js` 的 `update` 移除切期压缩和扭转，保留沿轴反光；阵列不横移或翻转，竖向最多抬 0.14。已更新 `tests/logic.test.js` 和 `docs/OBSERVATORY.md`。未改依赖、存档或上游仓库，未提交。

**触控补验**：`src/style.css` 去掉 `.period-modes button` 的重复高优先级选中态，让手机高度规则生效；`src/engine/plate.js` 的 `draw` 将测绘经过时间限制为非负值。`tests/gestures.mjs` 补工作台、业务页选中态尺寸和测绘早帧用例。未改存档、模型几何或参考仓库，未提交或推送。

**分形态周期动作**：只读查看 Rhine `rhine-motif.js` 和 `rhine-pages.js` 的片组和显现机制、YHMX `paper-rack.js` 的纸片转向。`index.html`、`src/style.css`、`src/ui.js` 移除 `.period-field`，`animateCharts/animatePeriod` 让图表分别显示、交互区不裁切。`src/engine/plate.js` 删除 `drawRipples`，保留图纸与测绘。`src/engine/motion.js` 用 `periodOrder/createSignals` 取代 `createRipple`；`src/engine/ribbon.js` 的 `update` 按形态执行转向，`src/scene.js` 用 `ribbon.switching` 控制刷新。更新 `tests/logic.test.js`、`tests/periods.mjs`、本地 `.work/ripple-review.mjs`、`docs/OBSERVATORY.md`。未改存档、参考仓库、依赖和静态材质，未提交或推送。

**周期扩散**：`src/main.js` 的 `setPeriod/paintEntries`、`src/scene.js` 的 `setRows/render` 传递周期与方向，波动期间提高刷新频率。`src/engine/motion.js` 的 `createRipple` 独立于 `createSignals` 的编辑反馈；`src/engine/ribbon.js` 的 `update` 按四形态移动真实片组，`src/engine/plate.js` 的 `drawRipples` 同步投影轮廓和短弧。`index.html`、`src/style.css`、`src/ui.js` 的 `rippleCharts/animatePeriod` 增加四卡中心波和图表响应，调整月视图柱间距。更新 `tests/logic.test.js`、`tests/periods.mjs` 和 `docs/OBSERVATORY.md`。未改静态材质、存档、依赖或参考项目，未提交或推送。

**金属与周期交互**：`src/engine/surface.js` 的 `brushedMetal` 加双频拉丝、窄反射、遮光带和倒角肩部明暗；`src/engine/motion.js` 的 `createSignals` 复用原波纹，正反向扫过并在中断时衰减；`src/engine/ribbon.js` 的 `update/setRows` 接入叶轮倾角和反光，`src/scene.js` 的 `setRows` 传入方向。`src/main.js` 的 `setPeriod/paintEntries`、`src/ui.js` 的 `periodControls/animatePeriod/dashboard` 与 `src/style.css` 加滑动选中条、内容错峰和减少动态处理。`tests/logic.test.js`、`tests/periods.mjs`、`tests/browser.mjs` 加方向、中断、快切、停绘测试；`docs/OBSERVATORY.md` 已同步。`.work/period-film.mjs` 为本地录制和触控验证脚本。

**2026-12-28 卡片与周期**：`src/data.js` 的 `periodRange/shiftPeriod/periodRows/periodSummary/cardRows/interpret` 统一统计、筛选和只读简报；`src/main.js` 的 `rangeFor/setPeriod/paintEntries/savedExpense` 处理翻期、跨页、归档和跨期定位。`index.html`、`src/ui.js` 的 `periodControls/homeDashboard/entries`、`src/style.css` 改工作台图表、周期工具、侧卡和阅读卡，保留原四模型。`tests/periods.mjs` 接入 `tests/browser.mjs`，补 `tests/logic.test.js`，`tests/editing.mjs` 和 `tests/journey.mjs` 改为分别选择日期和完成状态。同步 README、OBSERVATORY。未改依赖、参考仓库或个人存档，未提交。

**2026-12-28 补验（最新）**：

- `src/main.js` 的 `checkTask/collapseTask`：待办写入成功后用不可聚焦、不参与引线和拾取的完成标记停留 70 ms、收起 150 ms，下一项立即可操作。减少动态、失败和撤销不保留过渡。`linkRow` 将悬停定位与随记预览分开，两栏滚动捕获取消待执行的自动定位。
- `src/style.css`：增加 `.task-exit`，手机提示与底部留白计入安全区。`index.html`、`src/ui.js` 的 `heading/panelShell` 将两个对话框名称关联到可见标题。`tests/journey.mjs`、`tests/editing.mjs`、`tests/gestures.mjs` 补回归；同步 `README.md`、`docs/EXPERIENCE.md` 和本交接。未改存档、模型、依赖和参考项目，未提交、推送或开放局域网。

**本次接手已存在，实测确认**：`src/main.js` 已有 `syncStorage`、`askExit`、`paintEntries`、`saveForm`、`savedExpense`、`connectModel`、`restore` 等实现，覆盖 A1 至 A3、冲突另存、任务撤销和回程、账本跨月分类、模型取消重试、备份对照。`src/scene.js` 已处理手势取消与停绘，`src/ui.js` 已隐藏无效地景入口。`tests/{editing,journey,gestures,ledger,assistant}.mjs` 已存在但当时未接入 `tests/browser.mjs`。不要按旧记录重复实现。

**本次续作**：

- `src/main.js` 的 `showCard/readyToRead/ejectCard` 和 `src/scene.js` 的 `createScene/render` 在可读帧启用固定卡，保留阅读位置，收卡聚焦当前条目，预览和中途搜索不抢焦点。`src/main.js` 仅横滑时取消原生惯性，配合 `src/style.css` 的 `.paper-text` 区分翻页和滚动；调整 320 px 镜头栏、手机按钮和底部导航滚动余量。
- `src/main.js` 的 `focusState/canReset`、`src/ui.js` 的 `timer/dashboard/homeDashboard/entries`：专注写入失败后在首页和中心按钮保留重试，不允许重置、改时长或换任务覆盖待归档计时。
- `tests/browser.mjs` 接入全部五组测试，增加冷启动资源与中途搜索；`tests/editing.mjs` 增加慢加载及运行中 WebGL 丢失恢复；`tests/journey.mjs` 增加归档失败重试和 31 条检索；`tests/gestures.mjs` 增加触屏横滑、取消、长文纵滚、尺寸及跨断点检查。同步 `README.md`、`docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`、`HANDOFF.md`。`.work/experience-review.mjs` 是忽略目录内的本地录制脚本。未提交、推送或修改用户存档、依赖和参考仓库。

**历史：体验计划书**：新增 `docs/EXPERIENCE.md`，共七节，涵盖三处已复现断点、四条业务路径、抽卡关键帧、全站动效节奏、触屏和无障碍、性能与五批实施顺序。

**最新：抽卡时两侧栏避让**

- `src/style.css` 的 `#panel.docked` 跟随 `#cassette` 显隐，桌面左右栏向外退、缩小并淡化，激活行保持清晰，悬停预览行不移动；窄桌面仅右栏，手机上下布局不变，翻页不回弹。画布和滚动容器不做变换。`src/main.js` 改为实际 `pointermove` 或键盘聚焦触发预览，避免侧栏回位在静止指针下重复开卡。`tests/browser.mjs` 的 `wings/inspectModel/previewNote` 检查让位、翻页、复位与预览固定。`docs/OBSERVATORY.md` 已同步。截图 `.work/yield-tasks.png`、`.work/yield-notes.png`。

**最新：回归 Rhine 科研终端（优先于以下全部历史方案）**

- `src/engine/plate.js` 的 `print/createPlate/point` 去掉建筑、列车和标题，角标与对角短尺常驻，半调、构造线、实时轨迹只在图纸模式展开，保留测绘和镜片。`src/engine/panorama.js` 原稿移到本地忽略目录 `.work/panorama.js`，不参与构建。`src/engine/ribbon.js` 的 `update` 将抽片过渡色改为中性钢灰，未改几何、镀膜和机位。
- `src/style.css` 移除图纸染色滤镜、钴蓝及海报字体。主页减弱卡底着色，宽桌面左右列表共用纸面，反色扫入联动、引线描入、固定抽卡按钮亮起。`tests/browser.mjs` 的 `inspectModel` 检查默认留白和颜色、构造层、无滤镜、镜片像素和触屏移动。`README.md`、`docs/OBSERVATORY.md`、`docs/FUSION.md` 同步。未改个人数据、参考仓库与依赖，未提交或推送。

**历史：保留四模型，重画业务页首屏（建筑长卷已停用）**

- `src/engine/panorama.js` 新增 `panorama`，用 Canvas 2D 独立绘制昼夜分色的环线高架、授时钟楼、潮汐港湾、穹顶书库，山脊、拱桥、船、吊臂、钟面等，双语衬线卷首和小印章取代旧大数字。`src/engine/plate.js` 的 `print/createPlate/point/magnify`、`src/scene.js` 的 `render/inspectAt/loupe` 在三维模型下方印图，上方叠 2.15 倍实时 WebGL 取样的移动镜片。`index.html`、`src/main.js` 的 `actions/keydown` 接入放大镜及 Esc 退出；`src/style.css` 加列车、平移视差、图纸层位移、手势、标题与侧栏编号排版。新一轮没有改四模型几何和机位，背景是二维分层，不是可自由漫游的三维城市。
- `tests/browser.mjs` 的 `inspectModel` 增加默认建筑覆盖率和检视镜截图；未提交或推送。此前 README 和 OBSERVATORY 已记录缩放、图纸和测绘，尚未同步新建筑与镜片说明。

**2026-12-27 定点变焦、纸面标注与众生行记图版（优先于下文）：**

- `src/engine/camera.js` 的 `createLens/zoomBy` 对倍率和模型空间移轴使用相同阻尼，双螺旋平移沿倾斜轴限位；`src/engine/ribbon.js` 的 `update` 返回 `probe`，抽片先推至 1.56 倍（档案 1.34 倍），读卡后恢复手动取景，保留卡面和六枚边签的边界约束。近景允许背景片出画，不能逐片挤在画布边缘。
- `src/scene.js` 的 `zoomBy/canZoom/pair/render`、`src/main.js` 的 `projectRows/actions/keydown`、`src/ui.js`、`index.html`、`src/style.css`：滚轮、双指、拖动、底栏和键盘共用 1 至 2.8 倍取景；`0` 恢复全景，`Esc` 收卡后再恢复全景，再回首页。专注仅支持图纸，不缩放。模型标签、条码、引线和抽卡去掉荧光，导航保留原色。
- `src/engine/plate.js` 的 `print/createPlate` 和 `src/scene.js`：独立重绘 4 套钴蓝底版、套印编号票签、半调、标尺和裁切角，`B` 或圆规切换实时构造线，悬停锁定 `F.` 片位，任务/账本/随记长按 470 ms 测绘。`README.md`、`docs/OBSERVATORY.md`、`docs/FUSION.md` 更新。the-masses-travels `7ea40ae` 只读对照源码与声明，上游明确禁止再分发的 `public/assets/game/` 贴图和音频未导入，无上游源码移植。未改个人数据、依赖与参考检出，未提交或推送。
- `tests/logic.test.js`、`tests/browser.mjs` 新增定点缩放、推近、空屏边界、去荧光、滚轮与捏合、图版像素、长按和近景读卡复位回归。抽片展开判据改用同轨未抽片的相对尺寸，排除整体镜头变焦。

**2026-12-27 卡片与交互镜头（当前最新）：**

- `index.html`、`src/ui.js` 的 `homeDashboard/plot/slip/cassette`、`src/style.css`：工作台替换口号为当日待办与近七天专注摘要，四张卡按完成比例、每日专注、分类支出、每日随记绘图。改进编号、状态签、左右卡片选中和悬停区分、活动引线与导航反馈。阅读卡桌面上限 428×264，顶部进度条表示记录位置，长正文独立滚动。
- `src/engine/camera.js` 的 `createLens` 用带阻尼的取景偏转、平移与缩放，`src/engine/ribbon.js` 的 `frameSlot/update/hover/select/reset` 在抽片动画前对环片施加逆视角，随记邻片后退量 .52→.69。`src/scene.js` 的 `hit/pointermove/lostpointercapture` 处理指针、触屏横拖和回正。专注中心和减少动态不受偏转影响，卡面转正后保持原尺寸。未改个人数据格式、演示隔离、参考检出或依赖，未提交或推送。
- `tests/logic.test.js` 检查景深、引线、阅读尺寸、复位；`tests/browser.mjs` 的 `inspectModel` 验证画布像素、桌面悬停点选、收卡及触屏横拖。`docs/OBSERVATORY.md` 记录设计与参数。新增对照 GitHub Tillerion/WulingWebsite `ad79c1c` 的 `src/design.css`、`src/journey.js` 和 Funkierry/the-masses-travels `7ea40ae` 的 `src/graphic.css`、`src/scene.ts`、`src/plates.ts`，通过公开源码只读检查，未运行这两个新仓库或移植素材。

**2026-12-27 独立演示数据与工作台回归：**

- `src/demo.js` 的 `demoData` 生成 10 项任务（今天 8 项）、6 次关联专注（今日 60 分钟）、10 笔当月支出（236.80 元）和 8 篇随记。`index.html`、`src/main.js`、`src/ui.js` 通过 `?demo=1` 进入内存演示，设置里可进入，页头可退出；刷新重置，跳过个人存档读写和跨窗口同步。`README.md` 已记录入口。
- `src/style.css` 让工作台按内容撑高，修复手机卡片与任务列表重叠及窄桌面金额裁切，隐藏首页旧场景工具。`src/main.js` 的 `route/tick/keydown` 修复站内返回后首页计时器消失、时钟不同步和换站快捷键报错。`tests/logic.test.js`、`tests/browser.mjs` 增加日期边界、演示隔离、抽卡、站内返回和手机布局回归。未提交或推送。

**2026-12-27 导轨避让、镀膜与卡片联动：**

- `index.html`、`src/style.css`：`FOCUS / 02` 在宽度至少 1120 px、高度至少 480 px 时固定于左翼中央，任务名限两行。总览、任务、专注、账本、随记的导航与页面信号色依次是黄、黄绿、橙、青蓝、玫粉，两套主题一致。
- `src/engine/surface.js` 的 `brushedMetal` 用预乘透明度、视角与反射带控制片面及倒角的镀层浓度。`src/engine/ribbon.js` 中 `poses` 为逻辑顺序，`order` 为透明实例绘制顺序；`hit` 反查原槽，`anchor/reset` 使用原槽矩阵。后续测实例身份须读 `ribbon.poses`，不能把已排序的 `instanceMatrix` 下标当业务槽号。
- `src/engine/motion.js` 的 `createPickup`、`src/engine/ribbon.js` 的 `update/turnSheet`：环带沿轨道送片、螺旋局部撑开、档案邻列退让，单片分段抽出、转正和显字，可中断。`src/scene.js` 根据 `data-card` 调整绘制频率，归位后再恢复引线。
- `src/main.js` 的 `route/linkRow/showCard/selectCard`、`src/ui.js` 的 `slip/cassette`、`src/style.css`：进页时可见侧卡错开入场，桌面随记侧卡停留 150 ms 只读预览，点击抽卡图标固定。阅读卡首行不再重复，正文独立滚动。`README.md`、`docs/OBSERVATORY.md` 已同步操作与本地 Rhine 动画采样。未改存储接口、首页模型和参考仓库，未提交或推送。

**2026-12-27 统一背景、叶轮导轨与交互增强（历史）：**

- `src/style.css`、`index.html`：总览与四个业务页统一浅色 `#f6f5f0`、深色 `#0b0b0c`、面板 `#fffefa` / `#151618`，页头不再用透明混色；`meta theme-color` 同步纸面色。`tests/browser.mjs` 增加根、页头、正文和主题色一致性断言。
- `index.html`、`src/main.js`、`src/style.css`：叶轮页新增不改变模型机位的左侧 `FOCUS / 02` 状态导轨，显示运行状态、剩余比例、关联任务与当日专注分钟；窄屏隐藏导轨，右侧原计时面板和移动端布局保持不变。
- `src/engine/ribbon.js`、`src/scene.js`：允许叶轮悬停命中独立叶片，产生局部高亮和邻近波纹；任务、账本、随记的卡片联动从单片响应扩展为邻近分区光晕；画布边界在悬停前后保持不变。`src/style.css` 给联动卡片和活动引线增加呼吸与信号强化。
- `src/engine/surface.js`：`brushedMetal` 改用 `MeshPhysicalMaterial`，增加 clearcoat、各向拉丝和更高金属度，保留独立反射带实现。`docs/OBSERVATORY.md` 同步状态导轨和交互设计。

**2026-12-27 卡片联动与换站压测（优先于下方历史记录）：**

- 接手时工作树已比旧交接更新：`src/engine/ribbon.js` 的 `FOLD_DURATION` 为 1.22 秒，`src/engine/motion.js` 支持悬停预抬，`src/ui.js` 与 `src/style.css` 已有编号、状态和抽出卡面，`src/main.js` 与 `src/scene.js` 已开始使用常驻多条引线。保留现有改动；`docs/OBSERVATORY.md` 已同步交互和时长，1.45 秒对照数据为历史采样。
- `src/main.js` 的 `projectRows` 按左右滚动容器分别判断卡片中点可见性，复用实际 SVG 节点而非另存索引名单；面板在捕获阶段监听两栏滚动。`src/style.css` 的 `#leaders` 弱化非活动引线。`src/scene.js` 的 `hit/pointerdown/pointerup/setRows` 在失焦前确定按下目标，数据变化或拖动取消；`src/engine/ribbon.js` 的 `hit/select` 让鼠标优先使用预览环片并清除过期目标。触屏直接拾取。
- `tests/browser.mjs` 的 `checkLeaders` 覆盖主题重绘、31 条奇数分栏、减少动态、两栏滚动、键盘联动、收放及预览后点击。`.work/station-stress.mjs` 是仅本地的生产包压测脚本。未改数据接口、地景和参考仓库，未提交或推送。

**2026-12-27 统一主题、固定中心和形态互转：**

- `src/style.css`：四个业务页统一使用浅色 `#f6f5f0` 或深色 `#0b0b0c`，侧栏、倒计时与引线按主题显示。1120 px 起 `.deck` 为左右两翼固定留位，移除 `.port` 是否存在对画布尺寸和位置的影响。901 至 1119 px 统一右栏，900 px 及以下仍上下布局。
- `src/engine/motion.js` 的 `createDrive` 从 .78 rad/s 改为每分钟一圈，保留弹簧启停和独立计时。`src/scene.js` 的 `setView/render/hit` 让首页进入目标页时从刻度圈淡入展开（0.92 秒），不经过其他形态；切换中提高绘制频率，`data-fold` 标记形变状态，到位后再拾取和连线。
- `src/engine/ribbon.js` 的 `createFold/createRibbon/reset/transit/rotateFrom`：保留 144 片，三组权重改为整体取景；从上一帧实际实例矩阵、颜色继续，页间 1.45 秒。环与螺旋先走弧线再变尺寸，阵列按排展开/收束，叶轮分扇区错时。按剩余角度转向，避免动态目标跨越 180 度时翻面。`src/engine/camera.js` 的 `frameRibbon` 平滑取景余量，去掉中点折角。
- `tests/logic.test.js`、`tests/browser.mjs` 增补连续帧、减速、转向与中断、镜头、主题、首页入场、跨页与筛选定位回归。`docs/OBSERVATORY.md` 包含 Rhine `585ddda` 六条路径的采样方式、环转螺旋七个进度点的数据及取舍。Rhine 的 `turbine` 是档案阵列，不是独立的专注叶轮。没有改动参考仓库、数据和接口，没有提交或推送。

**2026-12-27 金属与左右卡片：**

- 用户最新原话：“我要的是参考仓库那种金属质感和配色，而且参考仓库的莫比乌斯环和双螺旋都更加修长，现在的太笨重了，还有那种3D模型和左右卡片内容的联动和交互，仔细研究一下参考仓库是怎么实现的”。查过 `_research/Rhine-Lab-Dashboard/web/rhine-motif.js` 的 `rl_finTransform/dnaTargetRecords`、双材质反射带，`rhine-orbit.js` 的 `assignCallouts/updateCalloutAnchors/highlight/pickFinAt` 及 `rhine-pages.js` 的 `syncHelix/highlight`、定时页扇区和投影引线，另查 `_research/YHMX/src/architecture/drawing.js` 色板。Rhine 用 240 片，左右按投影候选与纵向间距分配稳定锚点，SVG 引线逐帧跟随，账单分侧分组、金额改变横档粗细。Rysta 仍是 144 片，适配现有数据，没有复制 GPL 实现。
- `src/engine/surface.js` 的 `brushedMetal` 取代 `satin`，金属度 .84、切边粗糙度 .22、局部拉丝、反射亮暗带。`src/engine/ribbon.js` 的 `mobiusFrames/update/anchor` 拉长环带、片宽 1.17→.69，双螺旋沿切线摆放，三圈、17 度、轴长半径比 9.46/.82，金额编码到横档粗细。银白、锌、钢、石墨、暖银和 `#515955`；`src/engine/camera.js` 的 `frameRibbon` 对应调整取景。
- `index.html` 的 `#leaders`、`src/main.js` 的 `paintEntries/linkRow/projectRows`、`src/scene.js` 的 `createScene/render` 和 `src/style.css` 的 `.port`：1120px 起，任务、账本、随记至少两条时把后一半记录置于模型左侧，前半在右侧，无重复数据。悬停或键盘聚焦卡片、鼠标命中环片时显示当前一根跟随实例矩阵的引线，选中抽卡时隐藏；900px 以下保持上下布局。`tests/browser.mjs` 的 `frame/forms` 核对修长比例、两侧位置和投影，跨尺寸比较改为归一化采样。`docs/OBSERVATORY.md` 更新。

**2026-12-27 前一轮状态（已被以上金属版取代）：**

- 最新反馈是模型安全橙和荧光黄绿过重。`src/engine/surface.js` 的 `satin` 为独立实现的局部磨砂纹理、抛光切边与模拟柔光反射，不是真实透射。`src/engine/ribbon.js` 的 `createRibbon/update`、`src/data.js` 的 `cardRows` 和 `src/style.css` 的 `.rotor-time` 改用暖白、烟灰、石墨、低饱和状态色和细嵌线。`src/island.js` 的 `makeIsland/observatory` 与 `src/scene.js` 的灯光沿用 YHMX `pigment` 和沙盘布光。导航、侧栏保留参考色板。`docs/OBSERVATORY.md` 已同步。
- `src/engine/motion.js` 的 `createDrive/createSignals` 使用 YHMX `Spring` 控制叶轮、记录波纹、高亮及抽卡。`src/engine/ribbon.js` 的 `update/recordAt/select` 按任务状态、账目金额及分类、档案过滤结果响应。48 笔以内双螺旋按整组映射；超过 144 条时模型显示代表记录，列表与翻页仍能访问全部。
- `src/scene.js` 的 `render/skipIntro/complete` 让首页拆层合拢、直达业务页由刻度圈展开，透明度跟随同一进度。`src/main.js` 的 `linkRow/finishDue`、`src/ui.js` 的 `dashboard`、`index.html` 与 `src/style.css` 支持列表与环片双向预览、叶轮中心启停与不可点击的完成提示。配色来源和动效见 `docs/OBSERVATORY.md`，操作见 `README.md`。
- `tests/logic.test.js`、`tests/browser.mjs` 覆盖整组映射、分类波纹、键盘高亮、长列表定位、开场跳过、运行/暂停连续帧及完成后刷新。没有改动参考仓库、存储键或模型接口，工作树未提交。

**2026-12-26 状态（覆盖下方历史中的外套校准带、地景下沉、任务/专注特写和首页点环抽卡）：**

- `src/island.js` 的 `observatory/makeIsland` 删除半透明套带及锚轴。`src/scene.js` 的 `stationFrame/render/setView` 仅在首页首次创建并绘制地景，离开暂停，返回保留原姿态。`src/engine/camera.js` 的 `frameStation/frameRibbon` 独立取景，替代 `createCameraRig`。
- `src/engine/ribbon.js` 的 `mobiusFrames/createFold/createRibbon` 以闭合样条等弧长取样，144 个带倒角的环片沿横向双孔轨迹半扭转，三组权重可中途转向。`src/data.js` 的 `cardRows` 统一任务筛选及抽卡；`src/main.js`、`src/ui.js`、`index.html` 的视图、计时和记录联动覆盖手机及桌面。
- `src/style.css`、`public/mark.svg` 更新昼夜色板、分站信号色和形态栏。`tests/logic.test.js`、`tests/browser.mjs` 更新回归；`README.md`、`docs/OBSERVATORY.md`、`docs/FUSION.md` 更新到现行设计。没有改动参考仓库、存储键或模型接口，工作树未提交。

**历史研发记录：**

工作目录 `C:\Users\Rysta\Documents\ChatGPT\项目`。用户最后指令“开始推进”，已接受先做 V0.2 的安排，不要再只出方案。原始完整项目书未在工作区找到，以 `docs/FUSION.md` 和新写的 `docs/OBSERVATORY.md` 为当前依据。

- `master` 的根提交 `de307f7`，本地标签 `v0.1.0`：在修改镜头之前已暂存 18 个基线文件，随后仅提交该索引，未推送。V0.2 工作树更改还未提交。`AGENTS.md` 是用户已有未跟踪文件，应保留。
- V0.1 工程文件 `.gitignore`、`package.json`、`package-lock.json`、`vite.config.js`、`index.html`、`public/mark.svg`：独立 Vite/Three.js 应用，排除参考项目与测试产物，拆分 Three.js 构建块。`README.md` 是启动与操作说明，`docs/FUSION.md` 是研究记录。
- V0.1 业务代码 `src/data.js` 的 `fresh/validate/interpret/finishTimer`，`src/ui.js` 的 `dashboard/entries/editForm`，`src/main.js` 的 `change/render/route/tick`，`src/models.js` 的 `localModels/ask/searchNotes`：任务、随记、专注、支出、备份、确认式离线指令和可选本机模型。`src/style.css` 为明暗主题及响应式布局。
- `src/island.js` 的 `makeIsland/terrain/observatory/railway/windmill`：已有三套地景、机械环、列车、分层与世界标注锚点，目前三站共享观测建筑，尚未精修青岚。`src/scene.js` 的 `createScene` 负责渲染、视图交互、灯光、拆层标注和资源释放。
- `src/island.js` 的观测环已完成 V0.2.1 精修：固定外壳、导轨支撑、任务外环、专注内环、独立机械臂、安全标识和原创参数化莫比乌斯校准环分层；青岚、赤峡、霁雪各有环体半径、材料色和运动相位配置。深色模式会给壳体/导轨/莫比乌斯带低亮自发光，并抬高待机导光层亮度。
- 本轮新增 `docs/OBSERVATORY.md`（视觉、技术美术与验收约束）、`src/engine/camera.js`（`createCameraRig` 将路由混合权重与用户自由机位分离）。`src/scene.js` 增加 `setView` 和插值相机，业务镜头暂停自转与隐藏标注，保留原视角。`src/main.js` 的 `setView/positionTools/route` 处理路由与 900px 断点。`src/style.css` 在桌面任务和专注视图让出 470px 面板空间、取消场景遮罩并淡出两侧信息，窄屏保持原工作流。
- `tests/logic.test.js` 新增镜头可逆与减少动态测试；`tests/browser.mjs` 新增任务/专注路由、专注画布避让侧栏、返回恢复标注与 `.work/desktop-focus.png` 截图。`tests/model.mjs` 是 V0.1 的可选真实向量模型检索集成测试。

本次融合已完成，以下内容取代前述仅有装饰性校准带、三站共享建筑的旧状态：

- `src/vendor/yhmx/` 引入 21 个 MIT 模块，`architecture/strata.js` 只保留实体地景分支；`public/licenses/YHMX-MIT.txt` 保留上游许可。`src/engine/field.js` 的 `buildField` 接入雪线观测站、海岸环线和赤沙阵列，五层拆分、列车/升降机/穹顶、桥和水面反射、天线跟踪均为 Three.js 实时模型。`src/island.js` 的 `makeIsland` 保留经典三站、拆分建筑和环体、修正半扭转接缝并释放反射器、线框和共享资源。
- `src/engine/ribbon.js` 的 `createFold/createRibbon` 以 144 片固定实例在总览、48 组双螺旋和 6×24 档案阵列之间过渡。`src/scene.js` 的 `createScene` 负责拾取、手势区分、抽出和地景下沉；`src/engine/camera.js` 区分地景和展开视野。
- `src/data.js` 的 `cardRows` 统一月份、检索和档案排序，`settings.field` 为可选布尔值，默认开启。`src/main.js` 的 `route/setView/pick/selectCard` 与 `src/ui.js` 的 `entries/cassette` 支持抽取、翻页、编辑、收回和只读专注记录。`index.html`、`src/style.css` 新增形态栏、桌面并排与手机上下布局、修正顶栏换行及减少动态。未改存储键、格式或模型服务。
- `tests/logic.test.js`、`tests/browser.mjs` 追加反向过渡、筛选、资源计数、触屏抽卡、无 WebGL 回退等回归；`README.md`、`docs/FUSION.md`、`docs/OBSERVATORY.md` 更新来源和使用说明。工作树未提交。

## 3. 已运行验证与真实结果

**近景筛选与卡片**：改前 `close-up filter unreachable: [data-act=filter][data-index="0"]`，中途 `empty task readout overlaps the lens controls`，901 px 下读数宽 130、可用 82。修复后 `npm test` 42/42，Vite `build + preview + tests/browser.mjs` 1685 模块，生产全套退出 0，4318 已关，4317 在线。`node .work/filter-cards.mjs` 五档 320/390/901/1120/1440 通过，录屏 12.266 秒、7 帧不同；`node .work/gutter-check.mjs` 42 组与 `node .work/ink-check.mjs` 48 组在窄屏收尾前通过。`git diff --check` 仅 CRLF 提示。实体设备、读屏和主观观感未验。

**让位动画**：旧版报 `side lists vanished without a staggered retreat`。改后开发端 `npm run test:ui` 全套通过，`node .work/gutter-check.mjs` 42 组通过。独立 Edge 1440×900 在 156 ms 时右首行 x 1129→1341，八张卡透明度为 0.56 至 0.76；手动放大、快速反向和抽卡均复位至 x 1129，两栏 scrollLeft 均为 0。`.work/retreat.webm` 已解码，8.466 秒。末次图纸底板和左栏横向溢出收尾后 `npm test` 42/42、`npm run build` 1685 模块、`git diff --check` 仅换行提示，独立 Edge 图纸下抽卡点周切换通过，截图 `.work/retreat-blueprint.png`。收尾后未重跑完整 UI，最新动画未跑生产预览和实体设备。

**放大避让侧栏**：改前 `pickup blocked by sidebars: {"width":777.625,"expected":1440,"buffer":778,"centered":true,"clear":false,"toolbar":false}`。`node .work/gutter-check.mjs` 七档宽度 × 三页 × 读卡和手动放大共 42 组通过，1440 桌面任务抽卡左右原栏分别绘出 12388、13557 个模型像素，抽检无侧栏遮挡。手机滚回记录时按文档坐标比较。`node .work/dock-motion.mjs` 1000 px 桌面收任务卡相邻帧最大横移 99→25 px，1000/1440 两档正常动画无左右裁边、侧栏遮挡或缓冲区宽度错帧。`npm test` 42/42，Vite 生产构建 1685 模块，4318 `tests/browser.mjs` 全套通过，预览已关。`node .work/ink-check.mjs` 48 组默认全景通过。两段新录屏在 Edge 各解码 7 个不同画面。实体设备、人工观感未验。

**亮银反光**：旧版报 `ledger sweep must add light`。`node .work/compare-glints.mjs` 同数据同相位对照，桌面浅色正向切月中点亮度增加超过 32 级的模型像素 14.0% → 21.4%，下降超过 32 级的像素 13.6% → 0.0%。桌面/手机模拟、明暗、正反向共 24 个切期采样均净提亮，结束后差值归零。`npm test` 42/42，`npm run build` 1685 模块，生产预览两种视口和主题下各切日周月共 12 次，模型平均亮度较前后帧均值提高 8.2 至 30.9 级，无页面错误，4318 已关。本次单独调整着色器未重跑完整浏览器套件，上一轮结果见下。

**四形态与近景**：改前 `archive fills 145% of row pitch`、`tasks breaks before slot 0`、`zoom is still confined between the sidebars`。`node .work/compare-glints.mjs` 在同相位同数据下比较有无切期，桌面中点绿色通道差超过 32 级的模型像素占比，浅色 0.8% → 27.6%，深色 0% → 25.9%；有记录阵列同帧覆盖约 22.4 万 → 11.4 万像素。`node .work/zoom-review.mjs` 首版单栏跳变 200px 且缓冲区和 CSS 宽度错帧，修正后本次采样 1000/1440px 最大相邻位移 29/1px，无宽度错帧。`npm test` 42/42；生产构建 1685 模块，4318 `tests/browser.mjs` 含所有子套件通过，预览已关闭。`node .work/ink-check.mjs` 默认 48 组无裁边、标记重叠 0。手动缩放 280% 三页各 8 次跨宽度验证通过。`node .work/optical-review.mjs` 桌面和手机模拟 32 帧均非空、无前景涟漪，最小边距分别 20/7px；两段录屏各 7 个解码时间点画面有变化。`git diff --check` 仅换行提示。未验实体设备、读屏、用户主观体验。

**自然切期**：旧版报 `twisted or contracted helix at frame 0`、`archive sheet turned or slid sideways`，中间版捕获 `split between adjacent archive columns`、`second peak: expenses`。修正后 `npm test` 39/39，生产构建 1685 模块和 4318 `tests/browser.mjs` 通过，`node .work/ink-check.mjs` 48 组通过。演示数据 180 帧同相位对照，螺旋骨架无偏移，阵列附加抬升最大 0.14、相邻列差最多 0.011。两种视口两模型共 16 帧 WebGL 采样有变化、无前景线、最小边距 11 px。两段新录屏各 7 个时点解码通过。实体设备和主观体验待验。

**触控补验**：改前 320 px 下选中按钮高 34 px，其余高 44 px，新增用例报 `workspace period button shrank on selection`。单跑 `gestures` 在测绘处曾 `Timeout 7000ms exceeded`；在帧回调前触发点击复现 `The radius provided (-0.104107) is negative.`。修复后 320/390/900/901/1440 五档共 95 次选择高度均正确，8 次同帧测绘无异常，结束后前景像素 0。`npm test` 36/36、开发端单跑 `gestures`、Vite `build + preview + tests/browser.mjs`（1685 模块，4318 已关）、`node .work/ink-check.mjs` 48 组通过。独立无头 Edge 演示模式真实走时 62.856 秒，72 次周期切换、9 次抽卡 ID 正确，12 次采样无前景线；在随记页到期后专注历史 2→3、当日 60→61 分钟，个人存储键为空。未验实体手机、读屏、长期功耗和用户审美。

**分形态周期动作**：改前 `unexpected ring over dashboard cards`，专注切月约 300 ms 前景 14707 个非透明像素。中间测试 `amplified turn: 1.1215905340817447` 和 `period animation blocked the task action`，修复后 `npm test` 36/36，Vite `build + preview + tests/browser.mjs` 1685 模块，全部通过并关闭 4318。`node .work/ink-check.mjs` 48 组通过；`node .work/ripple-review.mjs` 桌面和手机模拟各四页，每页正反向共 4 次采样，前景无波纹、模型像素变化、边缘至少 4 px。Edge 解码两段录屏各 7 个时点均不同。`git diff --check` 仅 CRLF 提示，两份参考检出干净。未测实体手机、长期功耗及用户审美。

**周期扩散**：中间测试先捕获 `missing paired crest: tasks` 与工作台图表未参与波纹的断言失败。最终 `npm test` 34/34，`npm run build` 1685 模块，4318 生产预览 `tests/browser.mjs` 全部通过，临时预览已关闭。`node .work/ink-check.mjs` 48 组默认标记与模型重叠 0；`node .work/ripple-review.mjs` 桌面浅色与模拟手机暗色各四种形态，波纹半径先增后减、真实模型像素变化、无裁边、结束无残影、演示未写个人存储键。两段 WebM 已用 Edge 分别解码 7 个不同时间点。实体手机、长期功耗与主观美术未验。

**金属与周期交互**：`npm test` 32/32，Vite `build + preview + tests/browser.mjs` 1685 模块，新增 `periodMotion` 与全部原有生产回归通过，4318 已关。`node .work/ink-check.mjs` 48 组通过，标记覆盖模型 0。`node .work/period-film.mjs mobile` 390×844 连切月日周，专注画布截图 50981 / 50431 / 50981 字节，前后逐字节相等。无头 Edge 解码 `.work/period-metal.webm` 1440×900，19.2 秒，6 帧采样均有效；直接 file URL 像素读取触发跨源 `SecurityError`，改用本地文件输入生成 Blob URL 通过。`git diff --check` 仅 CRLF 警告，4317 入口 HTTP 200。未验实体硬件、主观美术与长期功耗。

**卡片与周期**：`npm test` 31/31，Vite 构建 1685 模块，4318 生产 `tests/browser.mjs` 全部通过，预览已关。开发版 `npm run test:ui` 通过后另做了只读助手汇总复用与首页任务日期，最终以生产版为准。已复现并修复翻周丢焦点、专注左栏 `60 MIN TODAY` 与右侧周统计不一致、本周支出误算为当天。`node .work/ink-check.mjs` 48 组默认标记与模型重叠 0；独立 Edge 在 320/390/901/1120/1440 五档宽度、两主题三周期检查首页和账本切换无溢出。未测实体设备及读屏。

**2026-12-28 补验**：

- 改前 `pending task disappeared before completion feedback`，`hover overrode manual scrolling`（右栏 580 px 退回 199 px），`unnamed archive panel`，`toast overlaps navigation in the safe area`。中间版有 `completion feedback moved away from the last task without WebGL`、`last completion mark scrolled out of view`。交叉点重复拾取测试曾报 `auto reveal scrolled the other column`，改为从左右引线读取两处独立投影并核对 ID。修复后 `journey` 通过。
- `npm test` 28/28，`npm run build` 1685 模块；开发版 `npm run test:ui` 与 4318 生产预览 `tests/browser.mjs` 均退出 0，临时预览已关闭。`node .work/ink-check.mjs` 48 组通过，模型与默认标记交叠为 0。Edge 模拟 320 px 宽、底部 34 px 安全区，提示距导航 18 px；缩至 280 px 高时四类表单可滚动保存。无障碍树确认四页和四种弹窗均有名称。`.work/task-feedback.png` 为桌面与手机模拟三帧（中间帧冻结在 40 ms）。实体手机、真实软键盘、读屏播报、真实生成模型和长期功耗未验。

**本次最终验证**：

- 初测 A1/A2/A3 已过，`journey` 报 `waiting for locator('#cassette :focus') to be visible`。追加测试曾报 `no persistent retry on the workspace`（实际“暂停专注”）、`pickup stole focus from the search field`、320 px `overflow: ['figure']`、横滑未切 ID、滑后收卡等待 `data-card=closed` 超时。已修复。首次生产回归误将站内返回也当作冷启动，现将冷启动网络和返回后停绘分开验收。
- `npm test` 28/28，`npm run build` 和最终 Vite `build` 1685 模块通过；`npm run test:ui` 及 4318 生产预览 `tests/browser.mjs` 均退出 0，包括基础画面、editing、journey、gestures、ledgerChecks、assistantChecks。4318 已关闭；4317 演示入口 HTTP 200。`node .work/ink-check.mjs` 48 组通过，默认模型与图纸标记重叠 0、无溢出。`git diff --check` 仅 CRLF 警告。
- `node .work/gesture-recovery.mjs`：减少动态归档后恢复待机；两种动效模式中勾选、筛选和抽卡各 30 次，点击至第二个 rAF 的 P95 为 12.2 至 16.4 ms，非物理屏幕显示时间。`node .work/gesture-benchmark.mjs stress`：无头 Edge 1440×900，任务稳态/运行中专注各 3 秒，绘制间隔 P95 为 30.5/30.4 ms，阅读和专注待机各 2 秒零绘制；减少动态下切页抽卡 100 次，ID 均正确、上下文无丢失，6 次采样缓冲区/纹理/程序均为 23/5/3，强制 GC 后 JS 堆 7.44 至 7.67 MiB。
- `node .work/experience-review.mjs`：`.work/experience-frames.png` 五帧、`.work/experience.webm` 连续演示（1440×900，18.833 秒）。本机精简版 ffprobe 不支持这些格式，已用 Edge 解码图片并播放视频、6 个时点像素抽样通过。未跑真实生成模型、实体触屏、读屏或长期功耗测试。

**以下为历史验证**，计划书阶段的 A1/A2/A3 已在上述测试中转绿。

抽卡避让：改前 `wings did not clear the sheet`，1440 px 时左右内沿始终为 311.19/1128.81。中间版 `previewNote` 等待 `#world[data-card=closed]` 超时，实测回位事件在静止指针下重开预览，改用实际移动后两侧复测通过。`npm test` 27/27，最终 Vite `build + preview + tests/browser.mjs` 通过，4318 已关闭。独立 Edge 减少动态模式 320 至 1920 八档宽度 × 任务、账本、随记均通过，另测了中断、跨断点、切页和键盘预览。双栏内沿各退约 29 至 36 px。未验实体手机。

最新：旧版 `npm run test:ui` 报 `dominant backdrop: {"coverage":0.17858958021817753,"blue":45078}`。过渡版侧刻度与模型最多重合 79 个像素，改为对角短尺；镜片用例改为等到下一帧移动到位后检查。`npm test` 27/27、开发版 `npm run test:ui`、最终 Vite `build + preview + tests/browser.mjs`（1685 模块，4318 已关闭）通过。`node .work/ink-check.mjs` 在独立 Edge 上下文、减少动态、320/390/901/1120/1440/1920 六档宽度 × 明暗 × 四页共 48 组，默认底图偏蓝像素及标记与模型重叠均为 0，WebGL 非空且未裁切。`git diff --check` 仅 CRLF 提示，4317 演示入口 HTTP 200。未验实体手机及用户主观审美。

2026-12-27 最新验证：

- **保留模型与建筑长卷**：改前 `missing architectural panorama: 0.001331582548870929`。改后 `npm test` 27/27，下面的 `build + preview + tests/browser.mjs` 命令退出 0（1686 模块，4318 已关闭），`git diff --check` 仅 CRLF 警告。独立 Edge 检查 320/390/901/1440/1920 四页，操作栏无溢出；直接读 WebGL 全景像素非空。1920×680 任务页左上区域 44 个深色底图像素与模型重合，1440×900 专注页 4 个，尚未区别是否文字或构造线；下沿建筑与模型也有少量投影交叠，需再排查。已截图但未人工审美确认，真机未验。没有做完整 3D 城市场景或围绕选中对象的自由旋转。
- **定点变焦与图版**：改前 `neon labels or wheel ignored`，三个标签检测和缩放均为 false，`no optical push before pickup`。中间捕获 `premature unfolding: notes`、`tasks at 541x870 (-1, -1): 0 visible`，已处理。最终 `npm test` 27/27，`npm run test:ui` 和下方 `build + preview + tests/browser.mjs` 均通过，1685 模块，4318 关闭，4317 返回 200。独立 Edge 在 390/1440 宽四页全景直接采 WebGL 像素，连续帧均非空、有变化、边缘有余量；7 档宽度 × 4 页图层对齐，横/纵/斜双指、取消后再点、减少动态、输入框绕过快捷键与无 WebGL 保存随记通过。按 428×264 / 手机高 222 在内存采样 1296 条全景抽卡路径，选中片越界和翻面均为 0（不含允许出画的背景）。`git diff --check` 仅 Windows 换行警告。实体设备、长期性能与人工美术未验。
- **交互镜头与数据卡**：改前 `no depth change: tasks`；中间遇 `no clearance: notes`，并发现账本自转干扰静态复位比对。加大邻片让位并在测试中锁定记录停止自转。最终 `npm test` 24/24，下方 `build + preview + tests/browser.mjs` 生产回归退出 0（1684 模块，4318 已关闭）。独立 Edge 在 320 至 1920 px 十档宽度检查八位整数加两位小数的人民币显示，单行无横向溢出；暗色、长随记独立滚动、减少动态、连续七次切页通过。按新版桌面卡片 428×264 和手机高度 222 在内存调整 `.work/pickup-check.mjs` 后运行，三种画布×三种形态×144 槽共 1296 条路径，clipped、flips 均为 0。`git diff --check` 仅换行提示；实体设备、用户主观美术和长期运行未验。没有已知构建或测试失败。
- **独立演示**：改前 390px 宽工作台覆盖任务区约 351px，返回首页 `timers: 0`，按左右键显示 `stations is not defined`，时钟跨分钟为 `15:11 / 15:10`。改后 `npm test` 23/23，`npm run build`、开发端 `npm run test:ui` 及下方 4318 生产预览回归通过。独立 Edge 检查桌面与触屏模拟共 8 张业务截图，模型像素非空、列表数正确、无横向溢出；手机间距 30px。模拟 25 分钟演示专注后今日累计 85 分钟，个人存储键仍为空。演示前后已有测试存档逐字一致。未测实体设备。
- **导轨、镀膜与抽卡**：`tests/browser.mjs` 改前报 `focus rail clearance at 1440px: -195.203125px`、`opaque plate faces: desktop-mobius`，调试时捕获 `leaders returned before the plate`；`tests/logic.test.js` 捕获 `premature unfolding: tasks` 和 `clipped expenses at 11`。修复后 `npm test` 21/21，`npm run build` 和下方 `build + preview + tests/browser.mjs` 生产回归退出 0，1682 模块，主 JS 161.40 kB，4318 已关闭。桌面任务环符合半透明内部像素判据的比例从约 1.4% 提高至 36.5%，不是实测物理透射率。`git diff --check` 仅换行提示，4317 返回 200。
- **首页工作台与专注去重**：`npm test` 22/22、`npm run build`、`npm run test:ui` 通过。首页冷启动资源检查不再请求 `scene/three/field/island`；桌面 1440×900 与移动模拟 390×844 无横向溢出。专注页可见 `time-left` 为 1 个、可见开始/暂停按钮为 1 个、设置按钮为 1 个，导轨无时间文本，右侧保留历史。
- 独立矩阵检查覆盖 320×244、778×698、1080×428 三种画布、三种抽卡形态各 144 个槽位，共 1296 条路径；修正插值和预留空间后采样未见越界或翻面。独立 Edge 在 320 至 1440 px 七档宽度检查长任务、长随记、大额账目与导航配色。未测实体设备，仍待用户视觉反馈。

- **背景、叶轮与金属增强**：`npm test` 20/20，`npm run build` 通过（1682 模块，主 JS 159.11 kB）。独立背景取色脚本覆盖桌面/手机、浅色/暗色、总览和四业务页共 20 组，正文、根元素、页头和 `theme-color` 全部一致。生产 `tests/browser.mjs` 通过桌面、触屏、减少动态、无 WebGL、计时和存档回归；桌面约 32.8–33.5 FPS，触屏模拟约 33.5 FPS。独立 Playwright 命中叶轮悬停叶片 `slot 77`，导轨状态正确切换 `READY / RUNNING / PAUSED`，悬停前后 `#world` 边界完全一致。
- `.work/soak.mjs` 一轮 65 秒持续测试：首页与四业务页约 33 FPS，无上下文丢失；三次专注归档及刷新恢复通过。测试 Edge 使用 Intel 核显，GPU 进程共享内存峰值约 263.25 MiB，JS 堆峰值约 109.58 MiB；这些数值不代表独显、实体设备或整机峰值。
- **卡片联动**：改前切主题报 `Cannot read properties of undefined (reading 'dataset')`；左栏滚动后引线偏离 593 px，新增用例报 `leader detached from .port row 30`。预抬后点击报 `click must open the previewed fin`（`'1' !== '0'`），只改松开时拾取仍失败，实测 `pointerdown` 与 `pointerup` 间发生侧栏 `focusout`，故在按下时锁定。最终 `npm test` 20/20，使用下方 Vite `build + preview + tests/browser.mjs` 单行命令退出 0，1682 模块、主 JS 158.18 kB，桌面/触屏模拟首页约 33.4 / 32.7 FPS。通过桌面、触屏、像素、计时、备份、模拟聊天和 WebGL 回退。另用 4317 独立上下文检查任务 16、账本 13、随记 16 个点，45/45 预览与点击一致，拖动取消；1120、1119、901、900、390、1440 px 切换引线坐标无异常。参考仓库工作树干净，YHMX 三处许可哈希一致。
- `node .work/station-stress.mjs`：独立无头 Edge 1440×900，4319 生产预览 57.63 秒切换 300 次。三站每次返回均为 88/3、84/4、87/3 份几何体/纹理，无上下文丢失。CDP `Runtime.getHeapUsage` 每次换站后 JS 堆采样最高 347.45 MiB；第 6、60、120、180、240、300 次在雪线强制 GC 后分别为 8.31、9.45、10.07、9.82、10.00、10.09 MiB。不是整机或显存峰值，不代表长时间运行或实机。4318、4319 临时预览均已关闭。

- **统一主题与互转**：改前在 1440×900 实测任务→专注画布中心 x 从 720 变成 485；原版速度、尺寸测试失败，首页跳转等待 `#world[data-form=mobius][data-intro=assembling]` 超时。中间版本复现 `fin 107 flipped en route to focus on frame 34` 和镜头中点不连续。修复后 `npm test` 18/18；下方 Vite `build + preview + tests/browser.mjs` 最终退出 0，1682 模块、主 JS 156.11 kB，4318 已关闭。通过桌面、触屏模拟、减少动态、无 WebGL、业务和交互回归。`git diff --check` 仅换行提示；4317 返回 200。
- `.work/compare-motion.mjs` 用本地 Rhine 诊断接口与 Rysta 实例采样；`.work/framing.mjs` 核对 4 条入场及 12 条互转的矩阵变化和取景余量。`.work/motion-sheet.mjs` 在独立 Edge 上下文生成 `.work/{desktop,mobile}-transitions.png`，桌面与手机模拟各 48 个非空画布样本，中心分别为 (720,483) 和 (195,229)。这些脚本和截图仅本地保留，非发行依赖。未测实体设备，未进行人工美术验收。
- **金属版**：`npm test` 14/14，`git diff --check` 仅 CRLF 提示。下方 Vite `build + preview + tests/browser.mjs` 构建 1682 模块，主 JS 155.01 kB。初次 UI 在画布宽度改变后报 `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: 34125 !== 42525`。仅改测试为 160×120 归一化取样与文档，复用同一份生产构建于 4318 运行 `tests/browser.mjs` 退出 0，预览已关闭。包含桌面、模拟触屏、双孔、卡片聚焦引线、四形态、相机、抽卡、计时、备份和无 WebGL，首页约 33.6 / 32.8 FPS。另在 4317 独立 Playwright 上下文验证 1440×900、减少动态，任务/四笔模拟账目/随记左侧悬停和抽卡正确，输出 `.work/metal-{tasks,expenses,notes}.png`。桌面环带边界约 716×269，手机模拟 359×135。4317 返回 200。未测实体设备、真实生成模型及人工美术验收。
- 材质调整后 `npm test` 14/14，下方 Vite 生产构建与 `tests/browser.mjs` 通过（1682 模块、主 JS 153.04 kB）。`frame` 用模型亮度分位差和高饱和亮色占比验收，隐藏倒计时 DOM，保留裁切、双孔、动态和交互检查。原版触发 `bright pigments dominate the glass: desktop-mobius`（约 5.47%），调整后桌面莫比乌斯环低于 0.01%，运行中叶轮桌面约 0.63%、触屏模拟约 0.85%。数字不替代人工美术验收。
- `npm test` 14/14，`git diff --check` 仅 CRLF 提示。初次开场测试复现 `AssertionError [ERR_ASSERTION]: skipping intro must keep the deep link`（`'home' !== 'tasks'`），修复后第一次 Esc 留在任务页，第二次返回首页。
- 下方 Vite `build + preview + tests/browser.mjs` 命令退出 0，1681 模块，主 JS 151.13 kB。桌面和模拟触屏通过四形态、连续帧启停、抽卡、备份、模拟问答；另通过 30 笔账目定位、键盘高亮、模拟截止后刷新仅一条记录、减少动态、经典站和无 WebGL 编辑。首页分别约 32.7 / 33.5 FPS，两轮换站回到 88 份几何体、3 张纹理。
- 另用 Playwright 在 4317 直达四个业务页，桌面和触屏模拟共 8 组，开场与成形的画布 alpha 采样均非空且有变化，首帧几何体不超过 4。两份参考仓库工作树干净，原始、公开和构建的 YHMX 许可 SHA-256 一致。实机、长期压力与真实模型未重测。

2026-12-26 验证：

- `npm test` 10/10，`git diff --check` 仅 CRLF 提示。初次权重反转测试出现 `Expected values to be strictly deep-equal`，已改为按实际写入的 Float32 权重求镜头均值，原断言通过。
- 本节下方 Vite `build + preview + tests/browser.mjs` 单行命令通过（1680 模块，主 JS 146.90 kB）。Edge 桌面和触屏模拟均通过三站、四形态、抽卡、过滤、换页、计时、备份恢复、模拟问答；减少动态下直达任务只加载 3 份几何体，昼夜、经典站点及无 WebGL 保存通过。开发端口 4317 返回 200，临时预览 4318 已关闭。
- 桌面 / 手机模拟：雪线首页模型覆盖率 24.81% / 25.02%，约 32.7 / 32.8 FPS，两轮切站均回到 88 份几何体、3 张纹理。环带覆盖率 26.51% / 31.12%，两孔中心透明、边缘无裁剪。截图 `.work/{desktop,mobile}{,-mobius,-turbine,-helix,-archive,-card}.png`、`.work/mobius-night.png`。实体设备、长时压力、真实模型未重测。

历史融合验证：

- `npm test` 9/9 通过；`git diff --check` 无空白错误，仅 Windows 换行警告。两个 `_research` 仓库 `git status --short` 均为空。上游 LICENSE、`public/licenses/YHMX-MIT.txt`、`dist/licenses/YHMX-MIT.txt` 的 SHA-256 相同。
- 本节下方的 Vite `build + preview + tests/browser.mjs` 单行命令已重跑并通过（1679 模块，主 JS 144.73 kB）。Edge 无头桌面/触屏模拟均通过旋转、拆层、换站、双螺旋、卡阵、抽卡翻页、编辑、返回、备份恢复及模拟聊天。减少动态下额外验证首页点环片、经典地景重载、禁用 WebGL 后仍可保存随记。截图在 `.work/{desktop,mobile}{,-helix,-archive,-card}.png`，另有 `.work/compare-{0..5}-{day,night}.png` 同机位采样，不等同于人工美术验收。
- 雪线总览透明背景的实际模型覆盖率：桌面 27.90%、手机模拟 28.07%；按 WebGL 实例绘制约 33.5 / 32.7 FPS，旧记录 165 FPS 是浏览器回调频率。两轮换站均回到 92 份几何体、3 张纹理。`blank model: desktop-night`（旧颜色判据）、`clipped model: desktop-station-1`（换站提示入镜）、`blank model: classic`（首帧采样）均已处理，最终无失败项。没有测试长时间内存峰值、实体手机或真实生成模型。

历史基线（以本次最新验证为准）：

- `npm test`：基线 5/5 通过，改动后 6/6 通过。`npm run build`、`npm run test:ui` 在 V0.1 阶段已通过。
- V0.2 最后实跑 `node --input-type=module -e "import {build,preview} from 'vite';await build();const app=await preview({preview:{host:'127.0.0.1',port:4318,strictPort:true}});process.env.BASE_URL='http://127.0.0.1:4318/';try{await import('./tests/browser.mjs')}finally{await app.close()}"`：生产构建通过，1655 模块、2.10s，主 JS 48.41 kB，Three 核心与渲染块 180.27/358.59 kB。Edge 无头回归通过，桌面 1440×900 画布彩色像素约 19.98%，手机模拟 390×844 约 20.62%；旋转、移动、拆层、镜头、存档、搜索、计时、模拟聊天与多尺寸布局通过。`.work/` 下的截图会被下次覆盖。截图和像素断言不等于已完成人工美术评审。
- 追加回归：`npm test` 7/7、`npm run build` 通过；`npm run test:ui` 通过三站采样、莫比乌斯环存在性、昼夜同机位画布差异、任务关联专注、暂停冻结/恢复递减、桌面/手机布局。加入莫比乌斯带后当前桌面画布 FPS 约 165.7，手机约 166.1；青岚画布彩色像素比例约 20.89%，无裁剪。
- `Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4317/` 返回 200，开发服务已在本机后台运行，预览 4318 已关闭。V0.1 禁用 WebGL 回退实测可打卡；本轮未重测回退。真实硬件性能、长期内存、物理手机和真实生成模型未验证。
- 初次提交失败 `Author identity unknown` / `fatal: unable to auto-detect email address (got 'Rysta@RYSTA.(none)')`；仅为本次提交传 `git -c user.name=Codex -c user.email=codex@localhost commit ...` 后成功，未修改全局或仓库身份。无待修复的已知构建/测试失败。
- V0.1 `npm run test:model`：临时 Ollama 最初 `locator.waitFor: Timeout 60000ms exceeded.`，以 `OLLAMA_KEEP_ALIVE=1m` 重启后 `/api/embed` 200，8.67 秒，首条为电路测试记录。测试服务已关。V0.2 未动模型接口，未重跑真实向量测试。

## 4. 未完成事项与下一步第一条指令

**近景筛选与卡片优先**：执行 `git status --short --branch --untracked-files=all`。演示 `http://127.0.0.1:4317/?demo=1#tasks` 和 `.work/filter-cards.webm`，新截图 `.work/filters-1440-{list,link,pending,reader}.png`。下方列表动画的生产回归已补完，等用户反馈和真机验收。

**列表动效优先**：执行 `git status --short --branch --untracked-files=all`。最新演示 `http://127.0.0.1:4317/?demo=1#tasks` 和 `.work/retreat.webm`，下方 `reading-*` 仅代表改动前。下一步按用户反馈调整节奏，或用第 3 节的 Vite `build + preview + tests/browser.mjs` 命令补最终生产回归。

**侧栏修复优先**：先执行 `git status --short --branch --untracked-files=all`。演示 `http://127.0.0.1:4317/?demo=1#tasks`，点环片、翻页、收回后再手动放大比较。最新录屏 `.work/reading-1440.webm`、`.work/reading-1000.webm`，截图 `.work/desktop-task-pickup.png`、`.work/gutter-*.png`。待用户观感反馈与设备实测，不重复前面的模型美术改动。

**亮银反光优先**：运行 `git status --short --branch --untracked-files=all`。账本看 `http://127.0.0.1:4317/?demo=1#expenses` 和 `.work/silver-desktop.webm`、`.work/silver-mobile.webm`，均含两种主题。`optics-*` 仅其余三种模型和近景仍适用。待用户体验反馈。

**四形态与近景优先**：运行 `git status --short --branch --untracked-files=all`。体验 `http://127.0.0.1:4317/?demo=1#expenses`，最新录屏 `.work/optics-desktop.webm` 和 `.work/optics-mobile.webm`，截图 `.work/optics-*.png`；旧版 `period-natural` 不再代表当前效果。等待用户反馈和真机验收。

**自然切期优先**：运行 `git status --short --branch --untracked-files=all`。体验 `http://127.0.0.1:4317/?demo=1#expenses` 和 `#notes`，只看 `.work/period-natural-desktop.webm`、`.work/period-natural-mobile.webm` 和同名前缀的截图，等待用户反馈。下方 `period-forms` 录屏中账本与随记已过时。

**录屏已刷新**：触控修复后 `node .work/ripple-review.mjs` 通过，下面两个 `period-forms` 录屏均已用 Edge 解码，各 7 个时间点画面不同。四页正反切换共 32 帧采样无周期涟漪线，桌面最小边距 20 px、手机模拟最小 3 px（随记），未裁边。上节旧版的 4 px 为当次采样值。

**分形态周期动作**：先执行 `git status --short --branch --untracked-files=all`。演示 `http://127.0.0.1:4317/?demo=1`；最新录屏 `.work/period-forms-desktop.webm`、`.work/period-forms-mobile.webm`，截图 `.work/period-forms-{desktop,mobile}-{home,tasks,focus,expenses,notes}.png`。本地验收已完成，等待用户体验反馈和真机验收。`ripple-*.webm` 等旧录屏已过时。下方为历史。

**金属与周期交互**：先执行 `git status --short --branch --untracked-files=all`，查看 `.work/period-metal.webm`、`.work/period-{mobius,turbine,helix,archive}.png` 和 `.work/mobile-period-tasks.png`。本轮本地验收已通过，等待视觉反馈；根据反馈再微调反射和切换幅度，不重复实现。

**卡片与周期**：先运行 `git status --short --branch --untracked-files=all`，查看 `.work/cards-1440-light.png`、`.work/cards-390-dark.png` 和 `http://127.0.0.1:4317/?demo=1`，等待用户审美反馈及真机验收。以下为先前交接。

**新会话优先**：

1. `git status --short --branch --untracked-files=all`，读 `docs/EXPERIENCE.md` 的执行状态、`docs/OBSERVATORY.md` 和待改模块。先核对实际工作树，已有回归无需重写。
2. 请用户结合 `.work/task-feedback.png`、`.work/experience-frames.png`、`.work/experience.webm` 和独立演示反馈。待办收起、手动滚动打断模型定位已有回归；待真机核验触摸、软键盘遮挡、安全区、读屏以及持续运行。不要未获许可把本地服务开放到局域网。
3. 若有新问题先写复现，再跑 `npm test`、构建和生产预览 `tests/browser.mjs`；画面变化另跑 `node .work/ink-check.mjs`。下方为历史说明。

1. 执行 `git status --short --branch --untracked-files=all`，确认工作树；演示入口 `http://127.0.0.1:4317/?demo=1`，可直接加 `#tasks`、`#focus`、`#expenses`、`#notes`。本轮请求已完成，等用户对卡片和镜头幅度的反馈，不要把演示账目写入个人存档。
2. 如继续做视觉优化，优先检查 `.work/{desktop,mobile}-blueprint.png`、`.work/{desktop,mobile}-near.png`、`.work/{desktop,mobile}-reading.png`。`atlas-*`、`inspection-*` 是最后一次票签微调前的采样。若要使用上游游戏原图或音乐，先请用户提供有权使用的素材。
3. 实体设备帧率、整机与显存峰值、长时间运行、人工美术验收和真实生成模型仍未验证。

## 5. 关键约束与已排雷结论

- 不把 `.panel-controls` 加回手动近景的退场选择器。测试用实际鼠标命中检查，DOM `.click()` 会绕过遮挡。切期保留仍匹配的记录，不能只靠标题是否改变判断筛选生效；核对状态计数、页码与 ID。
- 动画只移动各条目，不变换 `#panel` 或 `.port` 滚动容器。侧栏约 390 ms 才到 `visibility:hidden`，检验退场途中是否挡模型须看 `elementFromPoint` 和画面，不能用旧 `.work/dock-motion.mjs` 中单纯按 `visibility` 判定的 `blocked`。图纸底板不能盖到上移的筛选工具。缩放、抽卡与悬停预览仍是三条独立路径。
- 桌面 `.magnified` 对应手动近景，`.reading` 对应从全景固定抽卡，须保留到实际归位。随记悬停只预览，不隐藏触发行或推近。画布宽度变化必须先同步绘制缓冲区再绘制，正交相机仍按 `.stage` 原宽计算像素比例；不要将画布直接拉伸。`ledgerLight` 与透明片按 `order` 一起上传，业务拾取读逻辑槽位。Rhine 的 `turbine` 是档案而非计时叶轮。

- 帧回调时间戳可能早于同帧点击时的 `performance.now()`，测绘半径不能直接使用未限幅的差值。测绘工具的主动扫描和已移除的周期涟漪线是两件事。

- 不恢复可见周期涟漪线。日、周、月按 600/720/820 ms 转向，`setPeriod` 只在范围改变时发出过渡，普通重绘不重播。`signals.moving` 包含切换时间。反切从当前转角插值，禁止直接叠加；不对包含按钮的 `.slip-body` 做 `clip-path`。双螺旋复位须和同一时刻的自转姿态比较。

- 周一至周日，专注按结束日期；任务按记录日期而非完成时间。`periods` 仅内存，未指定 anchor 跟随午夜；概览沿用混合口径，选日、周、月后才统一。所有日期的待办需要「全部」周期加「待办」状态。不实现自动重复。不要重建周导航按钮，否则连续翻期丢焦点。

- 跨窗口冲突测试必须在隔离的临时浏览器上下文里用两个同源普通页面；`?demo=1` 不读取个人存档且跳过跨窗口同步，不能复现 A2。不要自动启用草稿持久化。视觉基准为 Rhine，《众生行记》仅参考局部元素与 UI 动效，不恢复建筑长卷。最新截图 `.work/ink-1440-light-tasks.png`、`.work/yield-tasks.png`、`.work/yield-notes.png`。
- `ribbon.root` 挂在相机下，直接移动相机看不到相对运动。必须在 `transit` 和抽卡前变换环片，保持 `poses`、`anchor`、拾取及透明排序共享同一坐标。不要给画布整体加 CSS 变换。`.work/pickup-check.mjs` 文件本身仍是旧卡片尺寸。`homeDashboard` 数据小图不依赖 Three.js。
- 继续遵守根 `AGENTS.md` 的 78 至 80 轮交接规则。不要改动 `_research/Rhine-Lab-Dashboard` 或 `_research/YHMX`，不要重复已验证的上游实验。原始许可、运行证据和范围见 `docs/FUSION.md`。只复用 YHMX 的 MIT 程序化模型与动画模块并保留声明，三处为虚构地景而非游戏官方资产。没有移植 Rhine GPL 代码、品牌、预渲染美术或音频。
- 开发地址固定 `http://127.0.0.1:4317/`，可先检查是否仍在线，不在线才 `npm run dev`。`4173` 是 YHMX。浏览器 `localStorage` 的 `pirten.local.v1` 随端口隔离；用临时 Playwright 上下文，不清用户存档，不自动下载模型。仅发现 `nomic-embed-text:latest`，不是生成式聊天模型。
- `src/engine/` 与 `docs/OBSERVATORY.md` 尚未跟踪，`git diff` 看不到新文件内容；不要用 `git checkout` 或 `reset` 丢弃它们。参考仓库、`.work/`、`dist/`、`node_modules/` 不入版本控制。移动端和桌面遵循同一视图映射，无 WebGL 保留普通表单。基线可从 `v0.1.0` 重建。
