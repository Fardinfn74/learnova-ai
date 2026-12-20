import katex from "katex";

/** Renders inline LaTeX math strings safely (no raw $ or backslashes in UI). */
export function MathFormula({ tex, className }: { tex: string; className?: string }) {
  const clean = tex.replace(/^\$+|\$+$/g, "").trim();
  const html = katex.renderToString(clean, {
    throwOnError: false,
    strict: false,
    displayMode: false,
  });
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Converts text containing inline `$...$` expressions into mixed JSX with rendered KaTeX. */
export function RichMathText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\$[^$]+\$)/g);
  return (
    <span className={className}>
      {parts.map((part, i) =>
        part.startsWith("$") && part.endsWith("$") && part.length > 2 ? (
          <MathFormula key={i} tex={part.slice(1, -1)} />
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}
