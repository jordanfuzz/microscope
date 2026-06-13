import { z } from "zod";
import { COLOR_KEYS } from "@/lib/colors";

/** A palette color key, or null (None). Empty string is coerced to null. */
export const colorSchema = z.preprocess(
  (v) => (v === "" ? null : v),
  z.enum(COLOR_KEYS as [string, ...string[]]).nullable(),
);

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
