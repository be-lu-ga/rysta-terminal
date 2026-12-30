# Rysta 的数字终端部署文档

## 1. 仓库位置

Windows 本地仓库根目录：

```text
C:\Users\Rysta\Documents\ChatGPT\项目
```

后续命令都在该目录执行。PowerShell 示例：

```powershell
Set-Location 'C:\Users\Rysta\Documents\ChatGPT\项目'
```

## 2. 环境要求

- Node.js 24（当前项目已验证）
- npm
- Edge 或 Chromium（运行浏览器回归）
- 可选：Ollama 和 `nomic-embed-text:latest`（仅模型集成测试）

首次安装依赖：

```powershell
npm ci
```

## 3. 发布前检查

### 3.1 检查工作树

确认只包含本次发布内容，不要提交以下目录或个人数据：

- `.work/`
- `dist/`
- `node_modules/`
- `_research/`
- 浏览器个人存档、导出的备份 JSON

```powershell
git status --short --branch --untracked-files=all
```

### 3.2 一键验证（推荐）

```powershell
npm run verify
npx --yes wrangler@4.171.1 pages functions build --outfile .work/calendar.js
```

第一条命令依次运行单测、构建、生产预览浏览器回归及 `git diff --check`。请先释放 4318 端口；无论回归通过还是失败，预览都会自动关闭。第二条命令只编译 Pages Functions，不上传。任一命令失败时停止发布。

### 3.3 单独复跑浏览器回归（可选）

终端 A 启动生产预览：

```powershell
npm run preview
```

默认地址为 `http://127.0.0.1:4318/`。

终端 B 运行浏览器套件：

```powershell
$env:BASE_URL = 'http://127.0.0.1:4318/'
npm run test:ui
Remove-Item Env:BASE_URL
```

第 3.4 节手动检查完成后再关闭预览进程。

### 3.4 人工冒烟

运行 `npm run preview` 后，至少检查以下入口：

```text
http://127.0.0.1:4318/
http://127.0.0.1:4318/?demo=1
http://127.0.0.1:4318/?demo=1#tasks
http://127.0.0.1:4318/?demo=1#focus
http://127.0.0.1:4318/?demo=1#expenses
http://127.0.0.1:4318/?demo=1#notes
http://127.0.0.1:4318/?demo=1&growth-demo=1#growth
```

检查桌面、390px 手机宽度和 320px 窄屏；演示页面的修改不得写入个人存档。

实体手机在已授权的测试站点验收，不要为此开放本机服务。Android 和 iOS 分别打开演示随记，编辑长文、唤起和收起软键盘，确认可滚动到保存按钮，操作不被底部安全区遮挡。测试横竖屏、双指缩放、减少动态及读屏焦点。用独立测试配置的普通页面检查双窗口冲突、计时跨后台和备份恢复；不要用个人存档做覆盖测试。

## 4. 生成发布产物

```powershell
npm run build
```

构建产物位于：

```text
C:\Users\Rysta\Documents\ChatGPT\项目\dist
```

部署时上传 `dist` 的全部内容，保留 `assets/`、字体、许可证和 `index.html`。

## 5. 静态托管部署

适用于 Cloudflare Pages、Nginx、对象存储静态网站或其他静态托管服务。

### 5.1 推荐配置

- 构建命令：`npm run build`
- 输出目录：`dist`
- 安装命令：`npm ci`
- 发布分支：使用经过回归的发布分支或 tag

如果平台只接受已构建文件，则只上传 `dist/`，不要上传整个工作区。

当前线上实例：

- 托管平台：Cloudflare Pages
- 项目名：`rysta-terminal`
- 生产分支：`master`
- 线上地址：<https://rysta-terminal.pages.dev/>
- 部署命令（在仓库根目录完成第 4 节构建后执行）：

```powershell
npx --yes wrangler@4.171.1 pages deploy dist --project-name rysta-terminal --branch master
```

部署时需保留仓库根目录的 `functions/`，wrangler 会编译并上传 Functions bundle。部署后验证 `/api/github-calendar?user=be-lu-ga&year=<当前年份>` 返回 `200` 和 `application/json`。

本应用主要使用 URL hash 路由（例如 `#tasks`、`#growth`），通常不需要额外的服务端路由改写；若平台拦截深链接，统一回退到 `index.html`。

### 5.2 GitHub 日历接口

