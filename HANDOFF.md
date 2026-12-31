# Rysta 的数字终端 · Project Observatory 交接

## 2026-12-31 · v0.5.2 发布上线（标签 CI 通过并部署）

1. **当前总目标与验收标准**：把 12-31 的最新功能（逾期改期与撤销、专注沉浸、首页天气、今日运势与签到等）作为 `v0.5.2` 提交、推送，经标签流水线 verify 后自动部署，线上可见 `V.0.5.2`。
2. **已完成改动清单**：版本号同步 `package.json`、`package-lock.json`、`index.html` 页脚、`README.md`。为慢速 CI 加固测试：`tests/browser.mjs` 两处 `data-intro=done` 等待放宽到 60 秒；`tests/study.mjs` 默认超时 45 秒、进入首页后等 `#startup` 隐藏、进入专注视图等待 45 秒；`tests/immersion.mjs` 的 `idle()` 先等 150ms 真实帧排空滚动后浏览器补发的 `pointermove`，再最多 3 轮 `fastForward(6000)` 判定沉浸，保留原断言。
3. **已运行验证与真实结果**：本地 `npm run verify` 退出 0：156/156 单测、1702 模块构建、工作台和全部 21 组浏览器检查通过，日志 `.work/release-0.5.2-verify.log`。推送 `fbbc241 release: v0.5.2` 与标签 `v0.5.2`；标签 run 52967309187 attempt 1 成功（verify + deploy），部署地址 https://bd9b1164.rysta-terminal.pages.dev 。实测线上首页为 `V.0.5.2`，引用的 `assets/index-*.js` 与本地构建一致。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。发布已完成，无需再动代码；后续功能从 `docs/DEPLOY.md` 的发布规则继续。历史 `v0.5.0`/`v0.5.1` 标签 run 分别因慢速超时失败，未移动或重打。
5. **关键约束与已排雷结论**：失败标签只增不改，修复必须配新版本号与新标签。CI 在 windows-latest 上跑 Edge 生产回归，比本机慢得多；涉及假时钟和 3D 入场动画的等待要留足冗余，涉及滚动的沉浸测试要允许浏览器补发指针事件。不要为测试方便削弱应用行为。保留个人存档、云端与只读 `_research/`。

## 2026-12-31 · 逾期改期、专注沉浸、首页天气与今日运势（本地生产验收通过）

1. **当前总目标与验收标准**：首页逾期任务可改期和撤销，专注运行中空闲 5 秒淡化周边，时钟下可查天气、切换城市和阅读今日运势。窄屏可点、跨日更新、演示隔离。
2. **已完成改动清单**：`src/main.js`、`src/ui.js` 接入改期、撤销和沉浸，`src/daily.js`、`src/weather.js`、`index.html`、`src/style.css` 接入天气和每日签。续接修复撤销后焦点落到 BODY、刷新后自动聚焦重置键导致不沉浸、横屏滚离计时器时档案仍淡化、长城市名挤掉天气描述。补 `tests/study.mjs`、`tests/immersion.mjs`、`tests/daily.mjs` 回归及 `README.md`。
3. **已运行验证与真实结果**：最终 `npm run verify` 退出 0，154/154 单测、1702 模块构建、工作台和 20 组生产浏览器检查、差异检查通过，见 `.work/p1-workspace-verify.log`。`.work/reschedule-focus.mjs` 两档键盘焦点与命中、`.work/daily-narrow.mjs` 九档布局与触控均通过。整站回归使用模拟天气，真实天气联调见上一轮简报，未测实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本地验收完成，预览 `http://127.0.0.1:4317/?demo=1`。未提交、推送或部署。
5. **关键约束与已排雷结论**：天气默认北京，城市偏好只存本地，演示页不读写偏好；测试窄屏要覆盖双字运势。改期后焦点回「逾期」，撤销后回原任务的对应按钮。保留已有工作树和未跟踪文件，不动个人存档、云端和只读参考目录。

## 2026-12-31 · P0 首页主操作与跨页快速记录（本地生产验收通过）

1. **当前总目标与验收标准**：首页概览仅突出一个主操作，按专注状态与到期待办推荐；各页可快速记录，关闭后不丢输入、不改变原页面，窄屏命令栏正确归位。
2. **已完成改动清单**：`src/data.js` 的 `dailyActions/studyResume` 优先当前专注，再按非示例待办最早到期日、重要性、学习进度选取。`src/ui.js` 的 `studyStrip/dashboard`、`src/style.css`、`index.html` 调整首页主操作和命令栏。`src/main.js` 的 `focusTask/quickCapture/restoreCommand/saveForm` 及键盘处理支持跨页记录、随记快捷保存和窄屏归位。回归见 `tests/logic.test.js`、`tests/study.mjs`、`tests/journey.mjs`、`tests/assistant.mjs`。本次续接核对产物并同步 `README.md`、本交接；保留下节 `tests/periods.mjs` 修复。
3. **已运行验证与真实结果**：`.work/p0-ui-verify.log` 复现 `command bar left the footer on tasks`（`0 !== 1`），修后 `.work/p0-ui-verify-2.log` 通过。已核对最终 `npm run verify` 日志 `.work/p0-final-verify.log`：151/151 单测、1700 模块构建、工作台和 18 组生产浏览器检查全部通过。续接用 Vite `build({build:{write:false}})` 比对 `dist/`：13 个构建文件名与日志吻合，连同 4 个静态文件，17/17 与磁盘内容逐字节一致，无增删。`git diff --check` 通过，仅有换行提示。未重复跑全套浏览器，未验实体设备。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本地 P0 验收完成，未提交、推送或部署。演示 `http://127.0.0.1:4317/?demo=1`，可在任务卡打开时按 `/` 记录，再按 `Esc` 返回原卡。
5. **关键约束与已排雷结论**：窄屏工具栏会移到 `.stage`，命令栏必须放回页脚 `.signature` 之后。收藏页保留 `Ctrl+K` / `⌘K` 搜索；输入法组字、编辑表单和已有弹窗不应被快速记录打断。保留原工作树、个人存档和云端，`_research/` 只读。

## 2026-12-31 · v0.4.1 拾取测试时钟修复（本地通过）与下一步体验建议

1. **当前总目标与验收标准**：让慢速 CI 也能检查任务旁展开、卡片过渡和日期栏位置及命中，保留应用动画与原断言；后续体验方向仅供用户选择。
2. **已完成改动清单**：仅修改 `tests/periods.mjs` 和本交接。`periodMotion` 在导航前安装 Playwright 时钟，进入任务后暂停，检查后恢复。`checkPeriodPosition` 用 `evaluateHandle` 保留起点及控件，按键后每次 `page.clock.runFor(16)` 再读取 DOM，按开卡/收卡目标停止，2 秒虚拟时间内未到达则失败。移除 `setInterval` 和页面全局采样状态。未改 `src/`。
3. **已运行验证与真实结果**：`.work/ci-master-041.log` 的原报错是 `the sheet did not unfold beside the visible task`。`node .work/period-slow.mjs 90 before` 在原版复现，任务旁展开采样为 0；修后 `node .work/period-slow.mjs` 和 `node .work/period-slow.mjs 90` 均通过，正常/每帧阻塞 90ms 各采到开卡 51 次（任务旁 5 次）、收卡 32 次。最终 `npm run verify` 退出 0：150/150 单测、1700 模块构建、主页与 18 组生产浏览器检查、差异检查通过，见 `.work/period-clock-verify.log`。未在远程 CI 复跑，未提交、推送或部署。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`，再看 `git diff -- tests/periods.mjs`，保留已完成的本地修复。用户最新问「下一步怎么优化使用体验」，建议优先让首页已有「今日行动」「接着学」只突出一项主要操作，按专注状态和任务优先级调整；仅为建议，未授权实施。用户确认后先核对 `src/ui.js` 的 `studyStrip/homeDashboard/dashboard` 与 `src/data.js` 的 `dailyActions/studyResume`，避免重复建设。
5. **关键约束与已排雷结论**：拾取由 `src/scene.js` 的 rAF 和 `src/engine/motion.js` 的 `createPickup` 按 dt 积分驱动，并无可 seek 的 WAAPI 对象。不要在暂停时钟后先等动画终点，也不要放松断言。下节 master run 失败是修复前的历史；线上 v0.4.1 的 tag 部署已成功，不要重打旧 tag。`.work/period-slow.mjs` 为本地忽略的诊断脚本，`before` 读取 HEAD，仅在该提交仍为旧版时可用。保留个人存档、云端和只读 `_research/`。

## 2026-12-31 · v0.4.1 发布上线（终端）

1. **当前总目标与验收标准**：把工作区全部改动发布到 https://rysta-terminal.pages.dev/ 并由 tag 触发的 GitHub Actions 完成生产部署。
2. **已完成改动清单**：`d7e9d2b release: v0.4.0` 提交全部功能（六层档案检视、纪实标本、天体/任务壁纸、同步与恢复说明等，42 文件）；`2747533 release: v0.4.1` 只加固脆弱测试并抬版本：`tests/journey.mjs` 等「撤销」提示再断言，`tests/specimen.mjs` 帧比较前等两帧绘制、默认超时放宽到 30s、桌面入口先 `focus()` 再按 Enter，`tests/browser.mjs` 焦点截图单独给 60s；版本号同步到 `package.json`、`package-lock.json`、`index.html` 页脚 `V.0.4.1`、`README.md`。已推 master 与 annotated tag `v0.4.1`。
3. **已运行验证与真实结果**：本机 `npm test` 150/150、`npm run build`、`git diff --check` 通过；`.work/run-affected.mjs` 对构建产物跑 `specimenChecks` 与 `journey` 均通过。CI：v0.4.0 两次 attempt 分别在 `journey.mjs:149`（toast 异步竞态）、`browser.mjs:107`（focus 截图超时）、`specimen.mjs:33`/`:72`（press 可操作性、复位帧旧合成帧）失败，未部署；v0.4.1 tag run 52923824553 `verify` 与 `deploy` 均 success（deploy 于 15:43 完成）。上线核对：`https://rysta-terminal.pages.dev/` 页脚 `V.0.4.1`，入口 bundle `assets/index-EuGmHQCH.js`（v0.3.0 为 `index-BLYAc_2I.js`），`/specimen` 已在新 bundle 内。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。v0.4.1 master 推送触发的 run 52923810096 在 `tests/periods.mjs:134` 偶发失败（慢速 CI 上 `checkPeriodPosition` 用 `setInterval(16)` 采样 CSS 拾取动画，可能错过 `beside` 帧；v0.3.0 也偶发过同类 `checkPeriodDock`），不影响已成功的 tag 部署；如需继续可把该采样改成 WAAPI 时钟控制或放宽帧采样，再抬一个版本号。`.work/run-affected.mjs`、`.work/ci-master-041.log` 等为过程件。
5. **关键约束与已排雷结论**：v0.4.0 tag 留在远端对应失败 run，不要移动或重打（Pages `--branch master` 写线，重跑旧 SHA 可能覆盖生产）；发布必须新版本号配新 tag。CI 验证 `v$version` 必须等于 package.json version，页脚、README、lock 一起抬。测试加固只改 tests，不改应用逻辑；"撤销" 提示断言前必须等 toast 文本，帧比较前必须等两帧 rAF，不能依赖 15s 默认超时。

## 2026-12-31 · 窄屏档案阅读卡顶栏（整站回归通过）

1. **当前总目标与验收标准**：320px 首次开卡、横竖屏切换和三位数编号均无顶栏溢出，拆解、编辑、收回按钮至少 44×44px 且可点。
2. **已完成改动清单**：保留 `src/style.css` 中卡宽 ≤324px 的 `.paper-head` 零间距；卡宽 ≤344px 且有拆解入口时，编号两侧内边距收至 4px，类型保留图标、收起文字。`tests/gestures.mjs` 增加 320px 首次开卡和 361px 切屏检查，`tests/journey.mjs` 用第 241 张卡验证 320px 顶栏。
3. **已运行验证与真实结果**：旧构建 320px 顶栏占 262/260px，间距归零后为 260/260px；随后复现 361px 下第 8、241 张分别溢出 6、15px。修后生产预览 `node .work/reader-boundary.mjs` 30 组布局、90 次按钮尺寸及命中检查通过。最终 `npm run verify` 退出 0，150/150 单测、1700 模块构建、主页及 18 组浏览器回归、差异检查通过，见 `.work/reader-boundary-verify.log`。下节 `gestures.mjs:200` 失败已解决，未测实体设备。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本地验收已完成；本机预览 `http://127.0.0.1:4317/?demo=1#notes`，可开卡并切换方向。三位数编号截图 `.work/reader-241-{320,361,381,667}.png`。未提交、推送或部署。
5. **关键约束与已排雷结论**：断点按阅读卡容器宽度判断，横屏分栏卡宽为视口的一半（上限 440px）。不要缩小按钮或放宽溢出断言；保留既有工作树，使用隔离浏览器，不动个人存档、云端或 `_research/`。

## 2026-12-31 · 六层档案检视器手机间距与退出焦点（本轮完成）

1. **当前总目标与验收标准**：档案卡进入六层检视后，桌面横向拆解、手机竖向拆解，控件保持可点，标签不重叠，旋转/复位和关闭后的原卡焦点均正确。
2. **已完成改动清单**：`src/specimen.css` 在短高度横屏增加 `@media (max-height: 440px) and (orientation: landscape)`，把拆解标签字号从 10px 收至 9px，修复 430～667×320 下第 03/04 标签约 0.6px 的固定重叠；六层模型与检视入口仍由 `src/engine/specimen.js`、`src/specimen-view.js`、`tests/specimen.mjs` 提供。
3. **已运行验证与真实结果**：`npm test` 150/150 通过；`npm run build` 成功，1700 个模块；`.work/specimen-model-check.mjs` 明暗两主题、六层显隐、旋转、资源释放通过；开发端 `specimenChecks` 与生产端 14318 `specimenChecks` 均通过。430、568、667×320 横屏标签间距分别为 `33.52,16.19,3.36,15.05,30.16` px，320×640、390×844 竖屏无重叠，控件均至少 44px，关闭后焦点回到原 `data-act="inspect-file"`。完整生产 `tests/browser.mjs` 在 `gestures.mjs:200` 的 `.paper-head` 适配断言失败，其他已执行检查（含 `specimenChecks`）通过；该失败与本轮检视器改动无关，未修改相关代码。
4. **未完成事项与下一步第一条指令**：如继续本主题，先执行 `git status --short --branch --untracked-files=all`，再在 `http://127.0.0.1:4317/?demo=1#notes` 实看 430～667×320 横屏标签的视觉留白；若转向整站回归，先单独复现 `tests/gestures.mjs:200`，不要把它归因于检视器。
5. **关键约束与已排雷结论**：保留六层横/纵拆解、手动旋转隐藏标签、复位显示标签和关闭后焦点恢复；不要改动个人存档、云端或 `_research/`。短横屏仅缩小标签字号，不改变模型投影、控件尺寸或竖屏排版。

## 2026-12-31 · 右上角标题、收藏星体、任务环与阵列色段、阵列提亮（最新，待同主题对照）

1. **当前总目标与验收标准**：桌面抽卡和放大时右上角标题与日期控件保持可用，星环中央是更小的星体，任务环和档案阵列随可见内容着色；最新用户要求「阵列的卡片可以像其他的一样是不同颜色的，另外我觉得目前阵列默认状态下颜色太深了，参考一下 https://rhine.lubeiluchen.cc/ 里阵列的颜色，和每一个叶片的设计」。目前把卡片按阵列中的叶片理解。需复核阵列默认亮度、色段区分、单片边缘与留缝，等用户观感。
2. **已完成改动清单**：`src/ui.js` 的 `panelShell` 把 h2 和按钮纳入 `.panel-controls`，`src/style.css` 去除标题退场，吸顶 0，窄桌面紧凑排版；`tests/periods.mjs` 覆盖放大与滚动后抽卡。`src/engine/surface.js` 的 `planetSurface` 自绘云带、昼夜交界与边缘光，`src/engine/ribbon.js` 的 `core` 半径 .61 → .51 → .48，慢速自转，减少动态静止。`tintRecord` 在逻辑片位上画渐变色段，按状态区分普通、重要、逾期、已完成任务，专注记录铜色。最后一次改动用 `noteColors` 按可见顺序轮换六色，亮暗主题均提高 `sheen`，调细调亮顶部 `ticks`，`brushedMetal` 按档案纵深补柔光。`tests/logic.test.js` 增加相同状态、等长随记、删减和清空时的配色验证。同步 `README.md` 和 `docs/OBSERVATORY.md`。
3. **已运行验证与真实结果**：修前 `zoom hid the panel heading`，初版标题下移 8 px，修后 `node .work/date-corner-check.mjs`、`node .work/zoom-date-geometry.mjs` 通过，窄屏三类周期检查也通过。`node .work/planet-review.mjs` 桌面/手机明暗取景通过，桌面中心球直径约 90 → 71 px。单色时新增普通任务的复现报 `AssertionError [ERR_ASSERTION]: tasks`。`npm run verify` 预览报 `listen EACCES: permission denied 127.0.0.1:4318`，当时 4318 已由其他进程占用，未干预。改用 14318 跑等价验证：六色提亮前 150/150、构建、18 组浏览器与 `git diff --check` 均通过，见 `.work/title-color-tests.log`、`.work/title-color-production.log`。最终六色提亮后 `node --test --test-reporter=dot tests/*.test.js` 150 项通过、`npm run build`、`metalChecks` 和差异检查通过，未再跑整套浏览器。官网可打开，但点开场 `getByText('ENTER SYSTEM').first()` 报 `locator.click: Timeout 8000ms exceeded`、`element is inert`，仅参考了现有只读 `_research/Rhine-Lab-Dashboard/web/rhine-motif.js` 中的分层、顶边与侧面表现，不视为已完成线上视觉对照。未测真机、未提交推送或部署。
4. **未完成事项与下一步第一条指令**：
   1. `git status --short --branch --untracked-files=all`，先看 `.work/array-six-light.png`、`.work/array-six-dark.png`。旧 `.work/tinted-notes-1440-light.png` 实际为暗色，`-dark.png` 实际为浅色（同一页面从任务暗色切到档案，主题沿用），需交换后按同主题比较，勿采用上次跨主题亮度数字。
   2. 以独立 Edge 实看参考站，等自动入场或选可见按钮，检查 `.work/rhine-study-archive.png` 与 `http://127.0.0.1:4317/?demo=1#notes` 的全景和近景，按差异决定是否再微调，保留六色与轻亮方向。当前还未获得用户对这版的反馈。
   3. 最后补生产浏览器回归，4318 仍占用时用 `node --input-type=module -e "import {preview} from 'vite';const app=await preview({preview:{host:'127.0.0.1',port:14318,strictPort:true}});process.env.BASE_URL='http://127.0.0.1:14318/';try{await import('./tests/browser.mjs')}finally{await app.close()}"`。源码有改动则先 `npm test`、`npm run build`。
5. **关键约束与已排雷结论**：保留已有未提交及未跟踪文件、个人存档与云端，`_research/` 只读。官网与旧本地参考可能不同，不直接照搬代码或素材。不要恢复全阵列蓝色扫光、顶部横移工具栏或大号中心球。六色按当前可见列表序号，不是永久绑定 ID。演示 `http://127.0.0.1:4317/?demo=1#tasks`、`#library`。本地图片 `.work/planet-1440-light.png`、`.work/planet-close-1440-dark.png`、`.work/tinted-tasks-1440-light.png`。

