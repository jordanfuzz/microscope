import { beforeAll, beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import {
  createTimeline,
  updateTimeline,
  deleteTimeline,
} from "@/app/actions/timelines";

beforeEach(async () => {
  await resetDb();
});

describe("timeline actions", () => {
  it("creates a timeline with a trimmed name", async () => {
    const t = await createTimeline({ name: "  My World  ", description: "" });
    expect(t.name).toBe("My World");
    expect(t.description).toBeNull();
    const all = await testPrisma.timeline.findMany();
    expect(all).toHaveLength(1);
  });

  it("rejects an empty name", async () => {
    await expect(createTimeline({ name: "   " })).rejects.toThrow();
  });

  it("updates name and description", async () => {
    const t = await createTimeline({ name: "A" });
    const updated = await updateTimeline(t.id, { name: "B", description: "desc" });
    expect(updated.name).toBe("B");
    expect(updated.description).toBe("desc");
  });

  it("deletes a timeline", async () => {
    const t = await createTimeline({ name: "A" });
    await deleteTimeline(t.id);
    expect(await testPrisma.timeline.count()).toBe(0);
  });
});
