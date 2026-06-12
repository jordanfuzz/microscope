"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, optionalText } from "@/lib/validation";

const createSchema = z.object({
  name: requiredName,
  description: optionalText.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
});

export async function createTimeline(input: { name: string; description?: string }) {
  const data = createSchema.parse(input);
  const timeline = await prisma.timeline.create({ data });
  revalidatePath("/");
  return timeline;
}

export async function updateTimeline(
  id: string,
  input: { name?: string; description?: string },
) {
  const data = updateSchema.parse(input);
  const timeline = await prisma.timeline.update({ where: { id }, data });
  revalidatePath("/");
  revalidatePath(`/timelines/${id}`);
  return timeline;
}

export async function deleteTimeline(id: string) {
  await prisma.timeline.delete({ where: { id } });
  revalidatePath("/");
}
