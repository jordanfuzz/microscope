import Link from "next/link";

export type EventSummary = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
};

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <li className="event-card card-clickable">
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