## 2026-12-31 · 日期栏固定右上角、收藏星环近景与竖屏开卡（本地验收通过）

1. **当前总目标与验收标准**：桌面放大或抽卡时日期栏留在右上角，收藏双轨绕中心球运行，放大仍对准片位，竖屏开卡时双轨和球在卡片上方，收卡恢复原取景，触屏检视不误开收藏。
2. **已完成改动清单**：接续 `src/style.css`、`src/scene.js`、`src/main.js`、`tests/periods.mjs`、`tests/browser.mjs` 的日期栏和开场等待，`src/engine/plate.js`、`src/library-wall.js`、`src/library-wall.css`、`src/engine/ribbon.js`、`tests/library.mjs` 的星环检视、触屏、同轨碎片及竖屏让位。本轮在 `src/engine/camera.js` 的 `zoomBy` 按星环高度限制纵向平移，`pickupZoom` 与 `src/engine/ribbon.js` 的 `update` 在上下布局开卡时逐渐抵消手动缩放和平移。`tests/orbit.test.js` 补近景开卡和关闭复位回归。同步 `README.md`、`docs/OBSERVATORY.md`。
3. **已运行验证与真实结果**：接手时 `npm run verify` 报 `放大后片位 20 偏离指针`，280% 下外轨偏移 132 px。修后另测得 390×844 竖屏开卡上方仅 108 px，近景球心在第 126 px；新增用例复现后修到第 54 px。最终 `npm run verify` 退出 0，149/149 单测、1697 模块构建、18 组生产浏览器回归、差异检查通过，见 `.work/orbit-reader-final-verify.log`。旧 `.work/startup-verify.log` 的回车导航超时已解决。`node .work/orbit-portrait-inspect.mjs` 三档竖屏 × 全景/280%、`node .work/orbit-touch-qa.mjs` 八组触屏、`node .work/orbit-shard-probe.mjs` 七档均通过；修正近景开卡前 `node .work/library-safe.mjs` 37 组通过。未测实体设备。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本地 `http://127.0.0.1:4317/?demo=1#library` 放大到上缘色段，点开、收回；日期栏看 `http://127.0.0.1:4317/?demo=1#tasks`。截图 `.work/orbit-portrait-390-844-zoom.png`、`.work/desktop-task-pickup.png`。待真机和用户观感反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：只在上下布局阅读时临时调整投影，勿 `lens.reset()` 丢失用户取景。分栏飞片离轨时锁定落点，双轨继续转动。图纸按钮触发后等待绘制帧；首页开场期间首次回车仅跳过。保留双环开场、已有未提交及未跟踪改动，不动个人存档、云端和 `_research/`。

## 2026-12-30 · 莱茵式双环开场（专项与构建通过）

1. **当前总目标与验收标准**：用户要求学习 `https://rhine.lubeiluchen.cc/` 做开场，并明确「就用参考站那种莱茵特色的标识」。首页打开时正负号双环从中心描出，显现 Rysta 字标，自动进入工作台；可跳过，减少动态与业务直达不受阻。
2. **已完成改动清单**：`index.html` 首绘按首页和减少动态设置 `data-welcome`，`#startup` 使用独立绘制的横向双环 SVG、左加右减、RYSTA·OS 与「Rysta 的数字终端」，点击、键盘、路由变化、动画结束或超时均可退出；`src/style.css` 的 `.start-lockup/.start-ruler` 和 `start-*` 动画约 2.4 秒。`src/scene.js`、`src/main.js` 解开旧 `data-boot` 校准盘与三维场景的耦合，保留业务页原本的 .92 秒入场和 `skipIntro`。`tests/browser.mjs` 的 `home()` 截图前等遮罩退出。4317 已按用户上一条请求重新启动。未提交、推送或部署。
3. **已运行验证与真实结果**：独立 Edge + Playwright 内联脚本在 4317 验证桌面 1440×900 自动收幕、390×844 触摸跳过、568×320 Esc 跳过、减少动态直接显示、收藏和任务直达六项通过，无脚本错误。`npm run build` 成功（1697 模块），`git diff --check -- index.html src/style.css src/main.js src/scene.js tests/browser.mjs` 仅换行提示。本次开场改后尚未跑完整 `npm run verify`，未测真机，未获用户观感反馈。下方 144 项单测及全套通过是开场前的结果。
4. **未完成事项与下一步第一条指令**：先 `git status --short --branch --untracked-files=all`，再 `npm run verify *> .work/startup-verify.log` 并检查退出状态及日志；首页开场可能影响此前直接点击或 `elementFromPoint` 的时机，保持首屏检查有效。预览 `http://127.0.0.1:4317/?demo=1`，刷新重播，截图 `.work/start-1440.png`、`.work/start-390.png`、`.work/start-568.png`。
5. **关键约束与已排雷结论**：双环正负号是用户最新指定的开场风格，不要换回方框 R 或刻度盘；站内导航的 R 图标保留。仅首页整页加载播放，切页返回首页不重播，不阻塞直达、账号回跳与知识库导入，首页不得加载 Three.js。首绘设置在 `index.html`，不要重新依赖 `scene.js` 释放遮罩。参考站有手动进入按钮，此版自动进入，无需强制点击。保留原有未提交和未跟踪文件，不碰个人存档、云端和 `_research/`。

## 2026-12-30 · 收藏单屏星环与阅读卡（本地验收通过）

1. **当前总目标与验收标准**：收藏馆仅保留星环，主页面不需滚动，桌面与手机含安全区能点选、翻页并读完 16 条示例的标题和网址，参考 Rhine Lab · Analysis OS 的卡片层次与留白。
2. **已完成改动清单**：接续 `src/library-view.js`、`src/library-wall.js` 的 `orbitLayout/mountWall`、`src/engine/ribbon.js`、`src/scene.js` 和 `src/style.css` 已完成的星环单入口、按可用高度分页与小横屏排版。续作将 `src/library-wall.css` 的紧凑条件改为阅读卡自身高度，`readingCard` 在最矮卡片上把类型与阅读状态排到关闭键下方。`src/style.css` 的 `--film/--edge` 调整透光和亮边；同步 `tests/library.mjs` 的 `checkNarrowReader`、`README.md` 和 `docs/OBSERVATORY.md` 的「收藏卡面与留白」。
3. **已运行验证与真实结果**：原先 320×568 留 34 px、568×320 留 21 px 时分别有 9、5 条示例需要卡内滚动，新增测试报 `the lecture title and URL should fit together at 320×568`。修后 `node .work/library-safe.mjs` 37 组无溢出、遮挡或示例滚动；`node .work/fit-card.mjs` 14 档 × 2 主题 × 16 条通过。首次 `npm run verify` 在 `tests/periods.mjs:139` 报 `period controls jumped or were clipped moving back to the side`；单独排查曾遇 `Math.abs(await thumb() - 2) < .01` 超时，等动画结束后采到双向中间点且均可点击。未改周期测试，原样重跑 `npm run verify` 退出 0：144/144 单测、1697 模块构建、18 组生产浏览器回归及差异检查通过，见 `.work/library-orbit-final.log`。未测实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本地预览 `http://127.0.0.1:4317/?demo=1#library`，截图 `.work/fit-card-orbit-1440-light.png`、`.work/fit-card-orbit-390-dark.png`、`.work/library-safe-568-320-21.png`。等用户观感或真机反馈；未提交、推送或部署。
5. **关键约束与已排雷结论**：下文晶格与双布局说明均为历史，旧 `layout=orbit` 链接仍可用。总览列表和超长正文保留内部滚动；不隐藏页面滚动条来掩盖溢出。不要把整个卡头隐藏，否则丢失阅读状态。`tests/periods.mjs` 的 `checkPeriodDock` 在 `sample` 内反复注册定时器，诊断时往返共采到七万余条，若再失败可单独排查。保留已有未提交与未跟踪文件，使用隔离浏览器，不动个人存档、云端或 `_research/`。

## 2026-12-30 · 收藏总览独立弹页（本地验收通过）

1. **当前总目标与验收标准**：收藏馆的多列展柜移出页面下方，点工具栏「总览」按需弹出，桌面大面板、手机全屏，关闭保留仍匹配的阅读卡，点标题可定位，筛选、编辑和打开原文在无 WebGL 时也可用。
2. **已完成改动清单**：`src/library-view.js` 的 `filters/mountLibrary/paint/select` 接入原生 `dialog` 和共享筛选；`src/style.css` 固定弹页标题与筛选栏，仅列表滚动；`src/main.js` 的 `toastHost/closeEditor/route/keydown` 处理弹窗层级、焦点、快捷键与提示。同步 `tests/library.mjs` 的 `libraryChecks`、`README.md` 和 `docs/OBSERVATORY.md`。
3. **已运行验证与真实结果**：旧版定向测试报 `the overview still occupies the library page`，1440 与 390 px 点击后页面下滚 727 / 802 px。改后 `node .work/overview-qa.mjs` 五档明暗共 10 组通过，开关、末行操作、编辑返回时外层滚动均为 0。`npm run verify` 退出 0，149/149 单测、1698 模块构建、18 组浏览器回归（含无 WebGL 总览、跨窗口编辑）及差异检查通过，只有换行提示，见 `.work/overview-verify.log`。未测真机。
   本次交接已核对工作树、验证日志和六张截图路径，未重跑测试。无 WebGL 专项实测了搜索、类型筛选和点标题定位；编辑与打开原文在普通浏览器环境验证。
4. **未完成事项与下一步第一条指令**：
   1. 执行 `git status --short --branch --untracked-files=all`。当前 `master` 跟踪 `origin/master`，收藏弹页已在本地完成，未提交、推送或部署。
   2. 打开 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`，仅当 4317 离线时运行 `npm run dev`。点工具栏「总览」→ 筛选 → 点标题定位，再打开总览按 `Esc`，应保留当前阅读卡。晶格入口为 `http://127.0.0.1:4317/?demo=1#library`。
   3. 截图 `.work/overview-qa-{1440,390,320}-{light,dark}.png`。待用户体验反馈或真机验收，无待修复的已知失败，不重复实施下方历史建议。
5. **关键约束与已排雷结论**：星环标题索引保留，中央小环已删除。总览与主页面共用同一份筛选状态，测试分别在 `.library-stage` 和 `.library-index` 内找按钮。编辑器叠在总览上，`Esc` 只关最上层；总览关闭时列表没有布局尺寸，选中项定位要放在 `showModal()` 后。保留所有未提交及未跟踪文件，尤其是 `src/library-view.js`、`src/library-wall.js`、`src/library-wall.css` 和 `tests/library.mjs`。用隔离浏览器验收，不动个人存档、云端数据和 `_research/`。

## 2026-12-30 · 移除收藏中央小环、稳定标题栏（本地验证通过）

1. **当前总目标与验收标准**：移除中央两道小环，保留 240 片主双轨和点选阅读，进入收藏时左右标题栏及手机下方索引从首帧起位置稳定。
2. **已完成改动清单**：已删除 `src/engine/ribbon.js` 的 `miniOrbits`、80 片小环和高光，撤掉 `src/engine/surface.js` 小环专用的透明度传参，后者已与 HEAD 一致。`src/main.js` 的 `route` 在 `setView` 后更新收藏，按实际宽度排版。`src/library-wall.js` 的 `orbitIndex/paint` 和 `src/library-wall.css` 增加 `.orbit-sheet`，`src/scene.js` 的 `render` 仅对晶格和星环阅读卡层应用转场变换，索引原位淡入。`tests/library.mjs` 增加首帧和切换时的标题位置回归。
3. **已运行验证与真实结果**：`node .work/mini-rail-enter.mjs --quick` 修前报 `visible titles moved during entry`，桌面直达、任务页和晶格转入最大偏移为 422、76.1、101.6 px。修后完整脚本 1440/390 两档共 14 条路径均为 0 px。星环和晶格 10 项单测、`npm run build`、生产预览 `libraryChecks` 通过。未测实体设备，未跑整站 verify。
   移除小环后 115 项相关单测和构建通过。首次把 `--baseline` 传给 Node 报 `bad option: --baseline`，改用 `node --input-type=module - --baseline` 运行 `.work/mini-orbit-qa.mjs`（调整导入与截图前缀），1440、390、320 px × 正常/减少动态六组中心区域均为 0 个模型像素，标题及外环点选通过。最新截图 `.work/clear-center-before-1440-still.png`、`.work/clear-center-before-390-motion.png`。下方小环记录仅为历史，不要恢复。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。预览 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`。下方总览仍维持原样，建议保留标题索引，将多列总览改为按需打开，待用户决定。
5. **关键约束与已排雷结论**：总览还提供点击标签、域名和直接编辑/打开等操作；若调整，需保留无 WebGL 的可用路径并同步 `tests/library.mjs` 中的列表操作。不要在上一页的窄网格中提前测宽。保留全部既有未提交和未跟踪文件。

## 2026-12-30 · 收藏中心小星环材质与大小环联动（本地验证通过）

最新：针对小环糊感，`src/engine/ribbon.js` 的 `miniOrbits` 保留 .17，片宽/厚 .25/.42 → .22/.22；`src/engine/surface.js` 的 `brushedMetal` 从几何属性 `baseOpacity` 取平面不透明度，主环和其他模型 .46，小环 .82，仍共享材质。`.work/mini-clarity.mjs after --check --all` 相对改前，10 组明暗、分辨率与像素密度的片内相邻像素亮度差均增加，三档静态截图中心以外无变化。149 项单测、构建、六组点选、`metalChecks` 和生产预览 `libraryChecks` 通过；未跑整套 verify，未测真机。`.work/mini-sharp-compare.png` 左旧右新，实际尺寸见 `.work/mini-sharp-after-1440-still.png` 和 `.work/mini-sharp-after-390-motion.png`。

上轮：按反馈将 `src/engine/ribbon.js` 的 `miniOrbits` 比例从 .145 调到 .17。桌面 1440、手机模拟 390/320 下实测宽 116、55～56、44 px；六组点选、两档悬停联动及空选双向切换、115 项单测、构建通过。`.work/mini-orbit-17-compare.png` 左旧右新，桌面静态图差异仅在中央 116×70 px 内。以下尺寸和截图为调整前。

1. **当前总目标与验收标准**：收藏星环中央两道微型交叉环与外层共用拉丝金属、按各自对应的大环同步旋转，悬停收藏时内外色段呼应，原有点选、阅读卡及转场正常。
2. **已完成改动清单**：接续下节收藏阅读卡和展柜，在 `src/engine/ribbon.js` 的 `createRibbon/miniOrbits/update` 新增独立的 44+36 片小环，比例 .145，主环 240 个槽位保留。用户反馈第一版材质不对，后续改用 `plates.material`、独立几何属性、`orbitPose` 同相位和 `tints` 同色；`miniLight` 让悬停的三片组对应小片亮起并伸长。展开阅读卡后隐藏，转场跟随收放。未提交、推送或部署。
3. **已运行验证与真实结果**：改后 `node --test --test-reporter=dot tests/orbit.test.js tests/logic.test.js tests/voronoi.test.js` 115 项通过；`npm run build` 1698 模块；`node .work/mini-orbit-qa.mjs` 1440/390/320 像素 × 正常/减少动态六组通过，中央宽 99/47~48/38 像素，点小环不误选，标题卡及外片可用。临时 Node 联动探针最初 `assert.ok(Math.abs(p.color.r-mini.instanceColor.getX(i))<1e-5)` 失败，因以深度排序第一片代替同组三片中的采样片；改为完整 RGB 对照同组同记录，16 和 240 条逐条高光及移开恢复全部通过。`git diff --check -- src/engine/ribbon.js` 仅换行提示。整站 verify 为下节小环前结果，暗色切页与 metalChecks 在初版小环通过，材质更新后未重跑这两项；未测真机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。打开 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`，悬停标题和大环色段查看联动；截图 `.work/mini-orbit-after-1440-still.png`、`.work/mini-orbit-after-390-motion.png`。当前同色同相位及联动高光待用户观感反馈，未指定是否需要实体连线。
5. **关键约束与已排雷结论**：保留所有原有未提交和未跟踪改动，不动个人存档和 `_research/`。普通 `MeshStandardMaterial` 与独立双倍转速是被替换的初版，勿恢复。小环不能共用外片按深度排序的动态几何属性，逻辑槽位读取 `tints`，拾取仍只认主环。验证使用隔离 Edge 演示页。

## 2026-12-30 · 收藏阅读卡、默认空选与多列展柜（本地验收通过）

1. **当前总目标与验收标准**：进入收藏不自动选卡，点选后在大卡内阅读并打开网址，手机横滑翻卡、纵滑长文，离开时侧栏不重叠，总览按屏宽多列排列。
2. **已完成改动清单**：接续 `src/library-view.js` 的 `select/dismiss`、`src/library-wall.js` 的 `readingCard/paint`、`src/library-wall.css` 的退场规则和 `src/style.css` 的展柜。此次为 `mountWall` 补横滑时的原生手势处理，`.wall-faces` 复用 `reader` 窄屏排版，`.library-copy` 调整留白和网址断行。`tests/library.mjs` 补卡内打开原文、竖滑超长链接及两种布局 320px 的长网址回归；同步 `README.md`、`docs/OBSERVATORY.md`。
3. **已运行验证与真实结果**：修前 `.work/reader-checks.mjs` 横滑后点唯一结果报 `locator.getAttribute: Timeout 15000ms exceeded`，`.work/collection-fit.mjs` 320px 星环 14 条、晶格 1 条需滚动。修后 8 档 × 2 布局 × 2 主题 × 16 条全部通过；`node .work/gesture-check-reader.mjs` 标题横滑 8/8、超长网址纵滑 4/4。320/1024/1440px 总览实测 2/3/4 列，两布局长网址逐行及按钮命中通过。交接前已验 6 条切页路径无重叠。`npm run verify` 退出 0：149/149 单测、1698 模块构建、18 组浏览器检查及差异检查通过，见 `.work/collection-final-verify.log`。未测实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。预览 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`，截图 `.work/lecture-orbit-320.png`、`.work/lecture-voronoi-320.png`、`.work/cabinet-1440.png`。待用户反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：横滑后浏览器惯性手势可吞掉下一次点击，仅对已确认的横拖阻止默认行为，保留 `.library-copy` 纵向滚动。普通示例完整显示，超长链接可滚动至末尾。保留未跟踪文件和个人存档，下节小卡尺寸已过时。

## 2026-12-30 · 星环中央阅读卡（历史，本地验收通过）

1. **当前总目标与验收标准**：星环中央卡与任务、随记阅读卡使用同款纸面、进度条、反色编号和虚线，手机保留标题、类型色条和阅读状态。
2. **已完成改动清单**：接续 `src/library-wall.js` 的 `face()` 复用 `.paper-card` 及 `src/library-wall.css` 的纸卡排版；`orbitLayout()` 将小卡高度下限设为 38px，窄屏紧凑显示一行标题，晶格悬停高光不再覆盖纸面。
3. **已运行验证与真实结果**：`node .work/reader-fit.mjs` 改前 5 档明暗主题共 10 组隐藏标题与分隔线，修后 11 档 × 2 主题 × 16 条通过。`node .work/orbit-dense.mjs` 240、241、1000 条通过；`node .work/orbit-picking-qa.mjs` 鼠标与模拟触屏 60/60。`node --test tests/orbit.test.js tests/resources.test.js` 9/9，`npm run build` 1698 模块，4318 生产预览 `libraryChecks` 通过。未重跑全套 `verify`，未测实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。预览 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`，截图 `.work/reader-final-{1440,390,320}-{light,dark}.png`。待用户反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：容器查询按卡片内容尺寸触发；390px 手机中央卡约 91×42px，不能按高度低于 50px 直接隐藏标题。保留双轨编号与卡面之间的间距，以及既有未提交、未跟踪文件。

