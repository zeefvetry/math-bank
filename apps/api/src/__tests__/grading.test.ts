import { describe, expect, it } from 'vitest';
import { gradeAnswer, normalizeAnswer } from '@math-quest/shared';

describe('gradeAnswer', () => {
  it('grades choice questions case-insensitively', () => {
    expect(gradeAnswer({ type: 'choice', answer: 'D' }, 'd')).toBe(true);
    expect(gradeAnswer({ type: 'choice', answer: 'A' }, 'B')).toBe(false);
  });

  it('normalizes whitespace and case for blank/solution answers', () => {
    expect(normalizeAnswer('  2 ^ n - 1  ')).toBe('2^n-1');
    expect(gradeAnswer({ type: 'blank', answer: '21' }, ' 21 ')).toBe(true);
    expect(gradeAnswer({ type: 'solution', answer: '$3\\pi$' }, ' $3\\pi$ ')).toBe(true);
  });

  it('rejects empty input', () => {
    expect(gradeAnswer({ type: 'choice', answer: 'A' }, '   ')).toBe(false);
    expect(gradeAnswer({ type: 'blank', answer: '7' }, '')).toBe(false);
  });
});
