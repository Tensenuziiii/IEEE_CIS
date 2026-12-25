"use client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CisEvent, Participant, RegistrationWithEvent } from "@/types";
import type { DataRepository } from "./types";

/* Row shapes returned by the SQL in supabase/schema.sql */
type EventRow = {
  id: string; slug: string; title: string; tagline: string; description: string;
  category: CisEvent["category"]; status: CisEvent["status"]; starts_at: string; ends_at: string;
  venue: string; capacity: number; seats_taken: number; tags: string[];
  participation_type?: CisEvent["participationType"] | null; team_min_size?: number | null; team_max_size?: number | null;
  cover_seed: number; cover_image: string | null; art: CisEvent["art"] | null; featured: boolean; recap: string | null; attendance: number | null;
  speakers: CisEvent["speakers"] | null; gallery: CisEvent["gallery"] | null; resources: CisEvent["resources"] | null;
};
type ParticipantRow = {
  id: string; email: string; full_name: string; usn: string; branch: Participant["branch"];
  year: number; phone: string; ieee_id: string | null; saved_team?: Participant["savedTeam"]; created_at: string;
};

const toEvent = (r: EventRow): CisEvent => ({
  id: r.id, slug: r.slug, title: r.title, tagline: r.tagline, description: r.description,
  category: r.category, status: r.status, startsAt: r.starts_at, endsAt: r.ends_at, venue: r.venue,
  capacity: r.capacity, seatsTaken: r.seats_taken, tags: r.tags ?? [],
  participationType: r.participation_type ?? "single",
  teamMinSize: r.team_min_size ?? undefined,
  teamMaxSize: r.team_max_size ?? undefined,
  coverSeed: r.cover_seed,
  coverImage: r.cover_image ?? undefined, art: r.art ?? undefined, featured: r.featured, recap: r.recap ?? undefined,
  attendance: r.attendance ?? undefined, speakers: r.speakers ?? undefined,
  gallery: r.gallery ?? undefined, resources: r.resources ?? undefined,
});

const toParticipant = (r: ParticipantRow): Participant => ({
  id: r.id, email: r.email, fullName: r.full_name, usn: r.usn, branch: r.branch,
  year: r.year as Participant["year"], phone: r.phone, ieeeId: r.ieee_id,
  savedTeam: r.saved_team ?? null, createdAt: r.created_at,
});

function db() {
  const c = getSupabaseBrowserClient();
  if (!c) throw new Error("Supabase is not configured");
  return c;
}

/**
 * Supabase implementation. Participant + registration tables are locked behind RLS;
 * anonymous visitors go through SECURITY DEFINER RPCs defined in supabase/schema.sql.
 */
export const supabaseRepository: DataRepository = {
  mode: "supabase",

  async listEvents() {
    const { data, error } = await db().from("events_with_seats").select("*").order("starts_at");
    if (error) throw error;
    return (data as EventRow[]).map(toEvent);
  },

  async findParticipant(email) {
    const { data, error } = await db().rpc("lookup_participant", { p_email: email });
    if (error) throw error;
    const row = (data as ParticipantRow[] | null)?.[0];
    return row ? toParticipant(row) : null;
  },

  async upsertParticipant(input) {
    const { data, error } = await db().rpc("upsert_participant", {
      p_email: input.email, p_full_name: input.fullName, p_usn: input.usn, p_branch: input.branch,
      p_year: input.year, p_phone: input.phone, p_ieee_id: input.ieeeId || null,
      p_saved_team: input.savedTeam ?? null,
    });
    if (error) throw error;
    return toParticipant((data as ParticipantRow[])[0]);
  },

  async register(eventId, email, team = null) {
    const { data, error } = await db().rpc("register_for_event", {
      p_event_id: eventId, p_email: email, p_team: team ?? null,
    });
    if (error) return { ok: false, reason: "error", message: error.message };
    const res = data as { ok: boolean; reason?: "duplicate" | "full" | "not_found"; ticket_code?: string };
    const regs = await supabaseRepository.listRegistrations(email);
    const registration = regs.find((r) => r.ticketCode === res.ticket_code || r.eventId === eventId);
    if (!res.ok) {
      const message =
        res.reason === "duplicate" ? "You're already registered for this event."
        : res.reason === "full" ? "This event is full. Follow us for the next one!"
        : "We couldn't find that event or profile.";
      return { ok: false, reason: res.reason ?? "error", message, registration };
    }
    if (!registration) return { ok: false, reason: "error", message: "Registered, but the pass could not be loaded. Check My Pass." };
    return { ok: true, registration };
  },

  async listRegistrations(email) {
    const { data, error } = await db().rpc("list_my_registrations", { p_email: email });
    if (error) throw error;
    type Row = { id: string; event_id: string; participant_id: string; ticket_code: string; status: RegistrationWithEvent["status"]; team?: RegistrationWithEvent["team"]; created_at: string; event: EventRow; participant: ParticipantRow };
    return ((data as Row[]) ?? []).map((r) => ({
      id: r.id, eventId: r.event_id, participantId: r.participant_id, ticketCode: r.ticket_code,
      status: r.status, team: r.team ?? null, createdAt: r.created_at, event: toEvent(r.event), participant: toParticipant(r.participant),
    }));
  },

  async cancelRegistration(ticketCode, email) {
    const { data, error } = await db().rpc("cancel_registration", { p_ticket_code: ticketCode, p_email: email });
    if (error) throw error;
    return Boolean(data);
  },

  async sendMagicLink(email) {
    const { error } = await db().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/my-pass` },
    });
    return error ? { ok: false, message: error.message } : { ok: true, message: "Magic link sent — check your inbox." };
  },
};
