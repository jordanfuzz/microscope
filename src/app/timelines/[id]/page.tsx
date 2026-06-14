import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { createPeriod, updatePeriod, movePeriod, deletePeriod } from "@/app/actions/periods";
import { createEvent, moveEvent } from "@/app/actions/events";
import { TimelineHeader } from "@/components/TimelineHeader";
import { AddPeriodButton } from "@/components/AddPeriodButton";
import { PeriodListClient } from "@/components/PeriodListClient";

export default async function TimelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const timeline = await prisma.timeline.findUnique({
    where: { id },
    include: {
      periods: {
        orderBy: { position: "asc" },
        include: { events: { orderBy: { position: "asc" } } },
      },
    },
  });
  if (!timeline) notFound();

  async function onAddPeriod(input: { name: string; description: string; date: string }) {
    "use server";
    await createPeriod({ timelineId: id, name: input.name, description: input.description, date: input.date });
  }
  async function onUpdatePeriod(
    periodId: string,
    input: { name?: string; description?: string; date?: string },
  ) {
    "use server";
    await updatePeriod(periodId, input);
  }
  async function onAddEvent(
    periodId: string,
    input: { name: string; description: string; date: string; color: string },
  ) {
    "use server";
    await createEvent({
      periodId,
      name: input.name,
      description: input.description,
      date: input.date,
      color: input.color,
    });
  }
  async function onMovePeriod(
    periodId: string,
    neighbors: { beforeId: string | null; afterId: string | null },
  ) {
    "use server";
    await movePeriod(periodId, neighbors);
  }
  async function onDeletePeriod(periodId: string) {
    "use server";
    await deletePeriod(periodId);
  }
  async function onMoveEvent(
    eventId: string,
    neighbors: { beforeId: string | null; afterId: string | null },
  ) {
    "use server";
    await moveEvent(eventId, neighbors);
  }

  return (
    <div>
      <Breadcrumbs trail={[{ label: timeline.name, href: `/timelines/${id}` }]} />
      <TimelineHeader timelineId={id} name={timeline.name} description={timeline.description} />
      <hr className="section-divider" aria-hidden="true" />
      <PeriodListClient
        periods={timeline.periods.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          date: p.date,
          events: p.events.map((e) => ({
            id: e.id,
            name: e.name,
            description: e.description,
            date: e.date,
            color: e.color,
          })),
        }))}
        onUpdate={onUpdatePeriod}
        onAddEvent={onAddEvent}
        onMove={onMovePeriod}
        onMoveEvent={onMoveEvent}
        onDelete={onDeletePeriod}
      />
      <AddPeriodButton onAddPeriod={onAddPeriod} />
    </div>
  );
}
