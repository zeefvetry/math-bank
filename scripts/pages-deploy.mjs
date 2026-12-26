#!/usr/bin/env node
/**
 * Cloudflare Workers Builds（Git 集成）的 Deploy command。
 *
 * 单 Worker 全栈部署：同一个 Worker 同时托管
 *   - 静态站点：apps/web/dist（Workers Static Assets，run_worker_first 仅拦截 /api/*）
 *   - 后端 API：/api/*（Hono + D1 + KV + R2 媒体桶 + Workers AI）
 *
 * 步骤：
 *   1. 生成 apps/api/wrangler.pages.jsonc（注入 APP_ENV / ALLOWED_ORIGINS，保留 assets、R2、AI 绑定）
 *   2. D1 远程迁移 + 幂等 seed（35 题 + 6 张方法卡片）
 *   3. 上传 Turnstile Secret（如已配置）与管理员激活码 ADMIN_SETUP_KEY
 *   4. 部署 Worker（含静态资源），输出站点地址
 *
 * 前置资源（均已写入 apps/api/wrangler.jsonc，需在 Cloudflare 账号中提前创建）：
 *   - D1 数据库 math-quest-db、KV 命名空间 SESSIONS
 *   - R2 存储桶 math-quest-media（MEDIA 绑定，存放题目配图）
 *   - Workers AI（AI 绑定，免费额度内用于图片转 LaTeX）
 *
 * 必需环境变量（Worker 项目 Settings → Variables and Secrets，类型选 Secret）：
 *   CLOUDFLARE_API_TOKEN   需 D1:Edit、Workers Scripts:Edit、Workers KV Storage:Edit 权限
 *
 * 可选环境变量：
 *   ALLOWED_ORIGINS          额外 CORS 白名单（逗号分隔；同源部署通常留空）
 *   TURNSTILE_SECRET_KEY     Turnstile Secret Key（与 VITE_TURNSTILE_SITE_KEY 成对配置后启用 APP_ENV=prod）
 *   VITE_TURNSTILE_SITE_KEY  Turnstile Site Key（构建前端时注入）
 *   ADMIN_SETUP_KEY          自定义管理员激活码（可选；不填则每次部署自动生成并打印在构建日志）
 *   OCR_MODEL                图片转 LaTeX 使用的 Workers AI 模型（可选；默认 @cf/qwen/qwen3.8-27b）
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { parseWorkerUrl } from './lib/worker-url.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'apps/api/wrangler.jsonc');
const target = resolve(root, 'apps/api/wrangler.pages.jsonc');
const wranglerCli = resolve(root, 'node_modules/wrangler/bin/wrangler.js');
const webDist = resolve(root, 'apps/web/dist');

function info(message) {
  console.log(`[deploy] ${message}`);
}

function fail(message) {
  console.error(`[deploy] 错误：${message}`);
  process.exit(1);
}

function runWrangler(args, options = {}) {
  const capture = Boolean(options.capture);
  const result = spawnSync(process.execPath, [wranglerCli, ...args], {
    cwd: root,
    env: process.env,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const error = new Error(`wrangler ${args.join(' ')} 失败（退出码 ${result.status}）`);
    error.stderr = result.stderr || '';
    throw error;
  }
  return { stdout: result.stdout || '', stderr: result.stderr || '' };
}

const dryRun = process.argv.includes('--dry-run');
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
if (!dryRun && !token) {
  fail('缺少 CLOUDFLARE_API_TOKEN，请在 Worker 项目的 Variables and Secrets 中添加该加密变量');
}
if (!dryRun && !existsSync(resolve(webDist, 'index.html'))) {
  fail('未找到 apps/web/dist/index.html，请确认 Build command 为 npm run build');
}

const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
const turnstileSite = process.env.VITE_TURNSTILE_SITE_KEY?.trim();
const turnstileReady = Boolean(turnstileSecret && turnstileSite);
const appEnv = turnstileReady ? 'prod' : 'staging';
if (turnstileSecret && !turnstileSite) {
  info('警告：已配置 TURNSTILE_SECRET_KEY 但缺少 VITE_TURNSTILE_SITE_KEY，已降级为 staging 以免登录不可用');
} else if (!turnstileReady) {
  info('未配置完整的 Turnstile 密钥对，APP_ENV 使用 staging；补齐两项密钥后自动切换为 prod');
}

const ocrModel = process.env.OCR_MODEL?.trim();
const customSetupKey = process.env.ADMIN_SETUP_KEY?.trim();
const setupKey = customSetupKey || randomBytes(16).toString('hex');
const raw = readFileSync(source, 'utf8').replace(/^\s*\/\/.*$/gm, '');
const config = JSON.parse(raw);
const dbName = config.d1_databases?.find((db) => db.binding === 'DB')?.database_name;
if (!dbName) fail('apps/api/wrangler.jsonc 缺少 DB 绑定');

config.vars = {
  ...config.vars,
  APP_ENV: appEnv,
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(','),
  ...(ocrModel ? { OCR_MODEL: ocrModel } : {}),
};
writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
const mediaBucket = config.r2_buckets?.find((bucket) => bucket.binding === 'MEDIA')?.bucket_name;
info(
  `已生成生产配置：worker=${config.name}, APP_ENV=${appEnv}, assets=${config.assets?.directory ?? '(未配置)'}` +
    `, r2=${mediaBucket ?? '(未配置)'}, ai=${config.ai?.binding ?? '(未配置)'}`,
);

try {
  if (dryRun) {
    info('--dry-run：仅校验生产配置生成，跳过远程迁移与部署');
    info(JSON.stringify(config, null, 2));
  } else {
    info(`执行 D1 远程迁移：${dbName}`);
    runWrangler(['d1', 'migrations', 'apply', dbName, '--remote', '--config', target]);

    info('灌入题库与方法卡片（35 题 + 6 张卡片，幂等）');
    runWrangler(['d1', 'execute', dbName, '--remote', '--config', target, '--file=db/seed.sql']);

    if (turnstileReady) {
      info('上传 Turnstile Secret');
      execFileSync(process.execPath, [wranglerCli, 'secret', 'put', 'TURNSTILE_SECRET_KEY', '--config', target], {
        cwd: root,
        env: process.env,
        input: turnstileSecret,
        stdio: ['pipe', 'inherit', 'inherit'],
      });
    }

    info('写入管理员激活码 ADMIN_SETUP_KEY');
    try {
      execFileSync(process.execPath, [wranglerCli, 'secret', 'put', 'ADMIN_SETUP_KEY', '--config', target], {
        cwd: root,
        env: process.env,
        input: setupKey,
        stdio: ['pipe', 'inherit', 'inherit'],
      });
      if (customSetupKey) {
        info('已使用自定义管理员激活码（来自 ADMIN_SETUP_KEY 环境变量）');
      } else {
        info(`管理员激活码：${setupKey}`);
      }
      info('首次使用：注册/登录后打开站点 #/admin，输入上述激活码即可开通管理员（激活一次后长期有效）');
    } catch (err) {
      info(`警告：管理员激活码写入失败（${err.message}），管理后台暂时无法开通，可稍后重试部署`);
    }

    info('部署 Worker（含静态站点与 API）');
    const { stdout, stderr } = runWrangler(['deploy', '--config', target], { capture: true });
    process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);

    const workerUrl = parseWorkerUrl(`${stdout}\n${stderr}`);
    if (!workerUrl) {
      fail('无法从 Wrangler 部署输出解析 Worker URL');
    }

    info(`部署完成，站点地址：${workerUrl}`);
    info(`该地址同时提供前端页面与 /api/* 接口；健康检查：${workerUrl}/api/health`);
    info(`可用验收脚本检查：npx node scripts/verify-production.mjs ${workerUrl}（本地：npm run verify:prod -- ${workerUrl}）`);
  }
} catch (err) {
  const detail = err.stderr ? `\n${err.stderr}` : '';
  fail(`部署失败：${err.message}${detail}`);
} finally {
  rmSync(target, { force: true });
}
