import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { breadcrumbsForEvent } from "@/lib/breadcrumbs";
import { EventHeader } from "@/components/EventHeader";
import { SceneListClient } from "@/components/SceneListClient";
import { AddSceneButton } from "@/components/AddSceneButton";
import { createScene, moveScene } from "@/app/actions/scenes";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      scenes: { orderBy: { position: "asc" }, select: { id: true, title: true, color: true } },
      period: { select: { timelineId: true } },
    },
  });
  if (!event) notFound();

  const trail = await breadcrumbsForEvent(id);

  async function onAddScene(input: { title: string; color: string }) {
    "use server";
    await createScene({ eventId: id, title: input.title, color: input.color });
  }
  async function onMoveScene(
    sceneId: string,
    neighbors: { beforeId: string | null; afterId: string | null },
  ) {
    "use server";
    await moveScene(sceneId, neighbors);
  }

  return (
    <div>
      <Breadcrumbs trail={trail} />
      <EventHeader
        eventId={id}
        timelineId={event.period.timelineId}
        name={event.name}
        description={event.description}
        date={event.date}
        color={event.color}
      />
      {event.scenes.length === 0 ? (
        <p className="muted">No scenes yet.</p>
      ) : (
        <SceneListClient scenes={event.scenes} onMove={onMoveScene} />
      )}
      <div style={{ marginTop: 16 }}>
        <AddSceneButton onAddScene={onAddScene} />
      </div>
    </div>
  );
}
