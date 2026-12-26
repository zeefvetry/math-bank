import type { Difficulty, Question, QuestionType } from '@math-quest/shared';

export interface AttemptFeedback {
  isCorrect: boolean;
  answer: string;
  solutionMd: string;
  inWrongBook: boolean;
}

export interface PracticeSession {
  id: string;
  mode: 'sequence' | 'random';
  questions: Question[];
  answers: Record<string, string>;
  results: Record<string, AttemptFeedback>;
  currentIndex: number;
  finished: boolean;
  startedAt: string;
  title: string;
  filters: {
    kpId?: string;
    type?: QuestionType;
    difficulty?: Difficulty;
  };
}

const STORAGE_KEY = 'mq-practice-session';

export function loadPracticeSession(): PracticeSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PracticeSession;
    if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePracticeSession(session: PracticeSession | null): void {
  try {
    if (!session) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // 隐私模式下忽略存储失败
  }
}

export function shuffleQuestions<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
