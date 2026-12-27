# MathQuest · 高中数学题库应用

面向中国高中生的数学题库与智能刷题应用，基于 **Cloudflare Workers 单 Worker 全栈**（Workers Static Assets 托管前端 + Hono API）部署，代码托管于 GitHub。

## 当前进度

- [x] Phase 1：Monorepo 脚手架、全套项目图标、浅色学术风落地页（明暗双主题）
- [x] Phase 2：D1 数据模型、30 道原创题 seed、Web Crypto 认证与 Hono REST API
- [x] Phase 3：登录注册、游客数据合并、题库筛选/搜索/分页、KaTeX 题目详情与收藏
- [x] Phase 4：刷题模式（顺序/随机、即时判分、答题卡、进度保存）、错题本/收藏夹与学习统计
- [x] Phase 5：GitHub Actions CI/CD、Cloudflare 全栈部署与线上验收脚本
- [x] 题库扩展：35 题（新增指数对数比较大小 5 题）与 6 张“方法卡片”（指数对数放缩技巧，独立页面 `#/methods`）
- [x] 题库筛选增强：按来源一键筛选（`GET /api/questions/sources` 动态汇总已发布来源，支持 `?source=` 与深链 `#/bank?source=...`），关键词搜索覆盖来源字段
- [x] 2026 新高考 I 卷真题入库：导入 19 题（单选 8、多选 3、填空 3、解答 5，均为已发布），来源 `2026新高考全国I卷`、标签含 `2026高考真题`；包含第 15、18 题题图与第 19 题解析图（R2 `math-quest-media`），解析完整保留多解法（第 18、19 题全文）
- [x] 管理后台：题目/方法卡片编辑与发布（草稿/发布/下架）、注册用户信息与学习情况、管理员重置用户密码、用户自助修改密码（`#/admin`）
- [x] 访问控制：题库、方法卡片、刷题、错题本与学习统计仅限注册登录用户使用（服务端强制鉴权 + 前端统一登录引导），未登录仅可浏览落地页与登录/注册
- [x] 图片与公式录入：R2 题目配图上传（`math-quest-media`，登录可见）、MathLive 可视化公式面板与符号键盘、拍照/上传图片经 Workers AI 识别为 LaTeX（后台 `#/admin` 题目与方法卡片编辑器）
- [x] 批量导入：后台「批量导入」支持粘贴/上传 JSON 或 SQL（`INSERT INTO questions / methods / knowledge_points`），校验预览后批量生成草稿（`#/admin?tab=import`）

## 目录结构

