/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../index';
import type { Bindings } from '../config';
import { createTestDb } from '../../test/sqlite-d1';

let env: Bindings;
let ipCounter = 0;

const json = (res: Response): Promise<any> => res.json() as Promise<any>;

function sessionCookie(response: Response): string {
  const raw = response.headers.get('set-cookie') ?? '';
  const match = raw.match(/mq_session=[^;]+/);
  if (!match) throw new Error('Session cookie missing');
  return match[0];
}

function request(path: string, init?: RequestInit & { json?: unknown }, cookie?: string) {
  ipCounter += 1;
  const headers = new Headers(init?.headers);
  headers.set('CF-Connecting-IP', `10.0.0.${(ipCounter % 200) + 1}`);
  if (cookie) headers.set('Cookie', cookie);
  let body = init?.body;
  if (init?.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.json);
  }
  return app.request(path, { ...init, headers, body }, env);
}

beforeEach(() => {
  env = { DB: createTestDb(), APP_ENV: 'dev', ALLOWED_ORIGINS: 'http://localhost:5173' };
});

describe('API infrastructure', () => {
  it('serves health and ready with security headers and request id', async () => {
    const res = await request('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect((await json(res)).data.status).toBe('ok');

    const ready = await json(await request('/api/ready'));
    expect(ready.data.knowledgePoints).toBe(6);
  });

  it('rejects unknown routes with typed 404', async () => {
    const res = await request('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect((await json(res)).error.code).toBe('NOT_FOUND');
  });

  it('serves static assets for non-API GET while keeping unknown /api as JSON 404', async () => {
    const assets = {
      fetch: async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        return new Response(`asset:${new URL(url).pathname}`, { status: 200 });
      },
    };
    env = { ...env, ASSETS: assets as unknown as Bindings['ASSETS'] };

    const home = await request('/');
    expect(home.status).toBe(200);
    expect(await home.text()).toBe('asset:/');

    const deep = await request('/some/spa/path');
    expect(await deep.text()).toBe('asset:/some/spa/path');

    const api404 = await request('/api/does-not-exist');
    expect(api404.status).toBe(404);
    expect((await json(api404)).error.code).toBe('NOT_FOUND');
  });
});

describe('questions API', () => {
  it('lists knowledge points and 35 seeded questions with balanced LaTeX', async () => {
    const kps = await json(await request('/api/knowledge-points'));
    expect(kps.data).toHaveLength(6);

    const all = await json(await request('/api/questions?pageSize=50'));
    expect(all.data).toHaveLength(35);
    expect(all.meta.total).toBe(35);

    for (const q of all.data) {
      expect(q.stemMd.split('$').length % 2).toBe(1);
      expect(q.solutionMd.split('$').length % 2).toBe(1);
      expect(q.answer.length).toBeGreaterThan(0);
      // LaTeX 命令必须是单个反斜杠（双反斜杠会被 KaTeX 当成换行，显示成纯字母）
      for (const text of [q.stemMd, q.solutionMd, q.answer, ...(q.optionsJson ?? [])]) {
        expect(text).not.toContain('\\\\');
      }
    }

    const solid = await json(await request('/api/questions/solid-05'));
    expect(solid.data.stemMd).toContain('$PA\\perp$');
    const analytic = await json(await request('/api/questions/analytic-03'));
    expect(analytic.data.stemMd).toContain('\\dfrac{x^2}{9}');

    // 整理自元宝分享的 5 道指对比较大小题
    const log3 = await json(await request('/api/questions/log-03'));
    expect(log3.data.answer).toBe('$a>2>b$');
    expect(log3.data.kpId).toBe('kp-func');
    const funcAll = await json(await request('/api/questions?kpId=kp-func&pageSize=50'));
    expect(funcAll.data).toHaveLength(10);

    const paged = await json(await request('/api/questions?page=2&pageSize=10'));
    expect(paged.data).toHaveLength(10);
    expect(paged.meta.page).toBe(2);
  });

  it('filters by kpId, type, difficulty and keyword', async () => {
    const byKp = await json(await request('/api/questions?kpId=kp-seq'));
    expect(byKp.data).toHaveLength(5);
    expect(byKp.data.every((q: any) => q.kpId === 'kp-seq')).toBe(true);

    const byType = await json(await request('/api/questions?type=choice&difficulty=basic'));
    expect(byType.data.length).toBeGreaterThan(0);
    expect(
      byType.data.every((q: any) => q.type === 'choice' && q.difficulty === 'basic'),
    ).toBe(true);

    const search = await json(await request('/api/questions?q=椭圆'));
    expect(search.data.some((q: any) => q.id === 'analytic-03')).toBe(true);
  });

  it('rejects invalid query parameters', async () => {
    const res = await request('/api/questions?type=invalid');
    expect(res.status).toBe(400);
    expect((await json(res)).error.code).toBe('VALIDATION_ERROR');
  });

  it('returns a single question with parsed options and tags', async () => {
    const res = await json(await request('/api/questions/func-03'));
    expect(res.data.id).toBe('func-03');
    expect(res.data.optionsJson).toHaveLength(4);
    expect(res.data.tags).toContain('导数');
  });
});

describe('methods API', () => {
  it('lists the 6 method cards with LaTeX content and valid related questions', async () => {
    const res = await request('/api/methods');
    expect(res.status).toBe(200);
    const payload = await json(res);
    expect(payload.data).toHaveLength(6);
    expect(payload.data[0].id).toBe('method-01');
    expect(payload.data[5].id).toBe('method-06');

    for (const method of payload.data) {
      expect(method.title.length).toBeGreaterThan(0);
      expect(method.tagline.length).toBeGreaterThan(0);
      expect(method.steps.length).toBeGreaterThanOrEqual(3);
      expect(method.formulas.length).toBeGreaterThanOrEqual(2);
      expect(method.exampleMd.length).toBeGreaterThan(0);
      expect(method.pitfallMd.length).toBeGreaterThan(0);

      const texts = [
        method.summary,
        method.exampleMd,
        method.pitfallMd,
        ...method.steps,
        ...method.formulas.map((f: any) => f.latex),
        ...method.formulas.filter((f: any) => f.caption).map((f: any) => f.caption),
      ];
      for (const text of texts) {
        expect(text).not.toContain('\\\\');
      }
      for (const formula of method.formulas) {
        expect(formula.latex.length).toBeGreaterThan(0);
      }
      for (const qid of method.questionIds) {
        const question = await request(`/api/questions/${qid}`);
        expect(question.status).toBe(200);
      }
    }
  });
});

describe('auth API', () => {
  it('registers, authenticates, and logs out', async () => {
    const register = await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'Student@Example.com', password: 'Math2026abc', displayName: '小李' },
    });
    expect(register.status).toBe(201);
    const cookie = sessionCookie(register);
    expect((await json(register)).data.user.email).toBe('student@example.com');

    const meRes = await request('/api/auth/me', {}, cookie);
    expect((await json(meRes)).data.user.displayName).toBe('小李');
    expect(meRes.headers.get('Cache-Control')).toBe('no-store');

    const duplicate = await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'student@example.com', password: 'Math2026abc' },
    });
    expect(duplicate.status).toBe(409);

    const logout = await request('/api/auth/logout', { method: 'POST' }, cookie);
    expect(logout.status).toBe(200);
    expect((await json(await request('/api/auth/me', {}, cookie))).data.user).toBeNull();
  });

  it('validates password strength and rejects wrong credentials', async () => {
    const weak = await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'a@example.com', password: '123' },
    });
    expect(weak.status).toBe(400);

    await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'a@example.com', password: 'Math2026abc' },
    });
    const bad = await request('/api/auth/login', {
      method: 'POST',
      json: { email: 'a@example.com', password: 'Wrong2026abc' },
    });
    expect(bad.status).toBe(401);

    const good = await request('/api/auth/login', {
      method: 'POST',
      json: { email: 'a@example.com', password: 'Math2026abc' },
    });
    expect(good.status).toBe(200);
    expect(sessionCookie(good)).toBeTruthy();
  });
});

