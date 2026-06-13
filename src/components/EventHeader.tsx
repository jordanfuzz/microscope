"use client";

import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { updateEvent } from "@/app/actions/events";

export function EventHeader({
  eventId,
  name,
  description,
  date,
}: {
  eventId: string;
  name: string;
  description: string | null;
  date: string | null;
}) {
  const router = useRouter();
  return (
    <header className="timeline-header">
      <InlineEditableText
        as="h1"
        ariaLabel="Event name"
        value={name}
        onSave={async (next) => {
          await updateEvent(eventId, { name: next });
          router.refresh();
        }}
      />
      <InlineEditableText
        ariaLabel="Event description"
        value={description ?? ""}
        placeholder="Add a description…"
        onSave={async (next) => {
          await updateEvent(eventId, { description: next });
          router.refresh();
        }}
      />
      <InlineEditableText
        ariaLabel="Event date"
        value={date ?? ""}
        placeholder="Add a date…"
        onSave={async (next) => {
          await updateEvent(eventId, { date: next });
          router.refresh();
        }}
      />
    </header>
  );
}
