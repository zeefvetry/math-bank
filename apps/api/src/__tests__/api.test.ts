/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../index';
import type { Bindings } from '../config';
import { createTestDb } from '../../test/sqlite-d1';
import { extractMediaKeys, normalizeOcrLatex } from '../features/media/service';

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

async function registerUser(email: string): Promise<string> {
  const res = await request('/api/auth/register', {
    method: 'POST',
    json: { email, password: 'Math2026abc' },
  });
  if (res.status !== 201) throw new Error(`register failed: ${res.status}`);
  return sessionCookie(res);
}

describe('API infrastructure', () => {
  it('serves health and ready with security headers and request id', async () => {
    const res = await request('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect((await json(res)).data.status).toBe('ok');

    const ready = await json(await request('/api/ready'));
    expect(ready.data.knowledgePoints).toBe(7);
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

describe('public question pages and sitemap', () => {
  const shell = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>MathQuest · 高中数学题库与智能刷题</title>
    <meta name="description" content="首页描述" />
    <link rel="canonical" href="https://gzsx.us.ci/" />
    <meta name="robots" content="index, follow" />
    <meta property="og:title" content="首页标题" />
    <meta property="og:description" content="首页描述" />
    <meta property="og:url" content="https://gzsx.us.ci/" />
    <script type="application/ld+json">{"@type":"WebApplication"}</script>
  </head>
  <body>
    <div id="root">
      <noscript>enable js</noscript>
    </div>
    <script type="module" src="/assets/index-demo.js"></script>
  </body>
</html>`;

  beforeEach(() => {
    env = {
      ...env,
      ASSETS: {
        fetch: async () =>
          new Response(shell, { status: 200, headers: { 'Content-Type': 'text/html' } }),
      } as unknown as Bindings['ASSETS'],
    };
  });

  it('renders a public question page with SEO meta and pre-rendered content', async () => {
    const res = await request('/questions/func-03');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('https://gzsx.us.ci/questions/func-03');
    expect(html).toContain('name="robots" content="index, follow"');
    expect(html).toContain('"@type":"QAPage"');
    expect(html).toContain('答案与解析');
    expect(html).toContain('katex');
    expect(html).toContain('id="root"');
    expect(html).toContain('/assets/index-demo.js');
    expect(html).not.toContain('WebApplication');
    expect(html).not.toContain('首页描述');
    expect(html).not.toContain('首页标题');
  });

  it('returns a noindex 404 page for missing question ids', async () => {
    const res = await request('/questions/no-such-question');
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('题目不存在');
    expect(html).toContain('content="noindex, follow"');
  });

  it('serves a dynamic sitemap with published question urls', async () => {
    const res = await request('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('xml');
    const xml = await res.text();
    expect(xml).toContain('<loc>https://gzsx.us.ci/</loc>');
    expect(xml).toContain('<loc>https://gzsx.us.ci/questions/func-03</loc>');
    expect(xml.match(/<loc>/g)?.length ?? 0).toBeGreaterThan(400);
  });
});

describe('questions API', () => {
  let cookie = '';
  beforeEach(async () => {
    cookie = await registerUser('reader-q@example.com');
  });

  it('requires login for knowledge points and bank list, but serves published question detail publicly', async () => {
    for (const path of ['/api/knowledge-points', '/api/questions', '/api/questions/sources']) {
      const res = await request(path);
      expect(res.status).toBe(401);
      expect((await json(res)).error.code).toBe('UNAUTHORIZED');
    }

    const detail = await request('/api/questions/func-03');
    expect(detail.status).toBe(200);
    expect((await json(detail)).data.id).toBe('func-03');
    const missing = await request('/api/questions/no-such-question');
    expect(missing.status).toBe(404);
    expect((await json(missing)).error.code).toBe('NOT_FOUND');
  });

  it('lists knowledge points and 418 seeded questions with balanced LaTeX', async () => {
    const kps = await json(await request('/api/knowledge-points', {}, cookie));
    expect(kps.data).toHaveLength(7);

    const all = await json(await request('/api/questions?pageSize=50', {}, cookie));
    const allPage2 = await json(await request('/api/questions?page=2&pageSize=50', {}, cookie));
    expect(all.data).toHaveLength(50);
    expect(allPage2.data).toHaveLength(50);
    const allPage3 = await json(await request('/api/questions?page=3&pageSize=50', {}, cookie));
    expect(allPage3.data).toHaveLength(50);
    const allPage4 = await json(await request('/api/questions?page=4&pageSize=50', {}, cookie));
    expect(allPage4.data).toHaveLength(50);
    const allPage5 = await json(await request('/api/questions?page=5&pageSize=50', {}, cookie));
    expect(allPage5.data).toHaveLength(50);
    const allPage6 = await json(await request('/api/questions?page=6&pageSize=50', {}, cookie));
    expect(allPage6.data).toHaveLength(50);
    const allPage7 = await json(await request('/api/questions?page=7&pageSize=50', {}, cookie));
    expect(allPage7.data).toHaveLength(50);
    const allPage8 = await json(await request('/api/questions?page=8&pageSize=50', {}, cookie));
    expect(allPage8.data).toHaveLength(50);
    const allPage9 = await json(await request('/api/questions?page=9&pageSize=50', {}, cookie));
    expect(allPage9.data).toHaveLength(18);
    expect(all.meta.total).toBe(418);

    for (const q of [...all.data, ...allPage2.data, ...allPage3.data, ...allPage4.data, ...allPage5.data, ...allPage6.data, ...allPage7.data, ...allPage8.data, ...allPage9.data]) {
      expect(q.stemMd.split('$').length % 2).toBe(1);
      expect(q.solutionMd.split('$').length % 2).toBe(1);
      expect(q.answer.length).toBeGreaterThan(0);
      // LaTeX 命令必须是单个反斜杠（双反斜杠会被 KaTeX 当成换行，显示成纯字母）
      for (const text of [q.stemMd, q.solutionMd, q.answer, ...(q.optionsJson ?? [])]) {
        expect(text).not.toContain('\\\\');
      }
    }

    const solid = await json(await request('/api/questions/solid-05', {}, cookie));
    expect(solid.data.stemMd).toContain('$PA\\perp$');
    const analytic = await json(await request('/api/questions/analytic-03', {}, cookie));
    expect(analytic.data.stemMd).toContain('\\dfrac{x^2}{9}');

    // 整理自元宝分享的 5 道指对比较大小题
    const log3 = await json(await request('/api/questions/log-03', {}, cookie));
    expect(log3.data.answer).toBe('$a>2>b$');
    expect(log3.data.kpId).toBe('kp-func');
    const funcAll = await json(
      await request('/api/questions?kpId=kp-func&pageSize=50', {}, cookie),
    );
    expect(funcAll.meta.total).toBe(84);

    const paged = await json(await request('/api/questions?page=2&pageSize=10', {}, cookie));
    expect(paged.data).toHaveLength(10);
    expect(paged.meta.page).toBe(2);
  });

  it('filters by kpId, type, difficulty and keyword', async () => {
    const byKp = await json(await request('/api/questions?kpId=kp-seq', {}, cookie));
    expect(byKp.data).toHaveLength(10);
    expect(byKp.meta.total).toBe(73);
    expect(byKp.data.every((q: any) => q.kpId === 'kp-seq')).toBe(true);

    const byType = await json(
      await request('/api/questions?type=choice&difficulty=basic', {}, cookie),
    );
    expect(byType.data.length).toBeGreaterThan(0);
    expect(
      byType.data.every((q: any) => q.type === 'choice' && q.difficulty === 'basic'),
    ).toBe(true);

    const search = await json(await request('/api/questions?q=椭圆', {}, cookie));
    expect(search.data.some((q: any) => q.id === 'analytic-03')).toBe(true);
  });

  it('filters by source, lists published sources and searches source names', async () => {
    const sources = await json(await request('/api/questions/sources', {}, cookie));
    expect(sources.data).toEqual(expect.arrayContaining(['原创', '元宝分享整理', '状元笔记', '千问分享整理']));
    expect(sources.data).toHaveLength(4);

    const original = await json(
      await request('/api/questions?source=原创&pageSize=50', {}, cookie),
    );
    expect(original.data).toHaveLength(30);
    expect(original.meta.total).toBe(30);
    expect(original.data.every((q: any) => q.source === '原创')).toBe(true);

    const shared = await json(
      await request('/api/questions?source=元宝分享整理&pageSize=50', {}, cookie),
    );
    expect(shared.data).toHaveLength(5);
    expect(shared.data.every((q: any) => q.source === '元宝分享整理')).toBe(true);

    const byKeyword = await json(
      await request('/api/questions?q=元宝分享整理&pageSize=50', {}, cookie),
    );
    expect(byKeyword.data).toHaveLength(5);

    const combined = await json(
      await request('/api/questions?source=原创&kpId=kp-func&pageSize=50', {}, cookie),
    );
    expect(combined.data).toHaveLength(5);
    expect(
      combined.data.every((q: any) => q.source === '原创' && q.kpId === 'kp-func'),
    ).toBe(true);
  });

  it('rejects invalid query parameters', async () => {
    const res = await request('/api/questions?type=invalid', {}, cookie);
    expect(res.status).toBe(400);
    expect((await json(res)).error.code).toBe('VALIDATION_ERROR');
  });

  it('returns a single question with parsed options and tags', async () => {
    const res = await json(await request('/api/questions/func-03', {}, cookie));
    expect(res.data.id).toBe('func-03');
    expect(res.data.optionsJson).toHaveLength(4);
    expect(res.data.tags).toContain('导数');
  });
});

describe('methods API', () => {
  let cookie = '';
  beforeEach(async () => {
    cookie = await registerUser('reader-m@example.com');
  });

  it('requires login for method cards', async () => {
    const res = await request('/api/methods');
    expect(res.status).toBe(401);
    expect((await json(res)).error.code).toBe('UNAUTHORIZED');
  });

  it('lists the 152 method cards with LaTeX content and valid related questions', async () => {
    const res = await request('/api/methods', {}, cookie);
    expect(res.status).toBe(200);
    const payload = await json(res);
    expect(payload.data).toHaveLength(152);
    expect(payload.data[0].id).toBe('method-01');
    expect(payload.data[5].id).toBe('method-06');
    expect(payload.data[12].id).toBe('method-13');
    expect(payload.data[20].id).toBe('method-21');
    expect(payload.data[31].id).toBe('method-32');
    expect(payload.data[54].id).toBe('method-55');
    expect(payload.data[56].id).toBe('method-57');
    expect(payload.data[70].id).toBe('method-71');
    expect(payload.data[84].id).toBe('method-85');
    expect(payload.data[100].id).toBe('method-101');
    expect(payload.data[116].id).toBe('method-117');
    expect(payload.data[132].id).toBe('method-133');
    expect(payload.data[149].id).toBe('method-150');
    expect(payload.data[150].id).toBe('method-151');
    expect(payload.data[151].id).toBe('method-152');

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
        const question = await request(`/api/questions/${qid}`, {}, cookie);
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

describe('admin API', () => {
  async function setupAdmin(email: string) {
    const reg = await request('/api/auth/register', {
      method: 'POST',
      json: { email, password: 'Math2026abc', displayName: '管理员' },
    });
    const cookie = sessionCookie(reg);
    const res = await request(
      '/api/admin/setup',
      { method: 'POST', json: { setupKey: 'mathquest-dev-admin' } },
      cookie,
    );
    expect(res.status).toBe(200);
    return cookie;
  }

  it('guards admin routes and activates admin with setup key', async () => {
    const anon = await request('/api/admin/overview');
    expect(anon.status).toBe(401);

    const reg = await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'teacher@example.com', password: 'Math2026abc', displayName: '王老师' },
    });
    const cookie = sessionCookie(reg);
    const me0 = await json(await request('/api/auth/me', {}, cookie));
    expect(me0.data.user.role).toBe('user');

    const denied = await request('/api/admin/overview', {}, cookie);
    expect(denied.status).toBe(403);
    expect((await json(denied)).error.code).toBe('FORBIDDEN');

    const wrong = await request(
      '/api/admin/setup',
      { method: 'POST', json: { setupKey: 'wrong-key' } },
      cookie,
    );
    expect(wrong.status).toBe(403);

    const activated = await json(
      await request(
        '/api/admin/setup',
        { method: 'POST', json: { setupKey: 'mathquest-dev-admin' } },
        cookie,
      ),
    );
    expect(activated.data.user.role).toBe('admin');
    const me1 = await json(await request('/api/auth/me', {}, cookie));
    expect(me1.data.user.role).toBe('admin');

    const overview = await json(await request('/api/admin/overview', {}, cookie));
    expect(overview.data.users).toBe(1);
    expect(overview.data.admins).toBe(1);
    expect(overview.data.questions).toEqual({ total: 418, published: 418, draft: 0 });
    expect(overview.data.methods).toEqual({ total: 152, published: 152, draft: 0 });
    expect(overview.data.attempts).toBe(0);
  });

  it('creates, updates, publishes and deletes questions with draft visibility', async () => {
    const cookie = await setupAdmin('admin-q@example.com');

    const badChoice = await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          kpId: 'kp-func',
          type: 'choice',
          difficulty: 'basic',
          stemMd: '题干',
          answer: 'A',
          solutionMd: '解析',
          optionsJson: ['只有一个选项'],
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(badChoice.status).toBe(400);

    const doubleBackslash = await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: '计算 $\\frac{1}{2}$ 与 \\\\frac{1}{3} 的和',
          answer: '5/6',
          solutionMd: '通分得 $\\frac{5}{6}$',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(doubleBackslash.status).toBe(400);

    const created = await json(
      await request(
        '/api/admin/questions',
        {
          method: 'POST',
          json: {
            id: 'admin-test-01',
            kpId: 'kp-func',
            type: 'choice',
            difficulty: 'intermediate',
            stemMd: '草稿专用词：若 $z=1+\\mathrm{i}$，则 $|z|=$（  ）',
            optionsJson: ['$1$', '$\\sqrt{2}$', '$2$', '$\\sqrt{3}$'],
            answer: 'B',
            solutionMd: '$|z|=\\sqrt{1^2+1^2}=\\sqrt{2}$，选 B。',
            source: '管理员测试',
            tags: ['复数', '模'],
            status: 'draft',
          },
        },
        cookie,
      ),
    );
    expect(created.data.id).toBe('admin-test-01');
    expect(created.data.status).toBe('draft');
    expect(created.data.optionsJson).toHaveLength(4);
    expect(created.data.updatedAt).toBeTruthy();

    const duplicate = await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          id: 'admin-test-01',
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: '重复 ID',
          answer: '1',
          solutionMd: '解析',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(duplicate.status).toBe(409);

    // 草稿不进公开题库
    expect((await json(await request('/api/questions?pageSize=50', {}, cookie))).meta.total).toBe(418);
    expect((await request('/api/questions/admin-test-01', {}, cookie)).status).toBe(404);
    expect((await json(await request('/api/questions?q=草稿专用词', {}, cookie))).data).toHaveLength(0);

    const draftList = await json(
      await request('/api/admin/questions?status=draft&q=admin-test-01', {}, cookie),
    );
    expect(draftList.data).toHaveLength(1);
    expect(draftList.meta.total).toBe(1);

    const published = await json(
      await request(
        '/api/admin/questions/admin-test-01/status',
        { method: 'PATCH', json: { status: 'published' } },
        cookie,
      ),
    );
    expect(published.data.status).toBe('published');
    expect((await json(await request('/api/questions?pageSize=50', {}, cookie))).meta.total).toBe(419);
    const publicDetail = await json(await request('/api/questions/admin-test-01', {}, cookie));
    expect(publicDetail.data.answer).toBe('B');

    const updated = await json(
      await request(
        '/api/admin/questions/admin-test-01',
        {
          method: 'PUT',
          json: {
            kpId: 'kp-analytic',
            type: 'choice',
            difficulty: 'challenge',
            stemMd: '更新后：若 $z=1+\\mathrm{i}$，则 $|z|=$（  ）',
            optionsJson: ['$1$', '$\\sqrt{2}$', '$2$', '$\\sqrt{3}$'],
            answer: 'B',
            solutionMd: '由模的定义得 $|z|=\\sqrt{2}$。',
            source: '',
            tags: ['复数', '模', '复数'],
            status: 'published',
          },
        },
        cookie,
      ),
    );
    expect(updated.data.difficulty).toBe('challenge');
    expect(updated.data.kpId).toBe('kp-analytic');
    expect(updated.data.source).toBe('原创');
    expect(updated.data.tags).toEqual(['复数', '模']);
    expect(updated.data.stemMd).toContain('更新后');

    // 有作答记录的题目不允许删除
    const student = sessionCookie(
      await request('/api/auth/register', {
        method: 'POST',
        json: { email: 'student-q@example.com', password: 'Math2026abc' },
      }),
    );
    const attempt = await json(
      await request(
        '/api/attempts',
        { method: 'POST', json: { questionId: 'admin-test-01', learnerAnswer: 'B' } },
        student,
      ),
    );
    expect(attempt.data.isCorrect).toBe(true);
    const blockedDelete = await request(
      '/api/admin/questions/admin-test-01',
      { method: 'DELETE' },
      cookie,
    );
    expect(blockedDelete.status).toBe(409);

    // 下架后公开端不可见
    await request(
      '/api/admin/questions/admin-test-01/status',
      { method: 'PATCH', json: { status: 'draft' } },
      cookie,
    );
    expect((await json(await request('/api/questions?pageSize=50', {}, cookie))).meta.total).toBe(418);
    expect((await request('/api/questions/admin-test-01', {}, cookie)).status).toBe(404);

    // 无作答记录的题目可删除
    await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          id: 'admin-test-02',
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: '临时题目 $x+1=2$',
          answer: '1',
          solutionMd: '移项得 $x=1$。',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    const deleted = await request('/api/admin/questions/admin-test-02', { method: 'DELETE' }, cookie);
    expect(deleted.status).toBe(200);
    expect((await request('/api/admin/questions/admin-test-02', {}, cookie)).status).toBe(404);
  });

  it('manages method cards with draft and publish visibility', async () => {
    const cookie = await setupAdmin('admin-m@example.com');

    const bad = await request(
      '/api/admin/methods',
      {
        method: 'POST',
        json: {
          title: '关联不存在的题',
          summary: '导语',
          questionIds: ['not-exist'],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(bad.status).toBe(400);

    const created = await json(
      await request(
        '/api/admin/methods',
        {
          method: 'POST',
          json: {
            id: 'method-test-01',
            title: '判别式法定符号',
            tagline: '二次式符号看判别式',
            summary: '利用 $\\Delta$ 判断二次式符号。',
            steps: ['写出判别式 $\\Delta=b^2-4ac$', '判断 $\\Delta$ 的符号'],
            formulas: [{ latex: '\\Delta=b^2-4ac', caption: '判别式' }],
            exampleMd: '例：$x^2-2x+3$ 的 $\\Delta=-8<0$',
            pitfallMd: '注意 $a$ 的符号',
            questionIds: ['log-01'],
            sortOrder: 99,
            status: 'draft',
          },
        },
        cookie,
      ),
    );
    expect(created.data.id).toBe('method-test-01');
    expect(created.data.status).toBe('draft');
    expect(created.data.formulas[0].latex).toBe('\\Delta=b^2-4ac');
    expect(created.data.updatedAt).toBeTruthy();

    expect((await json(await request('/api/methods', {}, cookie))).data).toHaveLength(152);
    const adminList = await json(await request('/api/admin/methods', {}, cookie));
    expect(adminList.data).toHaveLength(153);

    const published = await json(
      await request(
        '/api/admin/methods/method-test-01/status',
        { method: 'PATCH', json: { status: 'published' } },
        cookie,
      ),
    );
    expect(published.data.status).toBe('published');
    expect((await json(await request('/api/methods', {}, cookie))).data).toHaveLength(153);

    const updated = await json(
      await request(
        '/api/admin/methods/method-test-01',
        {
          method: 'PUT',
          json: {
            title: '判别式法（修订）',
            tagline: '二次式符号看判别式',
            summary: '利用 $\\Delta$ 判断二次式符号。',
            steps: ['写出判别式 $\\Delta=b^2-4ac$'],
            formulas: [{ latex: '\\Delta=b^2-4ac', caption: '判别式' }],
            exampleMd: '',
            pitfallMd: '',
            questionIds: ['log-01', 'log-02'],
            sortOrder: 2,
            status: 'published',
          },
        },
        cookie,
      ),
    );
    expect(updated.data.title).toBe('判别式法（修订）');
    expect(updated.data.sortOrder).toBe(2);
    expect(updated.data.questionIds).toEqual(['log-01', 'log-02']);

    await request('/api/admin/methods/method-test-01', { method: 'DELETE' }, cookie);
    expect((await json(await request('/api/methods', {}, cookie))).data).toHaveLength(152);
    expect((await request('/api/admin/methods/method-test-01', {}, cookie)).status).toBe(404);
  });

  it('lists users with stats, resets passwords and manages roles', async () => {
    const adminCookie = await setupAdmin('admin-u@example.com');
    const studentReg = await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'stu@example.com', password: 'Math2026abc', displayName: '小明' },
    });
    const studentCookie = sessionCookie(studentReg);
    const studentId = (await json(studentReg)).data.user.id;

    await request(
      '/api/attempts',
      { method: 'POST', json: { questionId: 'func-03', learnerAnswer: 'Z' } },
      studentCookie,
    );
    await request('/api/favorites', { method: 'POST', json: { questionId: 'analytic-03' } }, studentCookie);

    const users = await json(await request('/api/admin/users?q=stu', {}, adminCookie));
    expect(users.data).toHaveLength(1);
    const row = users.data[0];
    expect(row.email).toBe('stu@example.com');
    expect(row.displayName).toBe('小明');
    expect(row.role).toBe('user');
    expect(row.totalAttempts).toBe(1);
    expect(row.correctAttempts).toBe(0);
    expect(row.wrongCount).toBe(1);
    expect(row.favoriteCount).toBe(1);
    expect(row.lastActiveAt).toBeTruthy();
    expect(row.password_hash).toBeUndefined();
    expect(row.password_salt).toBeUndefined();

    const filtered = await json(await request('/api/admin/users?role=admin', {}, adminCookie));
    expect(filtered.data).toHaveLength(1);
    expect(filtered.data[0].email).toBe('admin-u@example.com');

    const weak = await request(
      '/api/admin/users/' + studentId + '/reset-password',
      { method: 'POST', json: { newPassword: '123' } },
      adminCookie,
    );
    expect(weak.status).toBe(400);

    const adminMe = await json(await request('/api/auth/me', {}, adminCookie));
    const selfReset = await request(
      '/api/admin/users/' + adminMe.data.user.id + '/reset-password',
      { method: 'POST', json: { newPassword: 'NewPass2026' } },
      adminCookie,
    );
    expect(selfReset.status).toBe(400);

    const reset = await request(
      '/api/admin/users/' + studentId + '/reset-password',
      { method: 'POST', json: { newPassword: 'NewPass2026' } },
      adminCookie,
    );
    expect(reset.status).toBe(200);
    expect((await json(await request('/api/auth/me', {}, studentCookie))).data.user).toBeNull();

    const oldLogin = await request('/api/auth/login', {
      method: 'POST',
      json: { email: 'stu@example.com', password: 'Math2026abc' },
    });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request('/api/auth/login', {
      method: 'POST',
      json: { email: 'stu@example.com', password: 'NewPass2026' },
    });
    expect(newLogin.status).toBe(200);

    const promoted = await json(
      await request(
        '/api/admin/users/' + studentId + '/role',
        { method: 'PATCH', json: { role: 'admin' } },
        adminCookie,
      ),
    );
    expect(promoted.data.role).toBe('admin');
    expect(promoted.data.totalAttempts).toBe(1);

    const selfRole = await request(
      '/api/admin/users/' + adminMe.data.user.id + '/role',
      { method: 'PATCH', json: { role: 'user' } },
      adminCookie,
    );
    expect(selfRole.status).toBe(400);

    const demoted = await json(
      await request(
        '/api/admin/users/' + studentId + '/role',
        { method: 'PATCH', json: { role: 'user' } },
        adminCookie,
      ),
    );
    expect(demoted.data.role).toBe('user');
  });

  it('lets a user change their own password and keeps the current session', async () => {
    const reg = await request('/api/auth/register', {
      method: 'POST',
      json: { email: 'self@example.com', password: 'Math2026abc' },
    });
    const cookieA = sessionCookie(reg);
    const login = await request('/api/auth/login', {
      method: 'POST',
      json: { email: 'self@example.com', password: 'Math2026abc' },
    });
    const cookieB = sessionCookie(login);

    const unauth = await request('/api/auth/password', {
      method: 'POST',
      json: { currentPassword: 'Math2026abc', newPassword: 'NewPass2026' },
    });
    expect(unauth.status).toBe(401);

    const wrong = await request(
      '/api/auth/password',
      { method: 'POST', json: { currentPassword: 'Wrong2026abc', newPassword: 'NewPass2026' } },
      cookieA,
    );
    expect(wrong.status).toBe(400);

    const weak = await request(
      '/api/auth/password',
      { method: 'POST', json: { currentPassword: 'Math2026abc', newPassword: '123' } },
      cookieA,
    );
    expect(weak.status).toBe(400);

    const same = await request(
      '/api/auth/password',
      { method: 'POST', json: { currentPassword: 'Math2026abc', newPassword: 'Math2026abc' } },
      cookieA,
    );
    expect(same.status).toBe(400);

    const changed = await request(
      '/api/auth/password',
      { method: 'POST', json: { currentPassword: 'Math2026abc', newPassword: 'NewPass2026' } },
      cookieA,
    );
    expect(changed.status).toBe(200);

    expect((await json(await request('/api/auth/me', {}, cookieA))).data.user.email).toBe('self@example.com');
    expect((await json(await request('/api/auth/me', {}, cookieB))).data.user).toBeNull();

    expect(
      (
        await request('/api/auth/login', {
          method: 'POST',
          json: { email: 'self@example.com', password: 'Math2026abc' },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await request('/api/auth/login', {
          method: 'POST',
          json: { email: 'self@example.com', password: 'NewPass2026' },
        })
      ).status,
    ).toBe(200);
  });

  it('accepts LaTeX row breaks in environments but rejects double-escaped commands', async () => {
    const cookie = await setupAdmin('admin-latex@example.com');

    const accepted = await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'intermediate',
          stemMd:
            '已知函数 $f(x)=\\begin{cases} 2^x, & x\\le 0 \\\\ x+1, & x>0 \\end{cases}$，求 $f(f(-1))$。',
          answer: '$\\frac{3}{2}$',
          solutionMd:
            '由 $f(-1)=2^{-1}=\\frac{1}{2}$，得 $f\\left(\\frac{1}{2}\\right)=\\frac{1}{2}+1=\\frac{3}{2}$。',
          tags: ['分段函数'],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(accepted.status).toBe(200);

    const rejected = await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: '计算 $\\\\frac{1}{2}$',
          answer: '$\\frac{1}{2}$',
          solutionMd: '直接计算。',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(rejected.status).toBe(400);
  });
});

describe('media upload, serving and OCR API', () => {
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);

  function createFakeMedia() {
    const store = new Map<string, { bytes: Uint8Array; contentType: string }>();
    const deleted: string[] = [];
    const bucket = {
      async put(
        key: string,
        value: ArrayBuffer | ArrayBufferView | string,
        options?: { httpMetadata?: { contentType?: string } },
      ) {
        let bytes: Uint8Array;
        if (typeof value === 'string') bytes = new TextEncoder().encode(value);
        else if (value instanceof ArrayBuffer) bytes = new Uint8Array(value.slice(0));
        else {
          const view = value as ArrayBufferView;
          bytes = new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength));
        }
        store.set(key, {
          bytes: new Uint8Array(bytes),
          contentType: options?.httpMetadata?.contentType ?? 'application/octet-stream',
        });
      },
      async get(key: string) {
        const item = store.get(key);
        if (!item) return null;
        const copy = new Uint8Array(item.bytes);
        return {
          body: new Response(copy).body,
          httpMetadata: { contentType: item.contentType },
          httpEtag: `"${key}"`,
          async arrayBuffer() {
            return copy.buffer.slice(0);
          },
        };
      },
      async delete(keys: string | string[]) {
        for (const key of Array.isArray(keys) ? keys : [keys]) {
          deleted.push(key);
          store.delete(key);
        }
      },
    };
    return { store, deleted, bucket: bucket as unknown as R2Bucket };
  }

  async function setupAdmin(email: string): Promise<string> {
    const reg = await request('/api/auth/register', {
      method: 'POST',
      json: { email, password: 'Math2026abc', displayName: '媒体管理员' },
    });
    const cookie = sessionCookie(reg);
    const res = await request(
      '/api/admin/setup',
      { method: 'POST', json: { setupKey: 'mathquest-dev-admin' } },
      cookie,
    );
    expect(res.status).toBe(200);
    return cookie;
  }

  function imageForm(field: string, bytes: Uint8Array, name = 'formula.png', type = 'image/png') {
    const form = new FormData();
    form.append(field, new File([bytes.buffer as ArrayBuffer], name, { type }));
    return form;
  }

  it('allows anonymous media reads and requires admin role to upload or run OCR', async () => {
    const unbound = await request('/api/media/questions/00000000-0000-0000-0000-000000000000.png');
    expect(unbound.status).toBe(503);

    const reader = await registerUser('media-reader@example.com');
    const readerUnbound = await request(
      '/api/media/questions/00000000-0000-0000-0000-000000000000.png',
      {},
      reader,
    );
    expect(readerUnbound.status).toBe(503);

    env = { ...env, MEDIA: createFakeMedia().bucket };
    const missing = await request('/api/media/questions/00000000-0000-0000-0000-000000000000.png');
    expect(missing.status).toBe(404);

    const uploadForbidden = await request(
      '/api/admin/uploads',
      { method: 'POST', body: imageForm('file', pngBytes) },
      reader,
    );
    expect(uploadForbidden.status).toBe(403);
    expect((await json(uploadForbidden)).error.code).toBe('FORBIDDEN');

    const ocrForbidden = await request(
      '/api/admin/ocr',
      { method: 'POST', body: imageForm('image', pngBytes) },
      reader,
    );
    expect(ocrForbidden.status).toBe(403);

    const anonUpload = await request('/api/admin/uploads', { method: 'POST' });
    expect(anonUpload.status).toBe(401);
    const anonOcr = await request('/api/admin/ocr', { method: 'POST' });
    expect(anonOcr.status).toBe(401);
  });

  it('returns 503 when R2 media bucket is not bound', async () => {
    const cookie = await setupAdmin('media-nobucket@example.com');
    const res = await request(
      '/api/admin/uploads',
      { method: 'POST', body: imageForm('file', pngBytes) },
      cookie,
    );
    expect(res.status).toBe(503);
    expect((await json(res)).error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('uploads a validated image to R2 and serves it publicly', async () => {
    const cookie = await setupAdmin('media-upload@example.com');
    const media = createFakeMedia();
    env = { ...env, MEDIA: media.bucket };

    const badType = await request(
      '/api/admin/uploads',
      { method: 'POST', body: imageForm('file', new TextEncoder().encode('not an image'), 'x.png') },
      cookie,
    );
    expect(badType.status).toBe(400);

    const badMime = await request(
      '/api/admin/uploads',
      { method: 'POST', body: imageForm('file', pngBytes, 'x.txt', 'text/plain') },
      cookie,
    );
    expect(badMime.status).toBe(400);

    const tooBig = await request(
      '/api/admin/uploads',
      { method: 'POST', body: imageForm('file', new Uint8Array(5 * 1024 * 1024 + 1), 'big.png') },
      cookie,
    );
    expect(tooBig.status).toBe(400);

    const uploaded = await json(
      await request(
        '/api/admin/uploads',
        { method: 'POST', body: imageForm('file', pngBytes) },
        cookie,
      ),
    );
    expect(uploaded.data.url).toMatch(/^\/api\/media\/questions\/[a-f0-9-]+\.png$/);
    expect(uploaded.data.contentType).toBe('image/png');
    expect(uploaded.data.size).toBe(pngBytes.length);
    expect(media.store.has(uploaded.data.key)).toBe(true);

    const served = await request(uploaded.data.url);
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await served.arrayBuffer())[0]).toBe(0x89);

    const traversal = await request('/api/media/questions%2F..%2Fsecret.png', {}, cookie);
    expect(traversal.status).toBe(404);
    const missing = await request('/api/media/questions/00000000-0000-0000-0000-000000000000.png', {}, cookie);
    expect(missing.status).toBe(404);
  });

  it('cleans OCR output from fences, dollar delimiters and double-escaped commands', () => {
    expect(normalizeOcrLatex('```latex\n\\frac{\\sqrt{3}}{2}\n```')).toBe('\\frac{\\sqrt{3}}{2}');
    expect(normalizeOcrLatex('$$x^2+y^2=1$$')).toBe('x^2+y^2=1');
    expect(normalizeOcrLatex('公式：$\\log_2 3>\\frac{3}{2}$')).toBe('\\log_2 3>\\frac{3}{2}');
    expect(normalizeOcrLatex('\\\\frac{1}{2}+\\\\sqrt{2}')).toBe('\\frac{1}{2}+\\sqrt{2}');
    expect(normalizeOcrLatex('\\begin{aligned}a&=1\\\\ b&=2\\end{aligned}')).toBe(
      '\\begin{aligned}a&=1\\\\ b&=2\\end{aligned}',
    );
  });

  it('recognizes formulas through Workers AI and returns cleaned LaTeX', async () => {
    const cookie = await setupAdmin('media-ocr@example.com');
    const calls: Array<{ model: string; inputs: Record<string, unknown> }> = [];
    env = {
      ...env,
      AI: {
        async run(model, inputs) {
          calls.push({ model, inputs });
          return {
            choices: [
              { message: { content: '```latex\n\\frac{\\sqrt{3}}{2}\n```' } },
            ],
          };
        },
      },
    };

    const res = await request(
      '/api/admin/ocr',
      { method: 'POST', body: imageForm('image', pngBytes) },
      cookie,
    );
    expect(res.status).toBe(200);
    const payload = await json(res);
    expect(payload.data).toEqual({ latex: '\\frac{\\sqrt{3}}{2}', model: '@cf/qwen/qwen3.8-27b' });
    expect(calls).toHaveLength(1);
    expect(calls[0].model).toBe('@cf/qwen/qwen3.8-27b');
    expect(calls[0].inputs.reasoning_effort).toBe('low');
    const messages = calls[0].inputs.messages as Array<{
      role: string;
      content: Array<{ type: string; image_url?: { url: string }; text?: string }>;
    }>;
    const imagePart = messages[0].content.find((part) => part.type === 'image_url');
    expect(imagePart?.image_url?.url.startsWith('data:image/png;base64,')).toBe(true);

    // 兼容 { response } 返回格式，并支持自定义 OCR_MODEL
    env = {
      ...env,
      OCR_MODEL: 'custom/model',
      AI: {
        async run() {
          return { response: '$$x^2$$' };
        },
      },
    };
    const custom = await json(
      await request('/api/admin/ocr', { method: 'POST', body: imageForm('image', pngBytes) }, cookie),
    );
    expect(custom.data).toEqual({ latex: 'x^2', model: 'custom/model' });

    env = { ...env, AI: undefined };
    const noAi = await request(
      '/api/admin/ocr',
      { method: 'POST', body: imageForm('image', pngBytes) },
      cookie,
    );
    expect(noAi.status).toBe(503);

    env = {
      ...env,
      AI: {
        async run() {
          throw new Error('model unavailable');
        },
      },
    };
    const failed = await request(
      '/api/admin/ocr',
      { method: 'POST', body: imageForm('image', pngBytes) },
      cookie,
    );
    expect(failed.status).toBe(502);
    expect((await json(failed)).error.code).toBe('UPSTREAM_ERROR');
  });

  it('extracts only same-origin image keys from content text', () => {
    const id = '12345678-1234-1234-1234-1234567890ab';
    expect(
      extractMediaKeys(
        `![图一](/api/media/questions/${id}.png) 以及重复 /api/media/questions/${id}.png`,
      ),
    ).toEqual([`questions/${id}.png`]);
    expect(extractMediaKeys(`![外链](https://evil.example/api/media/questions/${id}.png)`)).toEqual([]);
    expect(
      extractMediaKeys('![其他](/api/media/other/x.png) /api/media/questions/../../secret.png'),
    ).toEqual([]);
    expect(extractMediaKeys(null)).toEqual([]);
  });

  it('cleans up unreferenced R2 images when questions are updated or deleted', async () => {
    const cookie = await setupAdmin('media-cleanup-q@example.com');
    const media = createFakeMedia();
    env = { ...env, MEDIA: media.bucket };

    const upload = async () => {
      const res = await request(
        '/api/admin/uploads',
        { method: 'POST', body: imageForm('file', pngBytes) },
        cookie,
      );
      expect(res.status).toBe(200);
      return (await json(res)).data as { key: string; url: string };
    };
    const first = await upload();
    const second = await upload();
    const third = await upload();

    await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          id: 'media-clean-q1',
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: `看图 ![图一](${first.url})`,
          answer: '1',
          solutionMd: `解析 ![图二](${second.url})`,
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(media.store.has(first.key)).toBe(true);
    expect(media.store.has(second.key)).toBe(true);

    // 更新：移除的图二被清理，保留与新加的图一/图三不受影响
    const updated = await request(
      '/api/admin/questions/media-clean-q1',
      {
        method: 'PUT',
        json: {
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: `换图 ![图一](${first.url}) 与 ![图三](${third.url})`,
          answer: '1',
          solutionMd: '纯文字解析',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    expect(updated.status).toBe(200);
    expect(media.store.has(first.key)).toBe(true);
    expect(media.store.has(second.key)).toBe(false);
    expect(media.store.has(third.key)).toBe(true);
    expect(media.deleted).toContain(second.key);

    // 图三被另一道题共用：删掉第一题时保留图三，仅清理已无引用的图一
    await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          id: 'media-clean-q2',
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: `共用图片 ![图三](${third.url})`,
          answer: '1',
          solutionMd: '解析',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );
    const deleted1 = await json(
      await request('/api/admin/questions/media-clean-q1', { method: 'DELETE' }, cookie),
    );
    expect(deleted1.data).toEqual({ deleted: true, mediaDeleted: 1 });
    expect(media.store.has(first.key)).toBe(false);
    expect(media.store.has(third.key)).toBe(true);

    const deleted2 = await json(
      await request('/api/admin/questions/media-clean-q2', { method: 'DELETE' }, cookie),
    );
    expect(deleted2.data).toEqual({ deleted: true, mediaDeleted: 1 });
    expect(media.store.has(third.key)).toBe(false);
  });

  it('cleans up R2 images removed from or deleted with method cards', async () => {
    const cookie = await setupAdmin('media-cleanup-m@example.com');
    const media = createFakeMedia();
    env = { ...env, MEDIA: media.bucket };

    const upload = async () => {
      const res = await request(
        '/api/admin/uploads',
        { method: 'POST', body: imageForm('file', pngBytes) },
        cookie,
      );
      expect(res.status).toBe(200);
      return (await json(res)).data as { key: string; url: string };
    };
    const summaryImg = await upload();
    const exampleImg = await upload();
    const stepImg = await upload();

    await request(
      '/api/admin/methods',
      {
        method: 'POST',
        json: {
          id: 'media-clean-m1',
          title: '配图方法卡',
          summary: `导语 ![图](${summaryImg.url})`,
          steps: ['第一步'],
          exampleMd: `例题 ![图](${exampleImg.url})`,
          pitfallMd: '',
          questionIds: [],
          status: 'draft',
        },
      },
      cookie,
    );

    // 更新：移除例题图与清理，换上的步骤图保留，导语图保留
    const updated = await request(
      '/api/admin/methods/media-clean-m1',
      {
        method: 'PUT',
        json: {
          title: '配图方法卡（修订）',
          summary: `导语 ![图](${summaryImg.url})`,
          steps: [`第一步 ![图](${stepImg.url})`],
          exampleMd: '',
          pitfallMd: '',
          questionIds: [],
          status: 'published',
        },
      },
      cookie,
    );
    expect(updated.status).toBe(200);
    expect(media.store.has(exampleImg.key)).toBe(false);
    expect(media.store.has(summaryImg.key)).toBe(true);
    expect(media.store.has(stepImg.key)).toBe(true);

    // 导语图被第二张卡片共用：删第一张时保留共用图，清理步骤图
    await request(
      '/api/admin/methods',
      {
        method: 'POST',
        json: {
          id: 'media-clean-m2',
          title: '共用配图卡片',
          summary: '导语',
          pitfallMd: `易错 ![图](${summaryImg.url})`,
          questionIds: [],
          status: 'draft',
        },
      },
      cookie,
    );
    const deleted1 = await json(
      await request('/api/admin/methods/media-clean-m1', { method: 'DELETE' }, cookie),
    );
    expect(deleted1.data).toEqual({ deleted: true, mediaDeleted: 1 });
    expect(media.store.has(stepImg.key)).toBe(false);
    expect(media.store.has(summaryImg.key)).toBe(true);

    const deleted2 = await json(
      await request('/api/admin/methods/media-clean-m2', { method: 'DELETE' }, cookie),
    );
    expect(deleted2.data).toEqual({ deleted: true, mediaDeleted: 1 });
    expect(media.store.has(summaryImg.key)).toBe(false);
  });

  it('still deletes content when the R2 bucket binding is missing', async () => {
    const cookie = await setupAdmin('media-cleanup-nobucket@example.com');
    const media = createFakeMedia();
    env = { ...env, MEDIA: media.bucket };
    const uploaded = (
      await json(
        await request(
          '/api/admin/uploads',
          { method: 'POST', body: imageForm('file', pngBytes) },
          cookie,
        ),
      )
    ).data as { key: string; url: string };

    await request(
      '/api/admin/questions',
      {
        method: 'POST',
        json: {
          id: 'media-nobucket-q',
          kpId: 'kp-func',
          type: 'blank',
          difficulty: 'basic',
          stemMd: `图 ![图](${uploaded.url})`,
          answer: '1',
          solutionMd: '解析',
          tags: [],
          status: 'draft',
        },
      },
      cookie,
    );

    env = { ...env, MEDIA: undefined };
    const res = await request('/api/admin/questions/media-nobucket-q', { method: 'DELETE' }, cookie);
    expect(res.status).toBe(200);
    expect((await json(res)).data).toEqual({ deleted: true, mediaDeleted: 0 });
    expect(media.store.has(uploaded.key)).toBe(true);
  });
});

describe('admin batch import API', () => {
  async function setupAdmin(email: string): Promise<string> {
    const reg = await request('/api/auth/register', {
      method: 'POST',
      json: { email, password: 'Math2026abc', displayName: '导入管理员' },
    });
    const cookie = sessionCookie(reg);
    const res = await request(
      '/api/admin/setup',
      { method: 'POST', json: { setupKey: 'mathquest-dev-admin' } },
      cookie,
    );
    expect(res.status).toBe(200);
    return cookie;
  }

  function blankQuestion(id: string, overrides: Record<string, unknown> = {}) {
    return {
      id,
      kpId: 'kp-func',
      type: 'blank',
      difficulty: 'basic',
      stemMd: '若 $x+1=2$，则 $x=$ ________。',
      answer: '1',
      solutionMd: '移项得 $x=1$。',
      source: '批量导入',
      tags: ['测试'],
      ...overrides,
    };
  }

  it('guards import route by role', async () => {
    const anon = await request('/api/admin/import', {
      method: 'POST',
      json: { content: '[]' },
    });
    expect(anon.status).toBe(401);
    const reader = await registerUser('import-reader@example.com');
    const forbidden = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: '[]' } },
      reader,
    );
    expect(forbidden.status).toBe(403);
    expect((await json(forbidden)).error.code).toBe('FORBIDDEN');
  });

  it('previews and imports JSON drafts with generated IDs and forced draft status', async () => {
    const cookie = await setupAdmin('admin-import-json@example.com');
    const payload = {
      questions: [
        {
          id: 'imp-json-q1',
          kpId: 'kp-func',
          type: 'choice',
          difficulty: 'basic',
          stemMd: '若 $x^2=4$，则 $x=$（  ）',
          optionsJson: ['$2$', '$-2$', '$\\pm 2$', '$4$'],
          answer: 'C',
          solutionMd: '由 $x^2=4$ 得 $x=\\pm 2$。',
          source: '批量导入测试',
          tags: ['方程', '方程'],
          status: 'published',
        },
        {
          kp_id: 'kp-seq',
          type: 'blank',
          difficulty: 'intermediate',
          stem_md: '等差数列中 $a_1=1$，$d=2$，则 $a_5=$ ________。',
          answer: '9',
          solution_md: '$a_5=a_1+4d=1+8=9$。',
          tags_json: '["数列","数列"]',
        },
      ],
      methods: [
        {
          id: 'imp-json-m1',
          title: '批量导入方法',
          tagline: '测试用方法卡片',
          summary: '由 $x^2=4$ 可得 $x=\\pm 2$。',
          steps: ['写出方程', '开平方'],
          formulas: [{ latex: 'x^2=a', caption: '开平方' }],
          exampleMd: '例：$x^2=9$ 的解为 $\\pm 3$。',
          pitfallMd: '注意正负号。',
          questionIds: ['imp-json-q1'],
          sortOrder: 7,
          status: 'published',
        },
      ],
    };

    const dry = await json(
      await request(
        '/api/admin/import',
        { method: 'POST', json: { content: JSON.stringify(payload), dryRun: true } },
        cookie,
      ),
    );
    expect(dry.data.dryRun).toBe(true);
    expect(dry.data.format).toBe('json');
    expect(dry.data.questions).toEqual({ total: 2, willImport: 2, imported: 0, skipped: 0, failed: 0 });
    expect(dry.data.methods).toEqual({ total: 1, willImport: 1, imported: 0, skipped: 0, failed: 0 });
    expect(dry.data.knowledgePoints.total).toBe(0);
    expect(dry.data.errors).toEqual([]);
    expect(dry.data.createdIds).toEqual({ questions: [], methods: [], knowledgePoints: [] });
    expect((await json(await request('/api/admin/questions?q=imp-json-q1', {}, cookie))).meta.total).toBe(0);

    const imported = await json(
      await request(
        '/api/admin/import',
        { method: 'POST', json: { content: JSON.stringify(payload) } },
        cookie,
      ),
    );
    expect(imported.data.dryRun).toBe(false);
    expect(imported.data.questions).toEqual({ total: 2, willImport: 2, imported: 2, skipped: 0, failed: 0 });
    expect(imported.data.methods).toEqual({ total: 1, willImport: 1, imported: 1, skipped: 0, failed: 0 });
    expect(imported.data.createdIds.questions[0]).toBe('imp-json-q1');
    expect(imported.data.createdIds.questions[1]).toMatch(/^q-[a-f0-9]{8}$/);
    expect(imported.data.createdIds.methods).toEqual(['imp-json-m1']);

    const q1 = await json(await request('/api/admin/questions/imp-json-q1', {}, cookie));
    expect(q1.data.status).toBe('draft');
    expect(q1.data.tags).toEqual(['方程']);
    expect(q1.data.source).toBe('批量导入测试');
    expect(q1.data.optionsJson).toHaveLength(4);

    const generated = await json(
      await request(`/api/admin/questions/${imported.data.createdIds.questions[1]}`, {}, cookie),
    );
    expect(generated.data.kpId).toBe('kp-seq');
    expect(generated.data.status).toBe('draft');
    expect(generated.data.source).toBe('原创');
    expect(generated.data.tags).toEqual(['数列']);
    expect(generated.data.optionsJson).toBeNull();

    const method = await json(await request('/api/admin/methods/imp-json-m1', {}, cookie));
    expect(method.data.status).toBe('draft');
    expect(method.data.sortOrder).toBe(7);
    expect(method.data.questionIds).toEqual(['imp-json-q1']);
    expect(method.data.formulas[0].latex).toBe('x^2=a');

    // 草稿不进入公开接口
    expect((await json(await request('/api/questions?pageSize=50', {}, cookie))).meta.total).toBe(418);
    expect((await json(await request('/api/methods', {}, cookie))).data).toHaveLength(152);
    const overview = await json(await request('/api/admin/overview', {}, cookie));
    expect(overview.data.questions).toEqual({ total: 420, published: 418, draft: 2 });
    expect(overview.data.methods).toEqual({ total: 153, published: 152, draft: 1 });
  });

  it('handles knowledge point dependencies, existing IDs and per-item validation errors', async () => {
    const cookie = await setupAdmin('admin-import-validate@example.com');
    const payload = {
      knowledgePoints: [
        { id: 'kp-new-root', name: '新板块' },
        { id: 'kp-new-child', name: '新子类', parentId: 'kp-new-root', sortOrder: 2 },
        { id: 'kp-func', name: '重复已有' },
        { id: 'kp-bad-parent', name: '父级缺失', parentId: 'kp-missing' },
      ],
      questions: [
        blankQuestion('imp-kp-q1', { kpId: 'kp-new-child' }),
        blankQuestion('imp-bad-kp-q', { kpId: 'kp-nope' }),
        blankQuestion('func-01', { stemMd: '尝试覆盖已有题目' }),
        blankQuestion('imp-bad-choice', {
          type: 'choice',
          optionsJson: ['只有一个选项'],
          answer: 'A',
        }),
      ],
      methods: [
        { id: 'imp-kp-m1', title: '引用新题', summary: '导语', questionIds: ['imp-kp-q1'] },
        { id: 'imp-kp-m2', title: '引用缺失题', summary: '导语', questionIds: ['no-such-q'] },
      ],
    };

    const res = await json(
      await request(
        '/api/admin/import',
        { method: 'POST', json: { content: JSON.stringify(payload), dryRun: true } },
        cookie,
      ),
    );
    expect(res.data.knowledgePoints).toEqual({ total: 4, willImport: 2, imported: 0, skipped: 1, failed: 1 });
    expect(res.data.questions).toEqual({ total: 4, willImport: 1, imported: 0, skipped: 1, failed: 2 });
    expect(res.data.methods).toEqual({ total: 2, willImport: 1, imported: 0, skipped: 0, failed: 1 });
    expect(res.data.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'knowledgePoint',
          id: 'kp-bad-parent',
          message: '父级知识点不存在或存在循环引用：kp-missing',
        }),
        expect.objectContaining({ kind: 'question', id: 'imp-bad-kp-q', message: '知识点不存在：kp-nope' }),
        expect.objectContaining({ kind: 'question', id: 'imp-bad-choice', message: '选择题至少需要 2 个选项' }),
        expect.objectContaining({ kind: 'method', id: 'imp-kp-m2', message: '关联题目不存在：no-such-q' }),
      ]),
    );
    expect(res.data.skipped).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'knowledgePoint', id: 'kp-func', message: '知识点 ID 已存在，已跳过' }),
        expect.objectContaining({ kind: 'question', id: 'func-01', message: '题目 ID 已存在，已跳过' }),
      ]),
    );

    const imported = await json(
      await request(
        '/api/admin/import',
        { method: 'POST', json: { content: JSON.stringify(payload) } },
        cookie,
      ),
    );
    expect(imported.data.knowledgePoints.imported).toBe(2);
    expect(imported.data.questions.imported).toBe(1);
    expect(imported.data.methods.imported).toBe(1);
    expect(imported.data.createdIds.knowledgePoints).toEqual(['kp-new-root', 'kp-new-child']);

    const kps = await json(await request('/api/knowledge-points', {}, cookie));
    const child = kps.data.find((item: any) => item.id === 'kp-new-child');
    expect(child).toMatchObject({ name: '新子类', parentId: 'kp-new-root', sortOrder: 2 });
    expect(kps.data).toHaveLength(9);

    const importedQuestion = await json(await request('/api/admin/questions/imp-kp-q1', {}, cookie));
    expect(importedQuestion.data.kpId).toBe('kp-new-child');
    expect(importedQuestion.data.status).toBe('draft');
    const method = await json(await request('/api/admin/methods/imp-kp-m1', {}, cookie));
    expect(method.data.status).toBe('draft');

    // 既有已发布题目未被覆盖
    const existing = await json(await request('/api/questions/func-01', {}, cookie));
    expect(existing.data.stemMd).not.toBe('尝试覆盖已有题目');
    expect(existing.data.status).toBe('published');
  });

  it('rejects duplicate IDs in one payload and reports malformed input', async () => {
    const cookie = await setupAdmin('admin-import-errors@example.com');

    const duplicate = await json(
      await request(
        '/api/admin/import',
        {
          method: 'POST',
          json: {
            content: JSON.stringify({
              questions: [blankQuestion('imp-dup-01'), blankQuestion('imp-dup-01')],
            }),
            dryRun: true,
          },
        },
        cookie,
      ),
    );
    expect(duplicate.data.questions).toEqual({ total: 2, willImport: 1, imported: 0, skipped: 0, failed: 1 });
    expect(duplicate.data.errors[0].message).toContain('题目 ID 在本次导入中重复');

    const badJson = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: '[{"broken": true' } },
      cookie,
    );
    expect(badJson.status).toBe(400);
    expect((await json(badJson)).error.message).toContain('JSON 解析失败');

    const noFields = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: '{"other": []}' } },
      cookie,
    );
    expect(noFields.status).toBe(400);
    expect((await json(noFields)).error.message).toContain('未找到 questions');

    const badSuffix = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: 'INSERT INTO questions (id) VALUES (\'x\'); UPDATE questions SET status = \'published\';' } },
      cookie,
    );
    expect(badSuffix.status).toBe(400);
    expect((await json(badSuffix)).error.message).toContain('仅支持 INSERT');

    const drop = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: 'DROP TABLE questions;' } },
      cookie,
    );
    expect(drop.status).toBe(400);

    const badColumn = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: "INSERT INTO questions (id, nope) VALUES ('x', 'y');" } },
      cookie,
    );
    expect(badColumn.status).toBe(400);
    expect((await json(badColumn)).error.message).toContain('不存在列 nope');

    const tooMany = Array.from({ length: 201 }, (_, index) => blankQuestion(`imp-limit-${index}`));
    const overLimit = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: JSON.stringify(tooMany), dryRun: true } },
      cookie,
    );
    expect(overLimit.status).toBe(400);
    expect((await json(overLimit)).error.message).toContain('单次最多导入 200 道题目');
  });

  it('parses and imports SQL INSERT statements with LaTeX, escaped quotes and NULLs', async () => {
    const cookie = await setupAdmin('admin-import-sql@example.com');
    const sql = String.raw`
-- SQL 批量导入测试
INSERT INTO knowledge_points (id, subject, stage, name, parent_id, sort_order) VALUES
  ('kp-sql-new', '数学', '高中', 'SQL 导入知识点', NULL, 9);

INSERT INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json, status)
VALUES
  ('imp-sql-q1', 'kp-sql-new', 'blank', 'basic', '计算 $\frac{1}{2}+\frac{1}{3}$ 的值。', NULL, '$\frac{5}{6}$', '通分得 $\frac{3}{6}+\frac{2}{6}=\frac{5}{6}$。', 'SQL 试卷''2026''', '["分数","通分"]', 'published'),
  ('imp-sql-q2', 'kp-func', 'choice', 'intermediate', '函数 $f(x)=\sqrt{x}$ 的定义域是（  ）', '["$[0,+\\infty)$","$(-\\infty,0]$"]', 'A', '根号内非负。', 'SQL 脚本', '["定义域"]', 'draft');

/* 方法卡片引用同一批导入的题目 */
INSERT OR IGNORE INTO methods (id, title, tagline, summary, steps_json, formulas_json, example_md, pitfall_md, question_ids_json, sort_order)
VALUES ('imp-sql-m1', 'SQL 导入方法', '含公式', '导语含 $a^2+b^2=c^2$。', '["第一步","第二步"]', '[{"latex":"a^2+b^2=c^2","caption":"勾股定理"}]', '例：$3^2+4^2=5^2$。', '注意斜边最大。', '["imp-sql-q1"]', 3);
`;

    const dry = await json(
      await request(
        '/api/admin/import',
        { method: 'POST', json: { content: sql, format: 'auto', dryRun: true } },
        cookie,
      ),
    );
    expect(dry.data.format).toBe('sql');
    expect(dry.data.knowledgePoints).toEqual({ total: 1, willImport: 1, imported: 0, skipped: 0, failed: 0 });
    expect(dry.data.questions).toEqual({ total: 2, willImport: 2, imported: 0, skipped: 0, failed: 0 });
    expect(dry.data.methods).toEqual({ total: 1, willImport: 1, imported: 0, skipped: 0, failed: 0 });
    expect(dry.data.errors).toEqual([]);
    expect((await json(await request('/api/admin/questions?q=imp-sql', {}, cookie))).meta.total).toBe(0);

    const imported = await json(
      await request('/api/admin/import', { method: 'POST', json: { content: sql } }, cookie),
    );
    expect(imported.data.createdIds).toEqual({
      questions: ['imp-sql-q1', 'imp-sql-q2'],
      methods: ['imp-sql-m1'],
      knowledgePoints: ['kp-sql-new'],
    });

    const q1 = await json(await request('/api/admin/questions/imp-sql-q1', {}, cookie));
    expect(q1.data.kpId).toBe('kp-sql-new');
    expect(q1.data.status).toBe('draft');
    expect(q1.data.stemMd).toBe('计算 $\\frac{1}{2}+\\frac{1}{3}$ 的值。');
    expect(q1.data.answer).toBe('$\\frac{5}{6}$');
    expect(q1.data.source).toBe("SQL 试卷'2026'");
    expect(q1.data.tags).toEqual(['分数', '通分']);
    expect(q1.data.optionsJson).toBeNull();

    const q2 = await json(await request('/api/admin/questions/imp-sql-q2', {}, cookie));
    expect(q2.data.optionsJson).toEqual(['$[0,+\\infty)$', '$(-\\infty,0]$']);
    expect(q2.data.status).toBe('draft');

    const method = await json(await request('/api/admin/methods/imp-sql-m1', {}, cookie));
    expect(method.data.status).toBe('draft');
    expect(method.data.sortOrder).toBe(3);
    expect(method.data.questionIds).toEqual(['imp-sql-q1']);
    expect(method.data.steps).toEqual(['第一步', '第二步']);
    expect(method.data.formulas[0]).toEqual({ latex: 'a^2+b^2=c^2', caption: '勾股定理' });

    // 导入后仍为草稿，公开端不可见
    expect((await json(await request('/api/questions?pageSize=50', {}, cookie))).meta.total).toBe(418);
    expect((await json(await request('/api/methods', {}, cookie))).data).toHaveLength(152);

    // SQL 中不支持事务控制等非 INSERT 语句
    const transaction = await request(
      '/api/admin/import',
      { method: 'POST', json: { content: "BEGIN TRANSACTION; INSERT INTO questions (id) VALUES ('x'); COMMIT;" } },
      cookie,
    );
    expect(transaction.status).toBe(400);
  });
});
