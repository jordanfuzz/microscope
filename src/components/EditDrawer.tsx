"use client";

import { useState, useTransition } from "react";
import { ColorSwatchGrid } from "./ColorSwatchGrid";

export type DrawerField = {
  name: string;
  label: string;
  value: string;
  multiline?: boolean;
  placeholder?: string;
  type?: "text" | "color";
};

type EditDrawerProps = {
  open: boolean;
  title: string;
  fields: DrawerField[];
  onSubmit: (values: Record<string, string>) => void | Promise<void>;
  onClose: () => void;
  submitLabel?: string;
  onDelete?: () => void;
  deleteLabel?: string;
};

export function EditDrawer({ open, ...rest }: EditDrawerProps) {
  if (!open) return null;
  return <EditDrawerInner {...rest} />;
}

function EditDrawerInner({
  title,
  fields,
  onSubmit,
  onClose,
  submitLabel = "Save",
  onDelete,
  deleteLabel = "Delete",
}: Omit<EditDrawerProps, "open">) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.value])),
  );
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await onSubmit(values);
    });
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <form className="drawer" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2 className="drawer-title">{title}</h2>
        {fields.map((f) =>
          f.type === "color" ? (
            // Not a <label>: a label associates with its first labelable
            // descendant (the None button) and propagates :hover to it.
            <div key={f.name} className="drawer-field">
              <span className="label">{f.label}</span>
              <ColorSwatchGrid
                value={values[f.name] || null}
                onChange={(next) => setValues({ ...values, [f.name]: next ?? "" })}
              />
            </div>
          ) : (
          <label key={f.name} className="drawer-field">
            <span className="label">{f.label}</span>
            {f.multiline ? (
              <textarea
                rows={4}
                placeholder={f.placeholder}
                value={values[f.name]}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              />
            ) : (
              <input
                placeholder={f.placeholder}
                value={values[f.name]}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              />
            )}
          </label>
        ))}
        <div className="drawer-actions">
          {onDelete && (
            <button type="button" className="btn-danger drawer-delete" onClick={onDelete}>
              {deleteLabel}
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={pending}>
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
