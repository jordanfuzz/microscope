import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { breadcrumbsForScene } from "@/lib/breadcrumbs";
import { SceneView } from "@/components/SceneView";
import { updateScene, deleteScene } from "@/app/actions/scenes";

export default async function ScenePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scene = await prisma.scene.findUnique({ where: { id } });
  if (!scene) notFound();

  const trail = await breadcrumbsForScene(id);

  async function onSaveTitle(title: string) {
    "use server";
    await updateScene(id, { title });
  }
  async function onSaveBody(body: string) {
    "use server";
    await updateScene(id, { body });
  }
  async function onSaveColor(color: string | null) {
    "use server";
    await updateScene(id, { color });
  }
  async function onDelete() {
    "use server";
    await deleteScene(id);
  }

  return (
    <div>
      <Breadcrumbs trail={trail} />
      <SceneView
        scene={{ id: scene.id, title: scene.title, body: scene.body, color: scene.color }}
        eventId={scene.eventId}
        onSaveTitle={onSaveTitle}
        onSaveBody={onSaveBody}
        onSaveColor={onSaveColor}
        onDelete={onDelete}
      />
    </div>
  );
}
