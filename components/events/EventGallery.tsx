"use client";
import { ArrowRight, Images } from "lucide-react";
import { AppLink } from "@/components/layout/PageTransition";
import { Gallery } from "./GalleryLightbox";
import { useEvents } from "@/hooks/useEvents";
import { formatDate } from "@/lib/utils";

const heading = "text-[clamp(2rem,4vw,3.4rem)] font-bold leading-none tracking-[-0.045em] text-ink";

/** Every event that has already happened, newest first, with its photos. */
export function EventGallery() {
  const { events } = useEvents();
  const past = events.filter((e) => e.status === "past").sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt));

  if (!past.length) {
    return (
      <div className="glass flex flex-col items-center rounded-[2.2rem] p-12 text-center">
        <Images className="size-9 text-azure" />
        <p className="mt-3 font-display text-2xl font-bold text-ink">No photos yet</p>
        <p className="mt-1 text-ink-soft">Pictures from our events show up here once they have happened.</p>
      </div>
    );
  }

  return (
    <div className="space-y-20">
      {past.map((e) => (
        <section key={e.id} aria-labelledby={`gallery-${e.id}`}>
          <div className="halo flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-sm font-medium text-ink-muted">{formatDate(e.startsAt, { day: "numeric", month: "long", year: "numeric" })} · {e.venue}</p>
              <h2 id={`gallery-${e.id}`} className={`mt-2 ${heading}`}>{e.title}</h2>
            </div>
            <AppLink href={`/events/${e.slug}`} className="inline-flex items-center gap-1.5 py-1 text-sm font-medium text-cobalt hover:underline">
              Read the recap <ArrowRight className="size-4" />
            </AppLink>
          </div>
          <div className="mt-6">
            {e.gallery?.length ? (
              <Gallery photos={e.gallery} event={e} />
            ) : (
              <p className="rounded-3xl border-2 border-dashed border-cobalt/25 bg-white/70 p-10 text-center text-ink-soft">Photos coming soon.</p>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