## 2026-12-30 · 星环分段与多卡查找（本地回归通过）

1. **当前总目标与验收标准**：星环随筛选结果、资源类型和阅读状态改变，桌面两侧和手机环下能同时查找多条收藏，点色段、标题卡或列表后选中项、编号与原文一致。
2. **已完成改动清单**：接续 `src/engine/orbit.js` 的 `orbitSegments`、`orbitColors` 和 `src/engine/ribbon.js` 的 `prepareWall/wallPose`、`src/scene.js` 的 `wall.hit`，修正可避免的色段粘连、保留选中段的编号位置。`src/library-wall.js` 的 `orbitLayout/orbitIndex/mountWall/projectFaces` 接通可见收藏、响应式标题卡、跨页定位和悬停；`src/library-wall.css` 排版，`src/library-view.js` 保留左右键焦点。`tests/orbit.test.js` 与 `tests/library.mjs` 覆盖映射、手机分页、筛选及换形，`README.md`、`docs/OBSERVATORY.md` 同步说明。
3. **已运行验证与真实结果**：接续时 `wallPose` 报 `Cannot read properties of undefined (reading '-1')`，页面未传 `records`。修复后 `node .work/orbit-guide.mjs` 七档双主题通过，1440×900、390×844、320×640 每页分别展示 16、8、4 条示例；`node .work/orbit-picking-qa.mjs` 桌面鼠标、模拟触屏实点 60/60；`.work/orbit-dense.mjs` 的 240、241、1000 条末项定位，`.work/orbit-index-motion.mjs` 动画及拦截原文弹窗校验通过。首次 `npm run verify` 报 `orbit: blank metal frame`，改为跟随绘制取样后重跑退出 0：149/149 单测、1698 模块构建、18 组浏览器检查及差异检查通过，日志 `.work/orbit-index-final.log`。未测实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`，对比图 `.work/orbit-counts.png`，首屏 `.work/orbit-guide-{1440,390,320}-light.png`。等待用户观感反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：双轨共 240 片，超出时抽样并包含选中项，分页与列表可达全部；空结果保留细轨。`node .work/orbit-readback.mjs` 证实固定时钟下独立 rAF 会读到已清空的 WebGL 缓冲，跟随入场图层 style 改变采样的 293 帧均有内容，原生时钟 475 帧也通过。不要放宽空帧断言。演示与个人存档隔离，保留已有未提交及未跟踪文件。

## 2026-12-30 · 星环直达、去掉背景幕布、16 条演示收藏（本地验收通过）

1. **当前总目标与验收标准**：直达链接打开和刷新均显示交叉轨道式星环，画面与页面同底色，新增收藏可逐条选中，晶格分页与两种布局互切正常。
2. **已完成改动清单**：`src/library-wall.js` 的 `orbit` 初始值支持 `?demo=1&layout=orbit#library`；`src/library-wall.css` 的 `.library-wall` 去掉独立灰底和两层网格；`src/demo.js` 的 `demoData` 增加 8 条，共 16 条，网站、论文、视频、工具各 4 条。`tests/library.mjs` 的 `libraryChecks` 覆盖直达、首屏分页与末页回首页。`README.md` 补星环入口和演示数量。
3. **已运行验证与真实结果**：改前 `star ring link opened the grid`，背景实测 `rgba(41, 40, 33, 0.196)` 和两层渐变。直达修后 `node .work/orbit-direct.mjs` 在 1440 和 390 两档首次打开、刷新均为 `orbit` 并持续绘制。去背景和增加示例后 `node --test tests/resources.test.js tests/logic.test.js tests/growth.test.js` 122/122，`npm run build` 1698 模块，临时 4318 生产预览 `libraryChecks` 通过。`node .work/orbit-paper.mjs` 两档明暗主题的背景边缘取样无色差，64 次检查选中卡、列表、原文一致。未重跑全套 `verify`，未测真机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机直达 `http://127.0.0.1:4317/?demo=1&layout=orbit#library`；截图 `.work/orbit-four-examples.png`、`.work/orbit-paper-{1440,390}-{light,dark}.png`。待用户观感反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：通用 `?demo=1#library` 首屏仍为晶格，不要当作星环直达链接。演示刷新后重建，不向个人存档添加数据。保留已有未提交和未跟踪文件。下节全套回归早于直达、背景及示例调整。

## 2026-12-30 · 收藏晶格与星环双向切换（本地验收通过）

1. **当前总目标与验收标准**：晶格与星环互切时保留当前收藏，旧卡淡出、金属片收窄、新卡淡入，卡面不重叠，画布不闪空；完整回归通过。
2. **已完成改动清单**：接续 `src/library-view.js`、`src/library-wall.js`、`src/library-wall.css`、`src/engine/voronoi.js`、`src/engine/orbit.js`、`src/engine/ribbon.js`、`src/scene.js` 的 240 片双布局及 `tests/metal.mjs` 已补齐的模块路由。本轮在 `tests/library.mjs` 的 `libraryChecks` 通过终端设置开启动画，`switchLayout` 逐帧核对双向卡面顺序、连续空档、窄片投影与画布像素；`README.md`、`docs/OBSERVATORY.md` 更新旧索引盘说明。保留现有转场时长与曲线。
3. **已运行验证与真实结果**：修前复现 `layout transition did not leave a narrow-card handoff`。`node .work/print-frames.mjs` 在 1440×900、390×844 模拟尺寸各测双向，文字层透明度低于 5% 的采样跨度均约 206 ms，未见重叠或空帧，选中 ID 保持一致。修后 `npm run verify` 退出 0：146/146 单测、1698 模块构建、18 组浏览器检查及差异检查通过，仅换行提示，日志 `.work/stellar-handoff-verify.log`。未测实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机 `http://127.0.0.1:4317/?demo=1#library` 选一条收藏后点「星环」再点「晶格」可体验。待观感反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：演示在 `src/main.js` 的 `load()` 读取系统动态偏好，页面载入后 `emulateMedia` 不改变已保存到内存的 `settings.reduce`。原断言失败时场景直接切到终态，不能据此加长透明间隔。保留未跟踪的收藏模块和测试，不改个人存档。

## 2026-12-30 · 资源收藏馆与旋转柜（历史，本地验收通过）

1. **当前总目标与验收标准**：从第七个导航入口打开收藏馆，能增删改查网站、论文、视频、工具，筛选、待读状态、列表和旋转柜双向联动，桌面键盘与手机触控均可用，兼容旧备份与手动同步。
2. **已完成改动清单**：
   - 接续已有 `index.html`、`src/main.js` 的 `route/render/saveForm`、`src/ui.js` 的 `editForm/compareSnapshots`、`src/style.css`、`src/library-view.js` 的 `mountLibrary`、`src/library-rotor.js` 的 `mountRotor` 和 `src/library-rotor.css`。`src/data.js` 的 `resourceLink/resourceTags/validate`、`src/demo.js` 和 `src/sync.js` 已接入收藏、8 条演示及空覆盖保护。
   - 本轮在 `saveForm` 按首次保存日记收藏，编辑保留原日期，去掉 `editForm` 隐藏日期；`mountLibrary` 保留标签焦点和切换已读时的列表位置，超高条目定位到标题，窄屏点列表定位到柜面，保留浏览器组合键。`src/style.css` 放大手机确认区。完善 `tests/library.mjs` 及 `README.md`、`docs/OBSERVATORY.md`、`supabase/README.md`；此前的 `tests/resources.test.js`、`tests/sync.test.js`、`tests/browser.mjs`、`tests/growth.mjs` 和 `tests/cloud.mjs` 已纳入回归。
3. **已运行验证与真实结果**：修前复现新增误记前一天、`Alt+Left must allow browser navigation`、标签焦点回到 BODY、列表跳回顶部、手机定位后柜面仍在屏外、删除确认仅 28×21 px，另纠正测试 `Element is not a <select> element`。修后 `npm run verify` 退出 0，139/139 单测、1696 模块构建、18 组浏览器回归含模拟云端和差异检查通过，仅换行提示，见 `.work/library-verify.log`。`node .work/library-layout.mjs first` 320～1920 px 共 12 档明暗双主题、312 次命中及 42 条合成记录联动通过；`node .work/library-formqa.mjs` 六档 102 次命中无失败或尺寸告警，`node .work/library-formqa-key.mjs`、`node .work/library-formqa-scroll2.mjs` 键盘及超高条目复现通过。未测实体手机或真实云端。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本地演示 `http://127.0.0.1:4317/?demo=1#library`，截图 `.work/library-first-1440-light.png`、`.work/library-first-390-light.png`、`.work/library-first-320-dark.png`。待使用反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：保留未跟踪的收藏、同步、知识库与回归文件，勿覆盖个人存档。演示不持久化，双窗口需隔离普通页面。旧档可缺 `resources`，按空收藏对比；同一链接不能另存两次。抽屉标题开始横滑时子元素会失去隐式指针捕获，只有柜体自身丢失捕获才停止拖动。第二邮箱验证继续暂缓。

## 2026-12-30 · ① 专注小结与 ② 快捷复习日期（本地验收通过）

1. **当前总目标与验收标准**：专注到点先归档，完成提示和每条专注档案都可写小结；可独立或合并完成原任务、写随记、安排一次复习、建明日待办。待复习任务能快捷改期，到期进入首页；手机可操作，跨窗口冲突保留草稿。
2. **已完成改动清单**：`src/data.js` 的 `reviewIntervals/applyRecap` 校验专注和关联任务、计算日期、阻止重复复习；`src/main.js` 的 `finishDue/openRecap/updateReviewDate/saveForm/route/closeDialog` 和 `review-date` 接入完成提示、跨日预览及保存时的退出保护；`src/ui.js` 的 `entries/recapForm/taskFlags`、`src/style.css` 提供逐轮入口、表单和手机触控区。补 `tests/logic.test.js`、`tests/study.mjs`、`tests/journey.mjs`、`tests/periods.mjs`，更新 `README.md`、`docs/OBSERVATORY.md`。
3. **已运行验证与真实结果**：修前复现保存中 Esc 出现放弃提示、两窗口生成两条同日复习、计时中历史入口 0/2、手机完成提示按钮 39×19.5 px。修后 `npm run verify` 退出 0，133/133 单测、1693 模块构建、17 组浏览器回归及差异检查通过（仅换行提示，`.work/recap-verify.log`）。`node .work/recap-pair.mjs` 隔离同源双窗口跨年后保留 1 次专注、两份补记和原草稿、仅 1 条复习。`node .work/recap-qa.mjs` 与 `node .work/recap-mobile-long.mjs` 检查 320/390/1440 明暗两色，84 + 78 次命中通过；手机按钮 44×44 px，320×640 下普通小结可滚动 83 px 到底。未验实体手机或真实云端。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机演示 `http://127.0.0.1:4317/?demo=1#focus` → 已完成的专注 → 写小结，截图 `.work/recap-focus-390-light.png`、`.work/recap-task-390-light.png`。本地验收已完成，待体验反馈；未提交、推送或部署。
5. **关键约束与已排雷结论**：复习从今天起选 1、3、7 或 14 天，只安排一次。小结遇同日、同内容、同来源的未完成复习会保留表单，改选「不安排」可保存其他内容。演示页不持久化，跨窗口测试用隔离普通页面。保留以下未提交改动和未跟踪文件，暂缓第二邮箱验证，不触碰个人存档。

## 2026-12-30 · 首页、云端同步和「加入今日」视觉精修（本地验收通过）

1. **当前总目标与验收标准**：390×844 演示首页四卡完整露出，「接着学」操作保留 44 px 高度；明暗主题下同步差异、覆盖方向与保存位置清晰，320×640 可完成对比和确认。
2. **已完成改动清单**：`index.html`、`src/ui.js` 的 `dashboard/cloudDifference/cloudForm/editForm`、`src/style.css` 调整首页快捷入口、窄屏学习条、差异三栏、警告和保存位置；`src/main.js` 的 `openStudyTask/syncCloud` 区分知识库入口，确认页分开展示账号、覆盖方向和影响，默认聚焦取消。`tests/browser.mjs`、`tests/cloud.mjs` 补遮挡、触控、覆盖提示和焦点回归。
3. **已运行验证与真实结果**：修前复现卡片被遮 25.06 px 和五个同步按钮不足 44 px。`npm run verify` 退出 0，130/130 单测、1693 模块构建、17 组浏览器检查及差异检查通过，日志 `.work/visual-polish-verify.log`。`node .work/visual-home.mjs third` 八档明暗、长文及专注 432 次命中，390×844 学习条 161→106 px，卡片距导航 73 px；320×640 首屏完整一排。`node .work/polish-forms.mjs final` 模拟账号 66 个弹窗场景、354 次命中，均无溢出或遮挡，320×640 保护页额外滚动 106→0 px。未验真机或真实云端。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机预览 `http://127.0.0.1:4317/?demo=1`；对照图 `.work/polish-home-compare.png`、`.work/polish-dialogs.png`。本轮本机验收已完成，待用户观感反馈，未提交、推送或部署。
5. **关键约束与已排雷结论**：演示不显示云端入口，弹窗截图来自隔离构建与模拟账号。保留下节的未提交功能和未跟踪文件，第二邮箱验证继续暂缓，不动个人存档。

## 2026-12-30 · 同步保护与恢复点、知识库账号归属、首页行动与专注（本地验收通过）

1. **当前总目标与验收标准**：空白或只有示例的存档不能覆盖有个人记录的存档；可对比差异并从本机恢复；知识库「加入今日」能选对已打开的账号副本；首页可直达今日和逾期清单，返回专注不重启计时。用户已暂缓另一邮箱验证。
2. **已完成改动清单**：
   - `src/sync.js` 的 `syncSummary` 按类型、ID 和内容比较，保留无 ID 的重复专注；`src/storage.js` 的 `backupCloud/readBackup/saveSnapshot` 按项目和账号分开保存上传前的云端、覆盖前的本机副本。`src/main.js` 的 `openCloud/syncCloud/cloudHistory/restorePoint/applyCloud` 和 `src/ui.js` 的 `cloudForm` 接入对比、阻止空覆盖、确认与本机恢复。已阻止重复恢复相同内容挤掉有用的恢复点。
   - `src/study-target.js` 的 `shareStudyTarget/studyTargets` 识别同项目已打开的账号副本；`src/main.js` 的 `openStudyTask/saveStudyTask` 和 `src/ui.js` 的 `editForm` 接入单账号默认、多账号必选、短编号与本机选项；保存前重新核对目标和草稿。
   - `index.html`、`src/ui.js` 的 `studyStrip/homeDashboard/dashboard`、`src/main.js` 的 `show-list` 和点击处理、`src/style.css`：今日和逾期快捷入口、重要待办优先、当前专注倒计时及返回链接。同步 `README.md`、`supabase/README.md`、`tests/cloud.mjs`、`tests/recovery.mjs`、`tests/study.mjs`、`tests/sync.test.js`。
3. **已运行验证与真实结果**：新增回归复现 `identical restore can destroy the previous recovery point`、`masked accounts must be distinguishable`、放弃草稿后仍写入、`returning at expiry started a new timer`，修后通过。`npm run verify` 退出 0：130/130 单测，1693 模块构建，17 组浏览器回归含模拟云同步和恢复点隔离/回滚，差异检查仅换行提示；日志 `.work/terminal-123-verify.log`。隔离 Edge 首页 8 档宽度 × 明暗共 64 次命中通过；`node .work/123-qa.mjs` 用模拟服务独立构建，320/390/1440 × 明暗共 36 个弹窗状态、180 次命中通过。本机 4317 已重启，演示首页 200、可进入当前专注。未验真机、真实邮件或真实云端读写。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。三项本机验收已完成，未提交、推送或部署。演示 `http://127.0.0.1:4317/?demo=1`，截图 `.work/123-home-1440-light.png`、`.work/123-guard-320-light.png`、`.work/123-target-320-light.png`。如需发布按 `docs/DEPLOY.md` 另行操作。
5. **关键约束与已排雷结论**：保留未跟踪 `src/study-target.js`、`src/sync.js`、`tests/recovery.mjs`、`tests/sync.test.js`。演示不连接云端。账号选择依赖 Web Locks，未检测到已打开的副本时提示保存到本机；不传登录凭据。恢复只写本机账号副本，每种恢复点各留最近一份，不自动上传。不要上传或覆盖个人存档，也不要在真实库跑测试 SQL。下方为此前上线记录。

## 2026-12-30 · 上线收尾：默认回跳已指向正式站，真实邮件待验

1. **当前总目标与验收标准**：确认 `personal / rysta-digital-terminal` 的 Supabase Authentication → URL Configuration → Site URL 指向 `https://rysta-terminal.pages.dev/`，并将配置核对与真实邮件回跳实测分别记录。
2. **已完成改动清单**：仅更新 `HANDOFF.md`。已核对 `.work/sb-project-ref.txt` 与 `.env.local` 的项目域一致，`src/supabase.js` 的 `signUp` 没有指定回跳地址。未改应用、远程配置或个人存档。
3. **已运行验证与真实结果**：`git status --short --branch --untracked-files=all` 为 `master...origin/master`、仅 `M HANDOFF.md`。对目标项目的 `/auth/v1/verify` 用无效注册确认链接做一次 GET，不带 `Referer` 或 `redirect_to`，不跟随跳转，收到 `303`、`otp_expired`，`Location` 去除错误参数后为 `https://rysta-terminal.pages.dev/`。这是运行时默认回跳的证据。另用隔离无头 Edge 访问正式站，模拟错误与成功两种片段，均 HTTP 200、回首页、清除片段、提示密码登录，保持未登录，无外部请求或页面异常。未直接读取控制台字段：打开交互式 Edge 被 `blocked by policy` 拒绝，官方 CLI `config diff` 报 `Access token not provided`。未发信、未验证真实确认成功或第二个账号，未重跑全套应用回归。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。如需直接核对字段，请用户在 Edge 打开目标项目 Authentication → URL Configuration 并完成登录，再只读核对 Site URL。真实邮件验收需用户用独立测试邮箱在正式站注册，点击新收到的确认链接并核对落点、能否用密码登录；无需提供链接或密码。
5. **关键约束与已排雷结论**：公开 Auth settings 不返回 Site URL。`src/main.js` 的 `emailReturn` 对错误和成功片段均提示登录，不能据此判断邮箱已验证。不要执行写死旧句柄的 `.work/sb-ui.ps1`，不要输出登录信息、密钥，不上传或覆盖个人存档，不重复部署、建表或在真实库跑 `supabase/test.sql`。云端上次核对版本 3、14 条，可能变化。

## 2026-12-30 · 终端 v0.3.0 与知识库已上线，线上联动验证通过

