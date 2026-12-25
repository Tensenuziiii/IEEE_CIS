"use client";
import { useEffect, useState } from "react";
import { repo } from "@/lib/data";
import type { CisEvent } from "@/types";

let lastLoaded: CisEvent[] | null = null;

/** Events with live seat counts and Webmaster overrides. Avoids flashing deleted sample events. */
export function useEvents(initial?: CisEvent[]) {
  const [events, setEvents] = useState<CisEvent[]>(() => initial ?? lastLoaded ?? []);
  const [loading, setLoading] = useState(lastLoaded === null && !initial);
  useEffect(() => {
    let alive = true;
    const load = () =>
      repo
        .listEvents()
        .then((e) => {
          lastLoaded = e;
          if (alive) setEvents(e);
        })
        .catch(() => undefined)
        .finally(() => alive && setLoading(false));
    load();
    window.addEventListener("cis:data-changed", load);
    window.addEventListener("cis:registered", load);
    return () => {
      alive = false;
      window.removeEventListener("cis:data-changed", load);
      window.removeEventListener("cis:registered", load);
    };
  }, []);
  return { events, loading };
}

export function seatsLeft(e: CisEvent) {
  return Math.max(0, e.capacity - e.seatsTaken);
}

/** The soonest upcoming event: what every "join" button registers for. */
export function nextUp(events: CisEvent[]) {
  return events
    .filter((e) => e.status === "upcoming")
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))[0] as CisEvent | undefined;
}
