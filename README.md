# MathQuest · 高中数学题库应用

面向中国高中生的数学题库与智能刷题应用，基于 **Cloudflare Workers 单 Worker 全栈**（Workers Static Assets 托管前端 + Hono API）部署，代码托管于 GitHub。

## 当前进度

- [x] Phase 1：Monorepo 脚手架、全套项目图标、浅色学术风落地页（明暗双主题）
- [x] Phase 2：D1 数据模型、30 道原创题 seed、Web Crypto 认证与 Hono REST API
- [x] Phase 3：登录注册、游客数据合并、题库筛选/搜索/分页、KaTeX 题目详情与收藏
- [x] Phase 4：刷题模式（顺序/随机、即时判分、答题卡、进度保存）、错题本/收藏夹与学习统计
- [x] Phase 5：GitHub Actions CI/CD、Cloudflare 全栈部署与线上验收脚本
- [x] 题库扩展：35 题（新增指数对数比较大小 5 题）与 6 张“方法卡片”（指数对数放缩技巧，独立页面 `#/methods`）

## 目录结构

```
apps/web          前端（React + Vite + Tailwind v4），构建产物 apps/web/dist 由 Worker 静态托管
apps/api          Worker 入口（Hono），feature-first 分层
  src/features/   auth / questions / methods / practice / library
  src/lib/        crypto / cookie / response / question-mapper
  test/           node:sqlite D1 测试适配层
  wrangler.jsonc  Worker 配置：assets（../web/dist）+ D1 + KV
packages/shared   前后端共享类型与判分逻辑
db/migrations     D1 迁移脚本
db/seed.sql       35 题 + 6 张方法卡片 seed（INSERT OR IGNORE，可重复执行）
.github/workflows ci.yml（质量门禁）与 deploy.yml（手动生产部署）
scripts           图标构建、本地 API 桥接、部署与验收脚本
```

## 生产架构

```
浏览器 ──HTTPS──> Cloudflare Worker「math-bank」(math-bank.<subdomain>.workers.dev)
                    ├─ 非 /api/*          → Workers Static Assets（apps/web/dist + _headers）
                    │                       run_worker_first 仅拦截 /api/*，其余直接命中静态资源
                    └─ /api/*             → Hono 应用（同一 Worker、同源，无跨域 Cookie 问题）
                                              ├─ D1  math-quest-db（迁移 + 35 题与方法卡片 seed）
                                              ├─ KV  math-quest-sessions（会话缓存）
                                              └─ Turnstile siteverify（APP_ENV=prod 时强制）
```

静态资源与 API 同源同域，因此无需 Pages 项目、无需同源代理、也无需配置 `API_ORIGIN`：部署一个 Worker 即得到完整站点（落地页 + 题库 + 刷题 + 登录）。

