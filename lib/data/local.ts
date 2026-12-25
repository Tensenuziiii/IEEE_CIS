"use client";
import { seedEvents } from "@/data/seed";
import type {
  CisEvent,
  Participant,
  ParticipantInput,
  RegisterResult,
  Registration,
  RegistrationWithEvent,
} from "@/types";
import { generateTicketCode, uid } from "@/lib/utils";
import type { DataRepository } from "./types";

const KEYS = {
  participants: "cis.participants.v1",
  registrations: "cis.registrations.v1",
} as const;

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("cis:data-changed"));
}

const delay = (ms = 650) => new Promise((r) => setTimeout(r, ms));

/** Only people who registered in this browser. There are no built-in profiles. */
function participants(): Participant[] {
  return read<Participant[]>(KEYS.participants, []);
}

function registrations(): Registration[] {
  return read<Registration[]>(KEYS.registrations, []);
}

function withSeats(e: CisEvent, regs: Registration[]): CisEvent {
  const local = regs.filter((r) => r.eventId === e.id && r.status === "confirmed").length;
  return { ...e, seatsTaken: Math.min(e.capacity, e.seatsTaken + local) };
}

let cachedEvents: CisEvent[] | null = null;
let pendingLoad: Promise<CisEvent[]> | null = null;

async function loadEvents(): Promise<CisEvent[]> {
  if (typeof window === "undefined") return cachedEvents ?? seedEvents;
  if (pendingLoad) return pendingLoad;
  pendingLoad = (async () => {
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      if (!res.ok) return cachedEvents ?? seedEvents;
      const data = (await res.json()) as { events?: CisEvent[] };
      if (Array.isArray(data.events)) cachedEvents = data.events;
    } catch {
      // Keep last known events if offline.
    } finally {
      pendingLoad = null;
    }
    return cachedEvents ?? seedEvents;
  })();
  return pendingLoad;
}

function allEvents(): CisEvent[] {
  return cachedEvents ?? seedEvents;
}

function hydrate(r: Registration, regs: Registration[]): RegistrationWithEvent | null {
  const event = allEvents().find((e) => e.id === r.eventId);
  const participant = participants().find((p) => p.id === r.participantId);
  if (!event || !participant) return null;
  return { ...r, event: withSeats(event, regs), participant };
}

/** Mock-data + localStorage implementation. Used automatically when Supabase env vars are absent. */
export const localRepository: DataRepository = {
  mode: "local",

  async listEvents() {
    await loadEvents();
    const regs = registrations();
    return allEvents().map((e) => withSeats(e, regs));
  },

  async findParticipant(email) {
    await delay();
    const e = email.trim().toLowerCase();
    return participants().find((p) => p.email === e) ?? null;
  },

  async upsertParticipant(input: ParticipantInput) {
    const all = read<Participant[]>(KEYS.participants, []);
    const email = input.email.trim().toLowerCase();
    const existing = participants().find((p) => p.email === email);
    const next: Participant = {
      ...(existing ?? { id: uid("p"), createdAt: new Date().toISOString() }),
      ...input,
      email,
      ieeeId: input.ieeeId || null,
      savedTeam: input.savedTeam !== undefined ? input.savedTeam : (existing?.savedTeam ?? null),
    };
    write(KEYS.participants, [...all.filter((p) => p.email !== email), next]);
    return next;
  },

  async register(eventId, email, team = null): Promise<RegisterResult> {
    await delay(400);
    await loadEvents();
    const participant = participants().find((p) => p.email === email.trim().toLowerCase());
    const event = allEvents().find((e) => e.id === eventId);
    if (!participant || !event) return { ok: false, reason: "not_found", message: "We couldn't find that event or profile." };
    const regs = registrations();
    const dup = regs.find((r) => r.eventId === eventId && r.participantId === participant.id && r.status === "confirmed");
    if (dup) {
      return {
        ok: false,
        reason: "duplicate",
        message: `You're already registered for ${event.title}.`,
        registration: hydrate(dup, regs) ?? undefined,
      };
    }
    if (withSeats(event, regs).seatsTaken >= event.capacity) {
      return { ok: false, reason: "full", message: "This event is full. Follow us for the next one!" };
    }
    const existingCodes = new Set(regs.map((r) => r.ticketCode));
    let ticketCode = generateTicketCode(new Date(event.startsAt).getFullYear());
    while (existingCodes.has(ticketCode)) ticketCode = generateTicketCode(new Date(event.startsAt).getFullYear());
    const reg: Registration = {
      id: uid("r"),
      eventId,
      participantId: participant.id,
      ticketCode,
      status: "confirmed",
      team: team ?? null,
      createdAt: new Date().toISOString(),
    };
    const nextRegs = [...regs.filter((r) => !(r.eventId === eventId && r.participantId === participant.id)), reg];
    write(KEYS.registrations, nextRegs);
    return { ok: true, registration: hydrate(reg, nextRegs)! };
  },

  async listRegistrations(email) {
    await delay(500);
    await loadEvents();
    const p = participants().find((x) => x.email === email.trim().toLowerCase());
    if (!p) return [];
    const regs = registrations();
    return regs
      .filter((r) => r.participantId === p.id && r.status !== "cancelled")
      .map((r) => hydrate(r, regs))
      .filter((r): r is RegistrationWithEvent => r !== null)
      .sort((a, b) => +new Date(a.event.startsAt) - +new Date(b.event.startsAt));
  },

  async cancelRegistration(ticketCode, email) {
    const p = participants().find((x) => x.email === email.trim().toLowerCase());
    const regs = registrations();
    const target = regs.find((r) => r.ticketCode === ticketCode && r.participantId === p?.id);
    if (!target) return false;
    write(
      KEYS.registrations,
      regs.map((r) => (r.id === target.id ? { ...r, status: "cancelled" as const } : r)),
    );
    return true;
  },

  async sendMagicLink() {
    return { ok: false, message: "Magic links need Supabase. In demo mode, just look up your email." };
  },
};