1. **当前总目标与验收标准**：用户已发布两站，确认正式域名可打开，知识库「加入今日」能取消、保存、刷新、回到对应小节，终端接通原 Supabase 项目并正常提供 GitHub 日历。
2. **已完成改动清单**：终端 `master` / `origin/master` / `v0.3.0` 均为 `975842f`；知识库 `C:\Users\Rysta\Documents\deepseek-harness\default-workspace\c-kb` 的 `main` / `origin/main` 为 `15058ba`，含 `540ddaf` 的「加入今日」。用户已上线，本轮仅核验和更新 `HANDOFF.md`，未改源代码、重新部署或修改远程配置。
3. **已运行验证与真实结果**：`gh run list`、`gh run view 52682859526`：主分支 `52682851843` 和标签 `52682859526` 成功，标签 verify、deploy 及实际部署步骤均成功；`gh variable list` 确认两项仓库变量存在。隔离 Edge 直接访问 `https://rysta-terminal.pages.dev/`，1440/390 均 HTTP 200、版本 0.3.0、无横向溢出或页面异常，云端同步显示未登录且能打开登录表单。正式构建与本机项目配置匹配，线上来源访问 Auth settings 200，邮箱注册登录与确认已启用；`/api/github-calendar?user=be-lu-ga&year=2026` 为 200 JSON 且有内容。用内存调整的 `.work/p1-bridge.mjs` 直连 `https://rysta.pages.dev` 和终端，移除全部本机映射，1440 浅色按键长按、320 深色线代特征向量，两组预填、取消、保存、刷新、返回原文定位都通过，桌面站内往返通过。未用个人账号测试正式站上传下载，未验证真实邮件回跳、第二账号或真机；未重跑本地全套。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。如继续上线收尾，先只读核实 Supabase → Authentication → URL Configuration 的 Site URL 是否为 `https://rysta-terminal.pages.dev/`，上次确认是本机，公开 Auth settings 没有该字段。已有账号在正式站首次使用时先对比，再按用户选择下载云端。后续可用独立第二测试账号验隔离，或按用户意愿增加空存档覆盖保护。
5. **关键约束与已排雷结论**：网页抓取快照仍列 0.2.2，实际正式域名 Edge 和 Actions 均已核实 0.3.0。下方「仅本机配置、线上另行安排」已过时。两站不要重复发布。云端上次核对为版本 3、14 条记录，可能变化，禁止用新浏览器的空存档覆盖。不要读取、打印登录凭据或复用旧窗口号；不要在真实库执行测试 SQL。保留知识库 `.out/` 未跟踪文件。

## 2026-12-30 · 真实账号同号双窗口同步通过，云端已恢复为版本 3

1. **当前总目标与验收标准**：真实账号能从本机上传，在另一份独立浏览器存储中下载、刷新后保留，退出只影响当前会话；再用第二个测试账号验证账号隔离。
2. **已完成改动清单**：用户已在原 Edge 终端注册并登录。通过现有界面完成同账号联调，仅更新 `HANDOFF.md`；`.work/cloud-pair.mjs`、`.work/cloud-visible.ps1` 是 Git 忽略的临时本机辅助工具，后者的窗口进程号已过期。未改应用代码、远程配置或发布版本。
3. **已运行验证与真实结果**：本机 4317 和真实 Auth settings 返回 200，匿名只查存档表权限仍为 401 / 42501。原 Edge 首传版本 1；隔离 B 端误将空存档上传成版本 2，原窗口的账号副本仍完整。用户在原窗口确认重新上传后，两端读到版本 3。B 下载前四项为 0，确认下载并刷新后，当前和云端均为任务 4、随记 3、支出 6、专注记录 1，计时未开始 25:00。B 退出后返回本地数据库并显示未登录，原窗口重新对比仍为版本 3、数量一致。已关闭临时 B。仅核对界面状态与数量，未逐条查看内容，未测第二个真实账号或实体设备；本轮未重跑整套回归。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。如有第二个独立测试账号，让用户在新的隔离普通窗口登录该账号，仅对比云端是否为空；没有就先等用户选择。此前双账号模拟回归已通过。若要防止再次误传，可考虑在本机四项全空、云端有记录时加强覆盖确认，尚未实施。
5. **关键约束与已排雷结论**：个人记录已在云端，禁止用空白窗口上传或自动覆盖任何存档。新设备应在「重新对比」后选「下载云端」。不要复用旧进程号、读取登录凭据、运行真实库测试脚本或重复建表。仅本机 4317 接入了本次配置，线上发布另行安排。下方为历史。

## 2026-12-30 · 真实 Supabase 项目已创建并接通本地终端（登录后同步待实测）

1. **当前总目标与验收标准**：在用户确认的个人免费组织及亚太地区创建项目，为 Rysta 的数字终端启用邮箱登录、本人存档隔离和手动同步，本机能连接真实服务且匿名不能读表；真实账号还需上传、异端下载验收。
2. **已完成改动清单**：经用户授权在其已登录的 Edge 控制台创建 `personal / rysta-digital-terminal`（Free、Asia-Pacific、Data API 开启、Healthy），查询原先没有 `public.snapshots` 后执行 `supabase/schema.sql` 的等价单行脚本，设置 Authentication Site URL 为 `http://127.0.0.1:4317/`。从可发布密钥行的官方复制按钮写入 Git 忽略的 `.env.local`，仅含项目地址和 Publishable key。Vite 4317 已加载。未改应用代码、未部署。`.work/sb-ui.ps1` 和 `.work/sb-project-ref.txt` 为本地临时辅助文件，窗口和页面随时可能变化。
3. **已运行验证与真实结果**：SQL Editor 查询 `pg_class`、`pg_policies`、`pg_trigger`、`has_table_privilege`：RLS=true，4 策略、1 个 snapshots_updated_at 触发器、anon SELECT=false、authenticated SELECT=true。Supabase 页面曾因 Edge 翻译触发 `removeChild` 错误，恢复后通过上述查询确认建表已生效。无障碍文字中的公开密钥不完整，初测 `401 Invalid API key`，改用可发布密钥行复制按钮后，`node --env-file=.env.local` 实测 `/auth/v1/settings` 200，邮箱登录和注册启用、需要邮箱确认；无用户登录访问 `/rest/v1/snapshots?select=revision&limit=0` 返回预期 401 / 42501。Playwright 隔离 Edge 普通页面显示「未登录」、登录表单可用、页面内真实 Auth settings 请求 200。未注册用户、未发信、未实测登录后上传下载；沿用下方已通过的本地模拟回归。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。用户打开 `http://127.0.0.1:4317/` → 终端设置 → 云端同步 → 注册，完成邮箱验证后登录（浏览器登录 Supabase 控制台不等于终端账号）。使用隔离测试账号和临时数据进行同账号跨设备上传下载、不同账号隔离验收；未经用户选择不要上传个人存档。如将来发布，再按 `docs/DEPLOY.md` 第 6 节配置 GitHub 两项公开变量并把 Site URL 改为正式域名。未修改 GitHub 变量、未提交、推送或部署。
5. **关键约束与已排雷结论**：忽略之前无关截图。不要重复创建项目、执行迁移或在真实项目运行 `supabase/test.sql`。不输出密钥、密码或登录会话；勿用演示页测试云同步。用户在使用 Edge，恢复操作前确认标签页与项目，避免改变浏览器全局偏好。上次空白 .env.local 记录已由本节取代，保留工作树既有修改。

## 2026-12-30 · 可选 Supabase 账号与手动云端同步（本地验收通过，未配置真实项目）

1. **当前总目标与验收标准**：未登录保持本机使用；登录后只读写自己的云端存档，对比后手动选择上传或下载并二次确认；断网时已打开的页面仍可编辑，重新联网不自动覆盖。
2. **已完成改动清单**：接续原有未跟踪的 `src/supabase.js`、`supabase/schema.sql`、`supabase/README.md`。`createSupabaseClient` 处理邮箱注册/登录、会话刷新与按版本存取；`src/storage.js` 以项目及账号分开 IndexedDB 副本；`src/main.js` 的 `openCloud/syncCloud/applyCloud/logout`、`src/ui.js`、`src/style.css` 实现设置入口、对比与换号。`.gitignore`、空白 `.env.example` 和 `README.md` 同步。新增 `tests/supabase.test.js`、`tests/cloud.mjs`、`supabase/test.sql`，接入 `tests/browser.mjs`。
3. **已运行验证与真实结果**：`npm run verify` 退出 0，125/125 单测、1691 模块构建、17 组浏览器回归与差异检查通过（`.work/supabase-verify.log`）。`node .work/snapshot-db-check/check.mjs` 及 `--upgrade` 在 PGlite 内存库模拟 Supabase 角色，通过新建/升级、重复执行、双账号、匿名与版本冲突测试。`node .work/cloud-qa.mjs` 模拟接口检查独立生产构建，320/390/1440 × 明暗 × 是否配置，54 个弹窗状态、306 次命中通过。未验证真实 Supabase、邮件投递或真机。
   - 续接：`.github/workflows/release.yml` 的 `npm run verify` 读取两项 Supabase 仓库变量，更新 `docs/DEPLOY.md` 和 `supabase/README.md`。`node .work/release-check.mjs` 解析工作流并模拟传值，改前复现 `'未启用' !== '未登录'`；改后隔离 Edge 两次生产构建通过：有配置时模拟登录并读取空存档，无配置时保存随记、刷新恢复且无外部请求。另设独立构建变量后 `cloudChecks` 通过，改动差异检查通过。未重跑整套，未触发远程 Actions。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。已准备 Git 忽略的空白 `.env.local`，GitHub 仓库未设置两项变量。下一步按 `supabase/README.md` 执行 `supabase/schema.sql`、填写项目 URL 和 Publishable key、重启开发服务并用测试账号联调；线上启用另见 `docs/DEPLOY.md` 第 6 节。未提交、推送或部署；工作树另含下方知识库与今日行动改动。
5. **关键约束与已排雷结论**：未填写真实密钥，前端只能用公开密钥。原 `pirten.local` 的 `current`、`pirten.local.v1` 和 `PIRTEN/1` 保留；会话按项目放在 `sessionStorage`，首次同步成功才为账号建立本机副本，退出回到原存档。未提供离线冷启动或多端自动合并。兼容/只读模式不开放新登录，演示隔离。禁止在真实项目运行仅供临时测试的 `supabase/test.sql`。

## 2026-12-30 · ① 知识库「加入今日」＋④ 首页「今日行动」（本地验收通过）

1. **当前总目标与验收标准**：从知识库标题或小节点「加入今日」，新标签页预填可编辑的标题、当地日期和原文锚点，取消不创建、保存后可返回原文。首页复用任务栏，今日和逾期分别计数，待复习只筛选到期未完成项；跨日、完成、撤销均同步。
2. **已完成改动清单**：终端 `src/data.js` 的 `dailyActions/validate`、`src/main.js` 的 `route/saveForm/show-list`、`src/ui.js` 的 `dashboard/taskFlags`、`index.html`、`src/style.css`、`src/demo.js` 接入清单、复习标记及 `#study?` 预填。`tests/logic.test.js`、`tests/study.mjs`、`README.md` 同步。本次续作修正任务栏添加按钮越界 6 px，补冷启动和计数断言。知识库 `C:\Users\Rysta\Documents\deepseek-harness\default-workspace\c-kb` 的 `docs/.vitepress/theme/bookmark-buttons.ts`、`index.ts`、`custom.css` 挂载 `mountStudyLinks`，另有 `README.md` 和 `scripts/reading.test.mjs`，本次改为等待第五章目标小节再断言完整来源。
3. **已运行验证与真实结果**：终端 `npm run verify` 退出 0，121/121 单测、1690 模块构建、16 组浏览器回归及差异检查通过（`.work/p1-final-verify.log`）。`node .work/p1-actions-layout.mjs` 六档宽度 × 明暗、264 次命中无失败（`.work/p1-actions-final.log`）。`node .work/p1-bridge.mjs` 用两站本地构建实点 1440 浅色长按小节和 320 深色线代真题，取消、保存、刷新、回到锚点及桌面站内往返通过。知识库 `node --test scripts/reading.test.mjs` 从 13/14 到 14/14，相关五个文件 `git diff --check` 通过。未验真机或线上联动。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机 `http://127.0.0.1:4317/?demo=1`；截图 `.work/p1-demo-add.png`、`.work/p1-demo-review.png`。两站均未提交或部署；如需发布，先让终端支持新链接再上线知识库入口。保留未跟踪的 `tests/study.mjs` 和知识库无关的 PTA 修改。
5. **关键约束与已排雷结论**：知识库实际路由可带 `.html`，地址切换时旧正文还在，原文来源仍用无后缀的规范路径。跨站脚本在隔离 Edge 内把终端域名映射到本机 `dist`，知识库使用 4323。VitePress `preview` 忽略 `--host`，已关闭；复验用 Vite `preview({configFile:false,appType:'mpa',build:{outDir:'docs/.vitepress/dist'},preview:{host:'127.0.0.1',port:4323,strictPort:true}})` 并设 `PREVIEW_URL=http://127.0.0.1:4323`。勿用个人存档。下方为此前工作。

## 2026-12-30 · P0 知识库「接着学」（本地验收通过）

1. **当前总目标与验收标准**：粘贴知识库小节，确认后生成任务；从任务专注、回到原文、归档写随记并选填明日待办，跨日刷新后能继续同一节，不串章节或重启计时。
2. **已完成改动清单**：`src/data.js` 的 `knowledgeLink/studyResume/cardRows/finishTimer/validate` 处理链接校验、续学排序、中文和编码链接搜索及归档快照。`src/main.js` 的 `assistant/saveForm/focusTask` 处理预填、随记和待办一起保存、从历史周期返回本轮专注。`index.html`、`src/ui.js`、`src/style.css`、`src/demo.js` 接入首页、表单、档案与演示。`README.md`、`tests/logic.test.js`、`tests/browser.mjs` 和新增 `tests/study.mjs` 同步。
3. **已运行验证与真实结果**：首次全套通过后补测复现：查看前一天再从「接着学」返回仍在 `2026-12-30`（应为 `2026-12-31`），复制中文编码网址搜索得到 `undefined`。修正后最终 `npm run verify` 退出 0：120/120 单测、1690 模块构建、16 组生产浏览器回归及差异检查通过，日志 `.work/study-final-verify.log`。隔离 Edge 实测 ADC、长按、C 语言、线代四个原文锚点均进入可视区域。`node .work/p0-layout.mjs` 8 档宽度 × 明暗两主题，224 次控件命中通过，长任务与随记无横向溢出。未验实体手机。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机演示 `http://127.0.0.1:4317/?demo=1`，首页概览有 ADC 示例。P0 尚未提交、推送或部署；下方 v0.2.2 为此前发布记录。
5. **关键约束与已排雷结论**：保留未跟踪的 `tests/study.mjs`。来源仅限 `https://rysta.pages.dev/` 下的文章或章节，去查询参数、保留锚点，旧存档仍为 `PIRTEN/1`。演示刷新即重置，跨日持久化须用隔离浏览器的普通页面。`.work/daily-idea.mjs`、`.work/study-link.html` 是草案，不是应用入口。

## v0.2.2 发布记录（2026-12-30）

- 已发布版本 `v0.2.2`，发布提交 `c2b02e9`；标签最终指向 `61d59fc`（包含慢 CI 稳健性修复 `8aba940`、`e4f7659`、`fb9635c`、`c0ed59d`、`61d59fc`）。
- GitHub Actions：`master` 运行 `52579669121` verify 通过（10m04s）；`v0.2.2` 标签运行 `52581784545` verify 通过（8m37s），deploy 作业 `162705787851` 成功（25s），自动部署站点与 Functions，部署直链 <https://4daaaac1.rysta-terminal.pages.dev>；生产别名 <https://rysta-terminal.pages.dev/> 返回 200、页面版本 0.2.2。
- 线上复核（2026-12-30，Edge 无头）：1440×900 与 390×844 演示首页标题同品牌正确、桌面显示 V.0.2.2、移动端版本号按设计隐藏、无横向溢出；`#github` 状态为「GitHub 公开日历」；`#tasks` 三维 `#world[data-ready]`；两视口均无控制台错误与页面异常；`/api/github-calendar?user=be-lu-ga&year=2026` 返回 200 `application/json`、正文 238846 字符。
- 慢 CI 稳健性修复已并入本标签：`src/scene.js` 的抽卡/阅读控制条同步（`controlSync`/`dockControls` 暂停并驱动 Web Animations）、`tests/browser.mjs` 的演示退出点击与长按测绘等待、`tests/periods.mjs` 的周期动画连续采样。
- 上节所列本地改动已包含在 `v0.2.2` 中并部署；发布时工作树干净，后续改动请重新验证后发布。

## 转场连续衔接与矩阵沿列成形（最新，本地回归通过）

### 1. 当前总目标与验收标准
用户反馈「切换的时候有明显的顿挫感，感觉不自然」「矩阵不单单是节奏的问题，变换的方式也很突兀」。四模型 12 个方向先移动后变形但中间不停住，矩阵先收窄、对列、沿轨滑入，片身逐排展开。无裁边或卡死，可中断、可减少动态。观感待用户确认。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `createFold.motion`、`createRibbon.transit`：尺寸变化在位移结束前逐组接入，去掉快速来回摇摆。进入矩阵独立使用 `fileAxis`，沿列与跨列分开插值，旧片先收成短脊再伸长；`update` 按 `rowDistance` 从中间两排向外展出片身与顶边，隐藏未展开的实例。
- `tests/logic.test.js` 用连续采样替代要求所有片同时停住的断言，检查横档收窄、50.2% 首帧和中外排分步出现。`docs/OBSERVATORY.md` 同步。前一轮的 `src/engine/camera.js` 取景补偿仍保留。

### 3. 已运行验证与真实结果
- 改前 6 次开发端切换采样最大帧间隔 12 ms，单测复现 `stall at 60%: mobius → helix`、`tall rung crossed the rack`。初版录屏 `Timeout 6500ms exceeded`，首次进入矩阵进度 50.2% 复现 `Cannot set properties of null (setting 'needsUpdate')`，已修正中心两排的距离归零。
- 最终 `npm run verify` 退出 0：115/115 单测、1690 模块构建、15 组浏览器回归、差异检查通过，日志 `.work/flow-final-verify.log`。`node .work/length-framing.mjs` 144 条、`node .work/two-stage-angles.mjs` 420 条裁边 0。隔离 Edge 1440 与 390 各 12 个方向及连续打断通过。`.work/flow-1440.webm` 23.633 秒和 `.work/flow-390.webm` 23.6 秒各抽查 10 帧不同画面。使用 `.work/two-stage-film.mjs` 在内存改路径前缀与顺序，前半段分别从环、螺旋、叶轮进入矩阵。未验实体手机和用户主观观感。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。现有全套已过，工作树未提交、推送或部署，保留未跟踪 `tests/metal.mjs`。
2. 看上述 `flow-*` 录屏或 `http://127.0.0.1:4317/?demo=1#tasks`，仅离线时 `npm run dev`。按用户观感继续，`two-stage-*` 旧录像已过时。

### 5. 关键约束与已排雷结论
不要恢复全体在 65% 同时停住再变形，也不要让长横档保持原尺寸直接插入矩阵。矩阵共 40 排，中心在两排之间，最早可见帧必须已有颜色实例。保留 1.22 秒总时长、240 片、原逻辑槽与透明排序、本机监听与演示隔离；不改个人存档、只读参考库或 `AGENTS.md`。

## 四模型分步切换（上一版，已由上节取代）

