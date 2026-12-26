const FAVORITES_KEY = 'mq-guest-favorites';
const WRONG_KEY = 'mq-guest-wrong';

function readIds(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // 隐私模式下忽略本地存储写入失败
  }
}

export function getGuestFavorites(): string[] {
  return readIds(FAVORITES_KEY);
}

export function getGuestWrong(): string[] {
  return readIds(WRONG_KEY);
}

export function toggleGuestFavorite(questionId: string): boolean {
  const current = readIds(FAVORITES_KEY);
  const exists = current.includes(questionId);
  writeIds(FAVORITES_KEY, exists ? current.filter((id) => id !== questionId) : [...current, questionId]);
  return !exists;
}

export function addGuestWrong(questionId: string): void {
  const current = readIds(WRONG_KEY);
  if (!current.includes(questionId)) writeIds(WRONG_KEY, [...current, questionId]);
}

export function removeGuestWrong(questionId: string): void {
  writeIds(WRONG_KEY, readIds(WRONG_KEY).filter((id) => id !== questionId));
}

export function clearGuestData(): void {
  try {
    localStorage.removeItem(FAVORITES_KEY);
    localStorage.removeItem(WRONG_KEY);
  } catch {
    // 忽略
  }
}
