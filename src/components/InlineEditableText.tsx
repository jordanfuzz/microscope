"use client";

import { useState } from "react";

export function InlineEditableText({
  value,
  onSave,
  ariaLabel,
  as = "span",
  placeholder = "—",
}: {
  value: string;
  onSave: (next: string) => void | Promise<void>;
  ariaLabel: string;
  as?: "span" | "h1" | "h2";
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const Tag = as;

  async function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next !== value) await onSave(next);
  }

  if (editing) {
    return (
      <input
        className="inline-input"
        aria-label={ariaLabel}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <Tag
      className="inline-text"
      tabIndex={0}
      role="button"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          setDraft(value);
          setEditing(true);
        }
      }}
    >
      {value || <span className="muted">{placeholder}</span>}
    </Tag>
  );
}
