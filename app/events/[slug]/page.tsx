import type { Metadata } from "next";
import { mergeEvents, readEventStore } from "@/lib/eventStore";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { EventDetail } from "@/components/events/EventDetail";
import type { CisEvent } from "@/types";

export const dynamic = "force-dynamic";

async function findActiveEvent(slug: string): Promise<CisEvent | undefined> {
  const sb = await getSupabaseServerClient();
  if (sb) {
    const { data } = await sb.from("events_with_seats").select("*").eq("slug", slug).maybeSingle();
    if (!data) return undefined;
    return {
      id: data.id, slug: data.slug, title: data.title, tagline: data.tagline, description: data.description,
      category: data.category, status: data.status, startsAt: data.starts_at, endsAt: data.ends_at, venue: data.venue,
      capacity: data.capacity, seatsTaken: data.seats_taken ?? 0, tags: data.tags ?? [],
      participationType: data.participation_type ?? "single",
      teamMinSize: data.team_min_size ?? undefined,
      teamMaxSize: data.team_max_size ?? undefined,
      coverSeed: data.cover_seed, coverImage: data.cover_image ?? undefined, art: data.art ?? undefined,
      featured: data.featured, recap: data.recap ?? undefined, attendance: data.attendance ?? undefined,
      speakers: data.speakers ?? undefined, gallery: data.gallery ?? undefined, resources: data.resources ?? undefined,
    };
  }
  const events = mergeEvents(await readEventStore());
  return events.find((x) => x.slug === slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await findActiveEvent(slug);
  return e ? { title: e.title, description: e.tagline } : { title: "Event" };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <EventDetail slug={slug} initial={await findActiveEvent(slug)} />;
}
