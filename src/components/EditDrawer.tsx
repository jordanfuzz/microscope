"use client";

import { useState, useTransition, useEffect } from "react";

export type DrawerField = {
  name: string;
  label: string;
  value: string;
  multiline?: boolean;
  placeholder?: string;
};

export function EditDrawer({
  open,
  title,
  fields,
  onSubmit,
  onClose,
  submitLabel = "Save",
}: {
  open: boolean;
  title: string;
  fields: DrawerField[];
  onSubmit: (values: Record<string, string>) => void | Promise<void>;
  onClose: () => void;
  submitLabel?: string;
}) {
  const initial = Object.fromEntries(fields.map((f) => [f.name, f.value]));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setValues(Object.fromEntries(fields.map((f) => [f.name, f.value])));
    }
    // Reset only when the drawer opens; fields are intentionally excluded
    // so typing doesn't re-trigger the reset mid-edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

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
        {fields.map((f) => (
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
