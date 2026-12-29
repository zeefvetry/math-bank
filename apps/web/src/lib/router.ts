import { useEffect, useState } from 'react';

function currentRoute(): string {
  const hash = window.location.hash;
  return hash.startsWith('#/') ? hash.slice(1) : '/';
}

export function navigate(path: string): void {
  const target = path.startsWith('/') ? path : `/${path}`;
  if (window.location.hash === `#${target}`) return;
  window.location.hash = `#${target}`;
}

export function useHashRoute(): string {
  const [path, setPath] = useState(currentRoute);

  useEffect(() => {
    const onChange = () => {
      if (!window.location.hash.startsWith('#/')) return;
      setPath(window.location.hash.slice(1));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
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
