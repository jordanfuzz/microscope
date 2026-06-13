"use client";

import { PALETTE } from "@/lib/colors";

export function ColorSwatchGrid({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="color-grid" role="radiogroup" aria-label="Color">
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        aria-label="None"
        className={`color-cell${!value ? " sel" : ""}`}
        onClick={() => onChange(null)}
      >
        <span className="color-dot color-dot-none">∅</span>
        <span className="color-name">None</span>
      </button>
      {PALETTE.map((c) => (
        <button
          key={c.key}
          type="button"
          role="radio"
          aria-checked={value === c.key}
          aria-label={c.name}
          className={`color-cell${value === c.key ? " sel" : ""}`}
          onClick={() => onChange(c.key)}
        >
          <span className="color-dot" style={{ background: c.hex }} />
          <span className="color-name">{c.name}</span>
        </button>
      ))}
    </div>
  );
}
