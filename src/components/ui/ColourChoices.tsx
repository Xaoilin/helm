import type { CSSProperties } from 'react';

const COLOUR_NAMES: Record<string, string> = {
  '#3b82f6': 'Blue',
  '#22c55e': 'Green',
  '#f59e0b': 'Amber',
  '#a855f7': 'Purple',
  '#ec4899': 'Pink',
  '#14b8a6': 'Teal',
  '#f97316': 'Orange',
  '#ef4444': 'Red',
};

export default function ColourChoices({ colors, value, onChange }: {
  colors: readonly string[];
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <fieldset className="editor-colour-choices">
      <legend>Colour</legend>
      <div className="editor-colour-grid">
        {colors.map(color => (
          <button
            key={color}
            type="button"
            className="editor-colour-choice"
            aria-label={COLOUR_NAMES[color] ?? color}
            aria-pressed={color === value}
            style={{ '--swatch-colour': color } as CSSProperties}
            onClick={() => onChange(color)}
          >
            <span aria-hidden="true">{color === value ? '✓' : ''}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
