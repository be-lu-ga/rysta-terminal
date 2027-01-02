## 1. 当前总目标与验收标准
v0.5.7 发布六页统一工作台页头（desk-head）、首页/任务/专注/账本/随记版式重构、收藏三层 3/7/10 位旋转档案塔（含打印卡片与详情浮层）、成长页「年度山脊 / 时间阵列」双模式与月报增强。验收标准：`npm run verify`、Pages Functions 编译、`npm run test:slow`、`npm run test:flaky` 通过；master 与标签 `v0.5.7` 的 GitHub Actions verify / deploy 全部通过，`https://rysta-terminal.pages.dev/` 线上核对版本号、资源哈希与页面渲染正常。

## 2. 已完成改动清单
- 版本：package.json、package-lock.json 升至 0.5.7；README.md 与 index.html 页脚版本号同步更新为 v0.5.7。
- 六页页头与工作台：`index.html`、`src/ui.js`、`src/main.js`、`src/style.css`、新增 `src/home.css`、`src/desk.css`、`src/journal.css`。
- 收藏档案塔：新增 `src/engine/archive-tower.js`、`src/engine/archive-motion.js`、`src/engine/archive-print.js` 与 `src/engine/archive.glb.gz`，改造 `src/library-wall.js`、`src/library-view.js`、`src/library-wall.css`、`src/scene.js`。
- 成长档案：新增 `src/engine/year-array.js`，更新 `src/growth-view.js`、`src/growth.js` 及样式。
- 测试：新增 `tests/archive-motion.test.js`、`tests/tracks.test.js`，更新 `tests/growth.mjs`、`tests/growth.test.js`、`tests/library.mjs`、`tests/metal.mjs`。

## 3. 已运行验证与真实结果
- `npm run verify`：168 项单测全过、Vite 构建通过（仅原有 >500kB chunk 提示）、21 组浏览器回归全 passed、`git diff --check` 通过，EXIT=0。
- `npx wrangler@4.171.1 pages functions build`：编译成功，EXIT=0。
- `npm run test:slow`（4 倍 CPU 降速）：21 组全 passed，EXIT=0。
- `FLAKY_RUNS=5 npm run test:flaky`：5 轮全 passed，EXIT=0。
- 额外冒烟（`.work/smoke-0.5.7.mjs`，不入库）：7 个页面在 1440、390、320 宽度下横向溢出均为 0 且无 pageerror；`?demo=1&growth-demo=1&view=array#growth` 在桌面与移动端均正常渲染 366 片时间阵列（2026 闰年演示数据）且无报错。

## 4. 未完成事项与下一步第一条指令
推送 master 后确认 Actions verify 通过，再推送 `v0.5.7` 标签触发 verify 与 deploy；随后线上访问 `https://rysta-terminal.pages.dev/?demo=1`，核对页脚 `V.0.5.7`、资源版本与收藏塔/时间阵列渲染，并在 HANDOFF.md 或简短说明中记录上线结果。若标签部署失败，按仓库规则升新版本号重发，绝不移动已推送标签。

## 5. 关键约束与已排雷结论
`.work/`、`dist/`、`node_modules/`、`_research/` 不入库；个人真实数据不提交。发布只走「master verify → 同名版本标签自动部署」，不在自动部署之外手动 `wrangler pages deploy`。成长页时间阵列默认演示参数必须同时包含 `demo=1&growth-demo=1&view=array#growth`。
