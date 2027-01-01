## 1. 当前总目标与验收标准
发布 Rysta 数字终端 v0.5.6（在 v0.5.5 随记排版基础上修复发布阻塞）：随记升级为支持 Markdown 排版的个人博客（GitHub 风格提示块、GitHub 仓库卡片、Expressive Code 代码块、KaTeX 数学公式、Spoiler 隐藏文字、目录、上一篇/下一篇、相关文章），品牌图标与开场动画换用新版 mark/favicon；四个业务页与收藏、成长在桌面/手机/窄屏可用，演示模式不写入个人存档，标签推送后自动部署到 Cloudflare Pages。

## 2. 已完成改动清单
- `src/post-markdown.js`（新增）：`renderPostBody` 用 markdown-it + `markdown-it-github-alerts` + `@mdit/plugin-katex` 渲染随记正文，生成 `post-section-N` 标题 id 与目录；禁用图片与 lheading，h1 降为 h2。
- `src/article.js`（新增）：`articleSyntax` 处理代码围栏（包裹 `data-article-code` 与 `collapse={...}`）、`::github{repo="owner/repo"}` 仓库卡片、`:spoiler[文字]` 隐藏文字；`enhanceArticle` 拉取 GitHub 仓库统计（8 秒超时，失败回退「统计暂不可用 · 在 GitHub 查看」，保留仓库链接）；动态导入代码高亮模块。
- `src/article-code.js`（新增）：Expressive Code 引擎（行号、折叠段落、自定义「复制代码」按钮，复制包含折叠行的完整源码；失败回退原生 pre）。
- `src/article.css`（新增）：提示块、仓库卡片、代码块、公式、隐藏文字、目录样式，适配明暗主题。
- `src/main.js`：`renderPost` 按需动态加载 `post-markdown.js` 与 KaTeX 样式，加载失败提示并回退原文；调用 `enhanceArticle`；触摸滑动排除 `pre` 与 `.katex`。
- `src/ui.js`：移除旧 `postBlocks`，`blogArticle` 接入 `renderPostBody`，引入 `article.css`。
- `src/style.css`：启动动画改用 `start-mark` 图片样式，补随记排版相关样式。
- `public/mark.svg`、`public/favicon.svg`：更新品牌图标；`index.html` 图标版本号升到 `?v=4`，开场动画改用 `/mark.svg?v=4` 图片。
- `docs/logos/`（新增）：品牌图标源文件（knowledge.svg、terminal.svg、preview.png、rysta-logos.zip）。
- `tests/post-markdown.test.js`（新增）：正文渲染单测。
- 发布记录：`v0.5.5` 标签（f0e3d03）CI verify 失败（growth 时序竞态、renderPost 二次渲染竞态），未部署；修复后升版 `v0.5.6`。
- `src/main.js`：`renderPost` 在排版模块就绪前只渲染 `.post-loading` 占位（不再先渲染原文再整篇替换），模块就绪后一次性 `paintPost`；加载失败回退原文并提示一次。修复慢网络下 `.post-nav` 节点被二次替换导致的竞态与原文闪烁。
- `src/style.css`：新增 `.post-loading` 占位样式。
- `tests/growth.mjs`：切回「本地记录」后先等签到热图可见，再断言选中日与可见性，消除 hashchange 时序竞态。
- `README.md`：当前发布版本更新为 v0.5.6。
- `HANDOFF.md`：更新为 v0.5.6 发布交接。

## 3. 已运行验证与真实结果
- `npm test`：159 tests / 159 pass / 0 fail。
- `npm run build`：成功（有 chunk 体积提示：post-markdown 375.64 kB、article-code 438.37 kB 及 shiki 多语言 chunk）。
- `node tests/preview.mjs`：exit 0，20 组浏览器回归全部 passed（日志 `.work/release-0.5.6-browser.log`；v0.5.5 本地日志 `.work/release-0.5.5-browser.log`）。
- 排版浏览器 QA `.work/qa-article.mjs`（vite preview + playwright-core Edge，`?demo=1#notes` 编辑首篇随记保存）：提示块 6 个（五种类型齐全）、GitHub 卡片正常与 500 失败回退、5 个代码块（行号、折叠、复制含折叠行、按钮「已复制」）、KaTeX 行内与块级、Spoiler 悬停显示、目录跳转、未闭合 spoiler 保留原文、手机 390 宽度无横向溢出、无控制台/页面错误，全部通过；明暗主题截图人工核对正常。

## 4. 未完成事项与下一步第一条指令
1. 提交修复并推送 `master`，等该提交的 Actions `verify` 通过。
2. 在同一提交上打 `v0.5.6` 标签推送，等待 `verify` 与 `deploy` 都成功（`v0.5.5` 标签的 verify 失败，未部署，已被 v0.5.6 取代）。
3. 已上线核对（2027-01-01）：线上页脚 V.0.5.6、/assets/index-kFh2T557.js 与 /assets/index-CVkygVin.css 返回 200、/favicon.svg 与 /mark.svg 返回 200；/api/github-calendar?user=be-lu-ga&year=2026 返回 200 pplication/json；实机访问 7 个视图无 page error，GitHub 视图 2026/2025 各 365 格、切年正常。其余项（?demo=1 不写存档、三档宽度、明暗主题、云端同步「未登录」）由本地 20 组浏览器回归覆盖。## 5. 关键约束与已排雷结论
遵守 ~/.dsh/AGENTS.md 和当前全局规则。发布只走标签自动部署，不要对同一自动部署再手动 wrangler pages deploy。终端与知识库是两个独立仓库，不能互相跨目录引用。`.work/` 与 `node_modules/` 不入库；QA 脚本与截图只在 `.work/`。`?demo=1` 的编辑只在当前页面生效，刷新会还原；`article.js` 的仓库统计缓存是模块级 Map，同一页面内不重取。GitHub 统计请求失败属于预期场景，对应 500 控制台资源错误不计为页面错误。
