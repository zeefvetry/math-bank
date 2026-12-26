import { describe, expect, it } from 'vitest';
import { tokenizeRichText } from './richtext';

describe('tokenizeRichText', () => {
  it('parses inline math, block math and line breaks', () => {
    const tokens = tokenizeRichText('第一行 $x^2$\n第二行\n$$\\frac{1}{2}$$\n结束');
    expect(tokens).toEqual([
      { type: 'text', value: '第一行 ' },
      { type: 'inline-math', latex: 'x^2' },
      { type: 'break' },
      { type: 'text', value: '第二行' },
      { type: 'break' },
      { type: 'block-math', latex: '\\frac{1}{2}' },
      { type: 'break' },
      { type: 'text', value: '结束' },
    ]);
  });

  it('parses same-origin media images and rejects external or traversal paths', () => {
    const ok = tokenizeRichText('如图 ![函数图象](/api/media/questions/a-1.png) 所示');
    expect(ok).toEqual([
      { type: 'text', value: '如图 ' },
      { type: 'image', alt: '函数图象', src: '/api/media/questions/a-1.png' },
      { type: 'text', value: ' 所示' },
    ]);

    for (const raw of [
      '![x](https://evil.example/a.png)',
      '![x](/api/media/../secret.png)',
      '![x](javascript:alert(1))',
    ]) {
      const tokens = tokenizeRichText(raw);
      expect(tokens.every((token) => token.type === 'text')).toBe(true);
    }
  });

  it('keeps unmatched dollar signs as plain text', () => {
    const tokens = tokenizeRichText('价格 $5，没有闭合');
    expect(tokens).toEqual([{ type: 'text', value: '价格 $5，没有闭合' }]);
  });
});
