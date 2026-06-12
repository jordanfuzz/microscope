import { describe, it, expect } from "vitest";
import { toneSchema, requiredName } from "@/lib/validation";

describe("toneSchema", () => {
  it("accepts LIGHT, DARK, null", () => {
    expect(toneSchema.parse("LIGHT")).toBe("LIGHT");
    expect(toneSchema.parse("DARK")).toBe("DARK");
    expect(toneSchema.parse(null)).toBeNull();
  });
  it("rejects other strings", () => {
    expect(() => toneSchema.parse("GREY")).toThrow();
  });
});

describe("requiredName", () => {
  it("trims and rejects empty", () => {
    expect(requiredName.parse("  Hi  ")).toBe("Hi");
    expect(() => requiredName.parse("   ")).toThrow();
  });
});
