#!/usr/bin/env node
/** 部署脚本单元测试：校验 Worker URL 解析与 Pages 生产配置生成。 */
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

check('从 Wrangler 部署输出解析 workers.dev 地址', () => {
  assert.equal(
    parseWorkerUrl('Uploaded math-quest-api\nPublished math-quest-api\n  https://math-quest-api.soralabe.workers.dev'),
    'https://math-quest-api.soralabe.workers.dev',
  );
  assert.equal(
    parseWorkerUrl('\u001b[32mhttps://math-quest-api.my-account-2.workers.dev\u001b[0m'),
    'https://math-quest-api.my-account-2.workers.dev',
  );
  assert.equal(parseWorkerUrl('some error without url'), null);
});

check('pages:deploy --dry-run 正确生成生产配置并推导 CORS', () => {
  const output = execFileSync(process.execPath, [resolve(root, 'scripts/pages-deploy.mjs'), '--dry-run'], {
    cwd: root,
    env: {
      ...process.env,
      CF_PAGES_URL: 'https://math-quest-web.pages.dev',
      TURNSTILE_SECRET_KEY: 'dummy-secret',
      VITE_TURNSTILE_SITE_KEY: 'dummy-site',
    },
    encoding: 'utf8',
  });
  assert(output.includes('"APP_ENV": "prod"'));
  assert(output.includes('"ALLOWED_ORIGINS": "https://math-quest-web.pages.dev"'));
  assert(output.includes('757a131a-e9a8-43c6-888c-b2939541c0b3'));
});

check('Turnstile 缺失时自动降级为 staging', () => {
  const output = execFileSync(process.execPath, [resolve(root, 'scripts/pages-deploy.mjs'), '--dry-run'], {
    cwd: root,
    env: { ...process.env, CF_PAGES_URL: 'https://math-quest-web.pages.dev', TURNSTILE_SECRET_KEY: '', VITE_TURNSTILE_SITE_KEY: '' },
    encoding: 'utf8',
  });
  assert(output.includes('"APP_ENV": "staging"'));
});

console.log(`\n部署脚本测试：${checks.length}/${checks.length} 通过\n`);
