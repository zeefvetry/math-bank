#!/usr/bin/env node
/**
 * 幂等创建 Cloudflare Pages 项目并同步 API_ORIGIN 环境变量，
 * 保证 Pages Function /api/* 同源代理指向刚部署的 Worker。
 */
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const projectName = process.env.PAGES_PROJECT_NAME?.trim();
const apiOrigin = process.env.API_ORIGIN?.trim();

if (!token || !accountId || !projectName || !apiOrigin) {
  console.error('需要 CLOUDFLARE_API_TOKEN、CLOUDFLARE_ACCOUNT_ID、PAGES_PROJECT_NAME、API_ORIGIN');
  process.exit(1);
}
let parsedOrigin;
try {
  parsedOrigin = new URL(apiOrigin);
  if (parsedOrigin.protocol !== 'https:') throw new Error('must be https');
} catch {
  console.error(`API_ORIGIN 不是有效的 https 地址：${apiOrigin}`);
  process.exit(1);
}

const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects`;

async function cf(path, init = {}) {
  const response = await fetch(path.startsWith('http') ? path : `${base}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const detail = payload?.errors?.map((e) => e.message).join('; ') || `HTTP ${response.status}`;
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }
  return payload.result;
}

let project;
try {
  project = await cf(`/${projectName}`);
} catch (err) {
  if (err.status !== 404) throw err;
  console.log(`[set-pages-env] 创建 Pages 项目 ${projectName}`);
  project = await cf('', {
    method: 'POST',
    body: JSON.stringify({ name: projectName, production_branch: 'main' }),
  });
}

const configs = project.deployment_configs ?? {};
const productionVars = {
  ...(configs.production?.environment_variables ?? {}),
  API_ORIGIN: parsedOrigin.origin,
};
const previewVars = {
  ...(configs.preview?.environment_variables ?? {}),
  API_ORIGIN: parsedOrigin.origin,
};

await cf(`/${projectName}`, {
  method: 'PUT',
  body: JSON.stringify({
    deployment_configs: {
      production: { environment_variables: productionVars },
      preview: { environment_variables: previewVars },
    },
  }),
});

const updated = await cf(`/${projectName}`);
const actual = updated.deployment_configs?.production?.environment_variables?.API_ORIGIN;
if (actual !== parsedOrigin.origin) {
  console.error(`[set-pages-env] 环境变量回读不一致：期望 ${parsedOrigin.origin}，实际 ${actual}`);
  process.exit(1);
}
console.log(`[set-pages-env] ${projectName} 的 API_ORIGIN 已同步为 ${actual}`);
