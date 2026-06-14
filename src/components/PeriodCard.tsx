"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EventCard, type EventSummary } from "./EventCard";
import { SortableList, SortableRow } from "./SortableList";
import { EditDrawer } from "./EditDrawer";
import { ConfirmDialog } from "./ConfirmDialog";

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
  onDelete,
  onMoveEvent,
}: {
  period: PeriodWithEvents;
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (
    periodId: string,
    input: { name: string; description: string; date: string; color: string },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMoveEvent: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  return (
    <li className="card period-card card-clickable" onClick={() => setExpanded((v) => !v)}>
      <div className="period-head">
        <button
          type="button"
          className="period-toggle"
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse period" : "Expand period"}
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
        >
          <span className="period-chevron" aria-hidden="true">{expanded ? "▾" : "▸"}</span>
        </button>
        <h2 className="period-title">{period.name}</h2>
        {period.date && <span className="period-date">{period.date}</span>}
        <span className="period-head-spacer" />
        <button
          className="btn-ghost"
          aria-label="Edit period"
          onClick={(e) => {
            e.stopPropagation();
            setEditing(true);
          }}
        >
          ✎ Edit
        </button>
      </div>

      {period.description && <p className="period-desc muted">{period.description}</p>}

      {expanded && (
        <div className="period-events" onClick={(e) => e.stopPropagation()}>
          <ul className="event-list">
            <SortableList
              ids={period.events.map((e) => e.id)}
              onMove={async (id, neighbors) => {
                await onMoveEvent(id, neighbors);
                router.refresh();
              }}
            >
              {period.events.map((e) => (
                <SortableRow key={e.id} id={e.id}>
                  <EventCard event={e} />
                </SortableRow>
              ))}
            </SortableList>
          </ul>
          <button className="btn-ghost" onClick={() => setAdding(true)}>
            + Add Event
          </button>
        </div>
      )}

      {/* Drawers are visually outside the card; stop clicks from toggling expand. */}
      <div onClick={(e) => e.stopPropagation()}>
        <EditDrawer
          open={editing}
          title="Edit Period"
          fields={[
            { name: "name", label: "Name", value: period.name },
            { name: "description", label: "Description", value: period.description ?? "", multiline: true },
            { name: "date", label: "Date", value: period.date ?? "", placeholder: "e.g. 1242 IC" },
          ]}
          onSubmit={async (v) => {
            await onUpdate(period.id, { name: v.name, description: v.description, date: v.date });
            setEditing(false);
            router.refresh();
          }}
          onClose={() => setEditing(false)}
          onDelete={() => setConfirming(true)}
          deleteLabel="Delete period"
        />

        <EditDrawer
          open={adding}
          title="New Event"
          fields={[
            { name: "name", label: "Name", value: "" },
            { name: "description", label: "Description", value: "", multiline: true },
            { name: "date", label: "Date", value: "", placeholder: "e.g. Spring" },
            { name: "color", label: "Color", value: "", type: "color" },
          ]}
          onSubmit={async (v) => {
            await onAddEvent(period.id, { name: v.name, description: v.description, date: v.date, color: v.color });
            setAdding(false);
            router.refresh();
          }}
          onClose={() => setAdding(false)}
        />

        <ConfirmDialog
          open={confirming}
          title="Delete period?"
          message={`Delete "${period.name}"? This permanently deletes the period and everything inside it. This can't be undone.`}
          onConfirm={async () => {
            await onDelete(period.id);
            setConfirming(false);
            setEditing(false);
            router.refresh();
          }}
          onCancel={() => setConfirming(false)}
        />
      </div>
    </li>
  );
}
