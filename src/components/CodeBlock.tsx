export function CodeBlock({ code, maxLines }: { code: string; maxLines?: number }) {
  const lines = code.split("\n");
  const shown = maxLines ? lines.slice(0, maxLines) : lines;
  return (
    <pre className="code" tabIndex={0} aria-label="Code snippet">
      {shown.map((line, i) => (
        <div key={i}>
          <span className="ln">{String(i + 1).padStart(2, "0")}</span>
          {highlight(line)}
        </div>
      ))}
    </pre>
  );
}

function highlight(line: string) {
  const parts = line.split(/(\b(?:contract|function|pragma|mapping|address|public|external|payable|return|require|constructor|import|from|SELECT|FROM|WHERE)\b)/g);
  return parts.map((part, i) =>
    /^(contract|function|pragma|mapping|address|public|external|payable|return|require|constructor|import|from|SELECT|FROM|WHERE)$/.test(
      part,
    ) ? (
      <span key={i} className="kw">
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
