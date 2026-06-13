import { beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import { createTimeline } from "@/app/actions/timelines";
import { createPeriod, updatePeriod, deletePeriod, movePeriod } from "@/app/actions/periods";
import { createEvent } from "@/app/actions/events";
import { createScene } from "@/app/actions/scenes";

let timelineId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  timelineId = t.id;
});

describe("period actions", () => {
  it("appends periods with increasing positions", async () => {
    const a = await createPeriod({ timelineId, name: "A" });
    const b = await createPeriod({ timelineId, name: "B" });
    expect(b.position).toBeGreaterThan(a.position);
  });

  it("moves a period to the midpoint between two neighbors", async () => {
    const a = await createPeriod({ timelineId, name: "A" }); // 1000
    const b = await createPeriod({ timelineId, name: "B" }); // 2000
    const c = await createPeriod({ timelineId, name: "C" }); // 3000
    const moved = await movePeriod(c.id, { beforeId: a.id, afterId: b.id });
    expect(moved.position).toBe((a.position + b.position) / 2);
  });

  it("updates a period's fields", async () => {
    const a = await createPeriod({ timelineId, name: "A" });
    const u = await updatePeriod(a.id, { name: "A2", date: "Year 1" });
    expect(u.name).toBe("A2");
    expect(u.date).toBe("Year 1");
  });

  it("deletes a period", async () => {
    const a = await createPeriod({ timelineId, name: "A" });
    await deletePeriod(a.id);
    expect(await testPrisma.period.count()).toBe(0);
  });

  it("cascades deletion to descendant events and scenes", async () => {
    const period = await createPeriod({ timelineId, name: "P" });
    const event = await createEvent({ periodId: period.id, name: "E" });
    await createScene({ eventId: event.id, title: "S" });

    await deletePeriod(period.id);

    expect(await testPrisma.period.count()).toBe(0);
    expect(await testPrisma.event.count()).toBe(0);
    expect(await testPrisma.scene.count()).toBe(0);
  });
});
