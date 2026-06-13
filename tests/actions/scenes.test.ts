import { beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import { createTimeline } from "@/app/actions/timelines";
import { createPeriod } from "@/app/actions/periods";
import { createEvent } from "@/app/actions/events";
import { createScene, updateScene, deleteScene, moveScene } from "@/app/actions/scenes";

let eventId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  const p = await createPeriod({ timelineId: t.id, name: "P" });
  const e = await createEvent({ periodId: p.id, name: "E" });
  eventId = e.id;
});

describe("scene actions", () => {
  it("creates a scene with default empty body and metadata", async () => {
    const s = await createScene({ eventId, title: "Opening" });
    expect(s.title).toBe("Opening");
    expect(s.body).toBe("");
    expect(s.metadata).toEqual({});
  });

  it("appends scenes with increasing positions", async () => {
    const a = await createScene({ eventId, title: "A" });
    const b = await createScene({ eventId, title: "B" });
    expect(b.position).toBeGreaterThan(a.position);
  });

  it("updates the markdown body and metadata", async () => {
    const s = await createScene({ eventId, title: "A" });
    const u = await updateScene(s.id, { body: "# Scene\n\nALICE: Hi.", metadata: { mood: "tense" } });
    expect(u.body).toContain("ALICE: Hi.");
    expect(u.metadata).toEqual({ mood: "tense" });
  });

  it("moves a scene to the midpoint between neighbors", async () => {
    const a = await createScene({ eventId, title: "A" });
    const b = await createScene({ eventId, title: "B" });
    const c = await createScene({ eventId, title: "C" });
    const moved = await moveScene(c.id, { beforeId: a.id, afterId: b.id });
    expect(moved.position).toBe((a.position + b.position) / 2);
  });

  it("deletes a scene", async () => {
    const s = await createScene({ eventId, title: "A" });
    await deleteScene(s.id);
    expect(await testPrisma.scene.count()).toBe(0);
  });

  it("creates a scene with a color and updates it", async () => {
    const s = await createScene({ eventId, title: "A", color: "emerald" });
    expect(s.color).toBe("emerald");
    const u = await updateScene(s.id, { color: "violet" });
    expect(u.color).toBe("violet");
  });
});
