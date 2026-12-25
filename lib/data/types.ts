import type { CisEvent, Participant, ParticipantInput, RegisterResult, RegistrationWithEvent, TeamInfo } from "@/types";

export interface DataRepository {
  mode: "local" | "supabase";
  listEvents(): Promise<CisEvent[]>;
  findParticipant(email: string): Promise<Participant | null>;
  upsertParticipant(input: ParticipantInput): Promise<Participant>;
  register(eventId: string, email: string, team?: TeamInfo | null): Promise<RegisterResult>;
  listRegistrations(email: string): Promise<RegistrationWithEvent[]>;
  cancelRegistration(ticketCode: string, email: string): Promise<boolean>;
  sendMagicLink(email: string): Promise<{ ok: boolean; message: string }>;
}
