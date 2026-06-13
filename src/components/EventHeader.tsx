"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { ConfirmDialog } from "./ConfirmDialog";
import { ColorPicker } from "./ColorPicker";
import { updateEvent, deleteEvent } from "@/app/actions/events";

export function EventHeader({
  eventId,
  timelineId,
  name,
  description,
  date,
  color,
}: {
  eventId: string;
  timelineId: string;
  name: string;
  description: string | null;
  date: string | null;
  color: string | null;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <header className="timeline-header">
      <div className="header-titlebar">
        <InlineEditableText
          as="h1"
          ariaLabel="Event name"
          value={name}
          onSave={async (next) => {
            await updateEvent(eventId, { name: next });
            router.refresh();
          }}
        />
        <ColorPicker
          value={color}
          onChange={async (next) => {
            await updateEvent(eventId, { color: next });
            router.refresh();
          }}
        />
        <button
          type="button"
          className="btn-danger-ghost"
          aria-label="Delete event"
          onClick={() => setConfirming(true)}
        >
          Delete
        </button>
      </div>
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
      <ConfirmDialog
        open={confirming}
        title="Delete event?"
        message={`Delete "${name}"? This permanently deletes the event and everything inside it. This can't be undone.`}
        onConfirm={async () => {
          await deleteEvent(eventId);
          router.push(`/timelines/${timelineId}`);
        }}
        onCancel={() => setConfirming(false)}
      />
    </header>
  );
}
