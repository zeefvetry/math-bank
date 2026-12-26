import type {
  ApiResponse,
  Difficulty,
  KnowledgePoint,
  MethodCard,
  Question,
  QuestionType,
  UserProfile,
} from '@math-quest/shared';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function requestRaw<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', '网络连接失败，请检查服务是否可用', 0);
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!response.ok || payload?.error) {
    throw new ApiError(
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? `请求失败（${response.status}）`,
      response.status,
    );
  }
  return payload as ApiResponse<T>;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const payload = await requestRaw<T>(path, init);
  return payload.data as T;
}

export interface QuestionFilters {
  kpId?: string;
  type?: QuestionType;
  difficulty?: Difficulty;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface QuestionListResult {
  items: Question[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuthResult {
  user: UserProfile;
}

export interface MergeResult {
  wrongBook: number;
  favorites: number;
}

export interface AttemptPayload {
  questionId: string;
  learnerAnswer: string;
  mode?: 'sequence' | 'random';
  anonymousId?: string;
  selfGrade?: 'correct' | 'incorrect';
}

export interface AttemptResult {
  isCorrect: boolean;
  answer: string;
  solutionMd: string;
  inWrongBook: boolean;
}

export interface UserStats {
  totalAttempts: number;
  correctAttempts: number;
  accuracy: number;
  wrongCount: number;
  favoriteCount: number;
  daily: Array<{ day: string; total: number; correct: number }>;
  byTopic: Array<{ id: string; name: string; total: number; correct: number }>;
}

export const api = {
  me: () => request<{ user: UserProfile | null }>('/auth/me'),
  register: (payload: { email: string; password: string; displayName?: string; turnstileToken?: string }) =>
    request<AuthResult>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string; turnstileToken?: string }) =>
    request<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),
  mergeGuest: (payload: { wrongBook: string[]; favorites: string[] }) =>
    request<MergeResult>('/auth/merge', { method: 'POST', body: JSON.stringify(payload) }),

  knowledgePoints: () => request<KnowledgePoint[]>('/knowledge-points'),
  methods: () => request<MethodCard[]>('/methods'),
  questions: async (filters: QuestionFilters): Promise<QuestionListResult> => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, String(value));
      }
    }
    const suffix = params.toString();
    const payload = await requestRaw<Question[]>(`/questions${suffix ? `?${suffix}` : ''}`);
    return {
      items: payload.data ?? [],
      total: payload.meta?.total ?? 0,
      page: payload.meta?.page ?? filters.page ?? 1,
      pageSize: payload.meta?.pageSize ?? filters.pageSize ?? 10,
    };
  },
  question: (id: string) => request<Question>(`/questions/${encodeURIComponent(id)}`),

  favorites: () => request<Question[]>('/favorites'),
  addFavorite: (questionId: string) =>
    request<{ added: boolean }>('/favorites', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    }),
  removeFavorite: (questionId: string) =>
    request<{ removed: boolean }>(`/favorites/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
    }),
  wrongBook: () => request<Question[]>('/wrong-book'),
  removeWrongBook: (questionId: string) =>
    request<{ removed: boolean }>(`/wrong-book/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
    }),
  reviewWrongBook: (questionId: string) =>
    request<{ reviewed: boolean }>(`/wrong-book/${encodeURIComponent(questionId)}/review`, {
      method: 'POST',
    }),
  submitAttempt: (payload: AttemptPayload) =>
    request<AttemptResult>('/attempts', { method: 'POST', body: JSON.stringify(payload) }),
  stats: () => request<UserStats>('/stats'),
};
