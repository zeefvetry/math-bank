#!/usr/bin/env node
/** 部署脚本单元测试：校验 Worker URL 解析与单 Worker 生产配置生成。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { parseWorkerUrl } from './lib/worker-url.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const checks = [];

function check(name, fn) {
  fn();
  checks.push(name);
  console.log(`  PASS  ${name}`);
}

function dryRun(env) {
  return execFileSync(process.execPath, [resolve(root, 'scripts/pages-deploy.mjs'), '--dry-run'], {
    cwd: root,
    env: { ...process.env, TURNSTILE_SECRET_KEY: '', VITE_TURNSTILE_SITE_KEY: '', ALLOWED_ORIGINS: '', ...env },
    encoding: 'utf8',
  });
}

check('从 Wrangler 部署输出解析 workers.dev 地址', () => {
  assert.equal(
    parseWorkerUrl('Uploaded math-bank\nPublished math-bank\n  https://math-bank.soralabe.workers.dev'),
    'https://math-bank.soralabe.workers.dev',
  );
  assert.equal(
    parseWorkerUrl('\u001b[32mhttps://math-bank.my-account-2.workers.dev\u001b[0m'),
    'https://math-bank.my-account-2.workers.dev',
  );
  assert.equal(parseWorkerUrl('some error without url'), null);
});

check('dry-run 生成单 Worker 配置：静态资源 + D1/KV + prod', () => {
  const output = dryRun({ TURNSTILE_SECRET_KEY: 'dummy-secret', VITE_TURNSTILE_SITE_KEY: 'dummy-site' });
  assert(output.includes('"name": "math-bank"'));
  assert(output.includes('"APP_ENV": "prod"'));
  assert(output.includes('"directory": "../web/dist"'));
  assert(output.includes('"run_worker_first"'));
  assert(output.includes('757a131a-e9a8-43c6-888c-b2939541c0b3'));
  assert(output.includes('a3ec9c6aa6c1488f944201681d77128c'));
  // R2 媒体桶与 Workers AI 绑定必须保留到生产配置
  assert(output.includes('"binding": "MEDIA"'));
  assert(output.includes('"bucket_name": "math-quest-media"'));
  assert(output.includes('"ai": {'));
  assert(output.includes('"binding": "AI"'));
});

check('Turnstile 缺失时自动降级为 staging', () => {
  const output = dryRun({});
  assert(output.includes('"APP_ENV": "staging"'));
});

check('ALLOWED_ORIGINS 可追加额外来源', () => {
  const output = dryRun({ ALLOWED_ORIGINS: 'https://example.com, https://www.example.com' });
  assert(output.includes('"ALLOWED_ORIGINS": "https://example.com,https://www.example.com"'));
});

console.log(`\n部署脚本测试：${checks.length}/${checks.length} 通过\n`);
