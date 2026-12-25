"use client";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { QRCodeCanvas } from "qrcode.react";
import { CalendarPlus, Download, LogOut, Mail, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { BouncingDots } from "@/components/motion/BouncingDots";
import { SwipeableTicketRow } from "@/components/motion/SwipeableTicketRow";
import { TactileButton } from "@/components/motion/TactileButton";
import { BlankPass } from "@/components/pass/BlankPass";
import { DigitalPass, qrPayload, saveToCalendar } from "@/components/pass/DigitalPass";
import { ParticipantForm, toInput, toValues } from "@/components/registration/ParticipantForm";
import { TeamForm } from "@/components/registration/TeamForm";
import { EventCover } from "@/components/CoverArt";
import { PageHead } from "@/components/layout/PageHead";
import { AppLink } from "@/components/layout/PageTransition";
import { glideTo } from "@/components/layout/SmoothScroll";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { repo } from "@/lib/data";
import { downloadPass } from "@/lib/passImage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { settleContainer, settleItem, springs } from "@/lib/motion";
import { emailSchema, type EmailForm } from "@/lib/validation";
import { cn, formatDate, formatTime, maskPhone } from "@/lib/utils";
import { useEvents } from "@/hooks/useEvents";
import { toast, useSavedStore, useUIStore } from "@/store/useUIStore";
import type { CisEvent, Participant, RegistrationWithEvent } from "@/types";

const heading = "text-3xl font-bold leading-none tracking-[-0.04em] text-ink sm:text-4xl";

export function MyPassHub() {
  const lastEmail = useUIStore((s) => s.lastEmail);
  const setLastEmail = useUIStore((s) => s.setLastEmail);
  const setTicketCount = useUIStore((s) => s.setTicketCount);
  const [participant, setParticipant] = React.useState<Participant | null>(null);
  const [tickets, setTickets] = React.useState<RegistrationWithEvent[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [notFound, setNotFound] = React.useState(false);
  const [chosen, setChosen] = React.useState<string | null>(null);

  const form = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: { email: "" } });
  const typed = form.watch("email");

  const load = React.useCallback(
    async (email: string) => {
      setLoading(true);
      setNotFound(false);
      try {
        const [person, list] = await Promise.all([repo.findParticipant(email), repo.listRegistrations(email)]);
        if (!person) {
          setNotFound(true);
          setParticipant(null);
          setTickets([]);
          return;
        }
        setParticipant(person);
        setTickets(list);
        setLastEmail(email);
        setTicketCount(list.filter((t) => t.event.status === "upcoming").length);
      } catch (e) {
        toast.error("Couldn't load your passes", e instanceof Error ? e.message : "Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [setLastEmail, setTicketCount],
  );

  // Auto-load the last email used in this browser, or sign in from a Supabase email link.
  React.useEffect(() => {
    const savedEmail = useUIStore.getState().lastEmail;
    if (savedEmail) {
      form.setValue("email", savedEmail);
      load(savedEmail);
    }
    getSupabaseBrowserClient()?.auth.getUser().then(({ data }) => {
      if (data.user?.email) load(data.user.email);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const email = participant?.email;
  React.useEffect(() => {
    const onSaved = (ev: Event) => {
      const nextEmail = (ev as CustomEvent<string>).detail || email || useUIStore.getState().lastEmail;
      if (nextEmail) {
        form.setValue("email", nextEmail);
        load(nextEmail);
      }
    };
    const refresh = () => {
      if (email) load(email);
    };
    window.addEventListener("cis:registered", refresh);
    window.addEventListener("cis:profile-saved", onSaved);
    return () => {
      window.removeEventListener("cis:registered", refresh);
      window.removeEventListener("cis:profile-saved", onSaved);
    };
  }, [email, load, form]);

  const sendLink = async () => {
    if (!(await form.trigger("email"))) return;
    const res = await repo.sendMagicLink(form.getValues("email"));
    (res.ok ? toast.success : toast.info)(res.ok ? "Sign-in link sent" : "Couldn't send a link", res.message);
  };

  const cancel = async (t: RegistrationWithEvent) => {
    if (!email) return;
    if (await repo.cancelRegistration(t.ticketCode, email)) {
      toast.info("Seat given up", `You are no longer registered for ${t.event.title}.`);
      window.dispatchEvent(new CustomEvent("cis:registered"));
    } else toast.error("Couldn't cancel", "Please try again.");
  };

  const signOut = async () => {
    await getSupabaseBrowserClient()?.auth.signOut();
    setParticipant(null);
    setTickets([]);
    setLastEmail("");
    form.reset({ email: "" });
    setTicketCount(0);
  };

  const upcoming = tickets.filter((t) => t.event.status === "upcoming").sort((a, b) => +new Date(a.event.startsAt) - +new Date(b.event.startsAt));
  const past = tickets.filter((t) => t.event.status === "past");
  const shown = upcoming.find((t) => t.id === chosen) ?? upcoming[0];

  return (
    <>
      <PageHead title="My Pass" front>
        {participant ? `Hi ${participant.fullName.split(" ")[0]}. Show the code on your pass at the door.` : "Your ticket for every event, with your name on it. Type the email you registered with to see it."}
      </PageHead>

      <div data-fade className="mx-auto grid max-w-[84rem] items-start gap-x-20 gap-y-14 px-5 pb-20 sm:px-8 lg:grid-cols-[1fr_25rem]">
        {!participant ? (
          <div className="max-w-xl">
            <form onSubmit={form.handleSubmit(({ email }) => load(email))} noValidate className="glass-strong rounded-[2rem] p-6 sm:p-8">
              <Label htmlFor="mp-email">Your email</Label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <Input id="mp-email" type="email" autoComplete="email" placeholder="you@college.edu" className="h-13 text-base" {...form.register("email")} invalid={!!form.formState.errors.email} />
                </div>
                <TactileButton type="submit" size="lg" className="sm:min-w-40" disabled={loading}>{loading ? <BouncingDots light label="Looking up" /> : "Find my pass"}</TactileButton>
              </div>
              <FieldError message={form.formState.errors.email?.message} />
              {isSupabaseConfigured && (
                <button type="button" onClick={sendLink} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cobalt hover:underline"><Mail className="size-4" /> Email me a sign-in link instead</button>
              )}
              <AnimatePresence>
                {notFound && (
                  <motion.div role="status" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 space-y-3 rounded-2xl bg-amber-50 px-4 py-3 text-[15px] text-[#7a3f00] ring-1 ring-amber/20">
                    <p>No saved profile or passes found for that email yet. Save your details once so registering for events takes one tap.</p>
                    <TactileButton size="sm" onClick={() => useUIStore.getState().openRegistration(null)}>
                      <UserPlus className="size-4" /> Save my profile &amp; team
                    </TactileButton>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
            <SavedEvents className="mt-14" />
          </div>
        ) : (
          <div className="min-w-0 space-y-16">
            <section>
              <h2 className={heading}>{upcoming.length ? "Your tickets" : "No tickets yet"}</h2>
              {loading && !tickets.length ? (
                <div className="mt-6 grid place-items-center rounded-3xl bg-white/70 p-10"><BouncingDots /></div>
              ) : upcoming.length ? (
                <motion.ul variants={settleContainer(0.06)} initial="hidden" animate="show" className="mt-6 space-y-3">
                  {upcoming.map((t) => (
                    <motion.li key={t.id} variants={settleItem}>
                      <TicketRow
                        ticket={t}
                        current={t.id === shown?.id}
                        onShow={() => {
                          setChosen(t.id);
                          if (window.innerWidth < 1024) glideTo("#pass");
                        }}
                        onCancel={() => cancel(t)}
                      />
                    </motion.li>
                  ))}
                </motion.ul>
              ) : (
                <>
                  <p className="mt-4 max-w-md text-lg text-ink-soft">Pick an event and your pass fills itself in.</p>
                  <TactileButton href="/events" size="lg" className="mt-6">See the events</TactileButton>
                </>
              )}
            </section>
            <SavedEvents />
            {past.length > 0 && (
              <section>
                <h2 className={heading}>Where you&apos;ve been</h2>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {past.map((t) => <li key={t.id}><EventRow event={t.event} /></li>)}
                </ul>
              </section>
            )}
            <Details participant={participant} onSaved={setParticipant} onSignOut={signOut} />
          </div>
        )}

        {/* The pass: on the right on wide screens; on phones it moves to the top once it is yours */}
        <div id="pass" className={cn("lg:-mt-60 xl:-mt-72", participant && "max-lg:order-first lg:sticky lg:top-28")}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={shown?.id ?? "blank"}
              initial={{ opacity: 0, y: 90, rotate: 7, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, rotate: participant ? 0 : 3, scale: 1 }}
              exit={{ opacity: 0, y: -50, rotate: -6, transition: { duration: 0.2 } }}
              transition={springs.settle}
            >
              {shown ? <DigitalPass registration={shown} /> : <BlankPass typed={participant ? participant.email : typed} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

function TicketRow({ ticket: t, current, onShow, onCancel }: { ticket: RegistrationWithEvent; current: boolean; onShow: () => void; onCancel: () => void }) {
  const qr = React.useRef<HTMLDivElement>(null);
  return (
    <SwipeableTicketRow
      name={t.event.title}
      className={current ? "ring-2 ring-cobalt" : undefined}
      actions={[
        { label: "Save pass", icon: <Download className="size-5" />, tone: "cobalt", onClick: () => downloadPass(t, qr.current?.querySelector("canvas") ?? null) },
        { label: "Calendar", icon: <CalendarPlus className="size-5" />, tone: "azure", onClick: () => saveToCalendar(t) },
        { label: "Cancel", icon: <Trash2 className="size-5" />, tone: "danger", confirm: "Give up seat?", onClick: onCancel },
      ]}
    >
      <div ref={qr} className="hidden"><QRCodeCanvas value={qrPayload(t)} size={320} level="M" fgColor="#0B1A2C" marginSize={0} /></div>
      <button type="button" onClick={onShow} aria-pressed={current} className="flex w-full items-center gap-4 rounded-3xl p-2.5 text-left">
        <span className="relative size-20 shrink-0 overflow-hidden rounded-[1.1rem]">
          <EventCover event={t.event} />
          <span className="absolute inset-x-1.5 bottom-1.5 rounded-lg bg-white/95 py-0.5 text-center font-display text-sm font-bold text-ink">{formatDate(t.event.startsAt, { day: "numeric", month: "short" })}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-bold leading-tight tracking-tight text-ink sm:text-xl">{t.event.title}</span>
          <span className="mt-1 block truncate text-sm text-ink-soft">{formatTime(t.event.startsAt)}, {t.event.venue}</span>
          <span className="mt-1 block text-sm font-semibold tabular-nums text-cobalt">{t.ticketCode}</span>
        </span>
      </button>
    </SwipeableTicketRow>
  );
}

function EventRow({ event, children }: { event: CisEvent; children?: React.ReactNode }) {
  return (
    <article className="relative flex items-center gap-4 rounded-3xl bg-white p-2.5 pr-4 shadow-[0_14px_34px_-24px_rgb(4_40_70/0.6)] ring-1 ring-ink/[0.07]">
      <div className="size-16 shrink-0 overflow-hidden rounded-[1rem]"><EventCover event={event} /></div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display text-lg font-bold leading-tight tracking-tight text-ink">
          <AppLink href={`/events/${event.slug}`} className="after:absolute after:inset-0 after:rounded-3xl hover:text-cobalt">{event.title}</AppLink>
        </h3>
        <p className="mt-0.5 text-sm text-ink-soft">{formatDate(event.startsAt, { day: "numeric", month: "long", year: "numeric" })}</p>
      </div>
      {children && <div className="relative z-10 shrink-0">{children}</div>}
    </article>
  );
}

function SavedEvents({ className }: { className?: string }) {
  const saved = useSavedStore((s) => s.saved);
  const { events } = useEvents();
  const openRegistration = useUIStore((s) => s.openRegistration);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(true), []);
  const list = ready ? events.filter((e) => saved.includes(e.id)) : [];
  if (!list.length) return null;
  return (
    <section className={className}>
      <h2 className={heading}>Saved for later</h2>
      <ul className="mt-6 space-y-3">
        {list.map((e) => (
          <li key={e.id}>
            <EventRow event={e}>{e.status === "upcoming" && <TactileButton size="sm" onClick={() => openRegistration(e)}>Save my seat</TactileButton>}</EventRow>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Details({ participant: p, onSaved, onSignOut }: { participant: Participant; onSaved: (p: Participant) => void; onSignOut: () => void }) {
  const [mode, setMode] = React.useState<"view" | "edit" | "team">("view");
  const [saving, setSaving] = React.useState(false);
  return (
    <section>
      <h2 className={heading}>Your details</h2>
      <div className="glass-strong mt-6 rounded-[2rem] p-6 sm:p-8">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "edit" ? (
            <motion.div key="edit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={springs.snappy}>
              <ParticipantForm
                defaults={{ ...toValues(p), phone: p.phone.includes("•") ? "" : p.phone }}
                busy={saving}
                submitLabel="Save my details"
                onSubmit={async (v) => {
                  setSaving(true);
                  try {
                    onSaved(await repo.upsertParticipant(toInput(v)));
                    setMode("view");
                    toast.success("Details saved", "We'll use these next time you register.");
                  } catch (e) {
                    toast.error("Couldn't save", e instanceof Error ? e.message : "Please try again.");
                  } finally {
                    setSaving(false);
                  }
                }}
              />
              <TactileButton variant="ghost" className="mt-2 w-full" onClick={() => setMode("view")}>Keep them as they were</TactileButton>
            </motion.div>
          ) : mode === "team" ? (
            <motion.div key="team" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={springs.snappy}>
              <TeamForm
                leader={p}
                initial={p.savedTeam}
                minTotal={2}
                maxTotal={4}
                busy={saving}
                showSaveCheckbox={false}
                submitLabel="Save my team"
                onSubmit={async (team) => {
                  setSaving(true);
                  try {
                    onSaved(await repo.upsertParticipant({
                      email: p.email, fullName: p.fullName, usn: p.usn, branch: p.branch,
                      year: p.year, phone: p.phone, ieeeId: p.ieeeId, savedTeam: team,
                    }));
                    setMode("view");
                    toast.success("Team saved", "Your team will auto-fill on team events.");
                  } catch (e) {
                    toast.error("Couldn't save team", e instanceof Error ? e.message : "Please try again.");
                  } finally {
                    setSaving(false);
                  }
                }}
              />
              <TactileButton variant="ghost" className="mt-2 w-full" onClick={() => setMode("view")}>Cancel</TactileButton>
            </motion.div>
          ) : (
            <motion.div key="view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={springs.snappy}>
              <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {[
                  ["Name", p.fullName],
                  ["Email", p.email],
                  ["USN / Roll No", p.usn],
                  ["Branch and year", `${p.branch}, year ${p.year}`],
                  ["Phone", maskPhone(p.phone)],
                  ["IEEE member ID", p.ieeeId || "Not a member yet"],
                  ["Saved team", p.savedTeam ? `${p.savedTeam.teamName} (${p.savedTeam.members.length + 1} members)` : "None saved yet"],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-sm text-ink-muted">{k}</dt>
                    <dd className="mt-0.5 truncate font-medium text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
              {p.savedTeam && p.savedTeam.members.length > 0 && (
                <div className="mt-5 rounded-2xl bg-cobalt-50/45 p-4 ring-1 ring-ink/5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-cobalt">Saved teammates ({p.savedTeam.teamName})</p>
                  <ul className="mt-2 space-y-1 text-sm text-ink-soft">
                    {p.savedTeam.members.map((m) => (
                      <li key={m.email}>{m.fullName} · <span className="font-mono text-xs">{m.usn}</span> · {m.email}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-7 flex flex-wrap gap-2.5">
                <TactileButton variant="outline" onClick={() => setMode("edit")}><Pencil /> Change my details</TactileButton>
                <TactileButton variant="outline" onClick={() => setMode("team")}><Users /> {p.savedTeam ? "Edit saved team" : "Save a team"}</TactileButton>
                <TactileButton variant="ghost" onClick={onSignOut}><LogOut /> Sign out</TactileButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
