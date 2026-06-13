"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, colorSchema } from "@/lib/validation";
import { appendPosition, insertPosition } from "@/lib/ordering";

const createSchema = z.object({
  eventId: z.string(),
  title: requiredName,
  body: z.string().optional().default(""),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
  color: colorSchema.optional().default(null),
});

const updateSchema = z.object({
  title: requiredName.optional(),
  body: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  color: colorSchema.optional(),
});

export async function createScene(input: {
  eventId: string;
  title: string;
  body?: string;
  metadata?: Record<string, unknown>;
  color?: string | null;
}) {
  const data = createSchema.parse(input);
  const max = await prisma.scene.aggregate({
    where: { eventId: data.eventId },
    _max: { position: true },
  });
  const position = appendPosition(max._max.position);
  const scene = await prisma.scene.create({
    data: {
      eventId: data.eventId,
      title: data.title,
      body: data.body,
      metadata: data.metadata as Prisma.InputJsonValue,
      color: data.color,
      position,
    },
  });
  revalidatePath(`/events/${data.eventId}`);
  return scene;
}

export async function updateScene(
  id: string,
  input: {
    title?: string;
    body?: string;
    metadata?: Record<string, unknown>;
    color?: string | null;
  },
) {
  const { metadata, ...rest } = updateSchema.parse(input);
  const scene = await prisma.scene.update({
    where: { id },
    data: {
      ...rest,
      ...(metadata !== undefined && { metadata: metadata as Prisma.InputJsonValue }),
    },
  });
  revalidatePath(`/scenes/${id}`);
  revalidatePath(`/events/${scene.eventId}`);
  return scene;
}

export async function moveScene(
  id: string,
  neighbors: { beforeId: string | null; afterId: string | null },
) {
  const [before, after] = await Promise.all([
    neighbors.beforeId
      ? prisma.scene.findUnique({ where: { id: neighbors.beforeId } })
      : null,
    neighbors.afterId
      ? prisma.scene.findUnique({ where: { id: neighbors.afterId } })
      : null,
  ]);
  const position = insertPosition(before?.position ?? null, after?.position ?? null);
  const scene = await prisma.scene.update({ where: { id }, data: { position } });
  revalidatePath(`/events/${scene.eventId}`);
  return scene;
}

export async function deleteScene(id: string) {
  const scene = await prisma.scene.delete({ where: { id } });
  revalidatePath(`/events/${scene.eventId}`);
}