1. **当前总目标与验收标准**：所有模型互转参考莫比乌斯环 → 双螺旋，先移动和转向，再统一变形。12 个方向不裁边，支持连续改向和减少动态。
2. **已完成改动清单**：`src/engine/ribbon.js` 的 `createFold.motion` 统一前 65% 沿弧线就位、后 35% 改尺寸，保留螺旋三片分组、阵列按排和叶轮分组。`src/engine/camera.js` 的 `frameRibbon` 在叶轮互转时为长片临时留出空间。`tests/logic.test.js` 新增 12 个方向的分段断言，`docs/OBSERVATORY.md` 同步。前一节首页悬停修复的全套回归也已补齐。
3. **已运行验证与真实结果**：改前 10 个方向边走边变形；统一后曾报 `clipped archive fin 239 on frame 33`。修正取景后 `node .work/length-framing.mjs` 144 条、`node .work/two-stage-angles.mjs` 420 条路径均无裁边。`npm run verify` 退出 0，114/114 单测、1690 模块构建、15 组浏览器回归和差异检查通过，日志 `.work/two-stage-verify.log`。`node .work/two-stage-film.mjs` 桌面与手机模拟各 12 个方向和连续中断通过，两段录屏各解码 10 个不同画面。未验真机或用户观感。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本机演示 `http://127.0.0.1:4317/?demo=1#tasks`，仅离线时 `npm run dev`。录像 `.work/two-stage-1440.webm`、`.work/two-stage-390.webm`。全套已通过，按用户反馈继续。
5. **关键约束与已排雷结论**：模型间互转仍为 1.22 秒，首页首次入场独立。叶轮长片在尺寸收缩前已经到达环轨或螺旋，旧的叶轮与阵列专用补偿不足。保留未提交工作及未跟踪的 `tests/metal.mjs`，只用本机隔离演示，未提交、推送或部署。下方为历史。

## 2026-12-29 · ① 到 ⑥ 模型与首页精修（本地完成）

### 1. 当前总目标与验收标准
用户授权「按顺序从1做到6吧」：四模型随角度反光，矩阵近实远淡且保留银灰暗缝，邻片悬停依次响应，转场回弹不裁切，碎片分层且随断口转动，首页卡片、图表与交互在明暗和窄屏下可用。

### 2. 已完成改动清单
- ①② `src/engine/surface.js` 的 `brushedMetal` 增加按反射方向计算的两片柔光，`src/engine/ribbon.js` 的 `createRibbon/update` 用 `archiveFade` 按镜头深度淡化矩阵，抽卡时退去。
- ③④⑤ `src/engine/ribbon.js` 的 `update/reset` 按相邻距离错开预抬与倾斜，叶轮邻片跟随弹簧；`transit` 沿位移方向小幅回弹；`scatterDebris` 以断口局部深度区分大小和翻转，以镜头前后位置调整明暗。`tests/logic.test.js` 覆盖四形态传递顺序、范围和归位。
- ⑥ `src/ui.js` 的 `plot/bars/homeDashboard`、`src/style.css` 的 `.home-card/.trace` 精修数值、单位、完成环与峰值，鼠标悬停专注柱、支出条、随记格时卡底显示明细。`tests/periods.mjs` 检查支出悬停和连续空周日期；`docs/OBSERVATORY.md` 同步六项。

### 3. 已运行验证与真实结果
- 修复 `fragment stayed aligned to the screen as the metal turned`、`focus lifted in unison` 和首页悬停上移导致支出细条读数消失（`actual: null`）。末次 CSS 修正和新增支出悬停断言后，已补跑 `npm run verify`，退出 0：113/113 单测、1690 模块构建、15 组浏览器回归及 `git diff --check` 通过，仅换行提示。日志 `.work/six-final-verify.log`，4318 已关。
- 4317 隔离 Edge 演示，1440×900 普通动效下悬停支出峰值条 650 ms，109 帧卡片位移均为 0，读数保持「学习 · ¥94.80」，移开后恢复摘要。`docs/OBSERVATORY.md` 的「可逆展开」已同步悬停反馈说明。
- `.work/matrix-tone.mjs studio` 明暗同帧偏蓝占比按整数计均为 0%，`length-framing.mjs` 144 条转场裁切 0，`matrix-wave.mjs` 三档两主题 54 相位与末排抽卡回位通过，`ink-check.mjs` 48 组取景通过。`node .work/six-views.mjs` 最终 1440/1120/901/390/320 两主题四周期无横向溢出，桌面三种悬停及移开通过。未验实体设备或用户观感。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。六项已完成，不要重复实施。保留现有修改和未跟踪的 `tests/metal.mjs`。未提交、推送、部署。
2. 体验 `http://127.0.0.1:4317/?demo=1`，仅离线时 `npm run dev`。看 `.work/six-home-compare.png` 和 `.work/six-metal-compare.png`（左旧右新）、`.work/six-hover-light.png`。本轮无待补的自动化回归，后续按体验反馈调整。

### 5. 关键约束与已排雷结论
整卡悬停上移 3 px 会让指针脱离 5 px 支出条；保留静止边界、阴影和箭头。空周相同数值也要按起始日期刷新读数。碎片的缩放与旋转不能依赖镜头 Z，镜头深度只用于明暗。保留透明排序、减少动态、演示隔离及本机监听，不改参考库、个人存档或 `AGENTS.md`。下方为历史。

## 2026-12-29 · 随记矩阵叶片偏蓝（本地验收通过）

1. **目标与验收**：随记矩阵与其余三种模型的银灰色调协调，明暗主题保留亮顶边、暗缝、慢波峰、悬停和抽卡。
2. **改动**：`src/engine/ribbon.js` 的 `update` 统一片身与片脊的钢灰至银白底色，`crests` 单独驱动顶边，常驻波峰不再给半透明叠层加蓝光。`tests/metal.mjs` 的 `metalChecks` 增加两主题实绘偏蓝占比检查，同步 `docs/OBSERVATORY.md`。
3. **验证**：改前新增测试报 `blue cast on archive fins: 0.24078421929243674,0.28956715429534646`。最终 `npm run verify` 退出 0，112/112 单测、1690 模块构建、15 组浏览器回归通过，日志 `.work/matrix-tone-verify.log`。`node .work/matrix-tone.mjs after` 同帧对照，其他三模型图片哈希一致；`matrix-wave.mjs` 三档宽度、两主题 54 个相位及末排抽卡回位通过，`rack-highlight.mjs matched` 未检出橙黄，`ink-check.mjs` 48 组无裁边或标记重叠。未验真机。
4. **下一步**：`git status --short --branch --untracked-files=all`。本机演示 `http://127.0.0.1:4317/?demo=1#notes`，`.work/matrix-compare.png` 左旧右新，`.work/matrix-models.png` 为四模型对照。等待体验反馈，未提交或部署。
5. **约束**：共享材质仍可能因多层叠加而偏色；保留账本切期扫光、鼠标柔光与原有拾取排序。保留未跟踪的 `tests/metal.mjs`，只用本机隔离演示。

## 2026-12-29 · 任务环两侧渐深、专注页重置计时（本地验收通过）

### 1. 当前总目标与验收标准
莫比乌斯环从中心向两侧平滑加深，保留 240 片等长、状态提示和叶轮长短节奏；专注页运行或暂停时都可重置，确认后恢复设定时长、不新增历史，取消或归档失败时保留计时。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `update`：按环轨横坐标平滑过渡到钢灰色，降低状态色混合强度，每 30 片的分度只标嵌条，不再把整片涂暗。保留上一节等长与前一节模型加长。
- `src/ui.js` 的 `timer/panelShell`：共用首页 `restart`，在「专注档案」标题栏的设置时长按钮左边添加重置计时。`src/main.js` 原有 `restart/canReset/resetWarning` 处理确认和归档保护。同步 `README.md`、`docs/OBSERVATORY.md`，更新 `tests/logic.test.js`、`tests/browser.mjs`、`tests/journey.mjs`。

### 3. 已运行验证与真实结果
- 改前独立浏览器运行和暂停时重置按钮均为 0 个；新单测报 `abrupt colour at task fin 0`。无任务的相邻底色绿色通道最大差浅色 137→1、暗色 57→1，不含材质反光。`node .work/ring-gradient.mjs` 同帧对照，叶轮绿色通道差超过 3 的像素为 0。
- `node .work/focus-reset.mjs` 五档宽度 1440、1120、901、390、320 验证键盘、鼠标或模拟触控，运行/暂停取消和重置到 12:00，历史数量不变。最终 `npm run verify` 退出 0，112/112 单测、1690 模块构建、15 组浏览器回归和差异检查通过，日志 `.work/gradient-reset-verify.log`。未测实体设备和用户主观观感。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。本轮请求已完成，无待补回归。保留工作树及未跟踪的 `tests/metal.mjs`，未提交、推送或部署。
2. 本机演示 `http://127.0.0.1:4317/?demo=1#tasks` 和 `#focus`，离线时才 `npm run dev`。查看 `.work/ring-gradient-compare.png`（上旧下新）、`.work/ring-gradient-light.png`、`.work/focus-reset-1440.png` 和 `.work/focus-reset-320.png`。按用户新反馈继续。

### 5. 关键约束与已排雷结论
原两侧各一片突然变深是 `indexMark` 改了整片底色。保留真实金属反光、状态细嵌条、叶轮时标和中心单一启停入口；重置使用 `restart`，`reset` 是视角复位。演示与个人存档隔离，只监听本机，不动只读参考库和 `AGENTS.md`。以下为历史。

## 2026-12-29 · 莫比乌斯环等长（本地验收通过）

1. **目标与验收**：任务环 240 片等长，状态仍可分辨；保留专注叶轮的长短节奏。
2. **改动**：`src/engine/ribbon.js` 的 `update` 固定任务环片长为 0.66，保留状态色、抬起、滚转及抽卡。`tests/logic.test.js` 对照三种状态的全部姿态与颜色。同步 `README.md`、`docs/OBSERVATORY.md`。
3. **验证**：先复现状态引起的轮廓差异。`npm run verify` 退出 0，111/111 单测、生产构建和浏览器回归通过。悬停、切期和勾选共 180 帧，同帧片长最大差小于 0.000001。`.work/ring-even.mjs` 同帧对照叶轮绿色通道差值大于 3 的像素为 0。未测真机。
4. **下一步**：`git status --short --branch --untracked-files=all`；`.work/ring-even-compare.png` 上旧下新，演示 `http://127.0.0.1:4317/?demo=1#tasks`。未提交、推送或部署。
5. **约束**：扭转造成的投影变化和悬停整体推近仍保留，片长需在同一帧比较。下节加长的轨道尺寸仍有效。

## 2026-12-29 · 240 片模型加长（本地验收通过）

1. **目标与验收**：四模型沿自身方向适度加长，保留 240 片，全景和转场不裁边、抽卡与拾取对齐。
2. **改动**：`src/engine/ribbon.js` 的 `mobiusFrames/taskBend/update` 将环轨横跨改为 9.50、双螺旋轴长 10.2、随记排距 0.20，叶轮半径和叶长各增加 0.10，刻度同步外移。`src/engine/camera.js` 调整 `frameRibbon/zoomBy` 的取景与移轴边界。`tests/logic.test.js` 核对轴长、档案拾取和叶轮转档案边界，`docs/OBSERVATORY.md` 同步排距。
3. **验证**：`npm run verify` 退出 0，111/111 单测、1690 模块构建、15 组浏览器回归通过。`.work/length-framing.mjs`、`length-spin.mjs` 复测 144 条转场及叶轮 64 个角度，越界 0；`pickup-check-240.mjs` 2160 条抽卡路径裁边与翻面均为 0。`ink-check.mjs` 明暗 48 组、`length-rack.mjs` 三档末排抽卡归位通过。未测真机。
4. **下一步**：`git status --short --branch --untracked-files=all`。同帧对照 `.work/fin-240-extended.png` 左旧右新；本机 `http://127.0.0.1:4317/?demo=1#tasks`。待体验反馈，未提交、推送或部署。
5. **约束**：窄屏叶轮转档案时，最外排曾在转场末段探出约 1.8 px，现按两形态权重补偿。旧 `.work/framing.mjs` 用固定画布模拟不同宽高比的入场会误报，应按真实尺寸逐帧检查。保留演示隔离和本机监听。

## 2026-12-29 会话交接 · 四模型增至 240 片（本地验收通过）

### 1. 当前总目标与验收标准
四个模型统一使用 240 个逻辑片位：任务环、账本双螺旋、随记矩阵和专注叶轮保持数据映射、反光、抽卡、触控与减少动态正常，桌面和窄屏不裁边。

### 2. 已完成改动清单
- `src/engine/ribbon.js`：片位数量由 192 增至 240；账本变为 80 组三片，随记变为 6 列 × 40 排并收紧排距，专注每小时对应 10 片；保留既有材质、反光、碎片、拾取和透明排序。
- `tests/logic.test.js`、`tests/journey.mjs`：边界、全片位拾取、账本映射、叶轮小时映射和 240/241 条记录回归同步更新。
- `docs/OBSERVATORY.md`、`docs/FUSION.md`、`docs/EXPERIENCE.md`：同步 240 片、80 组、6×40 排和每小时 10 片说明。

### 3. 已运行验证与真实结果
- `npm run verify` 退出 0：110/110 单测、1690 模块生产构建、15 组生产浏览器回归通过；仅有 Windows 换行提示。
- `node .work/pickup-check-240.mjs`：320、778、1080 三档 × 三模型，共 2160 条片位路径，裁边 0、翻面 0。
- `node .work/rack-240.mjs`：1440/390/320 明暗主题确认 240 个片位、波峰、引线、抽卡、回位和约 33 FPS；`.work/fin-192-240.png` 可作 192/240 同帧对照。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`；本轮未提交、推送或部署。
2. 体验 `http://127.0.0.1:4317/?demo=1#tasks`、`#focus`、`#expenses`、`#notes`；查看 `.work/fin-192-240.png` 与 `.work/rack-240-*.png`。

### 5. 关键约束与已排雷结论
仅本机监听，使用 `?demo=1` 隔离演示；240 片是四模型共用常量，不能只改单一模型。随记排距已从 0.2 调为 0.18，保留片间暗缝；旧 192 片验证脚本不再作为当前验收依据。

## 2026-12-29 会话交接 · ⑤ 金属动态反光、⑥ 专注叶轮精修（①～⑥ 本地验收通过）

### 1. 当前总目标与验收标准
用户已授权「5和6都推进」。四种模型的片面和倒角随鼠标局部提亮，叶轮在启动、暂停、继续和归档时有清晰的机械联动，计时、阅读、触控、减少动态和待机停绘正常。

### 2. 已完成改动清单
- `src/engine/surface.js` 的 `brushedMetal`、`src/engine/ribbon.js` 的 `createRibbon/update/hover/reset`、`src/scene.js` 的 `hit/pointermove`：按实际金属切面、距离和法线计算鼠标柔光，片身、片脊和飞片共用，保持透明度，移出后淡出；触控拖动只控制镜头。
- `src/engine/motion.js` 的 `createDrive`、`src/engine/ribbon.js` 的 `update`：12 组叶片依次展开，暂停锁角并伸出长刻度，继续从原角度松开加速；归档成功时固定刻度和其下实际叶片同步顺时针响应。更新 `tests/logic.test.js`、`tests/metal.mjs`、`docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。

### 3. 已运行验证与真实结果
- 改前复现 `weak left face or bevel reflection: 0,0,0,0`、`blades opened in unison` 和 `missing clockwise mechanical handoff`。最终 `npm run verify` 退出 0：110/110 单测、1690 模块构建、15 组生产浏览器回归通过，仅换行提示。日志 `.work/metal-drive-verify.log`。
- `node .work/metal-drive.mjs`、`node .work/metal-drive.mjs film` 通过。隔离 Edge 桌面明暗同帧对照均有局部增亮，未检出远处增亮、压暗和透明度变化；桌面与 390/320 触屏模拟含减少动态，暂停、继续、单次归档、停绘通过。`.work/metal-drive.webm` 19.1 秒，10 个时间点解码画面均不同，录制时标记鼠标并快进模拟时钟。`node .work/ink-check.mjs` 48 组取景无裁边、标记重叠。未验实体设备与用户观感。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。保留原工作树及未跟踪的 `tests/metal.mjs`，本轮未提交、推送或部署。
2. 本机演示 `http://127.0.0.1:4317/?demo=1#tasks`、`http://127.0.0.1:4317/?demo=1#focus`，仅离线时 `npm run dev`。看 `.work/metal-drive-compare.png`（同帧左关右开）和上述录屏。①～⑥ 已完成，后续按用户反馈调整。

### 5. 关键约束与已排雷结论
仅本机监听，隔离演示。叶轮转速与实际计时独立；固定刻度与转动叶片不能直接按相同下标联动。检查待机停绘时将指针移出画布，中心按钮在完成后重新出现可能触发一次 `pointerleave` 重绘。下文未授权的说明为历史。

## 2026-12-29 会话交接 · ①～④ 已完成，手机阅读构图（上版）

### 1. 当前总目标与验收标准
任务、账本、随记在手机抽卡后仍能看见断口和飞片，能点露出的模型换卡，保留阅读、翻页、收卡、触控与减少动态；① 悬停预览、② 碎片避让、③ 换卡镜头和④ 手机构图均已通过本地验收。

### 2. 已完成改动清单
- `src/scene.js` 的 `resize/render/setView`、`src/style.css`：900 px 及以下按 `data-reader` 分区，上模型下卡片，宽至少 568 px 且高不足 540 px 时左模型右卡片；卡片按自身宽度排版。`src/engine/ribbon.js` 的 `update` 先计算断口，整体平移模型，卡片与边签共用落点偏移。
- `tests/gestures.mjs` 覆盖断口留白、安全区、转屏、按实际卡头横滑；`tests/logic.test.js` 覆盖三模型首尾等 5 个片位的卡面与碎片投影。同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。

### 3. 已运行验证与真实结果
改前触控用例报 `reading card covers the break`，390/320 任务和随记的 12 枚飞片中心可见数均为 0；中途横屏 `.paper-head` 溢出已修复。最终 `npm run verify` 退出 0，108/108 单测、1690 模块、15 组生产浏览器检查通过，仅换行提示；日志 `.work/mobile-break-verify.log`。隔离 Edge `.work/mobile-break.mjs` 测过 320、390、430、568、667、768、844 宽的手机及平板视口，含明暗、减少动态及安全区。抽查展开帧均有 12 枚飞片中心露出，去除飞片的同帧像素对照有差异，触摸换卡通过。未验真机与人工观感。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。当前 `master` 跟踪 `origin/master`，已有 22 个文件修改和未跟踪的 `tests/metal.mjs`。本次写交接仅核对工作树、验证日志和演示文件，未重跑套件。
2. 在手机视口打开 `http://127.0.0.1:4317/?demo=1#tasks`，只在服务离线时运行 `npm run dev`。点卡头固定，点露出的模型换卡，横滑翻页，再转屏检查正文与按钮。可查看 `.work/mobile-break-compare.png`（左旧右新）、`.work/mobile-break-390.webm`（17.833 秒，10 个解码画面均不同）和 `.work/phone-844x390-tasks.png`。如需复现：`node .work/mobile-break.mjs review 390x844 320x640x34x1x1 844x390`。
3. 无待补的自动化回归。若新会话仅要求继续，先确认演示可用，再等用户体验反馈或选择⑤ 动态反光、⑥ 专注叶轮；两项均未授权。下方旧记录中「手机断口被遮住」是④改前状态。

### 5. 关键约束与已排雷结论
按断口整体移轴，不能只搬动飞片；换卡时保留分区。实体手机软键盘、横屏浏览器地址栏及实际安全区尚待体验。仅本机监听、演示隔离；保留既有工作树和未跟踪的 `tests/metal.mjs`，未提交、推送或部署。

## 2026-12-29 阅读悬停预览、碎片避让与换卡镜头（上版，完整验证通过）

### 1. 当前总目标与验收标准
完成用户授权的 ①＋②＋③：任务环、账本和随记固定阅读时能预览并准确点选其他记录，飞片随鼠标避让和回弹，旧片归位时镜头平滑转向新目标；正文稳定，连点、翻页和减少动态可用。

