"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CisEvent } from "@/types";
import { uid } from "@/lib/utils";

export type ToastTone = "success" | "info" | "warning" | "error";
export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

export interface Flight {
  id: string;
  from: { x: number; y: number };
  tone: "azure" | "amber";
}

interface UIStore {
  toasts: Toast[];
  pushToast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;

  drawerOpen: boolean;
  drawerEvent: CisEvent | null;
  /** Open the drawer for an event, or pass null/nothing to save your profile ahead of time. */
  openRegistration: (e?: CisEvent | null) => void;
  closeRegistration: () => void;

  flights: Flight[];
  /** Curved Paths: fire a badge from a screen point into the My Pass nav badge. */
  launchFlight: (from: { x: number; y: number }, tone?: Flight["tone"]) => void;
  landFlight: (id: string) => void;
  badgePulse: number;

  /** Number of tickets the current visitor holds (shown on the My Pass badge). */
  ticketCount: number;
  setTicketCount: (n: number) => void;
  lastEmail: string;
  setLastEmail: (e: string) => void;
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      toasts: [],
      pushToast: (t) =>
        set((s) => ({ toasts: [...s.toasts, { ...t, id: uid("toast") }].slice(-6) })),
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      drawerOpen: false,
      drawerEvent: null,
      openRegistration: (e = null) => set({ drawerOpen: true, drawerEvent: e ?? null }),
      closeRegistration: () => set({ drawerOpen: false, drawerEvent: null }),

      flights: [],
      launchFlight: (from, tone = "azure") =>
        set((s) => ({ flights: [...s.flights, { id: uid("flight"), from, tone }] })),
      landFlight: (id) => set((s) => ({ flights: s.flights.filter((f) => f.id !== id), badgePulse: s.badgePulse + 1 })),
      badgePulse: 0,

      ticketCount: 0,
      setTicketCount: (ticketCount) => set({ ticketCount }),
      lastEmail: "",
      setLastEmail: (lastEmail) => set({ lastEmail }),
    }),
    {
      name: "cis.ui.v1",
      partialize: (s) => ({ ticketCount: s.ticketCount, lastEmail: s.lastEmail }),
    },
  ),
);

/** Saved / bookmarked events (Bookmark Fold), persisted to localStorage. */
interface SavedStore {
  saved: string[];
  toggle: (eventId: string) => boolean;
}
export const useSavedStore = create<SavedStore>()(
  persist(
    (set, get) => ({
      saved: [],
      toggle: (eventId) => {
        const has = get().saved.includes(eventId);
        set({ saved: has ? get().saved.filter((x) => x !== eventId) : [...get().saved, eventId] });
        return !has;
      },
    }),
    { name: "cis.saved.v1" },
  ),
);

export const toast = {
  success: (title: string, description?: string) => useUIStore.getState().pushToast({ title, description, tone: "success" }),
  info: (title: string, description?: string) => useUIStore.getState().pushToast({ title, description, tone: "info" }),
  warning: (title: string, description?: string) => useUIStore.getState().pushToast({ title, description, tone: "warning" }),
  error: (title: string, description?: string) => useUIStore.getState().pushToast({ title, description, tone: "error" }),
};
