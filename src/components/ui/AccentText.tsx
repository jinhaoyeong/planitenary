import { Fragment } from 'react';

/**
 * Renders headline copy the traveller can write themselves: `*word*` is set in
 * the accent colour, handwritten, and a line break starts a new line. Anything else is plain
 * text, so a stray asterisk never breaks the heading.
 */
export function AccentText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, lineIndex) => (
        <Fragment key={lineIndex}>
          {lineIndex > 0 && <br />}
          {line.split(/(\*[^*]+\*)/g).map((part, partIndex) =>
            part.length > 2 && part.startsWith('*') && part.endsWith('*') ? (
              <span key={partIndex} className="font-display-italic" style={{ color: 'var(--accent)', fontSize: '1.15em', lineHeight: 0.9 }}>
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
