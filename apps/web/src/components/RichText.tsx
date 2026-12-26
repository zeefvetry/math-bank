import { Formula } from './Formula';

export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\$[^$]+\$)/g);
  return (
    <span className={className}>
      {parts.map((part, index) =>
        part.startsWith('$') && part.endsWith('$') ? (
          <Formula key={index} latex={part.slice(1, -1)} />
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </span>
  );
}
