import { z } from "zod";

/** Tone is reserved in the schema but not surfaced in the UI yet. */
export const toneSchema = z.enum(["LIGHT", "DARK"]).nullable();

/** A required, trimmed, non-empty name. */
export const requiredName = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => s.length > 0, { message: "Name is required" });

/** An optional, trimmed description; empty string becomes null. */
export const optionalText = z
  .string()
  .transform((s) => s.trim())
  .transform((s) => (s.length === 0 ? null : s))
  .nullable();
