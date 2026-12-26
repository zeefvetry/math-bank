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
  | { name: 'question'; id: string }
  | { name: 'practice' }
  | { name: 'library'; tab: 'wrong' | 'favorites' }
  | { name: 'stats' }
  | { name: 'not-found' } {
  const [rawPath, rawQuery = ''] = path.split('?');
  const clean = rawPath.replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(rawQuery);
  if (clean === '/') return { name: 'home' };
  if (clean === '/bank') return { name: 'bank', query };
  if (clean === '/practice') return { name: 'practice' };
  if (clean === '/library') {
    return { name: 'library', tab: query.get('tab') === 'favorites' ? 'favorites' : 'wrong' };
  }
  if (clean === '/stats') return { name: 'stats' };
  const match = clean.match(/^\/questions\/([^/]+)$/);
  if (match) return { name: 'question', id: decodeURIComponent(match[1]) };
  return { name: 'not-found' };
}
