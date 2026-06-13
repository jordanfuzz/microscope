import Link from "next/link";

export function SceneCard({ scene }: { scene: { id: string; title: string } }) {
  return (
    <li className="card scene-card card-clickable">
      <Link href={`/scenes/${scene.id}`} className="card-link">
        <h3>{scene.title}</h3>
      </Link>
    </li>
  );
}
