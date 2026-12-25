export type EventCategory = "Workshop" | "Hackathon" | "Tech Talk" | "Competition";

export type EventStatus = "upcoming" | "past";

export interface Speaker {
  name: string;
  role: string;
  org: string;
}

export interface ResourceLink {
  label: string;
  kind: "slides" | "github" | "deck" | "report";
  /** Leave empty until the file is online: the site shows it as "coming soon". */
  url: string;
}

/** The generated artwork drawn for an event until it has a real cover image. */
export type EventArt = "forge" | "membership" | "evolution" | "vision" | "diffusion" | "swarm" | "ridge";

export interface GalleryPhoto {
  id: string;
  caption: string;
  /** Seed for the generative placeholder art (swap for a real image src later). */
  seed: number;
  src?: string;
}

export type ParticipationType = "single" | "team";

export interface Teammate {
  fullName: string;
  email: string;
  usn: string;
}

export interface TeamInfo {
  teamName: string;
  members: Teammate[];
}

export interface CisEvent {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: EventCategory;
  status: EventStatus;
  startsAt: string; // ISO
  endsAt: string; // ISO
  venue: string;
  capacity: number;
  seatsTaken: number;
  tags: string[];
  coverSeed: number;
  /** Whether participants register solo or as a team. Defaults to "single". */
  participationType?: ParticipationType;
  teamMinSize?: number;
  teamMaxSize?: number;
  /** Which artwork to draw. Left out, one is picked from the category. */
  art?: EventArt;
  coverImage?: string;
  featured?: boolean;
  // Past-event recap fields
  recap?: string;
  attendance?: number;
  speakers?: Speaker[];
  gallery?: GalleryPhoto[];
  resources?: ResourceLink[];
}

export type Branch =
  | "CSE"
  | "AIDS"
  | "CSD"
  | "ISE"
  | "AIML"
  | "ECE"
  | "EEE"
  | "ME"
  | "CIVIL"
  | "Other";

export interface Participant {
  id: string;
  email: string;
  fullName: string;
  usn: string;
  branch: Branch;
  year: 1 | 2 | 3 | 4;
  phone: string;
  ieeeId?: string | null;
  savedTeam?: TeamInfo | null;
  createdAt: string;
}

export type ParticipantInput = Omit<Participant, "id" | "createdAt">;

export interface Registration {
  id: string;
  eventId: string;
  participantId: string;
  ticketCode: string;
  status: "confirmed" | "cancelled" | "attended";
  team?: TeamInfo | null;
  createdAt: string;
}

export interface RegistrationWithEvent extends Registration {
  event: CisEvent;
  participant: Participant;
}

export type Division =
  | "Core ExCom"
  | "AI & Tech"
  | "Design & Media"
  | "Events & PR"
  | "Faculty Advisor";

/** Every field except role and division may be blank: blanks show as "to be announced". */
export interface TeamMember {
  role: string;
  division: Division;
  name: string;
  photo: string;
  bio: string;
  skills: string[];
  github: string;
  linkedin: string;
  /** College email, shown as a mail button. */
  email: string;
}

export interface Chapter {
  college: string;
  email: string;
  room: string;
  socials: { linkedin: string; instagram: string; github: string; youtube: string };
  members: number | null;
  projects: number | null;
}

export type RegisterResult =
  | { ok: true; registration: RegistrationWithEvent }
  | { ok: false; reason: "duplicate" | "full" | "not_found" | "error"; message: string; registration?: RegistrationWithEvent };
