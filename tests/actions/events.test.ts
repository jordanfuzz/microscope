import { beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { revalidatePath } from "next/cache";
import { resetDb, testPrisma } from "../helpers/db";
import { createTimeline } from "@/app/actions/timelines";
import { createPeriod } from "@/app/actions/periods";
import { createEvent, updateEvent, deleteEvent, moveEvent } from "@/app/actions/events";

let periodId: string;
let timelineId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  const p = await createPeriod({ timelineId: t.id, name: "P" });
  periodId = p.id;
  timelineId = t.id;
});

describe("event actions", () => {
  it("appends events with increasing positions", async () => {
    const a = await createEvent({ periodId, name: "A" });
    const b = await createEvent({ periodId, name: "B" });
    expect(b.position).toBeGreaterThan(a.position);
  });

  it("moves an event to the midpoint between neighbors", async () => {
    const a = await createEvent({ periodId, name: "A" });
    const b = await createEvent({ periodId, name: "B" });
    const c = await createEvent({ periodId, name: "C" });
    const moved = await moveEvent(c.id, { beforeId: a.id, afterId: b.id });
    expect(moved.position).toBe((a.position + b.position) / 2);
  });

  it("updates and deletes", async () => {
    const a = await createEvent({ periodId, name: "A" });
    const u = await updateEvent(a.id, { name: "A2" });
    expect(u.name).toBe("A2");
    await deleteEvent(a.id);
    expect(await testPrisma.event.count()).toBe(0);
  });

  it("revalidates the owning timeline page when an event is deleted", async () => {
    const a = await createEvent({ periodId, name: "A" });
    vi.mocked(revalidatePath).mockClear();
    await deleteEvent(a.id);
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(`/timelines/${timelineId}`);
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(`/events/${a.id}`);
  });

  it("creates an event with a color and defaults to null", async () => {
    const withColor = await createEvent({ periodId, name: "A", color: "gold" });
    expect(withColor.color).toBe("gold");
    const without = await createEvent({ periodId, name: "B" });
    expect(without.color).toBeNull();
  });

  it("updates an event's color (and clears it with null)", async () => {
    const a = await createEvent({ periodId, name: "A", color: "sky" });
    const u = await updateEvent(a.id, { color: "rose" });
    expect(u.color).toBe("rose");
    const cleared = await updateEvent(a.id, { color: null });
    expect(cleared.color).toBeNull();
  });
});
