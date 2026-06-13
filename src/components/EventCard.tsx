import Link from "next/link";
import { colorHex } from "@/lib/colors";

export type EventSummary = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
  color: string | null;
};

export function EventCard({ event }: { event: EventSummary }) {
  const bg = colorHex(event.color);
  return (
    <li
      className="event-card card-clickable"
      style={bg ? ({ "--event-bg": bg, background: "var(--event-bg)" } as React.CSSProperties) : undefined}
    >
      <Link href={`/events/${event.id}`} className="card-link">
        <span className="event-row">
          <strong>{event.name}</strong>
          {event.date && <span className="event-date">{event.date}</span>}
        </span>
        {event.description && <p className="event-desc muted">{event.description}</p>}
      </Link>
    </li>
  );
}
