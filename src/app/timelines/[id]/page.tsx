import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PeriodCard } from "@/components/PeriodCard";
import { createPeriod, updatePeriod } from "@/app/actions/periods";
import { createEvent } from "@/app/actions/events";
import { TimelineHeader } from "@/components/TimelineHeader";
import { AddPeriodButton } from "@/components/AddPeriodButton";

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

  async function onAddPeriod(input: { name: string; description: string }) {
    "use server";
    await createPeriod({ timelineId: id, name: input.name, description: input.description });
  }
  async function onUpdatePeriod(periodId: string, input: { name?: string; description?: string }) {
    "use server";
    await updatePeriod(periodId, input);
  }
  async function onAddEvent(periodId: string, input: { name: string; description: string }) {
    "use server";
    await createEvent({ periodId, name: input.name, description: input.description });
  }

  return (
    <div>
      <Breadcrumbs trail={[{ label: timeline.name, href: `/timelines/${id}` }]} />
      <TimelineHeader timelineId={id} name={timeline.name} description={timeline.description} />
      <ul className="period-list">
        {timeline.periods.map((p) => (
          <PeriodCard
            key={p.id}
            period={{
              id: p.id,
              name: p.name,
              description: p.description,
              date: p.date,
              events: p.events.map((e) => ({
                id: e.id,
                name: e.name,
                description: e.description,
                date: e.date,
              })),
            }}
            onUpdate={onUpdatePeriod}
            onAddEvent={onAddEvent}
          />
        ))}
      </ul>
      <AddPeriodButton onAddPeriod={onAddPeriod} />
    </div>
  );
}
