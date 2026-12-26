/** 将 LaTeX 源码格式化为可插入富文本的片段：行内 $...$，独立公式 $$...$$ */
export function formatFormulaForInsertion(latex: string, block: boolean): string {
  const trimmed = latex.trim();
  if (!trimmed) return '';
  if (!block) {
    // 行内公式不能跨行：把换行折叠为空格
    return `$${trimmed.replace(/\s*\n\s*/g, ' ').trim()}$`;
  }
  return `$$\n${trimmed}\n$$`;
}

/** 含换行或数学环境的公式建议使用独立公式插入 */
export function suggestBlockFormula(latex: string): boolean {
  const trimmed = latex.trim();
  return (
    /[\r\n]/.test(trimmed) ||
    /\\begin\{(aligned|cases|array|matrix|pmatrix|bmatrix|vmatrix|Bmatrix|split|gathered|multline|eqnarray)\}/.test(
      trimmed,
    )
  );
}
