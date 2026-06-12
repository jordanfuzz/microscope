"use client";

import { useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownEditor({
  initialBody,
  onSave,
}: {
  initialBody: string;
  onSave: (body: string) => void | Promise<void>;
}) {
  const [body, setBody] = useState(initialBody);
  const [preview, setPreview] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="md-editor">
      <div className="md-tabs">
        <button className={preview ? "" : "active"} onClick={() => setPreview(false)}>
          Write
        </button>
        <button className={preview ? "active" : ""} onClick={() => setPreview(true)}>
          Preview
        </button>
      </div>

      {preview ? (
        <div className="md-rendered scene-body">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
        </div>
      ) : (
        <textarea
          aria-label="Scene body"
          className="md-textarea"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={18}
        />
      )}

      <div className="md-actions">
        <button
          className="btn"
          disabled={pending}
          onClick={() => startTransition(async () => onSave(body))}
        >
          Save
        </button>
      </div>
    </div>
  );
}
