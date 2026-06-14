"use client";

import { useRouter } from "next/navigation";
import { SortableList, SortableRow } from "./SortableList";
import { PeriodCard, type PeriodWithEvents } from "./PeriodCard";

export function PeriodListClient({
  periods,
  onUpdate,
  onAddEvent,
  onMove,
  onMoveEvent,
  onDelete,
}: {
  periods: PeriodWithEvents[];
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (
    periodId: string,
    input: { name: string; description: string; date: string; color: string },
  ) => Promise<void>;
  onMove: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
  onMoveEvent: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const router = useRouter();
  const ids = periods.map((p) => p.id);

  return (
    <ul className="period-list">
      <SortableList
        ids={ids}
        onMove={async (id, neighbors) => {
          await onMove(id, neighbors);
          router.refresh();
        }}
      >
        {periods.map((p) => (
          <SortableRow key={p.id} id={p.id}>
            <PeriodCard period={p} onUpdate={onUpdate} onAddEvent={onAddEvent} onDelete={onDelete} onMoveEvent={onMoveEvent} />
          </SortableRow>
        ))}
      </SortableList>
    </ul>
  );
}
