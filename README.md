# MathQuest · 高中数学题库应用

面向中国高中生的数学题库与智能刷题应用，基于 Cloudflare Pages + Workers 全栈部署，代码托管于 GitHub。

## 当前进度

- [x] Phase 1：Monorepo 脚手架、全套项目图标、浅色学术风落地页（明暗双主题）
- [x] Phase 2：D1 数据模型、30 道原创题 seed、Web Crypto 认证与 Hono REST API
- [x] Phase 3：登录注册、游客数据合并、题库筛选/搜索/分页、KaTeX 题目详情与收藏
- [x] Phase 4：刷题模式（顺序/随机、即时判分、答题卡、进度保存）、错题本/收藏夹与学习统计
- [x] Phase 5：GitHub Actions CI/CD、Cloudflare Pages/Workers 分离部署、同源代理与线上验收

## 目录结构

```
apps/web          前端（React + Vite + Tailwind v4，部署为 Cloudflare Pages）
apps/api          API（Hono + Cloudflare Workers，feature-first 分层）
  src/features/   auth / questions / practice / library
  src/lib/        crypto / cookie / response / question-mapper
  test/           node:sqlite D1 测试适配层
packages/shared   前后端共享类型与判分逻辑
db/migrations     D1 迁移脚本
db/seed           30 道原创题 seed（INSERT OR IGNORE，可重复执行）
functions/api     Pages Function：/api/* 同源代理到 Workers API
.github/workflows ci.yml（质量门禁）与 deploy.yml（生产部署）
scripts           图标构建、本地 API 桥接、Cloudflare 初始化与线上验收脚本
```

## 生产架构

```
浏览器 ──HTTPS──> Cloudflare Pages (math-quest-web.pages.dev)
                    ├─ 静态资源 / _headers / _redirects（CDN 边缘缓存）
                    └─ Pages Function /api/* ──同源代理──> Workers API (math-quest-api.*.workers.dev)
                                                            ├─ D1 math-quest-db（迁移 + 30 题 seed）
                                                            ├─ KV math-quest-sessions（会话缓存）
                                                            └─ Turnstile siteverify（生产强制）
```

Pages Function 代理保留 `Set-Cookie`、剥离 `CF-*` 与 hop-by-hop 头、强制 `Cache-Control: no-store`，使 HttpOnly 会话 Cookie 在同源下工作，浏览器无需感知 Worker 域名。

