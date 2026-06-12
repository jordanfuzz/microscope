"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, optionalText, toneSchema } from "@/lib/validation";
import { appendPosition, insertPosition } from "@/lib/ordering";

const createSchema = z.object({
  timelineId: z.string(),
  name: requiredName,
  description: optionalText.optional().default(null),
  date: optionalText.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
  date: optionalText.optional(),
  tone: toneSchema.optional(),
});

async function nextPosition(timelineId: string): Promise<number> {
  const max = await prisma.period.aggregate({
    where: { timelineId },
    _max: { position: true },
  });
  return appendPosition(max._max.position);
}

export async function createPeriod(input: {
  timelineId: string;
  name: string;
  description?: string;
  date?: string;
}) {
  const data = createSchema.parse(input);
  const position = await nextPosition(data.timelineId);
  const period = await prisma.period.create({ data: { ...data, position } });
  revalidatePath(`/timelines/${data.timelineId}`);
  return period;
}

export async function updatePeriod(
  id: string,
  input: { name?: string; description?: string; date?: string; tone?: "LIGHT" | "DARK" | null },
) {
  const data = updateSchema.parse(input);
  const period = await prisma.period.update({ where: { id }, data });
  revalidatePath(`/timelines/${period.timelineId}`);
  return period;
}

export async function movePeriod(
  id: string,
  neighbors: { beforeId: string | null; afterId: string | null },
) {
  const [before, after] = await Promise.all([
    neighbors.beforeId
      ? prisma.period.findUnique({ where: { id: neighbors.beforeId } })
      : null,
    neighbors.afterId
      ? prisma.period.findUnique({ where: { id: neighbors.afterId } })
      : null,
  ]);
  const position = insertPosition(before?.position ?? null, after?.position ?? null);
  const period = await prisma.period.update({ where: { id }, data: { position } });
  revalidatePath(`/timelines/${period.timelineId}`);
  return period;
}

export async function deletePeriod(id: string) {
  const period = await prisma.period.delete({ where: { id } });
  revalidatePath(`/timelines/${period.timelineId}`);
}
