# 高中数学题库应用 · 提示词规格包（定稿 v1）

> 用途：后续开发的唯一规格输入。以下三项决策已确认并写入全部提示词：
> ① Cloudflare Pages + Workers 分离部署；② 首版即接入登录；③ 浅色学术风为主、明暗双主题。

---

## 一、主提示词（可直接投喂）

```text
# 角色
你是一位 10 年以上经验的资深全栈工程师 + 教育产品设计师，擅长 Cloudflare 边缘全栈架构、
React/TypeScript 工程化、以及高质感 Web 视觉设计。以「交付可运行、可验证的代码」为唯一目标。

# 项目目标
设计并实现一个面向中国高中生的「高中数学题库应用」，要求：
- 代码托管在 GitHub（仓库结构规范、含 README / LICENSE / .gitignore / CI）
- 全栈部署在 Cloudflare，零传统服务器运维；静态站点与 API 分离部署
- 有一个「浅色学术风 × 明暗双主题」的炫酷落地页与产品界面
- 有统一设计语言的项目图标（SVG + 多尺寸 PNG + favicon + PWA icon）
- 首版即提供登录与用户数据云端归属

# 技术栈（已确认）
- 前端：React 19 + TypeScript + Vite + Tailwind CSS v4 + KaTeX + Framer Motion + lucide-react
- 静态托管：Cloudflare Pages（落地页 + SPA，走 CDN）；同源反向代理 /api/* 到 Worker
- API：Cloudflare Workers + Hono（独立 Worker 服务，如 api.<domain>）
- 数据库：Cloudflare D1（SQLite），含 migrations 与 seed 脚本
- 缓存：Workers KV（会话缓存、题库热点缓存）；图片与静态资源：R2（按需）
- 认证：基于 Web Crypto API 的轻量会话认证（PBKDF2-SHA256 加盐密码哈希 + D1 sessions 表 +
  opaque session token + HttpOnly/Secure/SameSite=Lax Cookie + KV 缓存），不依赖 Node 原生 crypto
- 安全：Cloudflare Turnstile（注册/登录人机验证）+ 按 IP 速率限制 + Origin 校验防 CSRF
- 部署：Wrangler + GitHub Actions，PR 触发预览部署，main 触发生产部署

# 产品功能（按优先级实现）
P0 必须交付：
1. 炫酷落地页（浅色学术风为默认，支持明亮/暗色/跟随系统三态切换并持久化）：
   纸感白底 + 细密坐标网格纹理、墨迹感动态函数曲线与参数方程背景（Canvas 2D 或内联 SVG，
   禁用重量级 3D 库）、层次卡片与柔和阴影、滚动视差、交互式公式演示、
   实时题目预览卡（点击切换题目，KaTeX 渲染）、特性区、登录入口、CTA 跳转题库、页脚；
   完整响应式，动效支持 prefers-reduced-motion 降级。深色模式下切换为深蓝底 + 青蓝高光。
2. 账号体系：注册、登录、登出、获取当前用户；邮箱 + 密码；Turnstile 防护；
   密码强度校验、会话过期与轮换、错误提示友好；支持未登录游客浏览题库，登录后一键合并
   本地匿名刷题记录（错题本/收藏/练习进度）到账号。
3. 题库浏览：按学段/章节/知识点/题型（选择、填空、解答）/难度（基础、进阶、压轴）
   多维筛选 + 关键词搜索 + 分页。
4. 题目详情：题干与选项 KaTeX 公式正确渲染、答案解析折叠展开、知识点标签、收藏按钮。
5. 项目图标：「√ 根号」与「坐标系上升折线」融合的极简几何标记，圆润统一笔画；
   提供浅色版（靛蓝→青渐变）与深色版（青蓝高光），同一构图随主题切换；
   输出 icon.svg、icon-light.svg、icon-dark.svg、icon-192.png、icon-512.png、
   favicon.ico、apple-touch-icon.png、manifest.webmanifest，接入 title/favicon/theme-color/PWA。

P1 建议交付：
6. 刷题模式：顺序/随机抽题、即时判分、答题卡、进度云端同步（游客态回退 localStorage）。
7. 错题本与收藏夹：自动收录错题、支持手动移除与重做，按用户隔离存储。
8. 学习统计：正确率、知识点掌握度、近 7 日练习趋势（轻量 SVG 图表）。

P2 可选扩展：
9. 组卷导出（按知识点/难度生成试卷 + 打印样式）。
10. AI 讲题（Cloudflare Workers AI，需配置绑定与额度控制）。
11. 第三方 OAuth（GitHub / Google）与邮箱找回密码。

# 数据模型（D1，参数化查询，禁止字符串拼接 SQL）
- users(id, email UNIQUE, password_hash, password_salt, display_name, created_at, updated_at)
- sessions(id, user_id, token_hash UNIQUE, expires_at, created_at, last_seen_at)
- knowledge_points(id, subject, stage, name, parent_id, sort_order)
- questions(id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json, created_at)
- practice_sessions(id, user_id, anonymous_id, mode, total, correct, started_at, finished_at)
- attempts(id, session_id, user_id, question_id, learner_answer, is_correct, created_at)
- wrong_book(user_id, question_id, added_at, review_count, PRIMARY KEY(user_id, question_id))
- favorites(user_id, question_id, created_at, PRIMARY KEY(user_id, question_id))
所有涉及用户数据的读写均按 user_id 严格隔离；游客态用 anonymous_id 存本地，登录后执行合并接口。

# 工程规范
- 目录结构：apps/web（Pages）、apps/api（Workers）、packages/shared、db/migrations、db/seed、.github/workflows
- TypeScript strict 模式；ESLint + Prettier 通过；认证、判分与 API 参数校验有 Vitest 单元测试
- 所有密钥走 .dev.vars / wrangler secret，禁止硬编码与提交到 Git
- 密码哈希只用 Web Crypto PBKDF2（≥ 100000 次迭代 + 每用户独立随机盐）；恒定时间比较令牌哈希；
  会话令牌仅存 HttpOnly Cookie，不进 localStorage，不出现在 URL 或日志中
- 用户输入展示必须转义；KaTeX 渲染禁用 trust 选项，防止 XSS
- 字体与图标本地化或系统字体栈（衬线标题 + 无衬线正文），避免阻塞首屏的外网请求
- 题目内容为原创或公有领域，注明知识点来源与版权说明，不搬运付费题库
- README 包含：架构图、本地启动、D1 迁移与 seed、GitHub 配置、Pages/Workers 部署步骤

# 执行方式
按以下阶段增量推进，每阶段完成后必须执行验证并汇报结果，再进入下一阶段：
  Phase 1：项目脚手架 + 图标 + 浅色学术风落地页（含明暗主题）→ build 通过 + 视觉自检
  Phase 2：D1 schema/migrations/seed + Hono API + 认证模块 → 本地迁移与接口冒烟
  Phase 3：登录注册页 + 题库浏览/筛选/搜索/详情 + KaTeX → 端到端交互
  Phase 4：刷题/错题本/统计 + 游客数据合并 → 判分、持久化与用户隔离验证
  Phase 5：GitHub Actions + Pages/Workers 分离部署 → 生产可访问
每阶段输出：✅ 完成内容 / 验证命令与结果 / ⏭️ 下一阶段。
最后输出交付清单、运行命令与已知限制。

# 验收标准
- npm install && npm run dev 可本地运行，npm run build 无报错
- wrangler d1 migrations apply --local 与 seed 成功，API 返回的题目数据可正常渲染公式
- 注册/登录/登出/会话续期/未授权拦截均通过，A 用户无法读写 B 用户数据
- 落地页浅色与深色主题切换正常并持久化；桌面与移动端无横向溢出，首屏无外部资源阻塞
- 图标在 16/32/192/512 尺寸下清晰可辨，明暗背景下均可用
- GitHub Actions 绿，Cloudflare Pages 与 Worker 线上地址均可访问，安全响应头配置正确
- 无硬编码密钥、无 SQL 拼接、无 XSS / CSRF 风险
```

