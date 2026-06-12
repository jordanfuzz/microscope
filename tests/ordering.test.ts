import { describe, it, expect } from "vitest";
import {
  POSITION_STEP,
  appendPosition,
  insertPosition,
  needsRenormalize,
  renormalizePositions,
} from "@/lib/ordering";

describe("appendPosition", () => {
  it("returns POSITION_STEP for the first item", () => {
    expect(appendPosition(null)).toBe(POSITION_STEP);
  });
  it("returns one step past the current max", () => {
    expect(appendPosition(3000)).toBe(3000 + POSITION_STEP);
  });
});

describe("insertPosition", () => {
  it("returns the midpoint between two neighbors", () => {
    expect(insertPosition(1000, 2000)).toBe(1500);
  });
  it("inserts before the first item (after is null... before is null)", () => {
    expect(insertPosition(null, 1000)).toBe(1000 - POSITION_STEP);
  });
  it("appends when after is null", () => {
    expect(insertPosition(1000, null)).toBe(1000 + POSITION_STEP);
  });
  it("returns POSITION_STEP for an empty list", () => {
    expect(insertPosition(null, null)).toBe(POSITION_STEP);
  });
});

describe("needsRenormalize", () => {
  it("is false for well-spaced positions", () => {
    expect(needsRenormalize([1000, 2000, 3000])).toBe(false);
  });
  it("is true when any adjacent gap is below the minimum", () => {
    expect(needsRenormalize([1000, 1000.00001, 2000])).toBe(true);
  });
});

describe("renormalizePositions", () => {
  it("returns evenly spaced integer positions", () => {
    expect(renormalizePositions(3)).toEqual([1000, 2000, 3000]);
  });
  it("returns an empty array for zero items", () => {
    expect(renormalizePositions(0)).toEqual([]);
  });
});
