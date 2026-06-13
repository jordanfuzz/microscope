"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

export function AddSceneButton({
  onAddScene,
}: {
  onAddScene: (input: { title: string; color: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        + Add Scene
      </button>
      <EditDrawer
        open={open}
        title="New Scene"
        fields={[
          { name: "title", label: "Title", value: "" },
          { name: "color", label: "Color", value: "", type: "color" },
        ]}
        onSubmit={async (v) => {
          await onAddScene({ title: v.title, color: v.color });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
