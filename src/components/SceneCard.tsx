import Link from "next/link";

export function SceneCard({ scene }: { scene: { id: string; title: string } }) {
  return (
    <li className="card scene-card">
      <Link href={`/scenes/${scene.id}`}>
        <h3>🎭 {scene.title}</h3>
      </Link>
    </li>
  );
}
