"use client";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { SearchX } from "lucide-react";
import { ElasticToggle } from "@/components/motion/ElasticToggle";
import { ExpandingSearch } from "@/components/motion/ExpandingSearch";
import { TactileButton } from "@/components/motion/TactileButton";
import { RecapCard, UpcomingEventCard } from "./EventCard";
import { useEvents } from "@/hooks/useEvents";
import { springs } from "@/lib/motion";

const TABS = ["Upcoming", "Recent"] as const;
const CATS = ["All", "Workshop", "Hackathon", "Tech Talk", "Competition"] as const;

export function EventsHub() {
  const { events } = useEvents();
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Upcoming");
  const [cat, setCat] = React.useState<(typeof CATS)[number]>("All");
  const [q, setQ] = React.useState("");

  const status = tab === "Upcoming" ? "upcoming" : "past";
  const ofStatus = events.filter((e) => e.status === status);
  const search = q.trim().toLowerCase();
  const filtered = ofStatus
    .filter((e) => cat === "All" || e.category === cat)
    .filter((e) => !search || [e.title, e.tagline, e.venue, e.category, ...e.tags].join(" ").toLowerCase().includes(search))
    .sort((a, b) => (+new Date(a.startsAt) - +new Date(b.startsAt)) * (status === "upcoming" ? 1 : -1));

  const counts = {
    Upcoming: events.filter((e) => e.status === "upcoming").length,
    Recent: events.filter((e) => e.status === "past").length,
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <ElasticToggle id="events-tab" options={TABS} value={tab} onChange={setTab} counts={counts} label="Upcoming or recent events" />
        <ExpandingSearch value={q} onChange={setQ} placeholder="Title, topic or room" label="Search events" className="ml-auto lg:order-last lg:ml-0" />
        <ElasticToggle id="events-cat" options={CATS} value={cat} onChange={setCat} size="sm" label="Kind of event" className="min-w-0 max-w-full lg:ml-auto" />
      </div>

      <motion.div layout className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {filtered.map((e, i) => (
            <motion.div
              key={e.id}
              layout
              initial={{ opacity: 0, y: 60, rotate: i % 2 ? 2.5 : -2.5 }}
              animate={{ opacity: 1, y: 0, rotate: 0, transition: { ...springs.settle, delay: i * 0.07 } }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
              transition={springs.settle}
            >
              {status === "upcoming" ? <UpcomingEventCard event={e} /> : <RecapCard event={e} withResources />}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {filtered.length === 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass flex flex-col items-center rounded-[2.2rem] p-12 text-center">
          <SearchX className="size-9 text-azure" />
          <p className="mt-3 font-display text-2xl font-bold text-ink">{ofStatus.length ? "Nothing matches that" : "Nothing here yet"}</p>
          <p className="mt-1 text-ink-soft">{ofStatus.length ? "Try another word, or show every kind of event." : "New events will show up here as soon as they are announced."}</p>
          {ofStatus.length > 0 && (
            <TactileButton className="mt-5" variant="outline" onClick={() => { setQ(""); setCat("All"); }}>Show all events</TactileButton>
          )}
        </motion.div>
      )}
    </div>
  );
}
