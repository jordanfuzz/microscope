"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, optionalText, colorSchema } from "@/lib/validation";
import { appendPosition, insertPosition } from "@/lib/ordering";

const createSchema = z.object({
  periodId: z.string(),
  name: requiredName,
  description: optionalText.optional().default(null),
  date: optionalText.optional().default(null),
  color: colorSchema.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
  date: optionalText.optional(),
  color: colorSchema.optional(),
});

/** Resolve the owning timeline id so we can revalidate the timeline page. */
async function timelineIdForPeriod(periodId: string): Promise<string> {
  const period = await prisma.period.findUniqueOrThrow({
    where: { id: periodId },
    select: { timelineId: true },
  });
  return period.timelineId;
}

export async function createEvent(input: {
  periodId: string;
  name: string;
  description?: string;
  date?: string;
  color?: string | null;
}) {
  const data = createSchema.parse(input);
  const max = await prisma.event.aggregate({
    where: { periodId: data.periodId },
    _max: { position: true },
  });
  const position = appendPosition(max._max.position);
  const event = await prisma.event.create({ data: { ...data, position } });
  const timelineId = await timelineIdForPeriod(data.periodId);
  revalidatePath(`/timelines/${timelineId}`);
  return event;
}

export async function updateEvent(
  id: string,
  input: { name?: string; description?: string; date?: string; color?: string | null },
) {
  const data = updateSchema.parse(input);
  const event = await prisma.event.update({ where: { id }, data });
  const timelineId = await timelineIdForPeriod(event.periodId);
  revalidatePath(`/events/${id}`);
  revalidatePath(`/timelines/${timelineId}`);
  return event;
}

export async function moveEvent(
  id: string,
  neighbors: { beforeId: string | null; afterId: string | null },
) {
  const [before, after] = await Promise.all([
    neighbors.beforeId
      ? prisma.event.findUnique({ where: { id: neighbors.beforeId } })
      : null,
    neighbors.afterId
      ? prisma.event.findUnique({ where: { id: neighbors.afterId } })
      : null,
  ]);
  const position = insertPosition(before?.position ?? null, after?.position ?? null);
  const event = await prisma.event.update({ where: { id }, data: { position } });
  const timelineId = await timelineIdForPeriod(event.periodId);
  revalidatePath(`/timelines/${timelineId}`);
  return event;
}

export async function deleteEvent(id: string) {
  const event = await prisma.event.delete({ where: { id } });
  const timelineId = await timelineIdForPeriod(event.periodId);
  revalidatePath(`/timelines/${timelineId}`);
  revalidatePath(`/events/${id}`);
}
