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
import { useRef } from "react";

/** Pointer travel (px) that turns a press into a drag rather than a click. */
const DRAG_ACTIVATION_DISTANCE = 4;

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
 * surface (no handle). The browser fires a trailing click on pointer
 * release; after a drag that click would navigate an inner link, so we
 * swallow any click whose press-to-release travel exceeds the drag
 * threshold. A true (near-stationary) click still reaches inner links.
 */
export function SortableCard({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const pointerDownAt = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      ref={setNodeRef}
      className="sortable-card"
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onPointerDownCapture={(e) => {
        pointerDownAt.current = { x: e.clientX, y: e.clientY };
      }}
      onClickCapture={(e) => {
        const down = pointerDownAt.current;
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > DRAG_ACTIVATION_DISTANCE) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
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
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE } }),
  );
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