本地开发与 `npm run preview` 的 `/api/github-calendar` 由 `vite.config.js` 的 Vite 中间件提供；Cloudflare Pages 线上由仓库根目录 `functions/api/github-calendar.js` 的 Pages Function 提供。接口只读取 GitHub 公开贡献页，不需要、也不会向浏览器暴露 GitHub token。

- Vite 中间件：随 `npm run dev` 和 `npm run preview` 生效。
- Cloudflare Pages Function：部署时需从仓库根目录执行，保留 `functions/` 目录；wrangler 会将其编译并随 `dist/` 一起上传。
- 其他纯静态托管：仅上传 `dist/` 不包含此接口，需要在平台配置等价的函数、边缘 Worker 或反向代理。
- 未配置服务端函数时，页面会使用内置快照或显示获取失败，不应把缺失数据当作零贡献。

服务端函数应保持现有约束：

- 只接受 `GET`
- 路径为 `/api/github-calendar`
- `user` 必须为 `be-lu-ga`
- `year` 必须是合法年份
- 上游请求失败时返回空 JSON 和对应错误状态
- 不向浏览器暴露 GitHub token

## 6. GitHub Actions 发布

`.github/workflows/release.yml` 对 PR、`master` 推送及版本标签执行第 3.2 节。仅推送与 `package.json` 一致的版本标签才会部署。部署作业直接使用验证过的 `dist/` 和 `functions/`，不重新构建。

如需云端同步，先按 [Supabase 配置说明](../supabase/README.md) 建表并开启邮箱登录。在仓库 **Settings → Secrets and variables → Actions → Variables** 添加两个仓库变量 `VITE_SUPABASE_URL`（项目地址）和 `VITE_SUPABASE_PUBLISHABLE_KEY`（公开密钥）。`verify` 构建时就会使用它们，单独配置在 `production` 环境或 Pages 运行时不会生效。两项均留空时仍可发布本机版。

首次发布前，在仓库的 `production` 环境设置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN` 两个 Secret。令牌只授权目标账户的 Cloudflare Pages 编辑权限。限制该环境仅允许受保护的发布标签，并设置发布审核人。不要将凭据写入仓库或前端变量。

若这两个 Secret 尚未配置，`deploy` 作业会跳过部署步骤并在日志中给出提示，验证作业仍可独立通过；此时按第 5 节手动部署。配置完成后，推送与 `package.json` 一致的版本标签即可自动部署。

当前仓库状态（2026-12-29）：`production` 环境已配置上述两个 Secret；`CLOUDFLARE_API_TOKEN` 使用账户级用户 API Token `rysta-terminal-github-actions`，仅授予目标账户的 Cloudflare Pages Write 权限，无过期时间。该环境目前未启用人工审核或分支保护，自动部署由工作流中的标签与版本判断约束；如需更严格的发布控制，可在环境设置中追加保护规则。

先审查文件、提交并合并到 `master`。确认主分支验证通过、真机检查完成且已获发布许可后，在相同提交上执行：

```powershell
$tag = "v$((Get-Content -Raw package.json | ConvertFrom-Json).version)"
git tag -a $tag -m "Release $tag"
git push origin "refs/tags/$tag"
```

在 Actions 中检查 `verify` 和 `deploy` 的结果。自动部署步骤实际执行后，不要重复执行第 5 节的手动部署命令。

## 7. 上线后检查

发布完成后检查：

1. 首页和静态资源返回 `200`。
2. 四个业务页可以打开，画布有内容或正确显示无 WebGL 回退。
3. 专注可以开始、暂停、恢复、刷新并归档。
4. 备份导出和恢复可用。
5. `?demo=1` 不写入个人存档。
6. 320px、390px 和桌面宽度无横向溢出。
7. 明暗主题、减少动态和键盘焦点状态正常。
8. `/api/github-calendar` 已配置时，GitHub 视图可以切年；未配置时显示明确的不可用状态。
9. 在普通页面的「终端设置 → 云端同步」检查状态：已配置且未登录时应显示「未登录」，未配置时显示「未启用」。演示页不显示此入口。

## 8. 回滚

保留上一版线上部署和 Git tag。发现严重问题时：

1. 立即将托管平台切回上一版部署；
2. 记录失败版本、浏览器、入口和错误信息；
3. 本地修复后重新执行第 3 节全部检查；
4. 通过后再发布新的版本号。

不要在生产环境直接修改构建文件。所有修复都应回到仓库重新构建。