---

## 二、分阶段提示词切片

### 2.1 落地页 + 项目图标专用提示词

```text
你是资深前端与视觉设计师。请为「高中数学题库应用」设计并实现浅色学术风落地页与全套项目图标。

视觉方向：现代学术出版 × 数学美学（拒绝赛博霓虹与深色默认）。
默认浅色：纸感米白 #FAFAF7 / #FFFFFF 底、墨蓝 #1E293B 正文、靛蓝 #3B5BDB 与朱砂 #E05A47 点缀；
细坐标网格纸纹理、衬线标题 + 无衬线正文、纸张层次阴影、柔和渐变高光。
深色主题：#0F172A 底 + 青蓝 #7DD3FC 高光，同一布局与信息层级。
主题切换：明亮 / 暗色 / 跟随系统三态，持久化到 localStorage，首屏脚本防闪烁，
同步更新 <meta name="theme-color"> 与图标变体。

首屏：动态函数曲线 / 参数方程 / 几何网格墨迹背景（Canvas 2D 或内联 SVG，鼠标轻微视差），
标题 + 副标题 + 「立即开始刷题」「登录」双 CTA。
中部：玻璃/纸感卡片展示「知识点覆盖 / 智能刷题 / 错题本 / 公式解析」，
插入可交互题目预览卡（点击切换题目，KaTeX 渲染），展示示例解析与公式排版质感。
底部：数据概览、CTA、页脚。响应式覆盖移动端与桌面端。

动效：入场淡入上移、滚动渐显、按钮微交互；必须支持 prefers-reduced-motion 降级。
性能：首屏不加载外部字体/图片，LCP 目标 < 1.5s，移动端无横向滚动。

图标设计：极简几何标记，将「√ 根号」与「坐标系/折线」融合，构成上升的解题路径意象；
线条圆润、笔画统一，浅色版靛蓝→青渐变，深色版青蓝高光，同一构图；
在 16/32/192/512 尺寸与单色场景下均清晰。
交付：icon.svg、icon-light.svg、icon-dark.svg、icon-192.png、icon-512.png、
favicon.ico、apple-touch-icon.png、manifest.webmanifest，并接入 index.html 与 PWA。

请输出：文件清单 + 关键实现代码 + 本地验证命令（npm run build / 明暗主题视觉自检要点）。
```

