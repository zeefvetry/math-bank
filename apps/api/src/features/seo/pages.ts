import { Hono, type Context } from 'hono';
import katex from 'katex';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type Question,
} from '@math-quest/shared';
import { AppError } from '../../errors';
import type { AppEnv } from '../../middleware';
import { getQuestionById } from '../questions/service';

/** 站点规范域名（与 index.html canonical / sitemap / robots 保持一致） */
const SITE_URL = 'https://gzsx.us.ci';
const SITE_NAME = 'MathQuest 高中数学题库';
const SITE_TITLE = 'MathQuest · 高中数学题库与智能刷题';
const SITE_DESCRIPTION =
  '覆盖函数、数列、立体几何、解析几何、概率统计与导数的原创高中数学题库，支持公式排版、智能刷题与错题本。';

const FALLBACK_SHELL = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${SITE_TITLE}</title>
    <meta name="description" content="${SITE_DESCRIPTION}" />
    <link rel="canonical" href="${SITE_URL}/" />
    <meta name="robots" content="index, follow" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

/** 需要被题目页 meta 覆盖的首页/通用标签，先移除再统一注入 */
const HEAD_STRIP_PATTERNS: RegExp[] = [
  /<title>[\s\S]*?<\/title>\s*/gi,
  /<meta\b[^>]*\bname=["']description["'][^>]*>\s*/gi,
  /<meta\b[^>]*\bname=["']robots["'][^>]*>\s*/gi,
  /<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi,
  /<meta\b[^>]*\bproperty=["']og:(?:title|description|url|type)["'][^>]*>\s*/gi,
  /<meta\b[^>]*\bname=["']twitter:(?:title|description)["'][^>]*>\s*/gi,
  /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
];

const SEO_STYLE = `<style>
.seo-page{max-width:48rem;margin:2rem auto;padding:2.25rem 1.5rem 2.5rem;background:#fafaf7;color:#1c1917;border:1px solid #e7e5e4;border-radius:1.5rem;line-height:1.9;font-family:ui-sans-serif,system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
.seo-page *{box-sizing:border-box}
.seo-crumb{margin:0 0 1rem;font-size:.8125rem;color:#78716c}
.seo-crumb a{color:#b45309;text-decoration:none}
.seo-stem{margin:0 0 1.25rem;font-size:1.125rem;font-weight:500;line-height:2}
.seo-options{display:grid;gap:.6rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin:1rem 0 0;padding:0;list-style:none}
.seo-options li{border:1px solid #e7e5e4;border-radius:.85rem;padding:.65rem .9rem;background:#fdfcf9}
.seo-h2{margin:2rem 0 .75rem;padding-bottom:.5rem;border-bottom:1px solid #e7e5e4;font-size:1rem;color:#b45309}
.seo-answer{margin:0 0 1rem;padding:1rem 1.25rem;border:1px solid #e7e5e4;border-radius:1rem;background:#faf8f3}
.seo-solution{line-height:1.95}
.seo-meta{margin:1.75rem 0 0;padding-top:1rem;border-top:1px solid #e7e5e4;font-size:.8125rem;color:#78716c}
.seo-cta{margin:1.25rem 0 0;font-size:.875rem;color:#57534e}
.seo-cta a{color:#b45309;font-weight:600;text-decoration:none}
.seo-block-math{display:block;margin:.75rem 0;overflow-x:auto}
.seo-page img{max-width:100%;height:auto;border-radius:.75rem}
</style>`;

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 仅允许同源 /api/media/ 下的图片（与前端 richtext 白名单一致） */
const MEDIA_IMAGE_SRC = /^\/api\/media\/[A-Za-z0-9/_.-]+$/;

type RichToken =
  | { type: 'text'; value: string }
  | { type: 'break' }
  | { type: 'inline-math'; latex: string }
  | { type: 'block-math'; latex: string }
  | { type: 'image'; alt: string; src: string };

/** 与 apps/web/src/lib/richtext.ts 保持一致的轻量解析规则 */
function tokenizeRichText(input: string): RichToken[] {
  const tokens: RichToken[] = [];
  let buffer = '';
  const flushText = () => {
    if (buffer) {
      tokens.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  let i = 0;
  while (i < input.length) {
    const char = input[i];

    if (char === '!' && input[i + 1] === '[') {
      const labelEnd = input.indexOf('](', i + 2);
      if (labelEnd !== -1) {
        const srcEnd = input.indexOf(')', labelEnd + 2);
        if (srcEnd !== -1) {
          const alt = input.slice(i + 2, labelEnd);
          const src = input.slice(labelEnd + 2, srcEnd).trim();
          if (MEDIA_IMAGE_SRC.test(src) && !src.includes('..')) {
            flushText();
            tokens.push({ type: 'image', alt, src });
            i = srcEnd + 1;
            continue;
          }
        }
      }
    }

    if (char === '$' && input[i + 1] === '$') {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        const latex = input.slice(i + 2, end).trim();
        if (latex) {
          flushText();
          tokens.push({ type: 'block-math', latex });
          i = end + 2;
          continue;
        }
      }
    }

    if (char === '$') {
      const end = input.indexOf('$', i + 1);
      if (end !== -1) {
        const latex = input.slice(i + 1, end);
        if (latex.trim() && !latex.includes('\n')) {
          flushText();
          tokens.push({ type: 'inline-math', latex });
          i = end + 1;
          continue;
        }
      }
    }

    if (char === '\n') {
      flushText();
      tokens.push({ type: 'break' });
      i += 1;
      continue;
    }

    buffer += char;
    i += 1;
  }

  flushText();
  return tokens;
}

function renderMath(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, { displayMode, throwOnError: false, strict: 'ignore' });
  } catch {
    return `<span class="math-fallback">${escapeHtml(displayMode ? `$$${latex}$$` : `$${latex}$`)}</span>`;
  }
}

export function renderRichTextHtml(input: string): string {
  const html: string[] = [];
  for (const token of tokenizeRichText(input)) {
    switch (token.type) {
      case 'text':
        html.push(escapeHtml(token.value));
        break;
      case 'break':
        html.push('<br />');
        break;
      case 'inline-math':
        html.push(renderMath(token.latex, false));
        break;
      case 'block-math':
        html.push(`<span class="seo-block-math">${renderMath(token.latex, true)}</span>`);
        break;
      case 'image':
        html.push(
          `<img src="${escapeHtml(token.src)}" alt="${escapeHtml(token.alt)}" loading="lazy" />`,
        );
        break;
    }
  }
  return html.join('');
}

/** 移除 LaTeX 记号与图片语法，供 meta 描述、title、JSON-LD 使用 */
export function toPlainText(input: string): string {
  return input
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\$\$([\s\S]*?)\$\$/g, ' $1 ')
    .replace(/\$([^$\n]*?)\$/g, ' $1 ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}

function buildHead(options: {
  title: string;
  description: string;
  canonical: string;
  robots: string;
  jsonLd?: unknown;
}): string {
  const tags = [
    `<title>${escapeHtml(options.title)}</title>`,
    `<meta name="description" content="${escapeHtml(options.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(options.canonical)}" />`,
    `<meta name="robots" content="${options.robots}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${escapeHtml(options.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(options.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(options.canonical)}" />`,
    `<meta name="twitter:title" content="${escapeHtml(options.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(options.description)}" />`,
  ];
  if (options.jsonLd) {
    const serialized = JSON.stringify(options.jsonLd).replace(/</g, '\\u003c');
    tags.push(`<script type="application/ld+json">${serialized}</script>`);
  }
  return tags.join('\n    ');
}

function injectHead(html: string, headHtml: string): string {
  let out = html;
  for (const pattern of HEAD_STRIP_PATTERNS) {
    out = out.replace(pattern, '');
  }
  if (out.includes('</head>')) {
    return out.replace('</head>', `    ${headHtml}\n  </head>`);
  }
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8" />${headHtml}</head><body>${out}</body></html>`;
}

function injectRoot(html: string, bodyHtml: string): string {
  const rootPattern = /<div\s+id=["']root["'][^>]*>/i;
  if (rootPattern.test(html)) {
    return html.replace(rootPattern, (match) => `${match}\n${bodyHtml}`);
  }
  if (/<body[^>]*>/i.test(html)) {
    return html.replace(/<body[^>]*>/i, (match) => `${match}\n${bodyHtml}`);
  }
  return `${bodyHtml}\n${html}`;
}

async function loadShell(c: Context<AppEnv>): Promise<string> {
  const assets = c.env.ASSETS;
  if (assets) {
    try {
      const assetUrl = new URL('/index.html', c.req.url).toString();
      const response = await assets.fetch(new Request(assetUrl, { method: 'GET' }));
      if (response.ok) {
        const html = await response.text();
        if (html) return html;
      }
    } catch {
      // 静态资源读取失败时退回内置壳，至少保证公开页有内容
    }
  }
  return FALLBACK_SHELL;
}

function renderQuestionBody(question: Question): string {
  const typeLabel = QUESTION_TYPE_LABELS[question.type];
  const difficultyLabel = DIFFICULTY_LABELS[question.difficulty];
  const options = question.optionsJson?.length
    ? `<ul class="seo-options">${question.optionsJson
        .map(
          (option, index) =>
            `<li><strong>${String.fromCharCode(65 + index)}.</strong> ${renderRichTextHtml(option)}</li>`,
        )
        .join('')}</ul>`
    : '';
  const tags = question.tags.length
    ? question.tags.map((tag) => `#${escapeHtml(tag)}`).join(' ')
    : '';
  const source = question.source
    ? `${tags ? ' · ' : ''}来源：${escapeHtml(question.source)}`
    : '';
  const meta = tags || source ? `<p class="seo-meta">${tags}${source}</p>` : '';

  return `<main class="seo-page">
  <p class="seo-crumb"><a href="/">${SITE_NAME}</a> · ${escapeHtml(question.kpName)} · ${escapeHtml(typeLabel)} · ${escapeHtml(difficultyLabel)}</p>
  <h1 class="seo-stem">${renderRichTextHtml(question.stemMd)}</h1>
  ${options}
  <h2 class="seo-h2">答案与解析</h2>
  <div class="seo-answer"><strong>答案：</strong>${renderRichTextHtml(question.answer)}</div>
  <div class="seo-solution">${renderRichTextHtml(question.solutionMd)}</div>
  ${meta}
  <p class="seo-cta"><a href="/#/questions/${encodeURIComponent(question.id)}">登录 ${SITE_NAME}</a>，在线作答、收藏题目、自动收录错题并查看学习统计。</p>
</main>${SEO_STYLE}`;
}

function renderQuestionPage(shell: string, question: Question): string {
  const canonical = `${SITE_URL}/questions/${encodeURIComponent(question.id)}`;
  const plainStem = toPlainText(question.stemMd);
  const plainSolution = toPlainText(`${question.answer} ${question.solutionMd}`);
  const title = `${truncate(plainStem, 38)} - ${question.kpName} - ${SITE_NAME}`;
  const description = truncate(
    `${QUESTION_TYPE_LABELS[question.type]}（${DIFFICULTY_LABELS[question.difficulty]}）：${plainStem} 查看完整答案与解析。${SITE_NAME}。`,
    150,
  );
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    url: canonical,
    inLanguage: 'zh-CN',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_URL}/` },
    mainEntity: {
      '@type': 'Question',
      name: truncate(plainStem, 120),
      text: truncate(plainStem, 400),
      answerCount: 1,
      acceptedAnswer: {
        '@type': 'Answer',
        text: truncate(plainSolution, 1200),
      },
      about: { '@type': 'Thing', name: question.kpName },
    },
  };
  const head = buildHead({
    title,
    description,
    canonical,
    robots: 'index, follow',
    jsonLd,
  });
  return injectRoot(injectHead(shell, head), renderQuestionBody(question));
}

function renderNotFoundPage(shell: string, id: string): string {
  const canonical = `${SITE_URL}/questions/${encodeURIComponent(id)}`;
  const head = buildHead({
    title: `题目不存在 - ${SITE_NAME}`,
    description: '该题目可能已下线或链接有误，欢迎浏览 MathQuest 高中数学题库。',
    canonical,
    robots: 'noindex, follow',
  });
  const body = `<main class="seo-page"><p class="seo-crumb"><a href="/">${SITE_NAME}</a></p><h1 class="seo-stem">题目不存在</h1><p>该题目可能已下线或链接有误。</p><p class="seo-cta"><a href="/">返回 MathQuest 首页</a></p></main>${SEO_STYLE}`;
  return injectRoot(injectHead(shell, head), body);
}

export const publicPageRoutes = new Hono<AppEnv>();

/** 公开题目详情页：/questions/:id（免登录可看，注入 title/description/canonical/JSON-LD 与预渲染正文） */
publicPageRoutes.get('/questions/:id', async (c) => {
  const rawId = c.req.param('id');
  let id = rawId;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    // 保留原始路径片段
  }
  const shell = await loadShell(c);

  if (!/^[A-Za-z0-9._-]{1,80}$/.test(id)) {
    return c.body(renderNotFoundPage(shell, id), 404, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  }

  let question: Question | null = null;
  try {
    question = await getQuestionById(c.env.DB, id);
  } catch (err) {
    if (!(err instanceof AppError) || err.status !== 404) throw err;
  }

  if (!question) {
    return c.body(renderNotFoundPage(shell, id), 404, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  }

  return c.body(renderQuestionPage(shell, question), 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=300',
  });
});

/** 动态站点地图：首页 + 全部已发布题目详情页 */
publicPageRoutes.get('/sitemap.xml', async (c) => {
  const result = await c.env.DB.prepare(
    "SELECT id FROM questions WHERE status = 'published' ORDER BY kp_id, id",
  ).all<{ id: string }>();
  const rows = result.results ?? [];
  const urls = [
    `  <url>\n    <loc>${SITE_URL}/</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...rows.map(
      (row) =>
        `  <url>\n    <loc>${escapeHtml(`${SITE_URL}/questions/${encodeURIComponent(row.id)}`)}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>`,
    ),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return c.body(xml, 200, {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=3600',
  });
});
