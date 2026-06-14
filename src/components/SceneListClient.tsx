"use client";

import { useRouter } from "next/navigation";
import { SortableList, SortableCard } from "./SortableList";
import { SceneCard } from "./SceneCard";

export function SceneListClient({
  scenes,
  onMove,
}: {
  scenes: { id: string; title: string; color: string | null }[];
  onMove: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
}) {
  const router = useRouter();
  const ids = scenes.map((s) => s.id);

  return (
    <ul className="card-grid">
      <SortableList
        ids={ids}
        strategy="grid"
        onMove={async (id, neighbors) => {
          await onMove(id, neighbors);
          router.refresh();
        }}
      >
        {scenes.map((s) => (
          <SortableCard key={s.id} id={s.id}>
            <SceneCard scene={s} />
          </SortableCard>
        ))}
      </SortableList>
    </ul>
  );
}
