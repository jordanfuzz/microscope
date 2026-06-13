export type PaletteColor = { key: string; name: string; hex: string };

/** The fixed palette. This is the single source of truth for color hex values. */
export const PALETTE: PaletteColor[] = [
  { key: "rose", name: "Rose", hex: "#f9c2cb" },
  { key: "tangerine", name: "Tangerine", hex: "#fbcfa6" },
  { key: "gold", name: "Gold", hex: "#fbe39a" },
  { key: "citron", name: "Citron", hex: "#eef0a0" },
  { key: "lime", name: "Lime", hex: "#cfe89a" },
  { key: "emerald", name: "Emerald", hex: "#a8e0bb" },
  { key: "aqua", name: "Aqua", hex: "#a3e2da" },
  { key: "sky", name: "Sky", hex: "#a8d4f5" },
  { key: "indigo", name: "Indigo", hex: "#b9c0f4" },
  { key: "violet", name: "Violet", hex: "#d0bdf3" },
  { key: "magenta", name: "Magenta", hex: "#eebdec" },
  { key: "steel", name: "Steel", hex: "#c4ccd6" },
];

/** All valid palette keys, in display order. */
export const COLOR_KEYS = PALETTE.map((c) => c.key);

/** Resolve a stored key to its hex, or undefined for None / unknown. */
export function colorHex(key: string | null | undefined): string | undefined {
  if (!key) return undefined;
  return PALETTE.find((c) => c.key === key)?.hex;
}
