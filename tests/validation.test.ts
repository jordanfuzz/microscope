import { describe, it, expect } from "vitest";
import { colorSchema, requiredName } from "@/lib/validation";

describe("colorSchema", () => {
  it("accepts a valid palette key and null", () => {
    expect(colorSchema.parse("sky")).toBe("sky");
    expect(colorSchema.parse(null)).toBeNull();
  });
  it("treats an empty string as None (null)", () => {
    expect(colorSchema.parse("")).toBeNull();
  });
  it("rejects an unknown color key", () => {
    expect(() => colorSchema.parse("chartreuse")).toThrow();
  });
});

describe("requiredName", () => {
  it("trims and rejects empty", () => {
    expect(requiredName.parse("  Hi  ")).toBe("Hi");
    expect(() => requiredName.parse("   ")).toThrow();
  });
});