describe('practice and library API', () => {
  async function createUser(email: string) {
    const res = await request('/api/auth/register', {
      method: 'POST',
      json: { email, password: 'Math2026abc' },
    });
    return sessionCookie(res);
  }

  it('grades attempts, maintains wrong book, favorites and stats', async () => {
    const cookie = await createUser('learner@example.com');

    const wrong = await json(
      await request(
        '/api/attempts',
        { method: 'POST', json: { questionId: 'func-03', learnerAnswer: 'B' } },
        cookie,
      ),
    );
    expect(wrong.data.isCorrect).toBe(false);
    expect(wrong.data.inWrongBook).toBe(true);

    let book = await json(await request('/api/wrong-book', {}, cookie));
    expect(book.data).toHaveLength(1);
    expect(book.data[0].id).toBe('func-03');

    const right = await json(
      await request(
        '/api/attempts',
        { method: 'POST', json: { questionId: 'func-03', learnerAnswer: 'a' } },
        cookie,
      ),
    );
    expect(right.data.isCorrect).toBe(true);
    book = await json(await request('/api/wrong-book', {}, cookie));
    expect(book.data).toHaveLength(0);

    await request('/api/favorites', { method: 'POST', json: { questionId: 'analytic-03' } }, cookie);
    let favs = await json(await request('/api/favorites', {}, cookie));
    expect(favs.data).toHaveLength(1);
    await request('/api/favorites/analytic-03', { method: 'DELETE' }, cookie);
    favs = await json(await request('/api/favorites', {}, cookie));
    expect(favs.data).toHaveLength(0);

    const stats = await json(await request('/api/stats', {}, cookie));
    expect(stats.data.totalAttempts).toBe(2);
    expect(stats.data.correctAttempts).toBe(1);
    expect(stats.data.accuracy).toBe(0.5);
    expect(stats.data.byTopic.some((t: any) => t.id === 'kp-func')).toBe(true);
  });

  it('supports self-grading for solution questions', async () => {
    const cookie = await createUser('selfgrade@example.com');

    const mastered = await json(
      await request(
        '/api/attempts',
        {
          method: 'POST',
          json: {
            questionId: 'func-05',
            learnerAnswer: '对照解析自评',
            selfGrade: 'correct',
          },
        },
        cookie,
      ),
    );
    expect(mastered.data.isCorrect).toBe(true);
    expect(mastered.data.inWrongBook).toBe(false);

    const needsReview = await json(
      await request(
        '/api/attempts',
        {
          method: 'POST',
          json: {
            questionId: 'seq-05',
            learnerAnswer: '对照解析自评',
            selfGrade: 'incorrect',
          },
        },
        cookie,
      ),
    );
    expect(needsReview.data.isCorrect).toBe(false);
    expect(needsReview.data.inWrongBook).toBe(true);

    const book = await json(await request('/api/wrong-book', {}, cookie));
    expect(book.data.map((q: any) => q.id)).toEqual(['seq-05']);
  });

  it('merges anonymous data and isolates users', async () => {
    const userA = await createUser('user-a@example.com');
    const userB = await createUser('user-b@example.com');

    const merged = await json(
      await request(
        '/api/auth/merge',
        {
          method: 'POST',
          json: {
            wrongBook: ['func-03', 'seq-01', 'not-exist'],
            favorites: ['analytic-03', 'func-03'],
          },
        },
        userA,
      ),
    );
    expect(merged.data).toEqual({ wrongBook: 2, favorites: 2 });

    const bookA = await json(await request('/api/wrong-book', {}, userA));
    expect(bookA.data).toHaveLength(2);
    const bookB = await json(await request('/api/wrong-book', {}, userB));
    expect(bookB.data).toHaveLength(0);

    await request('/api/wrong-book/func-03/review', { method: 'POST' }, userA);
    const reviewed = await json(await request('/api/wrong-book', {}, userA));
    expect(reviewed.data.find((q: any) => q.id === 'func-03').reviewCount).toBe(1);

    const unauth = await request('/api/wrong-book');
    expect(unauth.status).toBe(401);
  });
});
