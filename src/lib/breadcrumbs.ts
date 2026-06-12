import { prisma } from "@/lib/prisma";

export type Crumb = { label: string; href: string };

export async function breadcrumbsForEvent(eventId: string): Promise<Crumb[]> {
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    include: { period: { include: { timeline: true } } },
  });
  return [
    { label: event.period.timeline.name, href: `/timelines/${event.period.timelineId}` },
    { label: event.name, href: `/events/${event.id}` },
  ];
}

export async function breadcrumbsForScene(sceneId: string): Promise<Crumb[]> {
  const scene = await prisma.scene.findUniqueOrThrow({
    where: { id: sceneId },
    include: { event: { include: { period: { include: { timeline: true } } } } },
  });
  return [
    { label: scene.event.period.timeline.name, href: `/timelines/${scene.event.period.timelineId}` },
    { label: scene.event.name, href: `/events/${scene.eventId}` },
    { label: scene.title, href: `/scenes/${scene.id}` },
  ];
}
