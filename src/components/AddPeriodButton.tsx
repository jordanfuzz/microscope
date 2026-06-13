"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

export function AddPeriodButton({
  onAddPeriod,
}: {
  onAddPeriod: (input: { name: string; description: string; date: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        + Add Period
      </button>
      <EditDrawer
        open={open}
        title="New Period"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
          { name: "date", label: "Date", value: "", placeholder: "e.g. 1242 IC" },
        ]}
        onSubmit={async (v) => {
          await onAddPeriod({ name: v.name, description: v.description, date: v.date });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
