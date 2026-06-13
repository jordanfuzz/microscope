import { describe, it, expect } from "vitest";
import { PALETTE, colorHex } from "@/lib/colors";

describe("PALETTE", () => {
  it("has 12 colors with unique keys and well-formed hex values", () => {
    expect(PALETTE).toHaveLength(12);
    const keys = PALETTE.map((c) => c.key);
    expect(new Set(keys).size).toBe(12);
    for (const c of PALETTE) {
      expect(c.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.name.length).toBeGreaterThan(0);
    }
  });
});

describe("colorHex", () => {
  it("returns the hex for a known key", () => {
    expect(colorHex("sky")).toBe("#a8d4f5");
  });
  it("returns undefined for null, undefined, or an unknown key", () => {
    expect(colorHex(null)).toBeUndefined();
    expect(colorHex(undefined)).toBeUndefined();
    expect(colorHex("chartreuse")).toBeUndefined();
  });
});
