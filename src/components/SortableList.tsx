"use client";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/**
 * Given the current id order, the dragged id, and its target index,
 * return the ids that will sit immediately before and after it.
 */
export function neighborsAfterMove(
  ids: string[],
  movedId: string,
  targetIndex: number,
): { beforeId: string | null; afterId: string | null } {
  const without = ids.filter((id) => id !== movedId);
  const beforeId = targetIndex > 0 ? without[targetIndex - 1] : null;
  const afterId = targetIndex < without.length ? without[targetIndex] : null;
  return { beforeId, afterId };
}

export function SortableRow({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      className="sortable-row"
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button className="drag-handle" aria-label="Drag to reorder" {...attributes} {...listeners}>
        ⠿
      </button>
      {children}
    </div>
  );
}

/**
 * Whole-element draggable for grid layouts: the entire card is the drag
 * surface (no handle). A sub-threshold click still reaches inner links,
 * because the shared PointerSensor only activates after a 4px drag.
 */
export function SortableCard({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      className="sortable-card"
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  );
}

export function SortableList({
  ids,
  onMove,
  strategy = "vertical",
  children,
}: {
  ids: string[];
  onMove: (movedId: string, neighbors: { beforeId: string | null; afterId: string | null }) => void | Promise<void>;
  strategy?: "vertical" | "grid";
  children: React.ReactNode;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const sortingStrategy = strategy === "grid" ? rectSortingStrategy : verticalListSortingStrategy;

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const targetIndex = ids.indexOf(over.id as string);
    onMove(active.id as string, neighborsAfterMove(ids, active.id as string, targetIndex));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ids} strategy={sortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