## 本地运行

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev        # 前端 + 本地 API 桥接 http://localhost:5173
npm run preview    # 生产构建预览 + 本地 API 桥接 http://127.0.0.1:4173
npm run build      # typecheck + 生产构建
npm run lint       # ESLint
npm run test       # 单元与端到端 API 测试
npm run icons      # 从 SVG 重新导出 PNG/ICO 图标
```

`npm run dev` / `npm run preview` 通过 Vite 插件把 `/api/*` 转发到同一份 Hono 应用，并使用 `node:sqlite` 执行真实 D1 迁移与 seed（数据持久化在 `.data/dev.sqlite`，已加入 `.gitignore`），因此本机无需 workerd 即可完整体验注册登录、题库筛选与收藏合并。生产环境仍由 Cloudflare Workers + D1 承载。

D1 迁移（在支持 workerd 的环境）：

```bash
./node_modules/.bin/wrangler d1 migrations apply math-quest-db --local --config apps/api/wrangler.jsonc
./node_modules/.bin/wrangler d1 execute math-quest-db --local --config apps/api/wrangler.jsonc --file=db/seed.sql
```

## API 端点

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health`、`/api/ready` | 健康检查与 D1 就绪检查 |
| GET | `/api/knowledge-points` | 知识点列表 |
| GET | `/api/questions` | 支持 `kpId/type/difficulty/q/page/pageSize` |
| GET | `/api/questions/:id` | 题目详情 |
| POST | `/api/auth/register`、`/api/auth/login`、`/api/auth/logout` | 注册、登录、登出 |
| GET | `/api/auth/me` | 当前用户 |
| POST | `/api/auth/merge` | 游客错题与收藏合并 |
| POST | `/api/attempts` | 提交作答并判分（解答题支持 `selfGrade` 自评）、自动维护错题本 |
| GET | `/api/stats` | 正确率、7 日趋势与知识点掌握度 |
| GET/POST/DELETE | `/api/wrong-book`、`/api/favorites` | 错题本与收藏 |

所有写用户数据的接口均需登录，服务端按 `user_id` 严格隔离；认证采用 Web Crypto PBKDF2 加盐哈希、D1 sessions 与 HttpOnly Cookie，生产环境强制 Turnstile 验证。

## 环境变量

本地开发：`apps/api/.dev.vars.example` 列出了可选变量（配置 `TURNSTILE_SECRET_KEY` 后本地注册/登录也会校验人机验证；留空则关闭）。

生产环境：

| 名称 | 位置 | 用途 |
| --- | --- | --- |
| `APP_ENV` | `wrangler.ci.jsonc` / `wrangler.pages.jsonc` vars | 由部署脚本注入 `prod`（启用 HSTS 与强制 Turnstile），未配置 Turnstile 时降级为 `staging` |
| `ALLOWED_ORIGINS` | 同上 | 由部署脚本注入 Pages 域名，用于 CORS 白名单 |
| `TURNSTILE_SECRET_KEY` | Worker Secret | Turnstile 服务端校验密钥（`APP_ENV=prod` 必需） |
| `API_ORIGIN` | Pages 环境变量 | Pages Function 同源代理的目标 Worker 地址，由 `set-pages-env.mjs` 或 Pages 环境变量配置 |
| `VITE_TURNSTILE_SITE_KEY` | 构建时环境变量 | 前端 invisible Turnstile 站点密钥，与服务端 Secret Key 配套 |

## 生产部署（Cloudflare Pages Git 集成，推荐）

在 Cloudflare Dashboard → **Workers & Pages → 创建 Pages → 连接 GitHub**，构建设置：

| 设置项 | 值 |
| --- | --- |
| Root directory | `/`（留空） |
| Framework preset | None（或 Vite） |
| Build command | `npm run build` |
| Build output directory | `apps/web/dist` |
| Deploy command | `npm run pages:deploy` |

> ⚠️ 不要使用自动探测出的 `npx wrangler deploy`：本仓库是 monorepo，根目录没有 Worker 配置，Wrangler 会报 `application detection logic has been run in the root of a workspace`。专用脚本通过 `--config apps/api/wrangler.pages.jsonc` 明确指向 Worker 项目。

在 Pages 项目 → **Settings → Environment variables** 中配置（生产与预览环境均需设置 `API_ORIGIN`）：

| Key | 类型 | 说明 |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | 必需，权限：`Account / D1:Edit`、`Workers Scripts:Edit`、`Workers KV Storage:Edit`、`Cloudflare Pages:Edit`、`Account Settings:Read` |
| `CLOUDFLARE_ACCOUNT_ID` | 文本 | 可选，配合 `SYNC_PAGES_ENV=1` 自动同步 `API_ORIGIN` |
| `API_ORIGIN` | 文本 | 首次部署日志打印的 Worker URL，例如 `https://math-quest-api.<subdomain>.workers.dev` |
| `TURNSTILE_SECRET_KEY` | Secret | 可选，与 `VITE_TURNSTILE_SITE_KEY` 成对配置后自动启用 `APP_ENV=prod` |
| `VITE_TURNSTILE_SITE_KEY` | 文本 | 可选，前端 invisible Turnstile 站点密钥 |
| `SYNC_PAGES_ENV` | 文本 | 可选，设为 `1` 时调用 `set-pages-env.mjs` 同步 `API_ORIGIN`（需 `CLOUDFLARE_ACCOUNT_ID`） |

`npm run pages:deploy` 在 Pages 部署阶段依次完成：生成 `apps/api/wrangler.pages.jsonc` → D1 远程迁移与 30 题幂等 seed → 上传 Turnstile Secret（如已配置）→ 部署 `math-quest-api` Worker → 输出 Worker URL。D1 / KV 资源 ID 已预置在 `apps/api/wrangler.jsonc`，无需重复填写；可先运行 `npm run pages:deploy -- --dry-run` 校验配置生成。

上线分两步：
1. 首次部署完成 Worker 与 D1 初始化，从构建日志复制 Worker URL。
2. 将 URL 填入 Pages 环境变量 `API_ORIGIN` 并重新部署，Pages Function `/api/*` 同源代理生效，运行 `npm run verify:prod -- https://<project>.pages.dev` 验收。

使用 Pages Git 集成时 `deploy.yml` 已改为仅手动触发（避免 Pages 重复部署）；`ci.yml` 保留为 PR 质量门禁。

## 备选：GitHub Actions 手动部署

### 1. 准备 Cloudflare 凭据

1. 在 Cloudflare Dashboard → **My Profile → API Tokens** 创建 Token，权限至少包含：
   `Account / D1:Edit`、`Account / Workers Scripts:Edit`、`Account / Workers KV Storage:Edit`、`Account / Cloudflare Pages:Edit`、`Account / Account Settings:Read`。
2. 记录 **Account ID**（Dashboard 右侧栏或 URL 中）。
3. 在 **Turnstile** 创建 Widget：域名填 `math-quest-web.pages.dev`（以及自定义域名，如有），模式可选 Invisible / Managed，记录 **Site Key** 与 **Secret Key**。

### 2. 创建 D1 与 KV（幂等）

```bash
CLOUDFLARE_API_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=<account_id> \
  node scripts/init-cloudflare.mjs
```

脚本会复用或创建 `math-quest-db`（D1）与 `math-quest-sessions`（KV），并打印需要填入 GitHub 的 ID。也可在 Cloudflare Dashboard 手动创建后复制 ID。

### 3. 配置 GitHub 仓库

在仓库 **Settings → Secrets and variables → Actions** 中填入：

**Secrets**

| Key | 说明 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | 上一步创建的 API Token |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Account ID |
| `CLOUDFLARE_D1_DATABASE_ID` | 可选覆盖：D1 数据库 UUID（已预置在 `apps/api/wrangler.jsonc`，也可填在 Variables） |
| `CLOUDFLARE_KV_NAMESPACE_ID` | 可选覆盖：KV Namespace ID（已预置，也可填在 Variables） |
| `TURNSTILE_SECRET_KEY` | Turnstile Secret Key（`APP_ENV=prod` 必需） |

**Variables**

| Key | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_TURNSTILE_SITE_KEY` | 无（生产必填） | Turnstile Site Key，注入前端构建 |
| `PAGES_PROJECT_NAME` | `math-quest-web` | Pages 项目名 |
| `API_WORKER_NAME` | `math-quest-api` | Worker 名称 |
| `API_WORKER_URL` | 自动解析 | 仅当部署日志无法解析 Worker URL 时作为回退 |

### 4. 推送触发部署

```bash
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

`deploy.yml` 会依次执行：质量门禁 → 生成生产 `wrangler.ci.jsonc` → D1 远程迁移与幂等 seed → 部署 Worker 并上传 Turnstile Secret → 构建前端并同步 Pages `API_ORIGIN` → 部署 Pages → 自动线上验收。

`ci.yml` 在 PR 与 main push 时执行 lint / typecheck / test / build、Pages Function 语法检查与 Worker `dry-run` 打包校验。

### 5. 线上验收

```bash
npm run verify:prod -- https://math-quest-web.pages.dev
```

检查首页与 PWA 图标、安全响应头（CSP / HSTS / nosniff）、`/api/health` 的 `APP_ENV=prod`、D1 就绪与 6 个知识点、题库分页与 KaTeX 题干、同源代理 Cookie 透传与 `no-store`。项目内置 `npm run test:functions`（6 项代理单元测试）可在无凭据时验证代理逻辑。

## 已知限制

- 本机 Windows 环境的 workerd 因系统 VC++ 运行库问题无法启动，因此本地 D1 验证通过 Node 内置 SQLite 适配层执行相同迁移与 seed，并覆盖全部 API 路由；GitHub Actions 的 Ubuntu 环境与 Cloudflare 生产不受此影响。
- 速率限制使用 Worker 实例内内存桶，多实例生产环境下建议改用 Cloudflare Rate Limiting binding 或 KV。
- CSP 中 `script-src 'unsafe-inline'` 用于首屏主题防闪烁内联脚本与 Turnstile 加载；禁用 `unsafe-eval`、`object-src` 与跨域 iframe。

## 题目版权

题目均为原创或公有领域内容，并注明知识点来源，不搬运付费题库。
