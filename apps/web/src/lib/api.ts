import type {
  AdminOverview,
  AdminUserSummary,
  ApiResponse,
  ContentStatus,
  Difficulty,
  ImportRequest,
  ImportResult,
  KnowledgePoint,
  MethodCard,
  MethodInput,
  OcrResult,
  Question,
  QuestionInput,
  QuestionType,
  UploadedImage,
  UserProfile,
  UserRole,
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
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new ApiError('TIMEOUT', '请求超时，请稍后重试', 0);
    }
    throw new ApiError('NETWORK_ERROR', '网络连接失败，请检查服务是否可用', 0);
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  // 会话过期或未登录时通知 AuthProvider 回到登录引导（登录/注册接口自身的 401 除外）
  if (
    response.status === 401 &&
    !path.startsWith('/auth/') &&
    typeof window !== 'undefined'
  ) {
    window.dispatchEvent(new Event('mq:unauthorized'));
  }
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
  source?: string;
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

export interface AdminQuestionFilters {
  q?: string;
  status?: ContentStatus;
  kpId?: string;
  type?: QuestionType;
  difficulty?: Difficulty;
  page?: number;
  pageSize?: number;
}

export interface AdminUserFilters {
  q?: string;
  role?: UserRole;
  page?: number;
  pageSize?: number;
}

export interface AdminUserListResult {
  items: AdminUserSummary[];
  total: number;
  page: number;
  pageSize: number;
}

function toQuery(filters: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? `?${suffix}` : '';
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
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ changed: boolean }>('/auth/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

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
  questionSources: () => request<string[]>('/questions/sources'),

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

  admin: {
    setup: (setupKey: string) =>
      request<{ user: UserProfile }>('/admin/setup', {
        method: 'POST',
        body: JSON.stringify({ setupKey }),
      }),
    overview: () => request<AdminOverview>('/admin/overview'),

    questions: async (filters: AdminQuestionFilters): Promise<QuestionListResult> => {
      const payload = await requestRaw<Question[]>(`/admin/questions${toQuery(filters)}`);
      return {
        items: payload.data ?? [],
        total: payload.meta?.total ?? 0,
        page: payload.meta?.page ?? filters.page ?? 1,
        pageSize: payload.meta?.pageSize ?? filters.pageSize ?? 10,
      };
    },
    question: (id: string) => request<Question>(`/admin/questions/${encodeURIComponent(id)}`),
    createQuestion: (payload: QuestionInput) =>
      request<Question>('/admin/questions', { method: 'POST', body: JSON.stringify(payload) }),
    updateQuestion: (id: string, payload: QuestionInput) =>
      request<Question>(`/admin/questions/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    setQuestionStatus: (id: string, status: ContentStatus) =>
      request<Question>(`/admin/questions/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deleteQuestion: (id: string) =>
      request<{ deleted: boolean }>(`/admin/questions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),

    methods: () => request<MethodCard[]>('/admin/methods'),
    method: (id: string) => request<MethodCard>(`/admin/methods/${encodeURIComponent(id)}`),
    createMethod: (payload: MethodInput) =>
      request<MethodCard>('/admin/methods', { method: 'POST', body: JSON.stringify(payload) }),
    updateMethod: (id: string, payload: MethodInput) =>
      request<MethodCard>(`/admin/methods/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    setMethodStatus: (id: string, status: ContentStatus) =>
      request<MethodCard>(`/admin/methods/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deleteMethod: (id: string) =>
      request<{ deleted: boolean }>(`/admin/methods/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),

    users: async (filters: AdminUserFilters): Promise<AdminUserListResult> => {
      const payload = await requestRaw<AdminUserSummary[]>(`/admin/users${toQuery(filters)}`);
      return {
        items: payload.data ?? [],
        total: payload.meta?.total ?? 0,
        page: payload.meta?.page ?? filters.page ?? 1,
        pageSize: payload.meta?.pageSize ?? filters.pageSize ?? 10,
      };
    },
    setUserRole: (id: string, role: UserRole) =>
      request<AdminUserSummary>(`/admin/users/${encodeURIComponent(id)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    resetUserPassword: (id: string, newPassword: string) =>
      request<{ reset: boolean }>(`/admin/users/${encodeURIComponent(id)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }),

    /** 上传题目/方法配图到 R2，返回同源访问地址 /api/media/... */
    uploadImage: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return request<UploadedImage>('/admin/uploads', {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(60000),
      });
    },
    /** 图片识别转 LaTeX（Workers AI 视觉模型） */
    ocr: (file: File) => {
      const form = new FormData();
      form.append('image', file);
      return request<OcrResult>('/admin/ocr', {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(90000),
      });
    },

    /** 批量导入 JSON / SQL 生成草稿；dryRun=true 仅校验预览 */
    importDrafts: (payload: ImportRequest) =>
      request<ImportResult>('/admin/import', {
        method: 'POST',
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(120000),
      }),
  },
};