### 2. 已完成改动清单
- `src/main.js` 的 `linkRow` 和 `src/style.css` 的 `#figure-preview` 复用底部读数栏显示目标编号、详情和首行，保留原记录、焦点和滚动位置。`src/scene.js` 的 `hit` 在换卡中忽略悬停、仍允许点击；阅读中指针距上次拾取小于 4 px 时沿用已抬起的预览片。
- `src/engine/ribbon.js` 的 `hover/hit/update/scatterDebris/select/advancePickup`：目标片与邻片局部抬升、银光增强；12 枚飞片按各自浮动位置与鼠标距离避让、偏转、回弹，鼠标位于空隙时也生效。`src/engine/camera.js` 的 `createLens/lead` 用目标片的屏幕投影引导镜头，归位后释放，保留原手动取景。减少动态只留亮度和摘要。
- `tests/logic.test.js` 新增 `openReader` 和三模型九项对照；`tests/browser.mjs` 的 `inspectModel` 检查底栏、正文与焦点、微动和实际点选。同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。

### 3. 已运行验证与真实结果
- 改前 9 项失败 `missing local lift`、`no repulsion in empty space near a fragment`、`camera came home instead of following the next pick`。补验发现 `reduced-motion hover moved the metal`，修正任务片宽度后 9 项通过。隔离 Edge 原坐标再移动时预览跳变 4/36，防抖后 0/36。
- `npm run verify` 退出 0：105/105 单测、1690 模块构建、15 组生产浏览器回归和差异检查通过，日志 `.work/reader-links-verify.log`。`node .work/reader-links.mjs` 在 1440 深色、1000 浅色和 1440 深色减少动态下实测三页悬停、点选、连点与收回。最终录屏 `.work/reader-links.webm` 24.033 秒，10 个抽样时间点解码画面均不同，指针标记仅录屏使用。未测实体手机，待用户体验。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。`master` 已有未提交修改与未跟踪的 `tests/metal.mjs`，保留。本次未提交、推送或部署。
2. ①＋②＋③ 已完成，无待补回归。体验 `http://127.0.0.1:4317/?demo=1#tasks`，仅服务离线时运行 `npm run dev`。点卡头固定，先在断口碎片间移动，再悬停另一条记录的金属片看底栏，点击换卡。对应截图 `.work/reader-links-{tasks,expenses,notes}.png`。
3. 其余建议 ④ 手机构图、⑤ 动态反光、⑥ 专注叶轮尚未授权，后续按用户新反馈继续。

### 5. 关键约束与已排雷结论
鼠标锁定预览不能影响触屏直接拾取；飞片仍不参与射线检测，避让相对未受力的浮动位置计算，不能把上帧偏移再叠上去。保持 480 ms 点选归位与 240 ms 翻页回程、580 ms 展开、原有浮动速度和减少动态停绘。只监听本机，隔离演示，不动个人存档、参考库与 `AGENTS.md`。

## 2026-12-29 模型与碎片保持初速、点模型换卡放慢归位（上版，完整验证通过）

### 1. 当前总目标与验收标准
任务环、账本和随记抽卡后，模型与碎片保持破碎初期的浮动速度和摆幅，正文固定；点模型另一片时，旧卡文字随原片淡出，旧片按直接收卡的速度归位，新卡再展开，连续点击以最后一次选择为准。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `update/splitFin/scatterDebris` 去掉速度和摆幅衰减，`driftAge` 从发射开始按帧间隔推进。`src/scene.js` 的 `render` 让 `ribbonTime` 在卡面展开后继续正常推进。
- `src/engine/motion.js` 的 `createPickup` 和 `src/engine/ribbon.js` 的 `select/advancePickup/update` 区分点模型与翻页。点模型时旧卡归位从 240 ms 改成 480 ms；按键、按钮与横滑翻页仍用 240 ms。两种换卡均用 580 ms 抽新片。
- `src/main.js` 的 `showCard/printCard/readyToRead` 和 `src/scene.js` 的 `render` 通过 `pendingRead.defer` 等旧文字淡出后才替换正文。`tests/logic.test.js` 覆盖三模型连续 13 个等长窗口的位移、换卡归位时间和旧文字淡出。同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。

### 3. 已运行验证与真实结果
- 改前三模型均复现 `background pace`，点模型换卡仅用 240 ms 归还旧片，报 `tasks: outgoing text vanished on pick`。两次 `npm run verify` 均退出 0；保持初速版 95/95，最终换卡版 **96/96 单测、1690 模块构建、15 组浏览器回归全部通过**，含手机归位和减少动态。日志 `.work/drift-constant-verify.log`、`.work/pick-switch-verify.log`。
- `node .work/drift-constant.mjs`：隔离 Edge 桌面每页采 212 帧，对比开卡后 0.35～1.05 秒与 4.35～6.35 秒，模型和飞片均持续运动，正文位置固定，收卡无残留。
- `node .work/pick-switch.mjs`：实点任务环、账本、随记，旧片分别在 487、488、491 ms 后归位，旧文字淡出后才替换，连点记录正确。生产预览补测换卡中 Esc、普通与减少动态下的点选、焦点、方向键通过。未测实体手机，待用户体验反馈。本次更新交接仅核对源码、日志和录像文件，未重复跑套件。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。当前 `master` 跟踪 `origin/master`，已有多处未提交修改，`tests/metal.mjs` 尚未跟踪，保留现状。本轮未提交、推送或部署。
2. 以上两项本地验收完成，无待补全套。预览 `http://127.0.0.1:4317/?demo=1#tasks`，仅当服务离线时运行 `npm run dev`。打开卡片停留 6 秒，再点正文之外的另一枚金属片，观察旧卡回程；可切到 `#expenses`、`#notes` 对照。
3. 最新换卡录像 `.work/pick-switch.webm`（21.666 秒）；持续浮动录像 `.work/drift-constant.webm`（28.033 秒）。两段均已解码抽查 10 帧。后续按用户新反馈调整。

### 5. 关键约束与已排雷结论
- 点模型会传入明确的 `slot`，翻页不传。换卡时保持全宽，旧卡不可操作，新卡完全展开才交接焦点。按动画进度替换内容，避免固定延时造成连点串卡。
- 保留分批飞出、围绕断口独立摆动和回收，减少动态及隐藏页面仍停绘。旧 `.work/drift-motion.mjs` 的位移上限只适用于减速版。下方的减速、2.9 秒停绘及换槽统一 240 ms 均为历史记录。
- 仅本机监听，使用隔离演示，不动个人存档、只读参考库或 `AGENTS.md`。

## 2026-12-29 放大后模型与碎片持续轻浮（上版，减速已取消）

### 1. 当前总目标与验收标准
用户要求放大后模型与碎片一直轻微运动，避免模型先停；阅读正文固定，拖动、回弹、归位正常，减少动态时仍停绘。覆盖历史「2.9 秒后停绘」。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `update`：发射后 `driftAge` 持续推进，速度与幅度渐降到 40% 和 30%。手动放大和抽卡时沿环轨、螺旋同组、档案同排轻微起伏与侧转，在镜头变换和抽片前带动断口。`src/scene.js` 的 `render` 让原有自转随 `face` 渐缓，普通阅读持续绘制。
- `tests/logic.test.js` 检查持续运动、正文稳定、同相位拖动对照和减少动态。`tests/gestures.mjs` 验证开启 3.4 秒后持续绘制及减少动态停绘；`tests/browser.mjs` 的 `inspectModel` 用文档坐标核对手机归位，手势与截图用复位后的视口坐标。同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。

### 3. 已运行验证与真实结果
- 改前四项用例失败（`reader stopped after the launch` 等），改后 9 项定向测试通过。`node .work/drift-motion.mjs` 通过，桌面三模型打开 4.2 秒后各采 2.2 秒 73 帧，模型中心位移最大 4.18～5.42 px，飞片 8.78～9.66 px，正文变换始终唯一；手动放大也有变化。录像 `.work/drift-motion.webm`，未测真机。
- 两次 `npm run verify` 单测 95/95、构建 1690 模块通过。第一次 `tests/browser.mjs:321` 手机 `y:72` 对 `107`，复现为 `scrollY:35`，文档位置始终 107，修正用例后该组通过。第二次在 `tests/gestures.mjs` 报 `reduced-motion reading: 102 unexpected draws`，因演示偏好仅在 `src/main.js` 启动时读取。补 `page.reload()` 后单跑开发服务 `gestures(browser,'http://127.0.0.1:4317/')` 通过。最终测试调整后尚未重跑完整生产验证。

### 4. 未完成事项与下一步第一条指令
`npm run verify`。上次已修复两处用例并定向通过，需补最终全套；如通过，更新本节后等用户体验反馈。演示 `http://127.0.0.1:4317/?demo=1#tasks`。

### 5. 关键约束与已排雷结论
仅本机监听，隔离演示，保留个人存档、参考库和当前工作树。旧 `.work/broken-check.mjs` 要求背景完全不动，已不适合验收持续轻浮。保留减少动态、隐藏页面及专注待机的停绘，保留上一节完成的切面、端部短标记与透明排序。未提交、推送或部署。

## 2026-12-29 碎片切面与竖向暗纹复查（上版，完整 verify 通过）

### 1. 当前总目标与验收标准
邻片与飞片有真实的不等边切面，三边、四边底收成四面体、五面体；去掉片内暗带及贯穿片面的嵌条，保留抽卡、排序、拾取、归位和停绘。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `createRibbon/splitFin/scatterDebris/update`：新增 `fracture` 和 `polyShape` 实例属性。邻片按实例选择 3/4/5/6 边轮廓，三边块沿 z 深度收尖，端点缺口、厚度、面深、翻转和位置均独立变化。12 枚飞片也使用不同多面体轮廓。
- 续查 `src/engine/surface.js` 的 `brushedMetal/corner`：不再仅向内挤压盒角。复用非索引几何，按边构造底面、侧面和可选的顶面，按实际切面算反光，内部三角缝不提亮。去掉 `shoulder` 压暗和增厚。`src/engine/ribbon.js` 的 `scatterDebris/update` 让头两枚宽片用五、六边底，两处嵌条缩为边角短标记。
- `tests/logic.test.js` 覆盖厚度、轮廓属性与嵌条范围；原先三项按斜切盒估面积的单测迁至新增 `tests/metal.mjs` 的 `metalChecks`，通过 `tests/browser.mjs` 注册，实绘三模型九组投影、三角底面填充率及平片亮度。`docs/OBSERVATORY.md` 同步。未提交、推送或部署。

### 3. 已运行验证与真实结果
- `.work/poly-probe.mjs` 改前报 `three-sided cuts still have four corners`，三角底面占外接矩形 87%～95%，改后约 46%～50%，12 枚正投影均与边数一致；单片中央至倒角前绿色通道列均值差 21→0。`.work/poly-area.mjs` 曾报 `tasks no broad cuts at 24`、`through-going metal stripe`，调整后九组通过。嵌条用例改前 `tasks inlay crosses the flat`，改后通过。
- `node .work/broken-check.mjs 1440 390 920 320` 三模型两主题 24 组通过，背景无误动、收回无残留。最终 `npm run verify` 退出 0，95/95 单测、1690 模块构建、15 组浏览器回归（含隔离的材质检查）通过；仅换行提示。日志 `.work/poly-final-verify.log`。
- 未验真机及用户主观美术观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本次实现与回归完成，等体验反馈。`http://127.0.0.1:4317/?demo=1#tasks`；`.work/poly-compare.png` 为三角底面改前后，`.work/poly-detail.png` 为三模型明暗近景。手机任务环断口在抽出时可见，展开后被正文遮住。

### 5. 关键约束与已排雷结论
`fracture`/`polyShape` 是共享几何上的实例属性，不能另开碎片网格或拾取路径；透明片仍按实例中心深度排序。不能把 `vViewPosition` 或定向高频暗带重新混入材质，也不能全局打开透明材质深度写入。保留演示隔离、仅本机监听、`poses/order` 逻辑槽位和 2.9 秒停绘。

## 2026-12-29 邻片实体分块与飞片同材质（最新，本地回归通过）

### 1. 当前总目标与验收标准
用户反馈「现在基本上是裂纹，我想看到金属片裂成碎片，只不过程度不同；而且目前最碎片的材质与模型明显不同」。三模型邻片由近及远分成独立金属块，飞片与原片同材质，漂浮、横拖、归位和停绘正常。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `createRibbon/splitFin/scatterDebris/update/hit`：邻片每侧从近到远按 5、4、3、2 块拆分，每块有独立矩阵、错位、翻转与斜切面，原片与跨越缝隙的嵌条退出绘制；随记片身和顶边随分块变化。12 枚飞片继承来源色和阅读时的明暗系数，与分块、原片共用透明材质、倒角几何和排序流。`order` 保存各块来源，`slot === -1` 是飞片，跳过射线拾取。`poses` 仍保留 192 个逻辑槽，`debris` 按发射顺序。
- `src/engine/surface.js` 的 `brushedMetal` 去掉旧裂纹遮罩及实体不透明分支，`slopes` 变形顶点并校正法线。`tests/logic.test.js` 适配同批绘制，覆盖分块数、体积、深度排序、首尾和归位。同步 `docs/EXPERIENCE.md`、`docs/OBSERVATORY.md`。保留此前工作树，未提交、推送或部署。

### 3. 已运行验证与真实结果
- 改前源码为透明裂缝及独立不透明飞片；首次测试接口草案 `r.slotForInstance is not a function`，最终改读实际 `order`。18 项定向用例通过，`npm run verify` 退出 0：93 项单测、1690 模块、14 组生产浏览器回归，只有换行提示。
- `node .work/broken-check.mjs 1440 390 920 320` 在隔离 Edge 三模型两主题合计 24 组，同帧隐藏邻片分块对照，抽出或展开时均有可见差异，收回无残留。桌面首条任务的 8 片拆为 28 块。`node .work/broken-film.mjs` 与 `node .work/broken-film-decode.mjs` 桌面 25.566 秒、手机模拟 24.433 秒各 10 个解码画面有变化。近景合图最初 `EncodingError`，改用本地文件输入解码后两张合图各 6 个源截图成功。未验真机或用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本地实现和回归完成，待反馈。演示 `http://127.0.0.1:4317/?demo=1#tasks`，对照图 `.work/broken-compare-light.png` 和 `.work/broken-compare-dark.png` 上旧下新，录像 `.work/broken-film-1440.webm` 和 `.work/broken-film-390.webm`。

### 5. 关键约束与已排雷结论
旧 `.work/shard-depth.mjs`、`shard-meter.mjs`、`fracture-check.mjs` 依赖独立 `pickup-debris` 或旧透明裂纹，已不适用。现在按实例中心深度排序，不是逐像素排序；射线按分块未斜切的盒体近似命中，飞片不抢拾取。手机任务环的断口完全展开后仍被正文遮住。保留 2.9 秒停绘、原片回程、逻辑槽位、演示隔离和仅本机监听。下节为旧视觉方案，不能再用裂纹替代实体分块。

## 2026-12-29 碎片悬浮与邻片渐弱破裂（旧版，仅供对照）

### 1. 当前总目标与验收标准
任务环、账本、随记抽卡时，大小碎片在断口附近各自轻浮，留在模型上的邻片由近及远从崩口过渡到细裂缝。横拖、翻页、收卡和减少动态正常，静止后停绘。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `scatterDebris/update` 按片长错开浮动与摆角，发射起约 2.9 秒停稳；`cutNeighbor` 排除卡面与六枚边签，按环轨、螺旋同链或横档、档案同列两侧各取最多四片，随离轨进度依次张开并反向复合，横拖略微扩大。`src/scene.js` 的 `render` 在卡面完全展开时暂停背景自转和波动。
- `src/engine/surface.js` 的 `fractureLine/brushedMetal/trimMetal` 用局部坐标形成楔形缺口、锯齿主裂缝、短分叉和亮暗边。实例 `fracture` 随 `order` 上传，片脊、亮顶边和片身共用。`tests/logic.test.js` 新增 6 个用例，同步 `docs/EXPERIENCE.md`、`docs/OBSERVATORY.md`。仅参考网上悬挂碎片与金属断裂形态，无外部贴图或依赖。保留既有工作树，未提交或部署。

### 3. 已运行验证与真实结果
- 改前 6 项定向用例失败 `fragments stopped on landing`、`no fracture on the metal`。最终 `npm run verify` 退出 0，93 项单测、1690 模块构建和 14 组生产浏览器检查通过，仅换行提示。
- `node .work/shard-depth.mjs` 三模型前后遮挡通过。`node .work/fracture-check.mjs 1440 390 920 320` 隔离 Edge 三页明暗共 24 组同帧开关裂纹对照，扣除卡面后均在抽出或展开阶段测到差异，停留时碎片有位移，收回后无裂纹。`node .work/fracture-scenes.mjs 1440 390 920 320` 发射、拖动取消、停绘、正反翻页、收回及减少动态通过。`node .work/fracture-film.mjs` 与 `node .work/fracture-film-decode.mjs` 桌面 26.133 秒、手机模拟 24.966 秒各 10 个时间点有变化。未验真机及用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。功能已完成，待体验反馈。演示 `http://127.0.0.1:4317/?demo=1#tasks`，近景 `.work/fracture-detail.png`，录屏 `.work/fracture-film-1440.webm`、`.work/fracture-film-390.webm`。下节为改前对照。

### 5. 关键约束与已排雷结论
窄屏任务环断口在正文背后，抽出与归还可见。旧 `.work/shard-scenes.mjs` 的停绘等待期短于悬浮时长，用 `fracture-scenes.mjs`。保留局部坐标、原片回程、透明排序、拾取隔离和停绘；仅在本机独立演示上下文验收，不动个人存档和只读参考目录。

## 2026-12-29 碎片大小分层与邻片联动加强（本地验收通过）

### 1. 当前总目标与验收标准
用户反馈「碎片现在都太细碎了，大碎片和小碎片呢，另外加强与附近金属片的联动」。任务环、账本、随记的宽片、中片、细屑大小与飞行节奏能区分，邻片依次抬起、跟随横拖并回弹，不影响遮挡、阅读、换片、归位和停绘。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `createRibbon/shardLayout/scatterDebris` 将细尖四面体改为同一批带倒角的不规则五边形金属片，3 块宽片先出、慢转，4 块中片接续、5 枚小屑向外散开；增大边缘内收距离。`update` 以离轨进度和局部距离带动邻片依次抬起、侧倾、反光，增强固定和拖卡时的牵引，共用原有弹簧。此前 `surface.js` 的实体深度与透明镀膜保留。
- `tests/logic.test.js` 增加三模型投影面积检查与近中远牵引断言，更新 `docs/EXPERIENCE.md`、`docs/OBSERVATORY.md`。保留此前全部工作树修改，未提交、推送或部署。

### 3. 已运行验证与真实结果
- 改前 6 个定向用例失败：`no broad cuts at 24`、`weak local pull`。同一 1440×800 取景，24 号槽三模型原先最大投影约 72～77 平方像素。改后 `node .work/flake-size.mjs` 对 24、96、165 号槽采样，各有至少两块超过 300 平方像素和四枚小于 55 平方像素；扣除镜头转动，横拖强度 ±0.6 时，邻片位移由 7.66～9.02 增至 16.54～19.48 px，中段 6.01～8.12 px。几何投影不等同于遮挡后可见面积。
- `node .work/shard-depth.mjs` 三模型前后镀膜对照通过。`node .work/shard-scenes.mjs 390 320 920 1440` 隔离 Edge 三页两主题 24 组发射可见、取消、停绘、换页、反向与回收通过，另测减少动态。`npm run verify` 退出 0，87 项单测、1690 模块、14 组生产浏览器回归通过，仅换行提示。`node .work/shard-scale.mjs` 和 `node .work/shard-scale-decode.mjs` 通过，桌面 21.7 秒、手机模拟 20.033 秒各抽查 10 个不同画面。未验真机或用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本次开发及本地验收完成，等用户反馈。演示 `http://127.0.0.1:4317/?demo=1#tasks`，新录屏 `.work/shard-scale-1440.webm`、`.work/shard-scale-390.webm`。下节 `shard-link-*` 是改前对照。