```
apps/web          前端（React + Vite + Tailwind v4），构建产物 apps/web/dist 由 Worker 静态托管
apps/api          Worker 入口（Hono），feature-first 分层
  src/features/   auth / questions / methods / practice / library / admin / media
  src/lib/        crypto / cookie / response / question-mapper
  test/           node:sqlite D1 测试适配层
  wrangler.jsonc  Worker 配置：assets（../web/dist）+ D1 + KV + R2（MEDIA）+ Workers AI（AI）
packages/shared   前后端共享类型与判分逻辑
db/migrations     D1 迁移脚本（0001–0004，含内容发布状态与用户角色）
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
                                              ├─ R2  math-quest-media（题目/方法配图，仅登录可读）
                                              ├─ Workers AI（图片转 LaTeX，无需额外密钥）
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
| GET | `/api/knowledge-points` | 知识点列表（需登录） |
| GET | `/api/questions` | 支持 `kpId/source/type/difficulty/q/page/pageSize`（需登录；`q` 同时匹配题干、答案、解析、标签与来源） |
| GET | `/api/questions/sources` | 已发布题目的来源列表（用于题库「来源」一键筛选，需登录） |
| GET | `/api/questions/:id` | 题目详情（需登录） |
| GET | `/api/methods` | 方法卡片列表（结构化的解题方法/放缩技巧，需登录） |
| GET | `/api/media/*` | 读取 R2 中的题目/方法配图（需登录，仅允许 `questions/<uuid>.<ext>`） |
| POST | `/api/auth/register`、`/api/auth/login`、`/api/auth/logout` | 注册、登录、登出 |
| GET | `/api/auth/me` | 当前用户 |
| POST | `/api/auth/merge` | 游客错题与收藏合并 |
| POST | `/api/auth/password` | 登录用户修改自己的密码（需校验当前密码） |
| POST | `/api/attempts` | 提交作答并判分（解答题支持 `selfGrade` 自评）、自动维护错题本 |
| GET | `/api/stats` | 正确率、7 日趋势与知识点掌握度 |
| GET/POST/DELETE | `/api/wrong-book`、`/api/favorites` | 错题本与收藏 |
| POST | `/api/admin/setup` | 登录用户凭管理员激活码激活管理员身份 |
| GET | `/api/admin/overview` | 管理概览（用户、题目/方法发布状态、作答、错题、收藏统计） |
| POST | `/api/admin/uploads` | 上传题目/方法配图到 R2（multipart 字段 `file`；PNG/JPG/WebP/GIF，≤5MB，按文件头校验真实格式） |
| POST | `/api/admin/ocr` | 图片转 LaTeX（multipart 字段 `image` 或 `file`；Workers AI 视觉模型识别后清理为纯 LaTeX 源码） |
| POST | `/api/admin/import` | 批量导入 JSON / SQL 生成草稿（`{ content, format?: 'auto'\|'json'\|'sql', dryRun?: boolean }`；`dryRun: true` 仅校验预览；上限 200 题 / 50 方法卡片 / 50 知识点、2 MB） |
| GET/POST/PUT/DELETE | `/api/admin/questions`、`/api/admin/questions/:id` | 题目管理（查询 `q/status/kpId/type/difficulty/page/pageSize`，创建/编辑/删除） |
| PATCH | `/api/admin/questions/:id/status` | 题目发布 / 下架（转草稿） |
| GET/POST/PUT/DELETE | `/api/admin/methods`、`/api/admin/methods/:id` | 方法卡片管理（创建/编辑/删除） |
| PATCH | `/api/admin/methods/:id/status` | 方法卡片发布 / 下架 |
| GET | `/api/admin/users` | 注册用户列表（搜索、角色筛选、学习情况聚合，不返回密码字段） |
| PATCH | `/api/admin/users/:id/role` | 调整用户角色（user / admin） |
| POST | `/api/admin/users/:id/reset-password` | 管理员重置用户密码（该用户全部会话失效） |

除健康检查（`/api/health`、`/api/ready`）与登录/注册/登出等认证接口外，所有业务接口（知识点、题库、方法卡片、刷题、错题本、学习统计、媒体图片、管理后台）均需登录，未登录返回 401 `UNAUTHORIZED`；服务端按 `user_id` 严格隔离；`/api/admin/*` 除 `/setup` 外均需管理员角色（普通用户返回 403 `FORBIDDEN`，未登录返回 401）。媒体对象仅允许管理端生成的 `questions/<uuid>.<ext>` 键；未绑定 R2（MEDIA）或 Workers AI（AI）时分别返回 503 `SERVICE_UNAVAILABLE`；识别上游异常返回 502 `UPSTREAM_ERROR`。认证采用 Web Crypto PBKDF2 加盐哈希、D1 sessions 与 HttpOnly Cookie，`APP_ENV=prod` 时强制 Turnstile 验证。题库/方法卡片接口仅返回 `status = 'published'` 的内容；草稿仅管理接口可见；下架（转草稿）保留用户已有作答/错题/收藏记录；已有作答记录的题目禁止硬删除（409）。更新题目/方法卡片时被移除或替换的配图、以及删除题目/方法卡片时携带的配图，会在数据库确认已不被任何题目或方法卡片引用后自动从 R2 删除（多内容共用同一图片时保留；删除接口返回 `mediaDeleted` 数量；未绑定 R2 或删除失败只记录日志，不影响内容保存与删除）。前端对 `#/bank`、`#/methods`、`#/questions/:id`、`#/practice`、`#/library`、`#/stats` 统一包裹登录校验，未登录显示登录/注册引导，登录状态失效时自动回到引导页。批量导入接口只解析白名单 `INSERT INTO questions / methods / knowledge_points ... VALUES` 字面量（不执行原始 SQL，拒绝 UPDATE/DELETE/DROP 等语句），复用现有 Zod 校验与参数绑定写入；所有导入内容强制 `status = 'draft'`，已存在 ID 跳过且不覆盖已有内容；条目级错误逐条返回，不影响同批其他有效条目导入。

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
| `ADMIN_SETUP_KEY` | Secret（部署脚本自动生成） | 管理员激活码：登录后访问 `#/admin` 输入即可激活管理员身份；未配置时部署脚本每次部署随机生成 16 字节十六进制并写入 Worker Secret、打印在构建日志；可用环境变量显式指定；本地 dev 默认 `mathquest-dev-admin` |
| `OCR_MODEL` | 可选 | 图片转 LaTeX 使用的 Workers AI 模型，默认 `@cf/qwen/qwen3.8-27b`（需支持 `image_url` 视觉输入）；可在 Worker 环境变量或部署环境变量中覆盖 |

D1（`math-quest-db`）、KV（`math-quest-sessions`）与 R2（`math-quest-media`）的资源 ID/名称已预置在 `apps/api/wrangler.jsonc`，无需重复填写：

- **R2**：需在 Cloudflare 控制台 → R2 提前创建名为 `math-quest-media` 的存储桶（Worker 通过 `MEDIA` 绑定读写；不创建时部署可能失败，上传接口返回 503）。图片按对象键 `questions/<uuid>.<ext>` 存放，同一 Worker 仅登录用户可读取，不暴露公开桶域名。
- **Workers AI**：`apps/api/wrangler.jsonc` 已声明 `"ai": { "binding": "AI" }`，无需额外密钥；默认模型在 Workers AI 免费额度内按 Neurons 计费（以 Cloudflare 当期价格为准）。未启用/未绑定时其余功能不受影响，仅图片识别返回 503 并在后台提示。

## 生产部署（Cloudflare Workers Builds Git 集成）

在 Cloudflare Dashboard → **Workers & Pages → 创建 → Workers → 连接 Git 仓库**，项目名 `math-bank`，构建配置：

| 设置项 | 值 |
| --- | --- |
| Root directory | `/`（留空） |
| Build command | `npm run build` |
| Deploy command | `npm run pages:deploy`（等价别名 `npm run workers:deploy`） |

> 不要使用自动探测出的 `npx wrangler deploy`：本仓库是 monorepo，根目录没有 Worker 配置，Wrangler 会报 `application detection logic has been run in the root of a workspace`。部署脚本通过 `--config apps/api/wrangler.pages.jsonc` 显式指向 `apps/api`。

在该 Worker 项目 → **Settings → Variables and Secrets** 添加 `CLOUDFLARE_API_TOKEN`（类型选 Secret），其余变量按上表可选配置。

`npm run workers:deploy` 的步骤：生成 `apps/api/wrangler.pages.jsonc`（注入 `APP_ENV`、`ALLOWED_ORIGINS` 与可选 `OCR_MODEL`，保留 `assets`、R2 与 AI 绑定）→ D1 远程迁移（自动应用 `0001`–`0004`）→ 35 题与 6 张方法卡片幂等 seed →（可选）上传 Turnstile Secret → 生成并上传 `ADMIN_SETUP_KEY`（日志打印“管理员激活码：…”，失败仅警告不阻断）→ `wrangler deploy`（同时上传 `apps/web/dist` 静态资源与 Worker 代码）→ 输出站点地址 `https://math-bank.<subdomain>.workers.dev`。

保存后点 **Retry deployment**，构建日志最后会打印 `部署完成，站点地址：https://...`。该地址前端页面与 `/api/*` 由同一个 Worker 提供；可先在本地运行 `npm run pages:deploy -- --dry-run` 校验配置生成。

## 备选：GitHub Actions 手动部署

`deploy.yml` 已改为仅 `workflow_dispatch` 手动触发（避免与 Workers Builds 重复部署）。使用前在仓库 **Settings → Secrets and variables → Actions** 配置：

**Secrets**：`CLOUDFLARE_API_TOKEN`、`TURNSTILE_SECRET_KEY`（可选）；`CLOUDFLARE_D1_DATABASE_ID`、`CLOUDFLARE_KV_NAMESPACE_ID` 可选覆盖（已预置）。
**Variables**：`VITE_TURNSTILE_SITE_KEY`（可选）、`API_WORKER_NAME`（默认 `math-bank`）、`WORKER_URL`（仅当无法从部署日志解析 URL 时作为回退）。

工作流依次执行：质量门禁 → 生成 `wrangler.ci.jsonc` → D1 远程迁移与幂等 seed → 上传 Turnstile Secret（如配置）→ `wrangler deploy`（静态资源 + API）→ 线上验收。

`ci.yml` 在 PR 与 main push 时执行 lint / typecheck / test / build 与 Worker `dry-run`（含静态资源打包）校验。

## 管理后台

入口：登录任意账号后打开 `#/admin`（管理员在导航栏也会看到「管理」入口；桌面端导航右侧的钥匙按钮与移动端菜单可随时修改密码）。

1. **首次激活管理员**：用需要成为管理员的账号登录 → 打开 `#/admin` → 在「激活管理员权限」表单输入管理员激活码（本地 dev 默认 `mathquest-dev-admin`；线上在 Cloudflare Workers 构建/部署日志中搜索「管理员激活码」，或在自己显式配置的 `ADMIN_SETUP_KEY` 环境变量中查看）→ 提交后立即成为管理员。激活码比较采用常量时间比较，已为管理员时重复激活幂等返回。
2. **标签页**：`#/admin?tab=overview|questions|import|methods|users|password`，可直接深链访问。
   - **概览**：注册用户数、管理员数、题目三态（总数/已发布/草稿）、方法卡片三态、累计作答、错题本条目、收藏记录，可点击跳转到对应标签；有草稿时显示提醒横条。
   - **批量导入（`#/admin?tab=import`）**：粘贴或上传 `.json` / `.sql` 文件（也可点「填入 JSON 示例 / SQL 示例」参考格式），先「校验预览」查看各类可导入/跳过/失败数量及逐条错误，再确认「导入为草稿」。JSON 支持题目数组或 `{ knowledgePoints, questions, methods }` 对象（字段与后台接口一致，同时兼容 D1 `snake_case` 字段；可选 `id` 未填时自动生成）；SQL 仅解析 `INSERT INTO questions / methods / knowledge_points ... VALUES ...`（支持单条多行值、`''` 转义与 NULL，LaTeX 字符串按 SQLite 规则保留单反斜杠）。所有内容强制保存为草稿，已存在 ID 跳过不覆盖，知识点需已存在或在同批中提供、方法卡片关联题目需已存在或在同批中导入；单次上限 200 道题、50 张方法卡片、50 个知识点与 2 MB 内容，不支持执行任意 SQL、不自动上传图片。导入成功后可直接跳转到「题目管理 / 方法卡片」逐条核对并发布。
   - **题目管理**：按关键词/状态/知识点/题型/难度筛选与分页；新建、编辑（左侧表单 + 右侧 KaTeX 实时预览，选择题可动态增删选项）；发布、下架、删除。新建默认草稿，发布后才在公开题库/刷题/错题本/收藏中可见；已有作答记录的题目不可硬删除（提示改为下架）。题干与解析文本框上方提供 LaTeX 快捷符号栏（分式、根号、上下标、不等式、三角函数、log/lim、$$ 块级公式等），支持 `$...$` 行内公式、`$$...$$` 独立公式、多行换行。
   - **公式面板（MathLive）**：题干、解析以及方法卡片的导语/步骤/小例子/易错提醒可点击工具栏「公式面板」或「图片识别」；方法卡片关键公式行右侧也有 ∑ / 📷 按钮。公式面板提供 MathLive 可视化编辑框与虚拟公式键盘（分式、根号、上下标、希腊字母、积分、矩阵等），实时 KaTeX 预览与 LaTeX 源码双向同步，并可选择「插入行内公式 $...$」或「插入独立公式 $$...$$」。MathLive 及其样式/字体按需懒加载（约 230KB gzip），仅管理员打开面板时下载，不访问外部 CDN。
   - **拍照 / 图片识别转 LaTeX**：公式面板的「拍照 / 图片识别」页支持选择图片、移动端调用相机、拖拽或粘贴剪贴板图片；前端自动压缩到最长边 1600px 后上传 `POST /api/admin/ocr`，由 Workers AI 视觉模型识别并清理为纯 LaTeX（自动去掉代码围栏、说明文字、`$` 定界符并还原误双重转义的常见命令），填入编辑器供核对后插入；可在 `OCR_MODEL` 覆盖模型。
   - **配图上传（R2）**：题干/解析等文本框工具栏「上传图片」、粘贴或拖入图片（PNG/JPG/WebP/GIF，≤5MB）会经 `POST /api/admin/uploads` 存入 R2 `math-quest-media`，并在光标处插入 `![图片说明](/api/media/questions/<uuid>.<ext>)`；右侧实时预览与前台题目详情/方法卡片/错题本/收藏通过同源 `GET /api/media/*` 读取（仅登录可见；后台还支持 CSP `blob:` 本地缩略图预览）。保存编辑时若移除了已插入的图片、或删除题目/方法卡片，服务端会检查该图片是否仍被其他题目/方法卡片引用，仅清理无人引用的 R2 对象（多题共用图片不会误删）；数据库写入/删除成功后才执行清理，清理失败不影响内容操作。
   - **方法卡片**：新建、编辑（标题、排序号、导语、核心步骤、关键公式、小例子、易错提醒、关联题目 ID，右侧实时预览）、发布、下架、删除；关键公式支持公式面板/图片识别直接填入 LaTeX 源码，导语、步骤、小例子与易错提醒同样带 LaTeX 快捷符号栏与公式面板。
   - **注册用户**：搜索邮箱/昵称/ID、按角色筛选、分页；显示角色徽章、注册时间、最近活跃、累计作答/正确率、错题数/收藏数；支持「设为管理员 / 取消管理员」与「重置密码」（新密码 8 位以上且同时含字母与数字；重置后该用户全部会话失效；禁止修改自己的角色与重置自己的密码）。
   - **修改密码**：用户自助修改自己的密码（校验当前密码，新密码不能与旧密码相同；修改后除当前设备外的其他会话失效）。

管理员接口统一返回中文字段级错误；`POST /api/admin/users/:id/reset-password` 不会返回或记录明文密码，密码哈希由 Web Crypto PBKDF2 生成。

## 线上验收

```bash
npm run verify:prod -- https://math-bank.<subdomain>.workers.dev
```

检查首页与 PWA 图标、`_headers` 安全响应头（CSP / HSTS / nosniff）、`/api/health` 环境标识（`prod` 或 `staging`，可用 `EXPECT_ENV=prod` 强制）、D1 就绪与 6 个知识点、未登录访问题库/知识点/方法卡片返回 401、同源认证 Cookie 与 `no-store`、管理接口鉴权（`/api/admin/overview`、`/api/admin/setup`、`/api/admin/import` 未登录 401）、媒体读取/上传/OCR 鉴权（`/api/media/*`、`/api/admin/uploads`、`/api/admin/ocr` 未登录 401，共 9 项）。部署脚本另有 4 项单测（`npm run test:scripts`），校验生产配置保留 R2 `MEDIA` 与 AI 绑定。

## 已知限制

- 本机 Windows 环境的 workerd 因系统 VC++ 运行库问题无法启动，本地验证通过 Node 内置 SQLite 适配层执行相同迁移与 seed，并覆盖全部 API 路由与静态资源回退逻辑；云端 Workers 环境不受此影响。本地预览的 R2 用文件系统模拟（`.data/media` + `.data/media-meta`），Workers AI 无本地绑定，图片识别在本地会返回 503 提示，需部署到 Cloudflare 后使用；本地预览仍可验证 R2 上传/读取、MathLive 面板与 OCR 界面错误提示。
- 速率限制使用 Worker 实例内内存桶，多实例生产环境下建议改用 Cloudflare Rate Limiting binding 或 KV。
- CSP 中 `script-src 'unsafe-inline'` 用于首屏主题防闪烁内联脚本与 Turnstile 加载；禁用 `unsafe-eval`、`object-src` 与跨域 iframe。

## 题目版权

题目均为原创或公有领域内容，并注明知识点来源，不搬运付费题库。
