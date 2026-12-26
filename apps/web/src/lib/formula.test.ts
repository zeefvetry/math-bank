import { describe, expect, it } from 'vitest';
import { formatFormulaForInsertion, suggestBlockFormula } from './formula';

describe('formatFormulaForInsertion', () => {
  it('wraps inline formulas with single dollar delimiters', () => {
    expect(formatFormulaForInsertion('  \\frac{1}{2}  ', false)).toBe('$\\frac{1}{2}$');
    expect(formatFormulaForInsertion('', false)).toBe('');
    expect(formatFormulaForInsertion('   ', true)).toBe('');
  });

  it('flattens line breaks for inline formulas and keeps them for block formulas', () => {
    expect(formatFormulaForInsertion('a=1\nb=2', false)).toBe('$a=1 b=2$');
    expect(formatFormulaForInsertion('a=1\nb=2', true)).toBe('$$\na=1\nb=2\n$$');
  });
});

describe('suggestBlockFormula', () => {
  it('suggests block mode for multiline content and math environments', () => {
    expect(suggestBlockFormula('x^2+1')).toBe(false);
    expect(suggestBlockFormula('\\frac{a}{b}')).toBe(false);
    expect(suggestBlockFormula('a=1\nb=2')).toBe(true);
    expect(suggestBlockFormula('\\begin{cases} x, & x\\ge 0 \\\\ -x, & x<0 \\end{cases}')).toBe(true);
    expect(suggestBlockFormula('\\begin{aligned}a&=1\\\\ b&=2\\end{aligned}')).toBe(true);
  });
});