## 本地运行

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev        # 前端 + 本地 API 桥接 http://localhost:5173
npm run preview    # 生产构建预览 + 本地 API 桥接 http://127.0.0.1:4173
npm run build      # typecheck + 生产构建（生成 apps/web/dist）
npm run lint       # ESLint
npm run test       # 前后端单元测试 + 部署脚本测试
npm run icons      # 从 SVG 重新导出 PNG/ICO 图标
```

`npm run dev` / `npm run preview` 通过 Vite 插件把 `/api/*` 转发到同一份 Hono 应用，并使用 `node:sqlite` 执行真实 D1 迁移与 seed（数据持久化在 `.data/dev.sqlite`，已加入 `.gitignore`）。生产环境由云端 Worker 托管静态资源与 API。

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
| GET | `/api/methods` | 方法卡片列表（结构化的解题方法/放缩技巧） |
| POST | `/api/auth/register`、`/api/auth/login`、`/api/auth/logout` | 注册、登录、登出 |
| GET | `/api/auth/me` | 当前用户 |
| POST | `/api/auth/merge` | 游客错题与收藏合并 |
| POST | `/api/attempts` | 提交作答并判分（解答题支持 `selfGrade` 自评）、自动维护错题本 |
| GET | `/api/stats` | 正确率、7 日趋势与知识点掌握度 |
| GET/POST/DELETE | `/api/wrong-book`、`/api/favorites` | 错题本与收藏 |

所有写用户数据的接口均需登录，服务端按 `user_id` 严格隔离；认证采用 Web Crypto PBKDF2 加盐哈希、D1 sessions 与 HttpOnly Cookie，`APP_ENV=prod` 时强制 Turnstile 验证。

## 环境变量

本地开发：`apps/api/.dev.vars.example` 列出了可选变量（配置 `TURNSTILE_SECRET_KEY` 后本地注册/登录也会校验人机验证；留空则关闭）。

生产环境（Worker 项目 → Settings → Variables and Secrets）：

| 名称 | 类型 | 用途 |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | 部署脚本执行 D1 迁移与 `wrangler deploy` 所需；权限：`Account / D1:Edit`、`Workers Scripts:Edit`、`Workers KV Storage:Edit` |
| `TURNSTILE_SECRET_KEY` | Secret（可选） | Turnstile 服务端校验密钥 |
| `VITE_TURNSTILE_SITE_KEY` | Variable / Secret（可选） | Turnstile Site Key，构建前端时注入；与上一项成对配置后 `APP_ENV` 自动为 `prod` |
| `APP_ENV` | 由部署脚本写入 | 两项 Turnstile 密钥齐全时为 `prod`（HSTS + 强制人机验证），否则为 `staging`（不强制，便于先上线） |
| `ALLOWED_ORIGINS` | 可选 | 额外跨域来源白名单（逗号分隔）；同源部署通常留空 |

D1（`math-quest-db`）与 KV（`math-quest-sessions`）的资源 ID 已预置在 `apps/api/wrangler.jsonc`，无需重复填写。

## 生产部署（Cloudflare Workers Builds Git 集成）

在 Cloudflare Dashboard → **Workers & Pages → 创建 → Workers → 连接 Git 仓库**，项目名 `math-bank`，构建配置：

| 设置项 | 值 |
| --- | --- |
| Root directory | `/`（留空） |
| Build command | `npm run build` |
| Deploy command | `npm run pages:deploy`（等价别名 `npm run workers:deploy`） |

> 不要使用自动探测出的 `npx wrangler deploy`：本仓库是 monorepo，根目录没有 Worker 配置，Wrangler 会报 `application detection logic has been run in the root of a workspace`。部署脚本通过 `--config apps/api/wrangler.pages.jsonc` 显式指向 `apps/api`。

在该 Worker 项目 → **Settings → Variables and Secrets** 添加 `CLOUDFLARE_API_TOKEN`（类型选 Secret），其余变量按上表可选配置。

`npm run workers:deploy` 的步骤：生成 `apps/api/wrangler.pages.jsonc`（注入 `APP_ENV` 与 `ALLOWED_ORIGINS`，保留 `assets` 配置）→ D1 远程迁移 → 35 题与 6 张方法卡片幂等 seed →（可选）上传 Turnstile Secret → `wrangler deploy`（同时上传 `apps/web/dist` 静态资源与 Worker 代码）→ 输出站点地址 `https://math-bank.<subdomain>.workers.dev`。

保存后点 **Retry deployment**，构建日志最后会打印 `部署完成，站点地址：https://...`。该地址前端页面与 `/api/*` 由同一个 Worker 提供；可先在本地运行 `npm run pages:deploy -- --dry-run` 校验配置生成。

## 备选：GitHub Actions 手动部署

`deploy.yml` 已改为仅 `workflow_dispatch` 手动触发（避免与 Workers Builds 重复部署）。使用前在仓库 **Settings → Secrets and variables → Actions** 配置：

**Secrets**：`CLOUDFLARE_API_TOKEN`、`TURNSTILE_SECRET_KEY`（可选）；`CLOUDFLARE_D1_DATABASE_ID`、`CLOUDFLARE_KV_NAMESPACE_ID` 可选覆盖（已预置）。
**Variables**：`VITE_TURNSTILE_SITE_KEY`（可选）、`API_WORKER_NAME`（默认 `math-bank`）、`WORKER_URL`（仅当无法从部署日志解析 URL 时作为回退）。

工作流依次执行：质量门禁 → 生成 `wrangler.ci.jsonc` → D1 远程迁移与幂等 seed → 上传 Turnstile Secret（如配置）→ `wrangler deploy`（静态资源 + API）→ 线上验收。

`ci.yml` 在 PR 与 main push 时执行 lint / typecheck / test / build 与 Worker `dry-run`（含静态资源打包）校验。

## 线上验收

```bash
npm run verify:prod -- https://math-bank.<subdomain>.workers.dev
```

检查首页与 PWA 图标、`_headers` 安全响应头（CSP / HSTS / nosniff）、`/api/health` 环境标识（`prod` 或 `staging`，可用 `EXPECT_ENV=prod` 强制）、D1 就绪与 6 个知识点、题库分页与 KaTeX 题干、同源认证 Cookie 与 `no-store`。部署脚本另有 4 项单测（`npm run test:scripts`）。

## 已知限制

- 本机 Windows 环境的 workerd 因系统 VC++ 运行库问题无法启动，本地验证通过 Node 内置 SQLite 适配层执行相同迁移与 seed，并覆盖全部 API 路由与静态资源回退逻辑；云端 Workers 环境不受此影响。
- 速率限制使用 Worker 实例内内存桶，多实例生产环境下建议改用 Cloudflare Rate Limiting binding 或 KV。
- CSP 中 `script-src 'unsafe-inline'` 用于首屏主题防闪烁内联脚本与 Turnstile 加载；禁用 `unsafe-eval`、`object-src` 与跨域 iframe。

## 题目版权

题目均为原创或公有领域内容，并注明知识点来源，不搬运付费题库。
