import { Fragment } from 'react';

/**
 * Renders headline copy the traveller can write themselves: `*words*` are
 * marked in pink, and a line break starts a new line. Anything else is plain
 * text, so a stray asterisk never breaks the heading. With `markLast`, a
 * headline with nothing marked gets its last word marked.
 */
export function AccentText({ text, markLast = false }: { text: string; markLast?: boolean }) {
  const words = text.trim().split(' ');
  const marked = markLast && !/\*[^*]+\*/.test(text) && words.length > 1
    ? `${words.slice(0, -1).join(' ')} *${words[words.length - 1]}*`
    : text;
  const lines = marked.split('\n');
  return (
    <>
      {lines.map((line, lineIndex) => (
        <Fragment key={lineIndex}>
          {lineIndex > 0 && <br />}
          {line.split(/(\*[^*]+\*)/g).map((part, partIndex) =>
            part.length > 2 && part.startsWith('*') && part.endsWith('*') ? (
              <span key={partIndex} className="mark">
                {part.slice(1, -1)}
              </span>
            ) : (
              <Fragment key={partIndex}>{part}</Fragment>
            ),
          )}
        </Fragment>
      ))}
    </>
  );
}
