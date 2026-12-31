import { IntentLink } from "@/components/IntentLink";

export function PyqCard({
  id,
  title,
  subject,
  year,
  exam,
  pages,
  sizeLabel,
  saved,
  semester,
}: {
  id: string;
  title: string;
  subject: string;
  year: string;
  exam: string;
  pages: number;
  sizeLabel: string;
  saved?: boolean;
  semester?: number | null;
}) {
  return (
    <article className="nr nr-card nr-pyq" data-testid="pyq-card">
      <div className="nr-row" style={{ gap: 12, alignItems: "center" }}>
        <div className="nr-pyq-year">
          <div className="y">{year}</div>
          <div className="e">{exam}</div>
        </div>
        <div className="nr-grow">
          <div className="nr-eyebrow" style={{ marginBottom: 4 }}>
            VGU PYQ · {subject}
          </div>
          <IntentLink href={`/notes/${id}`} className="nr-title">
            {title}
          </IntentLink>
          <div className="nr-meta">
            {exam === "END SEM" ? "End-semester exam" : "Mid-semester exam"} · {pages} pages · {sizeLabel}
          </div>
        </div>
      </div>
      <div className="nr-tags">
        <span className="nr-tag">VGU{semester ? ` · Sem ${semester}` : ""}</span>
        <span className="nr-tag">PYQ</span>
        {saved ? <span className="nr-tag nr-success">Saved offline</span> : null}
      </div>
      <div className="nr-row">
        <IntentLink href={`/notes/${id}`} className="nr-btn small fill">
          Preview
        </IntentLink>
        <IntentLink href={`/notes/${id}`} className="nr-btn small fill">
          Download
        </IntentLink>
      </div>
    </article>
  );
}
