import { useEffect, useState } from 'react';

const ROUTE_EVENT = 'mq:routechange';

/** 取当前路由路径：优先 hash 路由（#/...），没有时回落到真实路径（/questions/:id 等公开页） */
function currentRoute(): string {
  const hash = window.location.hash;
  if (hash.startsWith('#/')) return hash.slice(1);
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  return pathname === '/index.html' ? '/' : pathname;
}

/** 当前是否处于真实路径（公开题目页等），离开时应切回 hash 路由 */
function isPrettyPath(): boolean {
  const { pathname } = window.location;
  return pathname !== '/' && pathname !== '/index.html';
}

export function navigate(path: string): void {
  const target = path.startsWith('/') ? path : `/${path}`;
  if (isPrettyPath()) {
    if (window.location.hash === `#${target}` && window.location.pathname === '/') return;
    window.history.pushState(null, '', `/#${target}`);
    window.dispatchEvent(new Event(ROUTE_EVENT));
    return;
  }
  if (window.location.hash === `#${target}`) return;
  window.location.hash = `#${target}`;
}

export function useRoute(): string {
  const [path, setPath] = useState(currentRoute);

  useEffect(() => {
    const sync = () => {
      setPath(currentRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    const onHashChange = () => {
      // 忽略首页锚点（#features 等）造成的 hash 变化
      if (!window.location.hash.startsWith('#/')) return;
      sync();
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', sync);
    window.addEventListener(ROUTE_EVENT, sync);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', sync);
      window.removeEventListener(ROUTE_EVENT, sync);
    };
  }, []);

  return path;
}

export function parseRoute(path: string):
  | { name: 'home' }
  | { name: 'bank'; query: URLSearchParams }
  | { name: 'methods'; id?: string }
  | { name: 'question'; id: string }
  | { name: 'practice' }
  | { name: 'library'; tab: 'wrong' | 'favorites' }
  | { name: 'stats' }
  | { name: 'admin' }
  | { name: 'legal'; kind: 'terms' | 'privacy' }
  | { name: 'not-found' } {
  const [rawPath, rawQuery = ''] = path.split('?');
  const clean = rawPath.replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(rawQuery);
  if (clean === '/') return { name: 'home' };
  if (clean === '/bank') return { name: 'bank', query };
  if (clean === '/methods') return { name: 'methods' };
  const methodMatch = clean.match(/^\/methods\/([^/]+)$/);
  if (methodMatch) return { name: 'methods', id: decodeURIComponent(methodMatch[1]) };
  if (clean === '/practice') return { name: 'practice' };
  if (clean === '/library') {
    return { name: 'library', tab: query.get('tab') === 'favorites' ? 'favorites' : 'wrong' };
  }
  if (clean === '/stats') return { name: 'stats' };
  if (clean === '/admin') return { name: 'admin' };
  if (clean === '/terms') return { name: 'legal', kind: 'terms' };
  if (clean === '/privacy') return { name: 'legal', kind: 'privacy' };
  const match = clean.match(/^\/questions\/([^/]+)$/);
  if (match) return { name: 'question', id: decodeURIComponent(match[1]) };
  return { name: 'not-found' };
}
