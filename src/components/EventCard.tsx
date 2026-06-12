import Link from "next/link";

export type EventSummary = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
};

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <li className="event-card">
      <Link href={`/events/${event.id}`}>
        <strong>{event.name}</strong>
      </Link>
      {event.date && <span className="event-date">{event.date}</span>}
      {event.description && <p className="muted">{event.description}</p>}
    </li>
  );
}