### 5. 关键约束与已排雷结论
手机任务环断口在阅读卡正后方，完全展开后碎片自然被遮，抽出和收回阶段可见。保留局部坐标、单栏偏移、原片回程、逻辑槽位与透明排序、碎片不参与拾取及停绘。旧 `shard-pixels.mjs` 还依赖四面体顶点数，不适用于新版，使用 `shard-scenes.mjs`。保留演示隔离、只读参考目录和本机监听，未授权发布。

## 2026-12-29 碎片与模型的遮挡和交互联动（本地验收通过）

### 1. 当前总目标与验收标准
任务环、账本和随记的碎片随原片转向，能与片身前后穿插；固定、横拖、回弹和收卡时与邻片、边签联动，不挡正文、不抢拾取，静止后停绘。

### 2. 已完成改动清单
- `src/engine/surface.js` 的 `brushedMetal` 增加实体选项。`src/engine/ribbon.js` 只让碎片以实体金属写入深度，片身、片脊保留原透明排序。`scatterDebris` 按离轨前的局部轴和法线散射，保留边缘内收和单栏偏移。`catchLight/slotDistance/update` 复用边签扣合、离轨和横拖弹簧，近处牵引更强，收卡中断时连续退回。
- `tests/logic.test.js` 覆盖镜头转向、局部牵引、复位停绘及扣合中断；同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。保留原有工作树，未提交、推送或部署。

### 3. 已运行验证与真实结果
- 改前 `node .work/shard-depth.mjs` 交换片身和碎片深度，三模型重叠区域变化像素均为 0；修复后前方碎片与独立渲染一致，后方碎片符合镀膜混色。定向用例复现 `fragments only followed the camera`、`pinning a preview left the fragments motionless` 和 `closing mid-catch snapped the fragments back`，均已修复。
- `node .work/shard-scenes.mjs 1440 390 920 320` 在隔离 Edge 对三页两主题共 24 组验证可见发射、拖动取消、停绘、正反翻页和收回，另测减少动态，均通过。手机任务环读卡后碎片被正文自然遮住。随后补了扣合中断修复，最终 `npm run verify` 退出 0：84 项单测、1690 模块、14 组生产浏览器回归通过，仅 LF/CRLF 提示。`node .work/shard-record.mjs`、`node .work/shard-decode.mjs` 通过，桌面和模拟触屏各解码 10 帧不同画面。未验实体设备或用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本次实现已完成，待用户体验反馈。演示 `http://127.0.0.1:4317/?demo=1#tasks`；点开卡片，按住卡头左右拖动。录屏 `.work/shard-link-1440.webm`、`.work/shard-link-390.webm`，旧版对照 `.work/period-shards.webm`。

### 5. 关键约束与已排雷结论
旧 `.work/shard-pixels.mjs` 只采样碎片绘制前后，无法反映后绘制的半透明片身；使用 `.work/shard-scenes.mjs` 和 `.work/shard-meter.mjs` 对比同帧正常、无碎片、全前和全后的最终画面。不要全局开启透明材质深度写入、重复镜头变换或新增碎片拾取。保留演示隔离、只读参考库和本机监听。下方为历史。

## 2026-12-29 碎片与模型的遮挡和交互联动（原始反馈）

### 1. 当前总目标与验收标准
用户最新反馈：「感觉碎片和模型不在一个图层，而且缺乏交互联动」。在任务环、账本、随记上，让碎片像从实际金属片上分离：近处片身能遮住后方碎片，前方碎片能越过片身，视角变化时相对位置与朝向可信；抽出、固定、拖动阅读卡、松手回弹与收回时有局部、可逆的响应，静止后停绘，不遮正文、不抢拾取。

### 2. 已完成改动清单
本次反馈仅更新 `HANDOFF.md`，还没有改应用代码或测试。上一轮周期栏修复、12 枚碎片及已通过的回归见下节。保留当前未提交工作。

### 3. 已运行验证与真实结果
新反馈尚未跑遮挡或交互验证。已从本会话读过的源码定位到 `src/engine/ribbon.js`：`debris.renderOrder = 4`，`files.renderOrder = -1`，`plates` 的透明排序只含模型片，`src/engine/surface.js` 的 `brushedMetal()` 禁用深度写入。碎片虽共用材质，却在透明片之后整批绘制；`scatterDebris` 的 `slerp(flat, travel)` 到终点会丢掉原片朝向，且当前轨迹主要由 `flight` 驱动。以上是代码观察，尚未用遮挡对照帧确认。旧版像素测试只证明可见，不证明前后关系。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。读 `src/engine/ribbon.js` 的 `batch/scatterDebris/update/hit`、`src/engine/surface.js`、`src/engine/camera.js` 的 `createLens`、`src/main.js` 的阅读卡拖动和 `src/scene.js` 的指针路径，基于 `tests/logic.test.js` 与 `.work/shard-pixels.mjs` 先复现前后遮挡不变、交互时碎片相对断口无响应。
2. 先解决深度与局部空间：比较同一断口前后穿插时的真实像素，兼顾原半透明镀膜和排序；用原片的局部轴和法线决定散射和最终姿态。再优先复用已有 `pull/tug`、`latchAge` 和取片进度，让碎片与附近片、边签有方向一致、距离衰减的牵引和回弹。用户未指定手势；这是建议实现方向，不是要新增独立点击入口。
3. 运行 `npm run verify`，用隔离 Edge 在 1440/920/390/320 检查三模型明暗、拖动取消、反向、翻页、回收和减少动态，留可对比录屏。入口 `http://127.0.0.1:4317/?demo=1#tasks`；`.work/period-shards.webm` 是改前基线，另存新录屏。

### 5. 关键约束与已排雷结论
仅换同款材质已试过，不能解决透明排序；不要简单全局打开透明材质深度写入或只改排序常数。`fin` 在离轨前已过镜头变换，不能重复套 `lens.apply`，单栏 `shift` 只加一次。保留业务 `poses/order` 映射、碎片不抢命中、边缘内收、周期栏延迟首帧和侧卡接续。保留演示隔离、只读参考库和个人存档，未授权发布。

## 2026-12-29 抽卡周期栏闪跳与断口碎片

1. **当前总目标与验收标准**：点卡后周期栏从右侧原位一次滑上顶部，不先闪到终点；三种模型的碎片从实际断口分批发射，回程连续，窄屏可见且不影响阅读、拾取及停绘。
2. **已完成改动清单**：`src/scene.js` 的 `dockControls` 用 `fill: 'backwards'` 保持延迟期首帧；`src/main.js` 的 `selectCard` 仅从模型取片时主动定位桌面列表，避免点击半露卡头带动周期栏。`src/engine/ribbon.js` 的 `batch/scatterDebris/update` 复用金属材质，12 片分大小、倾角、飞行节奏与银光，跟随当前片位和单栏偏移，近边缘向内散开，收卡或换片时按离轨进度回拢。更新 `tests/periods.mjs`、`tests/logic.test.js`、`docs/EXPERIENCE.md` 和 `docs/OBSERVATORY.md`。
3. **已运行验证与真实结果**：改前复现 `period bar jumped back towards the sidebar: 370 → 1128.80224609375`、半露卡头触发滚动 `102 !== 64`、`all fragments popped in together`、手机账本只有 2 片入画。最终 `npm run verify` 退出 0（81 项单测、1690 模块、14 组生产浏览器检查）。`.work/shard-film.mjs` 的 1440/920 三页共 6 组等待期位置尺寸偏差 0，快速收回和焦点通过。`.work/shard-pixels.mjs` 在 390/320 模拟触屏三页均检出可见发射，读卡后卡面自然遮住部分碎片。未验真机和主观观感，未提交、部署。
4. **未完成事项与下一步第一条指令**：`git status --short --branch --untracked-files=all`。本次本地验收完成，待反馈。体验 `http://127.0.0.1:4317/?demo=1#tasks`，录屏 `.work/period-shards.webm`（14.333 秒，10 个不同时间点解码通过）。
5. **关键约束与已排雷结论**：不要给周期栏父容器加变换；半露卡头用实际坐标点击，避免自动化工具提前滚动。断口使用 `lens.apply` 后、离轨前的 `fin.position`，横向平移只加一次。碎片不参与拾取，不另开时钟。保留已有工作树、演示隔离、只读参考库及本机监听。下文为历史。

## 2026-12-29 抽卡断口碎片散落与发射动效

### 1. 当前总目标与验收标准
三种可抽卡模型在卡片离轨后，实际断口中心周围出现分散的金属碎片；碎片按片序从断口错峰飞出，带轻微弧线和旋转，最终散落在断口周围，收卡时消失，不遮挡阅读卡、不改变拾取和回位。

### 2. 已完成改动清单
- `src/engine/ribbon.js`：新增 8 个 `pickup-debris` 三角金属实例；`pickupSource/pickupRotation` 每帧记录实际抽出片离轨前的镜头后位置，避免零点和重复镜头变换造成偏移；`shardLayout` 使用屏幕平面方向分散到断口周围；按 `flight` 和片序计算 `launch`，加入错峰发射、弧线、旋转和尺寸增长。碎片仅为视觉层，`hit()` 仍只拾取 `plates/files`。
- `tests/logic.test.js`：覆盖碎片打开时可见、非零断口位置、发射阶段发生位移、收卡后隐藏。
- 未提交、未部署；保留工作树中的此前修改。

### 3. 已运行验证与真实结果
- `npm test`：79/79 通过，含碎片发射位移断言。
- `npm run build`：1690 个模块构建通过。
- `node .work/debris-check.mjs`：Edge 1440×900 抽卡打开、截图和控制台错误检查通过，结果 `errors: []`、`data-card: open`。
- `git diff --check -- src/engine/ribbon.js tests/logic.test.js`：仅有现有 LF/CRLF 换行提示。
- 最新碎片布局调整后未再次运行完整 `npm run verify`；此前完整回归已通过。

### 4. 未完成事项与下一步第一条指令
先执行 `git status --short --branch --untracked-files=all`，再打开 `http://127.0.0.1:4317/?demo=1#tasks` 检查断口碎片的散落范围、错峰发射和收卡清理；若继续微调，优先只改 `shardLayout`、`launch` 时间和碎片尺寸，不改抽卡主轨迹。演示截图为 `.work/debris-reading.png`。

### 5. 关键约束与已排雷结论
碎片中心必须使用实际抽出片的断口坐标；不要再次对 `pickupSource` 叠加 `lens.apply`，否则会整体偏到右下。碎片不可进入射线拾取；减少动态时直接落到最终散落位置。专注叶轮没有抽卡侧卡，手机和已有阅读卡接续逻辑保持不变。仅在演示隔离上下文验证，不碰个人存档、只读参考仓库或发布配置。

## 2026-12-29 三模型侧卡接续展开（最新）

### 1. 当前总目标与验收标准
桌面任务环、账本双螺旋、随记矩阵取片后，原位置的侧卡带着编号和内容放大为阅读卡，直接收回时反向归位，操作焦点与原记录一致。

### 2. 已完成改动清单
- `src/scene.js` 的 `startTransfer/clearTransfer/select/render`：捕获当前侧卡在视口的实际位置与宽高；原行留在滚动区占位，临时卡面 `inert`，首帧即写好位置；按 `reading.face/print` 展开、显字和回程。切页、换记录、重排或调整窗口时释放。
- `src/engine/ribbon.js` 的 `update`：离轨后金属片与侧卡对齐，跟随同一进度展开转正。`src/style.css` 的 `.transfer-face/.slip.transferring` 共用侧卡样式，取代上节任务固定等 460 ms 的做法。`tests/periods.mjs` 的 `checkPeriodDock` 增加首帧与双向展开检查。未提交、部署。

### 3. 已运行验证与真实结果
改前独立复现 `side card never became the reading surface`。初次综合定向测试首页 `assert.ok(Math.abs(await thumb() - 2) < .01)` 失败，后续通过。主体改完 `npm run verify` 退出 0：79 单测、1690 模块、14 组生产浏览器回归。录制发现首帧 x=-90.125 而非 20，旧录制遇开发页重载 `anim is not defined`。修复首帧后 `npm run build`、开发版 `periodMotion`、独立 Edge 1440×900 三模型左右共六次展开、直接收回、编号、焦点与清理检查通过；首帧 x 均为 20 / 1128.8125，与来源一致。`git diff --check` 仅换行提示。最后首帧修正未再跑全站生产套件，未验真机及用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。当前功能已本地实现，演示 `http://127.0.0.1:4317/?demo=1#tasks`，新录屏 `.work/sidecard-final.webm`。若仅要求继续，运行 `npm run verify` 补最后首帧修改后的全套生产回归，再依用户观感调整。`docs/OBSERVATORY.md` 和 `docs/EXPERIENCE.md` 的任务行停留 460 ms 仍是上一版时序。

### 5. 关键约束与已排雷结论
专注叶轮没有可抽取侧卡。仅桌面全景首次固定抽卡做接续；翻页、已打开的随记悬停预览再固定、手机、手动近景与减少动态保留原逻辑。原滚动列表不平移，临时卡面不得接管焦点或操作。仅在隔离演示上下文验证，保留全部原有修改和只读参考仓库。

## 2026-12-29 周期栏放慢与任务环按行取片

1. **目标与验收**：周期栏往返放慢；桌面环片先到任务行同侧外弯，再展开至居中阅读，收回、翻页和手机可用。
2. **改动**：`src/main.js` 的 `selectCard` 先定位来源行；`src/scene.js` 的 `select/render/dockControls` 测量实际侧别和高度，单栏分段居中，周期栏 600 ms、反向接续 360 ms。`src/engine/camera.js` 的 `pickupZoom`、`src/engine/ribbon.js` 的 `taskBend/advancePickup/update` 按短弧送片，换页保留旧片回程路径。`src/style.css` 选中任务停留 460 ms。同步 `tests/logic.test.js`、`tests/periods.mjs`、`docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。
3. **验证**：改前 `period bar moved too quickly`、`picked up at x=-0.04835934564471245 instead of the left bend`。最终 `npm run verify` 退出 0，79 项单测、1690 模块、14 组浏览器回归通过，仅换行提示。`.work/bend-paths.mjs` 四档 768 条路径无错侧或越界，`.work/task-bend.mjs` 复核 1440/920，录屏解码 10 帧不同。未验真机或用户观感。
4. **下一步**：`git status --short --branch --untracked-files=all`；待用户反馈。`http://127.0.0.1:4317/?demo=1#tasks`，录屏 `.work/task-bend-1440.webm`。
5. **约束**：Rhine 固定左弯，本站按行选侧。901～1119 px 均从右侧抽出，手机与手动近景保留原路径。保留演示隔离和已有修改，未提交或部署。

## 2026-12-29 周期栏双向移动、随记检索与选中反馈

### 1. 当前总目标与验收标准
桌面抽卡或放大时，原周期控件从右栏移动到顶部、复位时返回；随记检索来源与页面导航有明确区别，固定选中时模型有短促反馈，翻页、焦点、窄屏和减少动态正常。

### 2. 已完成改动清单
- `src/scene.js` 的 `dockControls/stopDocking/render`、`src/style.css`：按实际布局展开和收回原按钮，400 ms 内保持列表占位；中途反向从当前位置接续。`src/main.js` 的 `revealRow/readyToRead/selectCard` 避免将回程列表横向滚走。
- `src/ui.js` 的 `panelShell`、`src/main.js` 的 `change` 事件与 `src/style.css`：原来的随记、任务、专注是档案来源，改为搜索框左侧的下拉选择，默认随记，保留跨类型检索与只读专注历史。
- `src/engine/ribbon.js` 的 `update` 接收 `pinned`，固定时六枚边签依次扣合，模型两侧随银光轻弹，正文原位。补 `tests/periods.mjs`、`tests/logic.test.js`、`README.md` 和 `docs/OBSERVATORY.md`。保留原工作树，未提交、推送或部署。

### 3. 已运行验证与真实结果
改前复现 `period controls jumped or were clipped moving to the top`、`pinning a preview left the metal tabs motionless`（0/6）。中途发现画布截获点击及归还焦点使右栏横滚 198 px，已修复。最终 `npm run verify` 退出 0：78 项单测、1690 模块、14 组生产浏览器回归；`git diff --check` 仅换行提示。`.work/pickup-check.mjs` 1728 条路径无裁边或翻面，`.work/gutter-check.mjs` 42 组通过。独立 Edge 1440/920/390/320 验收，920 账本原报 44 帧未命中，核实均已退至页头后，按可见区域复测通过。两段视频各解码 10 帧不同画面。未验真机或用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本次完成，待体验反馈。`http://127.0.0.1:4317/?demo=1#tasks`；录屏 `.work/period-dock-1440.webm`、`.work/period-dock-390.webm`。

### 5. 关键约束与已排雷结论
不要给 `.panel-controls` 加整体变换，否则返回时固定定位会受滚动区裁切。随记停留预览和固定点击分开；翻页不重播周期栏转场。900 px 及以下保留原上下布局。仅在隔离上下文测试，不碰个人存档、参考仓库或发布配置。

## 2026-12-29 抽卡、两翼避让与点击动效

### 1. 当前总目标与验收标准
对照 Rhine 的取片、侧栏和点击反馈，三种可抽卡模型有各自的取片动作，来源行可辨认，收放不挡模型、不闪旧内容，连续翻页、键盘、手机与减少动态可用。

### 2. 已完成改动清单
- `src/engine/motion.js` 的 `createPickup` 分开送片和离轨时间；`src/engine/ribbon.js` 的 `advancePickup/update` 按到交叉点的距离送片（任务 700～880 ms），账本沿轴错开（760 ms），随记沿槽抬起（820 ms）。按下提亮、抽片局部传光、边签错时、文字随原片淡出。
- `src/scene.js` 的 `staggerRails/render`、`src/style.css`：两列从来源行高度向外侧转，选中行延迟 110 ms，手动放大按中线；卡头压下、编号回弹、引线端点收拢，标题与字段跟随卡面分层显现。`src/main.js` 的 `showCard/selectCard/ejectCard/readyToRead/linkRow` 保留失去交互的回程卡面，防止鼠标经过时取消焦点归还。
- 补充 `tests/logic.test.js`、`tests/browser.mjs`、`docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`。保留此前未提交改动；未提交、推送或部署。

### 3. 已运行验证与真实结果
旧版复现 `near and far extractions have the same rhythm`、`reading face vanished before the sheet began returning`。收卡途中移动鼠标一度停在 `CANVAS`，修复后回到当前记录按钮。最终 `npm run verify` 退出 0：77 项单测、1690 模块构建、14 组生产界面回归，`git diff --check` 仅换行提示。`.work/pickup-check.mjs` 1728 条路径无裁边或翻面，`gutter-check.mjs` 42 组无遮挡，`ink-check.mjs` 48 组无裁边和标记重叠，`rack-highlight.mjs capture` 两档两主题未检出橙黄。两段录屏各解码 10 个不同画面，未验真机及用户主观观感。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本次完成，待体验反馈。入口 `http://127.0.0.1:4317/?demo=1#tasks`；录屏 `.work/retrieval-1440.webm`、`.work/retrieval-390.webm`。上一节待补的最终材质版生产回归已覆盖。

