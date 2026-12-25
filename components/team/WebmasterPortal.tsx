"use client";
import * as React from "react";
import { CalendarPlus, ExternalLink, ImagePlus, Images, Lock, LogOut, Trash2, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Input, Select } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { TactileButton } from "@/components/motion/TactileButton";
import { toast } from "@/store/useUIStore";
import { cn, formatDate, formatTime } from "@/lib/utils";
import type { CisEvent, EventCategory, EventStatus, ParticipationType } from "@/types";

const CATEGORIES: EventCategory[] = ["Workshop", "Hackathon", "Tech Talk", "Competition"];

const defaultDates = () => {
  const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return { startsAt: local(start), endsAt: local(end) };
};

/** Login + Event Manager shown only on the Webmaster's badge on the Team page. */
export function WebmasterPortal({ defaultEmail }: { defaultEmail: string }) {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"list" | "create">("list");
  const [authed, setAuthed] = React.useState(false);
  const [email, setEmail] = React.useState(defaultEmail);
  const [password, setPassword] = React.useState("");
  const [authError, setAuthError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const [allEvents, setAllEvents] = React.useState<CisEvent[]>([]);
  const [title, setTitle] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<EventCategory>("Workshop");
  const [status, setStatus] = React.useState<EventStatus>("upcoming");
  const [participationType, setParticipationType] = React.useState<ParticipationType>("single");
  const [teamMinSize, setTeamMinSize] = React.useState("2");
  const [teamMaxSize, setTeamMaxSize] = React.useState("4");
  const [startsAt, setStartsAt] = React.useState(() => defaultDates().startsAt);
  const [endsAt, setEndsAt] = React.useState(() => defaultDates().endsAt);
  const [venue, setVenue] = React.useState("");
  const [capacity, setCapacity] = React.useState("100");
  const [tags, setTags] = React.useState("");
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [formError, setFormError] = React.useState("");

  const refreshEvents = React.useCallback(async () => {
    const res = await fetch("/api/events", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json().catch(() => ({}))) as { events?: CisEvent[] };
    if (Array.isArray(data.events)) setAllEvents(data.events);
  }, []);

  React.useEffect(() => {
    fetch("/api/webmaster/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((d: { authenticated?: boolean }) => setAuthed(Boolean(d.authenticated)))
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    if (open && authed) refreshEvents();
  }, [open, authed, refreshEvents]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/webmaster/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Login failed.");
      setAuthed(true);
      setPassword("");
      toast.success("Logged in as Webmaster", "You can now manage events and upload event photos.");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/webmaster/session", { method: "DELETE" });
      setAuthed(false);
      toast.info("Logged out");
    } finally {
      setBusy(false);
    }
  };

  const uploadEventPhoto = async (eventId: string, file: File, kind: "cover" | "gallery", eventTitle?: string) => {
    setBusy(true);
    try {
      const body = new FormData();
      body.append("eventId", eventId);
      body.append("kind", kind);
      body.append("file", file);
      const res = await fetch("/api/events/photo", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not upload event photo.");
      await refreshEvents();
      window.dispatchEvent(new CustomEvent("cis:data-changed"));
      toast.success(kind === "cover" ? "Cover photo updated" : "Photo added to gallery", eventTitle);
    } catch (err) {
      toast.error("Photo not uploaded", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const createEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          tagline,
          description,
          category,
          status,
          participationType,
          ...(participationType === "team" ? { teamMinSize: Number(teamMinSize), teamMaxSize: Number(teamMaxSize) } : {}),
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          venue,
          capacity: Number(capacity),
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { event?: CisEvent; error?: string };
      if (!res.ok || !data.event) throw new Error(data.error ?? "Could not publish event.");

      if (coverFile) {
        const photoBody = new FormData();
        photoBody.append("eventId", data.event.id);
        photoBody.append("kind", "cover");
        photoBody.append("file", coverFile);
        const photoRes = await fetch("/api/events/photo", { method: "POST", body: photoBody });
        if (!photoRes.ok) toast.warning("Event created, but cover photo failed to upload.");
      }

      setTitle("");
      setTagline("");
      setDescription("");
      setVenue("");
      setTags("");
      setParticipationType("single");
      setTeamMinSize("2");
      setTeamMaxSize("4");
      setCoverFile(null);
      const next = defaultDates();
      setStartsAt(next.startsAt);
      setEndsAt(next.endsAt);
      await refreshEvents();
      window.dispatchEvent(new CustomEvent("cis:data-changed"));
      setTab("list");
      toast.success("Event published", "It is now live with its countdown.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not publish event.");
    } finally {
      setBusy(false);
    }
  };

  const removeEvent = async (id: string, name: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/events?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not remove event.");
      await refreshEvents();
      window.dispatchEvent(new CustomEvent("cis:data-changed"));
      toast.info("Event removed", name);
    } catch (err) {
      toast.error("Not removed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="mt-3">
        <TactileButton size="sm" variant={authed ? "primary" : "outline"} className="w-full" onClick={() => setOpen(true)}>
          {authed ? <><CalendarPlus className="size-4" /> Manage Events</> : <><Lock className="size-4" /> Webmaster Login</>}
        </TactileButton>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} label={authed ? "Webmaster event manager" : "Webmaster login"} className="max-w-2xl">
        <div className="glass-strong overflow-hidden rounded-[2rem] bg-white/95 shadow-2xl ring-1 ring-ink/10">
          <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-6 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cobalt">Webmaster Only</p>
              <h2 className="font-display text-xl font-bold text-ink">{authed ? "Event Manager" : "Sign in to manage events"}</h2>
            </div>
            <div className="flex items-center gap-2">
              {authed && (
                <button type="button" onClick={logout} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-ink-soft ring-1 ring-ink/10 transition-colors hover:bg-ink/5 hover:text-ink">
                  <LogOut className="size-3.5" /> Log out
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-full text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink">
                <X className="size-5" />
              </button>
            </div>
          </div>

          {authed && (
            <div className="flex gap-2 border-b border-ink/10 bg-cobalt-50/40 px-6 py-2.5">
              <button
                type="button"
                onClick={() => setTab("list")}
                className={cn("rounded-full px-4 py-1.5 text-sm font-semibold transition-colors", tab === "list" ? "bg-cobalt text-white" : "text-ink-soft hover:text-ink")}
              >
                All Events ({allEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("create")}
                className={cn("inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors", tab === "create" ? "bg-cobalt text-white" : "text-ink-soft hover:text-ink")}
              >
                <CalendarPlus className="size-4" /> Add Event
              </button>
            </div>
          )}

          <div className="max-h-[70vh] overflow-y-auto px-6 py-5">
            {!authed ? (
              <form onSubmit={login} className="space-y-4">
                <p className="text-sm text-ink-soft">Only the chapter Webmaster can log in here to add or delete events, set countdowns, and upload event photos.</p>
                <div>
                  <Label htmlFor="wm-email">Webmaster email</Label>
                  <Input id="wm-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
                </div>
                <div>
                  <Label htmlFor="wm-password">Password</Label>
                  <Input id="wm-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Enter Webmaster password" />
                </div>
                <FieldError message={authError} />
                <TactileButton type="submit" size="lg" className="w-full" disabled={busy}>
                  <Lock className="size-4" /> {busy ? "Signing in…" : "Sign in"}
                </TactileButton>
              </form>
            ) : tab === "list" ? (
              allEvents.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-display text-lg font-bold text-ink">No events yet</p>
                  <p className="mt-1 text-sm text-ink-soft">Add your first event to start its live countdown.</p>
                  <TactileButton className="mt-4" size="sm" onClick={() => setTab("create")}>
                    <CalendarPlus className="size-4" /> Add Event
                  </TactileButton>
                </div>
              ) : (
                <ul className="space-y-3">
                  {allEvents.map((ev) => {
                    const realPhotos = (ev.gallery ?? []).filter((g) => Boolean(g.src)).length;
                    return (
                      <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cobalt-50/45 p-3.5 ring-1 ring-ink/10">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {ev.coverImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={ev.coverImage} alt="" className="size-12 shrink-0 rounded-xl object-cover ring-1 ring-ink/10" />
                          ) : (
                            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-xs font-bold text-cobalt ring-1 ring-ink/10">
                              {ev.category.slice(0, 4)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-semibold text-ink">{ev.title}</p>
                              <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", ev.status === "upcoming" ? "bg-cobalt/10 text-cobalt" : "bg-ink/10 text-ink-soft")}>
                                {ev.status}
                              </span>
                              <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-[#7a3f00]">
                                {ev.participationType === "team" ? `Team (${ev.teamMinSize ?? 2}–${ev.teamMaxSize ?? 4})` : "Single"}
                              </span>
                            </div>
                            <p className="truncate text-xs text-ink-soft">
                              {formatDate(ev.startsAt)} · {formatTime(ev.startsAt)} · {ev.venue}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <label
                            title={ev.coverImage ? "Replace cover photo" : "Add cover photo"}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 text-xs font-semibold text-ink ring-1 ring-ink/10 transition-colors hover:bg-cobalt hover:text-white"
                          >
                            <ImagePlus className="size-3.5" /> Cover
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              aria-label={`Upload cover photo for ${ev.title}`}
                              disabled={busy}
                              className="sr-only"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (f) uploadEventPhoto(ev.id, f, "cover", ev.title);
                              }}
                            />
                          </label>
                          <label
                            title="Add photo to event gallery"
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 text-xs font-semibold text-ink ring-1 ring-ink/10 transition-colors hover:bg-azure hover:text-white"
                          >
                            <Images className="size-3.5" /> {realPhotos > 0 ? `+Photo (${realPhotos})` : "+Photo"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              aria-label={`Add gallery photo for ${ev.title}`}
                              disabled={busy}
                              className="sr-only"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (f) uploadEventPhoto(ev.id, f, "gallery", ev.title);
                              }}
                            />
                          </label>
                          <a
                            href={`/events/${ev.slug}`}
                            title="Open event page"
                            className="grid size-8 place-items-center rounded-full bg-white text-cobalt ring-1 ring-ink/10 transition-colors hover:bg-cobalt hover:text-white"
                            aria-label={`Open ${ev.title}`}
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => removeEvent(ev.id, ev.title)}
                            disabled={busy}
                            title="Delete event"
                            className="grid size-8 place-items-center rounded-full bg-white text-ink-soft ring-1 ring-ink/10 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            aria-label={`Delete ${ev.title}`}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : (
              <form onSubmit={createEvent} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="ev-title">Event title</Label>
                    <Input id="ev-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Prompt Engineering Workshop" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="ev-tagline">Short tagline</Label>
                    <Input id="ev-tagline" required value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="One catchy line shown on the event card" />
                  </div>
                  <div>
                    <Label htmlFor="ev-category">Category</Label>
                    <Select id="ev-category" value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="ev-status">Status</Label>
                    <Select id="ev-status" value={status} onChange={(e) => setStatus(e.target.value as EventStatus)}>
                      <option value="upcoming">Upcoming (shows live countdown)</option>
                      <option value="past">Past event</option>
                    </Select>
                  </div>
                  <div className={participationType === "team" ? "" : "sm:col-span-2"}>
                    <Label htmlFor="ev-type">Participation</Label>
                    <Select id="ev-type" value={participationType} onChange={(e) => setParticipationType(e.target.value as ParticipationType)}>
                      <option value="single">Single (Individual)</option>
                      <option value="team">Team</option>
                    </Select>
                  </div>
                  {participationType === "team" && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <Label htmlFor="ev-tmin">Min members</Label>
                        <Input id="ev-tmin" type="number" min={2} max={10} required value={teamMinSize} onChange={(e) => setTeamMinSize(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="ev-tmax">Max members</Label>
                        <Input id="ev-tmax" type="number" min={2} max={10} required value={teamMaxSize} onChange={(e) => setTeamMaxSize(e.target.value)} />
                      </div>
                    </div>
                  )}
                  <div>
                    <Label htmlFor="ev-start">Starts at (drives countdown)</Label>
                    <Input id="ev-start" type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="ev-end">Ends at</Label>
                    <Input id="ev-end" type="datetime-local" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="ev-venue">Venue</Label>
                    <Input id="ev-venue" required value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Seminar Hall 1" />
                  </div>
                  <div>
                    <Label htmlFor="ev-cap">Seat capacity</Label>
                    <Input id="ev-cap" type="number" min={1} max={5000} required value={capacity} onChange={(e) => setCapacity(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="ev-tags">Tags (comma separated)</Label>
                    <Input id="ev-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="AI, Hands-on, Python" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="ev-photo">Cover photo (optional)</Label>
                    <Input
                      id="ev-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                      className="py-2 file:mr-3 file:rounded-full file:border-0 file:bg-cobalt-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-cobalt"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="ev-desc">Description</Label>
                    <textarea
                      id="ev-desc"
                      required
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What will students learn or build at this event?"
                      className="w-full rounded-xl border border-ink/10 bg-white/90 px-3.5 py-2.5 text-sm text-ink shadow-[inset_0_1px_2px_rgb(11_26_44/0.05)] outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-azure focus:ring-4 focus:ring-azure/15"
                    />
                  </div>
                </div>
                <FieldError message={formError} />
                <TactileButton type="submit" size="lg" className="w-full" disabled={busy}>
                  <CalendarPlus className="size-4" /> {busy ? "Publishing…" : "Publish event"}
                </TactileButton>
              </form>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
