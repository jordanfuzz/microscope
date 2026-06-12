"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { InlineEditableText } from "./InlineEditableText";
import { MarkdownEditor } from "./MarkdownEditor";

export function SceneView({
  scene,
  onSaveTitle,
  onSaveBody,
}: {
  scene: { id: string; title: string; body: string };
  onSaveTitle: (title: string) => Promise<void>;
  onSaveBody: (body: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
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
        <button className="btn-ghost" onClick={() => setEditing((v) => !v)}>
          {editing ? "Done" : "Edit script"}
        </button>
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
    </article>
  );
}
