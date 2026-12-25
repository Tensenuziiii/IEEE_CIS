import { NextResponse } from "next/server";
import { z } from "zod";
import { seedEvents } from "@/data/seed";
import { mergeEvents, readEventStore, unlinkEventPhoto, writeEventStore } from "@/lib/eventStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isWebmasterAuthenticated } from "@/lib/webmaster";
import type { CisEvent } from "@/types";

const createEventSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  tagline: z.string().trim().min(3, "Tagline must be at least 3 characters").max(200),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000),
  category: z.enum(["Workshop", "Hackathon", "Tech Talk", "Competition"]),
  status: z.enum(["upcoming", "past"]).default("upcoming"),
  participationType: z.enum(["single", "team"]).default("single"),
  teamMinSize: z.coerce.number().int().min(2).max(10).optional(),
  teamMaxSize: z.coerce.number().int().min(2).max(10).optional(),
  startsAt: z.string().min(1, "Start date and time is required"),
  endsAt: z.string().min(1, "End date and time is required"),
  venue: z.string().trim().min(2, "Venue is required").max(140),
  capacity: z.coerce.number().int().min(1).max(5000),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
});

function toIso(value: string): string | null {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "event";
}

function isReadOnlyFs(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

type DbEventRow = {
  id: string; slug: string; title: string; tagline: string; description: string;
  category: CisEvent["category"]; status: CisEvent["status"]; starts_at: string; ends_at: string;
  venue: string; capacity: number; seats_taken: number; tags: string[];
  participation_type?: CisEvent["participationType"] | null; team_min_size?: number | null; team_max_size?: number | null;
  cover_seed: number; cover_image: string | null; art: CisEvent["art"] | null; featured: boolean;
  recap: string | null; attendance: number | null; speakers: CisEvent["speakers"] | null;
  gallery: CisEvent["gallery"] | null; resources: CisEvent["resources"] | null;
};

const fromDbRow = (r: DbEventRow): CisEvent => ({
  id: r.id, slug: r.slug, title: r.title, tagline: r.tagline, description: r.description,
  category: r.category, status: r.status, startsAt: r.starts_at, endsAt: r.ends_at, venue: r.venue,
  capacity: r.capacity, seatsTaken: r.seats_taken ?? 0, tags: r.tags ?? [],
  participationType: r.participation_type ?? "single",
  teamMinSize: r.team_min_size ?? undefined,
  teamMaxSize: r.team_max_size ?? undefined,
  coverSeed: r.cover_seed, coverImage: r.cover_image ?? undefined, art: r.art ?? undefined,
  featured: r.featured, recap: r.recap ?? undefined, attendance: r.attendance ?? undefined,
  speakers: r.speakers ?? undefined, gallery: r.gallery ?? undefined, resources: r.resources ?? undefined,
});

export async function GET() {
  const admin = getSupabaseAdmin();
  if (admin) {
    const { data, error } = await admin.from("events_with_seats").select("*").order("starts_at");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ events: (data as DbEventRow[]).map(fromDbRow) }, { headers: { "Cache-Control": "no-store" } });
  }
  const store = await readEventStore();
  return NextResponse.json({ events: mergeEvents(store) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!(await isWebmasterAuthenticated())) {
    return NextResponse.json({ error: "Only the Webmaster can add events. Please log in first." }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = createEventSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid event details." }, { status: 400 });
  }

  const startsAt = toIso(parsed.data.startsAt);
  const endsAt = toIso(parsed.data.endsAt);
  if (!startsAt || !endsAt) return NextResponse.json({ error: "Enter valid start and end dates." }, { status: 400 });
  if (new Date(endsAt) <= new Date(startsAt)) {
    return NextResponse.json({ error: "End time must be after start time." }, { status: 400 });
  }

  const isTeam = parsed.data.participationType === "team";
  const teamMinSize = isTeam ? Math.max(2, parsed.data.teamMinSize ?? 2) : undefined;
  const teamMaxSize = isTeam ? Math.max(teamMinSize ?? 2, parsed.data.teamMaxSize ?? 4) : undefined;
  const baseSlug = slugify(parsed.data.title);
  const id = `evt-${Date.now().toString(36)}`;
  const coverSeed = (Date.now() % 89) + 11;

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: dup } = await admin.from("events").select("slug").eq("slug", baseSlug).maybeSingle();
    const slug = dup ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;
    const row = {
      id, slug,
      title: parsed.data.title,
      tagline: parsed.data.tagline,
      description: parsed.data.description,
      category: parsed.data.category,
      status: parsed.data.status,
      participation_type: parsed.data.participationType,
      team_min_size: teamMinSize ?? null,
      team_max_size: teamMaxSize ?? null,
      starts_at: startsAt,
      ends_at: endsAt,
      venue: parsed.data.venue,
      capacity: parsed.data.capacity,
      seats_taken: 0,
      tags: parsed.data.tags,
      cover_seed: coverSeed,
      recap: parsed.data.status === "past" ? parsed.data.description : null,
      gallery: parsed.data.status === "past" ? [] : null,
    };
    const { data, error } = await admin.from("events").insert(row).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ event: fromDbRow(data as DbEventRow) }, { status: 201 });
  }

  const store = await readEventStore();
  const active = mergeEvents(store);
  const slug = active.some((e) => e.slug === baseSlug) ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

  const event: CisEvent = {
    id, slug,
    title: parsed.data.title,
    tagline: parsed.data.tagline,
    description: parsed.data.description,
    category: parsed.data.category,
    status: parsed.data.status,
    participationType: parsed.data.participationType,
    ...(isTeam ? { teamMinSize, teamMaxSize } : {}),
    startsAt,
    endsAt,
    venue: parsed.data.venue,
    capacity: parsed.data.capacity,
    seatsTaken: 0,
    tags: parsed.data.tags,
    coverSeed,
    ...(parsed.data.status === "past" ? { recap: parsed.data.description, gallery: [] } : {}),
  };

  try {
    store.custom = [event, ...store.custom];
    await writeEventStore(store);
  } catch (err) {
    if (isReadOnlyFs(err)) {
      return NextResponse.json({ error: "Hosting storage is read-only. Set SUPABASE_SERVICE_ROLE_KEY in your host env vars to add events live." }, { status: 503 });
    }
    throw err;
  }
  return NextResponse.json({ event }, { status: 201 });
}

export async function DELETE(req: Request) {
  if (!(await isWebmasterAuthenticated())) {
    return NextResponse.json({ error: "Only the Webmaster can remove events." }, { status: 401 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing event id." }, { status: 400 });

  const admin = getSupabaseAdmin();
  if (admin) {
    const { error } = await admin.from("events").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const store = await readEventStore();
  const inCustom = store.custom.some((e) => e.id === id);
  const inSeed = seedEvents.some((e) => e.id === id);
  if (!inCustom && (!inSeed || store.hiddenIds.includes(id))) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  if (inCustom) store.custom = store.custom.filter((e) => e.id !== id);
  if (inSeed && !store.hiddenIds.includes(id)) store.hiddenIds = [...store.hiddenIds, id];

  const ov = store.photos[id];
  try {
    if (ov) {
      await unlinkEventPhoto(ov.coverImage);
      for (const g of ov.gallery ?? []) await unlinkEventPhoto(g.src);
      delete store.photos[id];
    }
    await writeEventStore(store);
  } catch (err) {
    if (isReadOnlyFs(err)) {
      return NextResponse.json({ error: "Hosting storage is read-only. Set SUPABASE_SERVICE_ROLE_KEY in your host env vars to delete events live." }, { status: 503 });
    }
    throw err;
  }
  return NextResponse.json({ ok: true });
}
