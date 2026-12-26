import { Fragment } from 'react';
import { Formula } from './Formula';
import { tokenizeRichText } from '../lib/richtext';

export function RichText({ text, className }: { text: string; className?: string }) {
  const tokens = tokenizeRichText(text);
  return (
    <span className={className}>
      {tokens.map((token, index) => {
        switch (token.type) {
          case 'inline-math':
            return <Formula key={index} latex={token.latex} />;
          case 'block-math':
            return (
              <span key={index} className="my-2 block overflow-x-auto text-center">
                <Formula latex={token.latex} display />
              </span>
            );
          case 'image':
            return (
              <img
                key={index}
                src={token.src}
                alt={token.alt || '题目配图'}
                loading="lazy"
                className="my-2 block max-h-80 max-w-full rounded-lg border border-line bg-white object-contain p-1"
              />
            );
          case 'break':
            return <br key={index} />;
          default:
            return <Fragment key={index}>{token.value}</Fragment>;
        }
      })}
    </span>
  );
}
