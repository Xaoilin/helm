import type { ReactNode } from 'react';

interface DescriptionBlock {
  bullets: boolean;
  lines: string[];
}

/** Notes are plain text. Format adjacent bullet lines as lists and preserve paragraph breaks. */
function descriptionBlocks(notes: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let current: DescriptionBlock | undefined;
  for (const rawLine of notes.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line) {
      current = undefined;
      continue;
    }
    const bullet = /^[-*•]\s+(.+)$/u.exec(line);
    const bullets = bullet !== null;
    if (!current || current.bullets !== bullets) {
      current = { bullets, lines: [] };
      blocks.push(current);
    }
    current.lines.push(bullet?.[1] ?? line);
  }
  return blocks;
}

export default function TripChecklistDescription({ title, notes, children }: { title: string; notes: string; children: ReactNode }) {
  return (
    <details className="trip-checklist-description">
      <summary aria-label={`Details for ${title}`}>Details</summary>
      <div className="trip-checklist-description-body">
        {notes.trim() && (
          <div className="trip-checklist-note-blocks trip-checklist-muted">
            {descriptionBlocks(notes).map(({ bullets, lines }, index) => bullets ? (
              <ul key={index}>
                {lines.map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}
              </ul>
            ) : <p key={index}>{lines.join('\n')}</p>)}
          </div>
        )}
        {children}
      </div>
    </details>
  );
}
