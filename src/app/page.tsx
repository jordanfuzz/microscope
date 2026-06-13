import { prisma } from "@/lib/prisma";
import { TimelineList } from "@/components/TimelineList";
import { createTimeline } from "@/app/actions/timelines";

// Render at request time, not build time: this page reads the database, which
// only exists at runtime (on the Docker volume). Without this, `next build`
// tries to statically prerender `/` and fails when DATABASE_URL is absent.
export const dynamic = "force-dynamic";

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
