import Link from "next/link";
import { colorHex } from "@/lib/colors";

export function SceneCard({ scene }: { scene: { id: string; title: string; color: string | null } }) {
  const bg = colorHex(scene.color);
  return (
    <li className="card scene-card card-clickable" style={bg ? { background: bg } : undefined}>
      <Link href={`/scenes/${scene.id}`} className="card-link">
        <h3>{scene.title}</h3>
      </Link>
    </li>
  );
}
