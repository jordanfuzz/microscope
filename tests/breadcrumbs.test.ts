import { beforeEach, describe, it, expect } from "vitest";

process.env.DATABASE_URL = "file:./test.db";

import { resetDb, testPrisma } from "./helpers/db";
import { breadcrumbsForEvent, breadcrumbsForScene } from "@/lib/breadcrumbs";

let ids: { timelineId: string; periodId: string; eventId: string; sceneId: string };

beforeEach(async () => {
  await resetDb();
  const t = await testPrisma.timeline.create({ data: { name: "World" } });
  const p = await testPrisma.period.create({ data: { timelineId: t.id, name: "Period", position: 1000 } });
  const e = await testPrisma.event.create({ data: { periodId: p.id, name: "Event", position: 1000 } });
  const s = await testPrisma.scene.create({ data: { eventId: e.id, title: "Scene", position: 1000, metadata: {} } });
  ids = { timelineId: t.id, periodId: p.id, eventId: e.id, sceneId: s.id };
});

describe("breadcrumbs", () => {
  it("builds the trail for an event", async () => {
    const trail = await breadcrumbsForEvent(ids.eventId);
    expect(trail.map((c) => c.label)).toEqual(["World", "Event"]);
    expect(trail[0].href).toBe(`/timelines/${ids.timelineId}`);
  });

  it("builds the trail for a scene", async () => {
    const trail = await breadcrumbsForScene(ids.sceneId);
    expect(trail.map((c) => c.label)).toEqual(["World", "Event", "Scene"]);
    expect(trail[1].href).toBe(`/events/${ids.eventId}`);
  });
});