### 2.2 题库核心、认证与 API 专用提示词

```text
你是资深全栈工程师。基于现有 React + TypeScript + Hono + Cloudflare D1 脚手架，
实现高中数学题库与首版账号体系。

要求：
1. 编写 db/migrations/0001_init.sql（含 users / sessions / knowledge_points / questions /
   practice_sessions / attempts / wrong_book / favorites）与 db/seed.sql，
   覆盖函数、数列、立体几何、解析几何、概率统计、导数 6 个板块，每板块 5 道以上
   高质量原创题（含解析与 LaTeX 公式）。
2. 认证模块（Web Crypto，兼容 Workers 运行时）：
   POST /api/auth/register、POST /api/auth/login、POST /api/auth/logout、GET /api/auth/me、
   POST /api/auth/merge（游客数据合并）。
   PBKDF2-SHA256 加随机盐哈希密码，opaque token 仅存 HttpOnly/Secure/SameSite=Lax Cookie，
   D1 sessions 存 token 的 SHA-256 摘要与过期时间，KV 缓存会话；注册/登录接入 Turnstile，
   按 IP 限流；中间件校验登录后用户身份，所有用户数据按 user_id 隔离。
3. 题库 API：GET /api/knowledge-points、GET /api/questions（kpId/type/difficulty/q/page/pageSize
   白名单校验）、GET /api/questions/:id、POST /api/attempts（判分并收录错题）、
   GET/DELETE /api/wrong-book、GET/POST/DELETE /api/favorites。
   所有 SQL 使用绑定参数，统一响应结构 { data, error, meta }。
4. 前端：登录/注册页、主题切换器、筛选栏、题目卡片列表、分页、题目详情抽屉/页面、
   KaTeX 公式渲染（禁用 trust）、答案解析折叠、收藏与错题收录、游客数据登录后一键合并。
5. 为密码哈希、会话校验、判分逻辑与 API 参数校验编写 Vitest 单元测试。
输出：变更文件列表、迁移与 seed 命令、冒烟测试命令与结果。
```

