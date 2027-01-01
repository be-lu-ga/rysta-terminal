## 1. 当前总目标与验收标准
发布 Rysta 数字终端 v0.5.4：随记升级为个人博客（独立 `#notes/<id>` 阅读页、目录、上一篇/下一篇、相关文章、列表摘要与字数），收藏阵列改为六列斜排档案片，成长档案独立成页；四个业务页与收藏、成长在桌面/手机/窄屏可用，演示模式不写入个人存档，标签推送后自动部署到 Cloudflare Pages。v0.5.4 修复 `#home-study .primary` 在重渲染后丢失键盘焦点导致的 CI 偶发超时。

## 2. 已完成改动清单
- `src/data.js`：随记条目支持正文摘要与长文上限，`noteLimit` 提升到 20000 个 UTF-16 代码单元；演示数据补齐随记列表元信息。
- `src/ui.js`：新增 `blogIndex` 与 `blogArticle`，把随记渲染成博客列表（标题、日期、字数、摘要）和独立阅读页（目录、元信息、作者、相邻文章、相关文章）。
- `src/main.js`：新增 `postId`、`notesReturn`、`openPost`、`renderPost`、`postNeighbors`；支持 `#notes/<id>` 路由、缺失 ID 回退、返回滚动与筛选恢复、Escape 返回、文章编辑刷新与检视；随记页不再加载三维场景。
- `src/style.css`：新增 `.blog` 专栏排版、文章目录与导航、响应式移动端布局，随记阅读页改为整页滚动。
- `src/engine/archive.js`（新增）：收藏阵列的资源配色与档案片尺寸常量。
- `src/library-view.js`、`src/library-wall.js`、`src/library-wall.css`：收藏页改为六列斜排档案片与新版筛选布局。
- `src/engine/{camera,motion,plate,ribbon,surface}.js`、`src/scene.js`、`src/specimen-view.js`：配合收藏页与随记页的场景与取景调整，移除 `src/engine/orbit.js`。
- `index.html`：主导航把「随记」移到「收藏」之后；页脚版本号更新为 V.0.5.4；命令输入框放开长度限制。
- `src/main.js`：`render()` 的键盘焦点恢复范围补上 `#home-study [data-act][data-id]`，重渲染替换首页 `.primary` 后仍能恢复焦点；`tests/study.mjs` 点击回首页后先等 `body[data-view=home]`，消除旧节点竞态。
- `tests/`：新增 `tests/archive.test.js`，改写 `browser.mjs`（独立 URL、目录、刷新恢复、返回保留筛选与滚动、缺失 ID 回退）并同步 `editing/gestures/journey/periods/specimen/soak/metal/assistant/library` 中依赖旧 `#cassette` 结构的断言；删除 `tests/orbit.test.js`。

## 3. 已运行验证与真实结果
- `npm run verify`：通过（单元测试 + vite build 1702 modules + 21 组浏览器回归全部 passed + `git diff --check` 仅 CRLF 警告）。日志 `.work/release-0.5.3-verify.log`。
- `npm run test:slow`（慢速档）与 `npm run test:flaky`（FLAKY_RUNS=5 重复 5 轮，intro/study/immersion/specimen/editing）：全部通过。日志 `.work/test-flaky.log`。
- `npx --yes wrangler@4.171.1 pages functions build --outfile .work/calendar.js`：Compiled Worker successfully。
- 人工冒烟 `.work/smoke-053.mjs`：1440/390/320 三档视口 × 7 个 hash 路由共 21 组，横向溢出均为 0，无 console/page error，各视图主容器均有内容。日志 `.work/smoke-053.log`。
- 演示隔离 `.work/demo-isolation-053.mjs`：`?demo=1` 下新增随记后 IndexedDB `pirten.local/snapshots` 仍为空、localStorage 无写入。

## 4. 未完成事项与下一步第一条指令
1. 提交工作树改动并推送 `master`，等该提交的 Actions `verify` 通过。
2. 在同一提交上打 `v0.5.4` 标签推送，等待 `verify` 与 `deploy` 都成功。
3. 按 `docs/DEPLOY.md` 第 7 节做上线后检查（首页与静态资源 200、四个业务页可开、专注可开始/暂停/恢复/归档、备份导出恢复、`?demo=1` 不写存档、三档宽度无横向溢出、明暗主题与减少动态正常、`/api/github-calendar` 返回 200 且 `application/json`、云端同步入口显示「未登录」）。

## 5. 关键约束与已排雷结论
- 随记页不再创建三维场景，收藏页的阵列才加载三维模型；首页始终是工作台。
- 标签名必须等于 `v` + `package.json` 版本，且已推送标签不可移动重打；流水线失败须升版本号并新建标签。
- `production` 环境的 `CLOUDFLARE_ACCOUNT_ID` 与 `CLOUDFLARE_API_TOKEN` 已配置，标签推送后自动部署，无需手动跑 wrangler。
- 演示数据写入被 `?demo=1` 拦截，IndexedDB 与 localStorage 均不落盘。
