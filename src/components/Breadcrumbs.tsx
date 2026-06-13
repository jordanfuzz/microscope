import Link from "next/link";
import type { Crumb } from "@/lib/breadcrumbs";

export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <Link href="/" className="crumb-home">Timelines</Link>
      {trail.map((crumb, i) => (
        <span key={crumb.href}>
          <span className="sep">›</span>
          {i === trail.length - 1 ? (
            <span aria-current="page">{crumb.label}</span>
          ) : (
            <Link href={crumb.href}>{crumb.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
