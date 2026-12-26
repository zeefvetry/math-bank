/**
 * 从 Wrangler deploy 输出中提取 Worker 的 workers.dev 地址。
 * 同时兼容 stdout 与 stderr，以及 ANSI 转义与换行包裹。
 */
export function parseWorkerUrl(output) {
  const clean = String(output ?? '').replace(/\u001b\[[0-9;]*m/g, '');
  const match = clean.match(/https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev/);
  return match?.[0] ?? null;
}
