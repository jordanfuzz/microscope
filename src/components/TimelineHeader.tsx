"use client";

import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { updateTimeline } from "@/app/actions/timelines";

export function TimelineHeader({
  timelineId,
  name,
  description,
}: {
  timelineId: string;
  name: string;
  description: string | null;
}) {
  const router = useRouter();
  return (
    <header className="timeline-header">
      <InlineEditableText
        as="h1"
        ariaLabel="Timeline name"
        value={name}
        onSave={async (next) => {
          await updateTimeline(timelineId, { name: next });
          router.refresh();
        }}
      />
      <InlineEditableText
        ariaLabel="Timeline description"
        value={description ?? ""}
        placeholder="Add a description…"
        onSave={async (next) => {
          await updateTimeline(timelineId, { description: next });
          router.refresh();
        }}
      />
    </header>
  );
}
