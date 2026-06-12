"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

type TimelineSummary = { id: string; name: string; description: string | null };

export function TimelineList({
  timelines,
  onCreate,
}: {
  timelines: TimelineSummary[];
  onCreate: (input: { name: string; description: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <div>
      <header className="list-header">
        <h1>Timelines</h1>
        <button className="btn" onClick={() => setOpen(true)}>
          + New Timeline
        </button>
      </header>

      {timelines.length === 0 ? (
        <p className="muted">No timelines yet. Create your first history.</p>
      ) : (
        <ul className="card-grid">
          {timelines.map((t) => (
            <li key={t.id} className="card">
              <Link href={`/timelines/${t.id}`}>
                <h3>{t.name}</h3>
              </Link>
              {t.description && <p className="muted">{t.description}</p>}
            </li>
          ))}
        </ul>
      )}

      <EditDrawer
        open={open}
        title="New Timeline"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={async (v) => {
          await onCreate({ name: v.name, description: v.description });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
