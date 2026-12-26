import { useMemo } from 'react';
import katex from 'katex';

interface FormulaProps {
  latex: string;
  display?: boolean;
  className?: string;
}

export function Formula({ latex, display = false, className }: FormulaProps) {
  const html = useMemo(
    () =>
      katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      }),
    [latex, display],
  );

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