### 5. 关键约束与已排雷结论
Rhine `585ddda` 左索引保留、右档案让位；本站阅读居中，两翼均需退让。保留滚动容器原位、随记预览触发行、手动缩放和演示隔离。收回时 `inert` 不等于悬停预览，`returning` 期间不能清掉待恢复的焦点。只读参考目录，不碰用户存档。

## 2026-12-29 会话交接 · 192 片矩阵、金属材质与选中色

### 1. 当前总目标与验收标准
四个业务模型共用 192 片，随记为 6 列 × 32 排的斜俯视金属矩阵，片身与片脊和其他模型材质、配色一致，亮顶边跟随慢波峰、片间有暗缝，悬停与抽卡不泛黄，明暗主题下的拾取、引线与回位正确。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `count/createFold/update`：四模型统一 192 片，档案按 32 排居中、排距 0.20，波峰约 15 秒往返；任务环保留双孔，账本 64 组三片及 64 节预算，专注保留 12 根长刻度。`src/engine/motion.js` 的 `createSignals/hourAt` 和 `src/scene.js` 的 `hoverRotor` 共用每小时 8 片的归档与悬停映射。
- 用户反馈「矩阵被选中时呈现黄色很不好看」「矩阵的模型材质和颜色改成和其他模型一致」。`src/engine/ribbon.js` 的 `createRibbon/update` 移除 `archiveFiles` 的独立蓝灰渐变片身，复用 `plates.material`、`plates.geometry` 及按深度排序的 `ledgerLight`；共用 `steel/graphite/zinc/silver` 色值，邻片银灰，选中片和细线银白。其他模型色值不变，`src/engine/surface.js` 未改。
- `tests/logic.test.js`、`tests/journey.mjs` 扩至全部片位和 193 条长档案；同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`、`docs/FUSION.md`。`.work/` 中的验收脚本和截图仅留本机。
- `master` 当前为 `4d57f1f`，版本仍为 `0.2.1`。工作树还包含此前的导航去重和其他文档修改：`README.md`、`index.html`、`src/main.js`、`src/ui.js`、`src/style.css`、`tests/browser.mjs`、`tests/growth.mjs`、`tests/periods.mjs`、`docs/DEPLOY.md`、`docs/Rysta网站部署_成果总结_20261229.md`。保留现有修改，本轮未提交、推送或部署。

### 3. 已运行验证与真实结果
- 192 片版在最终材质调整前运行 `npm run verify` 退出 0，含 76 项单测、构建、14 组生产浏览器回归；48 组取景和 1728 条抽卡路径通过，详情见下节。
- 改前复现 `AssertionError [ERR_ASSERTION]: archive plate has its own unlit material`，浅色桌面悬停、抬起分别检出 796、2962 个橙黄像素。最终版片脊和片身均为同一 `MeshPhysicalMaterial`，共享倒角几何与反射属性。`npm test` 76/76、`npm run build` 1690 模块通过，`git diff --check -- src/engine/ribbon.js` 仅换行提示。
- 最终版 `node .work/rack-highlight.mjs metal` 桌面与触屏模拟明暗采样均为 0 个橙黄像素；`node .work/rack-192.mjs` 在 1440/390/320 明暗共 54 个相位及末排抽卡回位通过，短时约 33 FPS。仍未在最终换材质后重跑全站生产浏览器套件，未验真机或用户主观观感。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。上面的实现已完成。若仅要求继续，先用 `npm run verify` 补最终材质版生产回归；若有新反馈，优先按反馈处理。
2. 本机预览 `http://127.0.0.1:4317/?demo=1#notes`，仅在服务离线时启动 `npm run dev`。最新截图 `.work/rack-192-{1440,390,320}-{light,dark}.png`、同名前缀 `-open.png` 和 `.work/rack-metal-{light,dark}-hover.png`。`rack-before-*`、`rack-silver-*` 均是换材质前的图。
3. 等用户反馈后再做视觉微调；本次「写handoff」不包含发布或版本升级。

### 5. 关键约束与已排雷结论
片身与片脊按同一 `order` 上传，业务拾取、引线使用逻辑 `poses`；优先拾取片脊，再拾取片身。手机收卡会滚回列表，用文档坐标比较回位。不要恢复黄染或独立无光照片身。保留 `AGENTS.md`、只读参考库和原有工作树，测试用隔离浏览器与演示数据，不碰个人存档，不开放局域网。以下均为历史。

## 2026-12-29 四模型统一 192 片（本地验收通过）

### 1. 当前总目标与验收标准
四种形态共用 192 片，随记 6×32 斜俯视、亮顶边随波峰缓慢往返且留暗缝，切页、拾取、抽卡、计时和账本映射正确。

### 2. 已完成改动清单
- `src/engine/ribbon.js` 的 `count/createFold/update/hoverRotor`：按 32 排居中，排距 0.20，按模型纵深计算波峰；调整片厚及任务环标记，保持双螺旋三圈、64 组三片、64 节预算和叶轮 12 根长刻度。
- `src/engine/motion.js` 的 `createSignals` 与 `src/scene.js` 的 `hoverRotor`：归档填充与悬停共用每小时 8 片的映射，随记编辑错时按行列数计算。`periodOrder` 已按总片数计算，原有镜头无需改动。
- `tests/logic.test.js`、`tests/journey.mjs` 扩至 192 个片位和 193 条长档案；同步 `docs/OBSERVATORY.md`、`docs/EXPERIENCE.md`、`docs/FUSION.md`。

### 3. 已运行验证与真实结果
旧版定向测试 13 项失败，包括 `wrong spine at 1`、`2304 !== 3072`。改后 `npm run verify` 退出 0：76 项单测、1690 模块构建、工作台和另外 13 组生产浏览器回归通过，`git diff --check` 仅换行提示。`node .work/ink-check.mjs` 48 组均无裁边或标记重叠；`.work/model-activity.mjs` 叶轮日周读数、`.work/loop-192.mjs` 双孔、`.work/framing.mjs` 四种入场和 12 条互转、`.work/pickup-check.mjs` 1728 条抽卡路径通过。`.work/rack-192.mjs` 在隔离 Edge 1440/390/320 明暗各采 9 个相位，最亮排约 15 秒往返，末排第 190 片悬停引线或触控抽卡、焦点与回位正确，随记短时约 33 FPS。未验实体设备、长期性能和用户观感，未提交或部署。

### 4. 未完成事项与下一步第一条指令
`git status --short --branch --untracked-files=all`。本轮实现已完成，等用户体验反馈。本机 `http://127.0.0.1:4317/?demo=1#notes`；截图 `.work/rack-192-{1440,390,320}-{light,dark}.png`，同名前缀 `-open.png` 为抽卡。下节为改动前计划，不重复执行。

### 5. 关键约束与已排雷结论
按 `poses` 识别逻辑片位，不按 GPU 排序下标。手机收卡后会聚焦列表并滚动，复位比较使用文档坐标。保持演示隔离和仅本机监听，保留其余未提交工作、参考库及 `AGENTS.md`。版本仍为 0.2.1。

## 2026-12-29 随记矩阵重设 · 四个模型统一 192 片（历史计划）

### 1. 当前总目标与验收标准
用户要求「随记（矩阵）的样子模仿一下参考仓库重新设计一下」，随后指定「重点关注斜俯视、明亮顶边和缓慢起伏的波峰，材质可以保留我们自己的」「槽位数量也可以适当多一点，现在看上去有点空」「其他模型也可以加到192片，上下文要满了，写handoff」。下次继续时直接将四个业务模型共用的 144 片增至 192 片，随记按 6 列 × 32 排加密。验收：斜向纵深明显、亮边随缓慢波峰移动、片间有暗缝，四形态切换不跳变，记录拾取、引线、抽卡、翻期、缩放、计时与账本统计正确，桌面手机明暗和减少动态可用。

### 2. 已完成改动清单
- **当前仍是 144 片，未开始改数量**。`src/engine/ribbon.js` 的 `archiveFiles/createRibbon/update/hit` 已将随记改成斜俯视 6×24 档案架：共用 `rack` 旋转，金属片脊加渐变半透明片身，沿纵深缓慢起伏，同列邻片响应，复用 `ticks` 画亮顶边、`lights` 跟随波峰。片身与片脊按同一 `order` 排序，拾取优先片脊，再命中片身。未改 `surface.js` 或参考仓库。
- `tests/logic.test.js` 新增 `archive has receding diagonal lanes and each visible spine picks its own record`，校验斜向布局及 144 个片脊中心对应记录。上节之前完成的导航去重文件见下节，均为当前未提交工作，保留。
- 只读对照 `_research/Rhine-Lab-Dashboard/web/rhine-motif.js` 的 `turbineRecords`、`archiveAzimuth`、`turbineCamElev` 等及 `docs/media/time-archive.jpg`。Rhine 的 `turbine` 是 5×48 的时长档案阵列，本站对应 `notes/archive`，本站 `focus/turbine` 是计时叶轮。

### 3. 已运行验证与真实结果
旧版新增用例失败 `AssertionError [ERR_ASSERTION]: archive rows read as a flat grid`；调整后 16 项定向测试通过。最终 **144 片亮边版** `npm run verify` 退出 0，74 项单测、1690 模块生产构建、工作台和另外 13 组浏览器回归全部通过，`git diff --check` 仅 LF/CRLF 提示。`.work/matrix-test.png` 是加亮前中间稿，之前 `ink-*` 也不是新矩阵验收图。尚未做最终版亮度与波峰时序采样、手机闪烁及真机观感确认，未运行任何 192 片验证，未提交或部署。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。读 `src/engine/ribbon.js`、`src/engine/motion.js`、`src/engine/camera.js`、`tests/logic.test.js` 中对应逻辑。先扩测试覆盖第 145～192 片、首末行、全量拾取、叶轮 24 小时、账本 64 组及转场，再统一改共用 `count`，无需给随记单独建一套容量和切换逻辑。
2. 随记 `createFold.motion` 和 `update` 的行中心 11.5 改为按排数推导的 15.5；现有排距 `.266` 要随加密缩小，约 `.20` 起调，连同片脊厚度、波峰跨度与增幅核对留白和取景。`motion.js` 排序延迟分母 28 也要跟随。账本 `step / 47`、预算 `48 * usage`、三片一组映射、`motion.js` 反向周期顺序相应改为 64 组；专注按 24 小时每小时 8 片，检查 `createSignals.sync`、`hoverRotor` 和刻度；任务环检查片宽与双孔。区分日期、角度和槽数常量，不要全局替换数字。核对现有测试中只遍历 144 片的循环及 `tests/journey.mjs` 里 145 条长档案的边界用例。
3. 运行 `npm run verify` 和 `node .work/ink-check.mjs`，用隔离 Edge 在 1440/390/320 明暗主题验收并留截图或录屏，检查亮顶边、缓慢波峰、触控和悬停抽卡、回位与性能。同步 `docs/OBSERVATORY.md` 的数量和交互说明。`.work/pickup-check.mjs`、`.work/model-activity.mjs` 的旧槽数、卡尺寸或角度常量需核实，不能直接当验收依据。

### 5. 关键约束与已排雷结论
本机演示 `http://127.0.0.1:4317/?demo=1#notes`，仅监听本机。四模型统一 192 片已获用户同意，覆盖之前「其他模型仍 144」的设想；重点是视角、顶边、慢波峰，保留自己的金属材质。`poses` 存逻辑槽，GPU 按深度排序，不能用实例序号直接映射记录。保留原有测试的片间留白、切期只竖直轻抬、无可见涟漪线、减少动态停绘等要求。勿碰个人存档、只读参考库、`AGENTS.md` 及现有导航成果。当前 `master` 为 `4d57f1f`，版本号仍 0.2.1。

## 2026-12-29 v0.2.2 导航去重与首页信息层级（前三项本地验收通过）

### 1. 当前总目标与验收标准
精简重复站内入口，首页按可见 `a[href^="#"]` 统计 12～13 个、四个业务页各 7 个，主导航、周期卡片、全部记录、返回专注及成长页 GitHub 标签各自保持原有语义。

### 2. 已完成改动清单
- `index.html`、`src/style.css`：移除首页重复链接、时钟、状态文案和业务页 `.forms`，周期控制放在标题区，本周回顾放在四卡下方；页头保留存储状态，演示提示放在工作台上方。适配窄屏图版标识与镜头栏。
- `src/main.js` 的 `load/fallback/setView/route/tick`、恢复及点击处理去除旧节点引用，`#figure-name` 展示当前编号与中英文名。`src/ui.js` 的 `homeDashboard/dashboard` 用专注卡返回未结束的计时，存在侧栏未展示的随记时才显示「全部随记」。
- `tests/browser.mjs`、`tests/journey.mjs`、`tests/growth.mjs`、`tests/periods.mjs` 覆盖链接数、周期和筛选、全部记录、计时、GitHub 入口及窄屏空状态。同步 `README.md`、`docs/OBSERVATORY.md`。`.work/v022-navigation.mjs` 为本地复核脚本。

### 3. 已运行验证与真实结果
改前 `npm run test:ui` 报 `duplicate workspace links`（`17 !== 12`）；调整中 901、1120、1221px 的空任务提示换行，已修复。最终 `npm run verify` 退出 0：73 项单测、1690 模块构建、工作台及其余 13 组浏览器测试通过，`git diff --check` 仅换行提示。`node .work/v022-navigation.mjs` 七档明暗主题通过：首页初始 12、演示 13，四业务页各 7，成长页回归为 9。`node .work/ink-check.mjs` 48 组取景与标记检查通过。独立 Edge 在 1440/390/320 禁用 WebGL 后，两主题业务页导航、计时与新增入口、跨日期找回随记通过。GitHub 用模拟请求和本地快照；未测真机、读屏或线上新版本。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。前三项已完成，本机演示 `http://127.0.0.1:4317/?demo=1`，截图 `.work/v022-{1440,390,320}-{light,dark}-{home,tasks}.png`。等待体验反馈。
2. 第四项（专注剩余时间、预算剩余比例）仍为可选建议。当前版本号为 0.2.1，未提交、打标签或部署本次修改。

### 5. 关键约束与已排雷结论
主导航保留周期；四卡带入工作台周期；侧栏「全部」切到所有日期并清筛选。判断是否显示「全部随记」要比较总存档与实际展示的篇数，不能只看当期数量。保留演示隔离及个人存档。下方为历史。

## 2026-12-29 v0.2.2 建议：导航去重与首页信息层级（原始提案）

### 1. 当前总目标与验收标准
用户反馈「现在网页重复的链接好多」，本轮只要求写入交接。建议在保留核心操作和四种模型的前提下，将首页可见站内链接从 17 个减到 12～13 个，四个业务页各从 11 个减到 7 个。按整页可见的 `a[href^="#"]` 统计，含品牌链接，不含隐藏元素和操作按钮。

### 2. 已完成改动清单
仅更新 `HANDOFF.md`，未改应用、测试或版本号。建议先做以下三项，优先解决业务页双重导航：

1. **首页入口**：保留主导航、四张可点击数据卡和「全部任务」。去掉独立的「今日任务」「进入专注」及底部「成长档案」「GitHub 热力图」。有未结束的计时时，专注卡承担「返回专注」入口；「全部随记」仅在有更多记录时显示。GitHub 从「成长」页内标签进入，保留 `#github` 直达。
2. **业务页导航**：取消模型上方 `.forms` 的四个跳转链接，复用现有图版标识展示当前编号与模型名，例如 `01 / MOBIUS · 莫比乌斯环`，不再做成按钮。切页统一使用桌面顶部、手机底部主导航。
3. **首页层级**：左侧时间、日期、任务与添加；中央工作台标题、周期、四卡与本周回顾；右侧计时、最近随记与添加。保留底部 CMD。合并 `LOCAL / READY` 和 `LOCAL STORAGE` 等重复提示，保留演示、只读、待重试等重要状态。

第四项仅供后续选择：专注卡显示剩余时间，账本卡显示预算剩余比例。任务卡已能携带周期，随记卡已有最新记录首行，不重复开发。

### 3. 已运行验证与真实结果
对 v0.2.1 本地构建用 Vite `preview()` 和独立 Edge 上下文检查 1440×900、390×844：两档首页均为 17 个链接、7 个目标，其中任务 4 个、专注和随记各 3 个；四个业务页各 11 个，成长页 9 个。临时 4318 已关闭。以上是改前基线，未运行 v0.2.2 实现或回归。

### 4. 未完成事项与下一步第一条指令
1. `git status --short --branch --untracked-files=all`。记录时 `master` 为 `4d57f1f`，`v0.2.1` 标签为 `280ed09`，已发布。若用户未明确要求开始，先确认实施范围；本次「写进 handoff」不等于批准开发或发布。
2. 获确认后，先在 `tests/browser.mjs`、`tests/journey.mjs`、`tests/growth.mjs` 补入口数量和替代路径测试，覆盖返回专注不重启、周期传递、全部记录及成长页切换 GitHub。再改 `index.html`、`src/main.js` 的 `route` 和点击处理、`src/ui.js` 的 `homeDashboard`、`src/style.css`。注意同步移除已删节点的直接读写。
3. 运行 `npm run verify`；在 1440/390/320 三档核对入口数、明暗主题、触摸与键盘焦点、模型取景及无 WebGL 回退。检查抽卡、缩放、翻期和侧栏不退化。

### 5. 关键约束与已排雷结论
同一地址不一定是重复操作：主导航不主动重设周期，首页卡片带入工作台周期，侧栏「全部」切换为所有日期，计时启停与跳转专注页也不同。保留四卡首页、现有金属模型和动效、个人存档与演示隔离。自动部署配置和真机验收仍见下节，勿重复发布 v0.2.1。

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
- 发布结果（2026-12-29 后续）：v0.2.1 已发布，标签指向 `280ed09`（功能/发布提交 `89a4957`，其后为测试稳健性提交 `475767a`、`20b3acb`、`280ed09`）。`master` Actions 运行 `52436835072`（6 分 44 秒）与 `v0.2.1` 标签 Actions 运行 `52437793131`（5 分 11 秒）的 verify 均通过。首次发布时 `production` 尚缺 `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN`，deploy 步骤曾按守卫跳过，因此先用本机 `wrangler@4.171.1` 手动部署同一构建（`511687c5`），并用 Edge 复核 2026 年 167 次贡献、26 个活跃日、热力图 26/365 有色格，2025 年为 0，无控制台错误、无横向溢出。随后在 `production` 配置两个 Secret（API Token 为仅含目标账户 Cloudflare Pages Write 权限的 `rysta-terminal-github-actions`，无过期时间），重跑标签运行的 deploy 作业成功（23 秒），由 GitHub Actions 自动部署并上传 Functions（`c390a57c`）；生产别名与部署直链均返回 200/版本 0.2.1，`/api/github-calendar` 返回 200 JSON。

### 4. 发布后剩余事项
1. 线上地址为 <https://rysta-terminal.pages.dev/>，仓库为 <https://github.com/be-lu-ga/rysta-terminal>；`master` 跟踪 `origin/master`，发布标签 `v0.2.1` 指向 `280ed09`。
2. `production` 的两个 Cloudflare Secret 已于 2026-12-29 配置完成，重跑标签部署已验证自动上传成功；后续推送与 `package.json` 一致的版本标签即可由流水线自动部署（当前环境未设置人工审核或分支保护，发布前仍按 `docs/DEPLOY.md` 第 6 节核对验证结果）。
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
