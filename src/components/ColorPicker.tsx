"use client";

import { useState, useRef, useEffect } from "react";
import { PALETTE } from "@/lib/colors";
import { ColorSwatchGrid } from "./ColorSwatchGrid";

export function ColorPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = PALETTE.find((c) => c.key === value);

  return (
    <div className="color-anchor" ref={ref}>
      <button
        type="button"
        className="color-btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span
          className={`color-dot${current ? "" : " color-dot-none"}`}
          style={current ? { background: current.hex } : undefined}
        >
          {current ? "" : "∅"}
        </span>
        {current ? current.name : "Color"}
        <span className="color-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="color-menu">
          <ColorSwatchGrid
            value={value}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
