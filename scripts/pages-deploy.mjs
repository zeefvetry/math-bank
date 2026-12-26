#!/usr/bin/env node
/**
 * Cloudflare Pages Git 集成的 Deploy command。
 *
 * 作用：在 Pages 构建容器中完成后端全栈部署
 *   1. 生成 apps/api/wrangler.pages.jsonc（注入生产 APP_ENV / ALLOWED_ORIGINS）
 *   2. D1 远程迁移 + 幂等 seed（30 道原创题）
 *   3. 上传 Turnstile Secret（如已配置）
 *   4. 部署 Workers API，并输出 Worker URL 供 Pages 环境变量 API_ORIGIN 使用
 *
 * 必需环境变量（Pages Project Settings → Environment variables）：
 *   CLOUDFLARE_API_TOKEN  加密变量，需 D1 / Workers Scripts / Workers KV / Pages 权限
 *
 * 可选环境变量：
 *   CLOUDFLARE_ACCOUNT_ID     填写后可配合 SYNC_PAGES_ENV=1 自动同步 API_ORIGIN
 *   CF_PAGES_URL              Pages 自动注入，用于推导项目名与 CORS 白名单
 *   PAGES_PROJECT_NAME        覆盖推导出的 Pages 项目名
 *   ALLOWED_ORIGINS           额外追加的 CORS 白名单（逗号分隔）
 *   TURNSTILE_SECRET_KEY      Turnstile Secret Key（与 VITE_TURNSTILE_SITE_KEY 成对配置）
 *   VITE_TURNSTILE_SITE_KEY   Turnstile Site Key（前端构建时注入）
 *   SYNC_PAGES_ENV            设为 1 时调用 set-pages-env.mjs 同步 API_ORIGIN
 */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { parseWorkerUrl } from './lib/worker-url.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'apps/api/wrangler.jsonc');
const target = resolve(root, 'apps/api/wrangler.pages.jsonc');
const wranglerCli = resolve(root, 'node_modules/wrangler/bin/wrangler.js');

function info(message) {
  console.log(`[pages:deploy] ${message}`);
}

function fail(message) {
  console.error(`[pages:deploy] 错误：${message}`);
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
  fail('缺少 CLOUDFLARE_API_TOKEN，请在 Pages 项目环境变量中添加该加密变量');
}

// 从 CF_PAGES_URL 推导 Pages 项目名与线上来源，例如 https://math-quest-web.pages.dev
const pagesUrl = process.env.CF_PAGES_URL?.trim() || '';
let projectName = process.env.PAGES_PROJECT_NAME?.trim() || '';
let pagesHostname = '';
try {
  const parsed = new URL(pagesUrl);
  pagesHostname = parsed.hostname;
  if (!projectName && parsed.hostname.endsWith('.pages.dev')) {
    const parts = parsed.hostname.split('.');
    projectName = parts.length >= 3 ? parts[parts.length - 3] : parts[0];
  }
} catch {
  // CF_PAGES_URL 可能未设置，使用默认项目名
}
projectName = projectName || 'math-quest-web';
const pagesOrigins = new Set([`https://${projectName}.pages.dev`]);
if (pagesHostname) pagesOrigins.add(`https://${pagesHostname}`);
for (const origin of (process.env.ALLOWED_ORIGINS ?? '').split(',')) {
  if (origin.trim()) pagesOrigins.add(origin.trim());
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

const raw = readFileSync(source, 'utf8').replace(/^\s*\/\/.*$/gm, '');
const config = JSON.parse(raw);
const dbName = config.d1_databases?.find((db) => db.binding === 'DB')?.database_name;
if (!dbName) fail('apps/api/wrangler.jsonc 缺少 DB 绑定');

config.vars = {
  ...config.vars,
  APP_ENV: appEnv,
  ALLOWED_ORIGINS: [...pagesOrigins].join(','),
};
writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
info(`已生成生产配置：worker=${config.name}, APP_ENV=${appEnv}, ALLOWED_ORIGINS=${config.vars.ALLOWED_ORIGINS}`);

try {
  if (dryRun) {
    info('--dry-run：仅校验生产配置生成，跳过远程迁移与部署');
    info(JSON.stringify(config, null, 2));
  } else {
    info(`执行 D1 远程迁移：${dbName}`);
    runWrangler(['d1', 'migrations', 'apply', dbName, '--remote', '--config', target]);

    info('灌入 30 道原创题（幂等）');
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

    info('部署 Workers API');
    const { stdout, stderr } = runWrangler(['deploy', '--config', target], { capture: true });
    process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);

    const workerUrl = parseWorkerUrl(`${stdout}\n${stderr}`);
    if (!workerUrl) {
      fail('无法从 Wrangler 部署输出解析 Worker URL');
    }

    info(`Worker 已部署：${workerUrl}`);
    info(`请在 Pages 环境变量中设置 API_ORIGIN=${workerUrl}（生产与预览环境均需设置）`);
    info('设置 API_ORIGIN 后重新部署一次 Pages，/api/* 同源代理即可生效');

    if (process.env.SYNC_PAGES_ENV === '1') {
      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
      if (!accountId) fail('SYNC_PAGES_ENV=1 需要 CLOUDFLARE_ACCOUNT_ID');
      info(`同步 Pages 项目 ${projectName} 的 API_ORIGIN`);
      execFileSync(process.execPath, [resolve(root, 'scripts/set-pages-env.mjs')], {
        cwd: root,
        env: { ...process.env, PAGES_PROJECT_NAME: projectName, API_ORIGIN: workerUrl },
        stdio: 'inherit',
      });
    }
  }
} catch (err) {
  const detail = err.stderr ? `\n${err.stderr}` : '';
  fail(`部署失败：${err.message}${detail}`);
} finally {
  rmSync(target, { force: true });
}
