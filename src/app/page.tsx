import { prisma } from "@/lib/prisma";
import { TimelineList } from "@/components/TimelineList";
import { createTimeline } from "@/app/actions/timelines";

export default async function HomePage() {
  const timelines = await prisma.timeline.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, description: true },
  });

  async function onCreate(input: { name: string; description: string }) {
    "use server";
    await createTimeline(input);
  }

  return <TimelineList timelines={timelines} onCreate={onCreate} />;
}
