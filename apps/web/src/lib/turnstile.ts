/**
 * Cloudflare Turnstile 无障碍人机验证（invisible mode）。
 * 仅当构建时注入 VITE_TURNSTILE_SITE_KEY 时启用；本地开发默认关闭。
 */

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      size: 'invisible';
      callback: (token: string) => void;
      'error-callback'?: (code?: string) => void;
    },
  ) => string;
  execute: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim();
export const isTurnstileEnabled = Boolean(SITE_KEY);

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('人机验证脚本加载失败，请检查网络后重试'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function getTurnstileToken(): Promise<string | undefined> {
  if (!isTurnstileEnabled) return undefined;
  await loadTurnstileScript();
  const api = window.turnstile;
  if (!api) throw new Error('人机验证服务初始化失败，请稍后重试');

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.opacity = '0';
  container.setAttribute('aria-hidden', 'true');
  document.body.appendChild(container);

  let widgetId: string | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('人机验证超时，请重试')), 15000);
      widgetId = api.render(container, {
        sitekey: SITE_KEY,
        size: 'invisible',
        callback: (token) => {
          window.clearTimeout(timer);
          resolve(token);
        },
        'error-callback': () => {
          window.clearTimeout(timer);
          reject(new Error('人机验证失败，请重试'));
        },
      });
      api.execute(widgetId);
    });
  } finally {
    if (widgetId) api.remove(widgetId);
    container.remove();
  }
}
