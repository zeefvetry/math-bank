export type RichTextToken =
  | { type: 'text'; value: string }
  | { type: 'break' }
  | { type: 'inline-math'; latex: string }
  | { type: 'block-math'; latex: string }
  | { type: 'image'; alt: string; src: string };

/** 仅允许同源 /api/media/ 下的图片路径（配合 R2 图片路由与 CSP img-src 'self'） */
const MEDIA_IMAGE_SRC = /^\/api\/media\/[A-Za-z0-9/_.-]+$/;

/**
 * 轻量文本解析：
 * - $...$ 行内公式
 * - $$...$$ 独立成行的块级公式
 * - ![说明](/api/media/...) 图片
 * - 换行保留为 <br />
 */
export function tokenizeRichText(input: string): RichTextToken[] {
  const tokens: RichTextToken[] = [];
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
