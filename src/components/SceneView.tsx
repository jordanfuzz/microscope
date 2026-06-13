"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { InlineEditableText } from "./InlineEditableText";
import { MarkdownEditor } from "./MarkdownEditor";
import { ConfirmDialog } from "./ConfirmDialog";

export function SceneView({
  scene,
  eventId,
  onSaveTitle,
  onSaveBody,
  onDelete,
}: {
  scene: { id: string; title: string; body: string };
  eventId: string;
  onSaveTitle: (title: string) => Promise<void>;
  onSaveBody: (body: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  return (
    <article className="scene">
      <div className="scene-titlebar">
        <InlineEditableText
          as="h1"
          ariaLabel="Scene title"
          value={scene.title}
          onSave={async (t) => {
            await onSaveTitle(t);
            router.refresh();
          }}
        />
        <div className="scene-actions">
          <button
            type="button"
            className="btn-danger-ghost"
            aria-label="Delete scene"
            onClick={() => setConfirming(true)}
          >
            Delete
          </button>
          {!editing && (
            <button className="btn-ghost" onClick={() => setEditing(true)}>
              Edit script
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <MarkdownEditor
          initialBody={scene.body}
          onSave={async (b) => {
            await onSaveBody(b);
            setEditing(false);
            router.refresh();
          }}
        />
      ) : (
        <div className="scene-body">
          {scene.body.trim() ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{scene.body}</ReactMarkdown>
          ) : (
            <p className="muted">This scene is empty. Click &ldquo;Edit script&rdquo; to write it.</p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Delete scene?"
        message="Delete this scene? This can't be undone."
        onConfirm={async () => {
          await onDelete();
          router.push(`/events/${eventId}`);
        }}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
