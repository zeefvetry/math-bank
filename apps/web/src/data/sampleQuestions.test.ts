import { describe, expect, it } from 'vitest';
import { SAMPLE_QUESTIONS } from './sampleQuestions';

describe('sample questions', () => {
  it('uses balanced inline LaTeX delimiters', () => {
    for (const q of SAMPLE_QUESTIONS) {
      const texts = [q.stem, q.solution, q.answer, ...(q.options ?? [])];
      for (const text of texts) {
        expect(text.split('$').length % 2).toBe(1);
      }
    }
  });

  it('has valid answer for choice questions', () => {
    for (const q of SAMPLE_QUESTIONS) {
      if (q.options) expect(q.options).toHaveLength(4);
      expect(q.answer.length).toBeGreaterThan(0);
    }
  });
});
