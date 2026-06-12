"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EventCard, type EventSummary } from "./EventCard";
import { InlineEditableText } from "./InlineEditableText";
import { EditDrawer } from "./EditDrawer";

export type PeriodWithEvents = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
  events: EventSummary[];
};

export function PeriodCard({
  period,
  onUpdate,
  onAddEvent,
}: {
  period: PeriodWithEvents;
  onUpdate: (id: string, input: { name?: string; description?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string }) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
  const router = useRouter();

  return (
    <li className="card period-card">
      <div className="period-head">
        <button
          className="expander"
          aria-label={expanded ? "Collapse period" : "Expand period"}
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "▾" : "▸"}
        </button>
        <div className="period-title">
          <InlineEditableText
            as="h2"
            ariaLabel="Period name"
            value={period.name}
            onSave={async (name) => {
              await onUpdate(period.id, { name });
              router.refresh();
            }}
          />
          {period.date && <span className="muted period-date">{period.date}</span>}
        </div>
      </div>

      <InlineEditableText
        ariaLabel="Period description"
        value={period.description ?? ""}
        placeholder="Add a description…"
        onSave={async (description) => {
          await onUpdate(period.id, { description });
          router.refresh();
        }}
      />

      {expanded && (
        <div className="period-events">
          <ul className="event-list">
            {period.events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </ul>
          <button className="btn-ghost" onClick={() => setAdding(true)}>
            + Add Event
          </button>
        </div>
      )}

      <EditDrawer
        open={adding}
        title="New Event"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={async (v) => {
          await onAddEvent(period.id, { name: v.name, description: v.description });
          setAdding(false);
          router.refresh();
        }}
        onClose={() => setAdding(false)}
      />
    </li>
  );
}
