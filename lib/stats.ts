import { chapter } from "@/data/chapter";
import { formatDate } from "@/lib/utils";
import type { CisEvent } from "@/types";

/** Every number on the site is worked out here, from your events and data/chapter.ts. Nothing is typed in by hand. */

const seatsOpen = (e: CisEvent) => Math.max(0, e.capacity - e.seatsTaken);

export interface Stat {
  label: string;
  value: number;
}

/** The three numbers on the first screen. Members and projects lead once data/chapter.ts has them. */
export function headlineStats(events: CisEvent[]): Stat[] {
  const upcoming = events.filter((e) => e.status === "upcoming");
  const out: Stat[] = [
    { label: "seats open right now", value: upcoming.reduce((n, e) => n + seatsOpen(e), 0) },
    { label: "events coming up", value: upcoming.length },
    { label: "events so far", value: events.length - upcoming.length },
  ];
  if (chapter.projects) out.unshift({ label: "projects built", value: chapter.projects });
  if (chapter.members) out.unshift({ label: "members", value: chapter.members });
  return out.slice(0, 3);
}

export interface TurnoutBar {
  id: string;
  /** Day and month, one per line. */
  label: string;
  title: string;
  date: string; // ISO
  value: number;
  kind: "attended" | "signed up";
}

/** One bar per event, oldest first: who came, or who has signed up so far. */
export function turnout(events: CisEvent[]): TurnoutBar[] {
  return [...events]
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
    .filter((e) => e.status === "upcoming" || e.attendance)
    .slice(-8)
    .map((e) => ({
      id: e.id,
      label: `${formatDate(e.startsAt, { day: "numeric" })}\n${formatDate(e.startsAt, { month: "short" })}`,
      title: e.title,
      date: e.startsAt,
      value: e.status === "past" ? (e.attendance ?? 0) : e.seatsTaken,
      kind: e.status === "past" ? "attended" : "signed up",
    }));
}