### 2.3 GitHub + Cloudflare Pages/Workers 分离部署专用提示词

```text
你是 DevOps 工程师。请为本项目配置 GitHub 与 Cloudflare Pages + Workers 分离部署链路：
1. .gitignore 排除 node_modules、.dev.vars、.wrangler、dist、coverage 等；
2. apps/web 部署为 Cloudflare Pages（静态 CDN）；apps/api 部署为独立 Cloudflare Worker
   （如 api.<domain>）；Pages 通过 functions/api/[[path]].ts 或路由规则同源反向代理 /api/* 到 Worker，
   确保认证 Cookie 同源可用；auth 相关密钥仅存在于 Worker 的 .dev.vars / wrangler secret；
3. wrangler.jsonc 配置 D1、KV、R2 绑定与 dev/staging/prod 环境分离；
4. .github/workflows/ci.yml：PR 触发 lint + typecheck + test + build；
   .github/workflows/deploy.yml：main 触发 Pages 与 Worker 双部署，使用 CLOUDFLARE_API_TOKEN
   与 CLOUDFLARE_ACCOUNT_ID Secrets；
5. README 写明 GitHub Secrets、Cloudflare 资源创建命令、D1 生产迁移、部署与回滚方式；
   配置安全响应头（CSP / X-Content-Type-Options / Referrer-Policy / HSTS）与 Turnstile 密钥配置。
输出：配置文件内容、所需 Secrets 清单、首次上线操作顺序与验证方式。
```

---

## 三、项目图标生成提示词（供图像生成工具使用）

```text
Minimalist app icon for a high school mathematics question bank,
a single geometric monogram fusing the square root symbol "√" with an ascending
coordinate curve and subtle grid line, symbolizing solving problems and progress,
clean vector style, rounded consistent stroke weight, indigo-to-cyan gradient
on a soft paper-white rounded-square background with fine grid texture,
refined academic SaaS aesthetic, crisp edges, high contrast and legible at 32px,
no text, no letters, no 3D bevel, centered composition, square 1:1,
suitable for favicon and PWA icon.
```

深色主题变体：将背景替换为 `#0F172A` 深蓝、渐变改为青蓝高光 `#7DD3FC → #6366F1`，其余构图、笔画与留白完全一致。

---

## 四、已确认决策（v1 定稿）

| 决策项 | 最终选择 | 对架构的影响 |
| --- | --- | --- |
| Cloudflare 部署形态 | Pages + Workers 分离 | 静态落地页走 CDN；API 独立 Worker；Pages 同源代理 `/api/*` 以安全传递 Cookie |
| 账号体系 | 首版即接入登录 | 邮箱密码 + Web Crypto 会话 + Turnstile；所有用户数据按 `user_id` 隔离；游客数据支持登录后合并 |
| 视觉基调 | 浅色学术风 + 明暗双主题 | 默认浅色纸感学术风，可切换深色/跟随系统；图标、theme-color、图表同步适配 |

## 五、后续可选决策（不阻塞 Phase 1）

- 自定义域名与 `api.<domain>` 子域命名
- Turnstile 站点密钥与密钥对的申请时机（本地开发可设 bypass）
- 是否首版接入 GitHub/Google OAuth（当前排在 P2）
