"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { ConfirmDialog } from "./ConfirmDialog";
import { updateTimeline, deleteTimeline } from "@/app/actions/timelines";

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
  const [confirming, setConfirming] = useState(false);

  return (
    <header className="timeline-header">
      <div className="header-titlebar">
        <InlineEditableText
          as="h1"
          ariaLabel="Timeline name"
          value={name}
          onSave={async (next) => {
            await updateTimeline(timelineId, { name: next });
            router.refresh();
          }}
        />
        <button
          type="button"
          className="btn-danger-ghost"
          aria-label="Delete timeline"
          onClick={() => setConfirming(true)}
        >
          Delete
        </button>
      </div>
      <InlineEditableText
        ariaLabel="Timeline description"
        value={description ?? ""}
        placeholder="Add a description…"
        onSave={async (next) => {
          await updateTimeline(timelineId, { description: next });
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={confirming}
        title="Delete timeline?"
        message={`Delete "${name}"? This permanently deletes the timeline and everything inside it. This can't be undone.`}
        onConfirm={async () => {
          await deleteTimeline(timelineId);
          router.push("/");
        }}
        onCancel={() => setConfirming(false)}
      />
    </header>
  );
}
