"use client";
import * as React from "react";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CalendarDays, MapPin, Pencil, UserCheck, Users, X, Zap } from "lucide-react";
import { EventCover } from "@/components/CoverArt";
import { AppLink } from "@/components/layout/PageTransition";
import { getLenis } from "@/components/layout/SmoothScroll";
import { AnimatedCheckmark } from "@/components/motion/AnimatedCheckmark";
import { BeadBurst } from "@/components/motion/BeadBurst";
import { BouncingDots } from "@/components/motion/BouncingDots";
import { TactileButton } from "@/components/motion/TactileButton";
import { DigitalPass } from "@/components/pass/DigitalPass";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { ParticipantForm, toInput, toValues } from "./ParticipantForm";
import { TeamForm } from "./TeamForm";
import { useDialog } from "@/hooks/useDialog";
import { repo } from "@/lib/data";
import { DRAG_ELASTIC, settleContainer, settleItem, springs } from "@/lib/motion";
import { emailSchema, type EmailForm, type ParticipantForm as PValues } from "@/lib/validation";
import { cn, formatDate, formatTime, maskPhone } from "@/lib/utils";
import { toast, useUIStore } from "@/store/useUIStore";
import type { CisEvent, Participant, RegistrationWithEvent, TeamInfo } from "@/types";

type Step =
  | { name: "email" }
  | { name: "lookup"; email: string }
  | { name: "returning"; participant: Participant }
  | { name: "edit"; participant: Participant }
  | { name: "new"; email: string }
  | { name: "team"; participant: Participant }
  | { name: "submitting"; label: string }
  | { name: "saved"; participant: Participant }
  | { name: "success"; registration: RegistrationWithEvent; duplicate?: boolean };

/** Where the beads burst from: the drawer sits on the right, or fills a phone. */
const burstFrom = () => (window.innerWidth < 640 ? { x: 0.5, y: 0.55 } : { x: 1 - 250 / window.innerWidth, y: 0.55 });

function useIsMobile() {
  const [m, setM] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const u = () => setM(mq.matches);
    u();
    mq.addEventListener("change", u);
    return () => mq.removeEventListener("change", u);
  }, []);
  return m;
}

/**
 * Smart Repeat-Registration & Profile Saver drawer.
 * Works both for registering for an event (Single or Team) AND for saving
 * your profile & default team ahead of time even before events are posted.
 */
export function RegistrationDrawer() {
  const open = useUIStore((s) => s.drawerOpen);
  const event = useUIStore((s) => s.drawerEvent);
  const close = useUIStore((s) => s.closeRegistration);
  const mobile = useIsMobile();
  const controls = useDragControls();

  const panel = React.useRef<HTMLElement>(null);
  useDialog(panel, open, close);

  React.useEffect(() => {
    if (!open) return;
    getLenis()?.stop();
    return () => {
      getLenis()?.start();
    };
  }, [open]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const d = mobile ? info.offset.y : info.offset.x;
    const v = mobile ? info.velocity.y : info.velocity.x;
    if (d > 140 || v > 650) close();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[72]" role="dialog" aria-modal="true" aria-label={event ? `Register for ${event.title}` : "Join and save your profile"}>
          <motion.div className="absolute inset-0 bg-[#0b1a2c]/30 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.aside
            ref={panel}
            key={event?.id ?? "profile"}
            data-lenis-prevent
            className={cn(
              "absolute flex flex-col overflow-hidden bg-[#fcfdfe] shadow-[0_40px_90px_-30px_rgb(4_40_70/0.6)]",
              mobile ? "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[2rem]" : "inset-y-3 right-3 w-[490px] rounded-[2rem]",
            )}
            initial={mobile ? { y: "100%" } : { x: "105%" }}
            animate={mobile ? { y: 0 } : { x: 0 }}
            exit={mobile ? { y: "100%" } : { x: "105%" }}
            transition={springs.settle}
            drag={mobile ? "y" : "x"}
            dragListener={false}
            dragControls={controls}
            dragConstraints={mobile ? { top: 0, bottom: 0 } : { left: 0, right: 0 }}
            dragElastic={mobile ? { top: DRAG_ELASTIC * 0.3, bottom: 0.8 } : { left: DRAG_ELASTIC * 0.3, right: 0.8 }}
            dragSnapToOrigin
            onDragEnd={onDragEnd}
          >
            {/* Drag handle */}
            <div
              onPointerDown={(e) => controls.start(e)}
              className={cn("touch-none", mobile ? "flex cursor-grab justify-center pb-1 pt-3" : "absolute inset-y-0 left-0 z-10 flex w-5 cursor-grab items-center justify-center")}
              aria-hidden
            >
              <span className={cn("rounded-full bg-ink/20", mobile ? "h-1.5 w-12" : "h-14 w-1.5")} />
            </div>
            <DrawerBody key={event?.id ?? "profile"} event={event} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function DrawerBody({ event }: { event: CisEvent | null }) {
  const close = useUIStore((s) => s.closeRegistration);
  const launchFlight = useUIStore((s) => s.launchFlight);
  const setTicketCount = useUIStore((s) => s.setTicketCount);
  const lastEmail = useUIStore((s) => s.lastEmail);
  const setLastEmail = useUIStore((s) => s.setLastEmail);
  const [step, setStep] = React.useState<Step>({ name: "email" });
  const [busy, setBusy] = React.useState(false);
  const confirmRef = React.useRef<HTMLDivElement>(null);

  const isTeamEvent = event?.participationType === "team";
  const minTeam = event?.teamMinSize ?? 2;
  const maxTeam = event?.teamMaxSize ?? 4;

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: { email: lastEmail } });

  const lookup = emailForm.handleSubmit(async ({ email }) => {
    setStep({ name: "lookup", email });
    try {
      const p = await repo.findParticipant(email);
      setLastEmail(email);
      if (p) {
        setStep({ name: "returning", participant: p });
      } else {
        setStep({ name: "new", email });
      }
    } catch (e) {
      toast.error("Lookup failed", e instanceof Error ? e.message : "Please try again.");
      setStep({ name: "email" });
    }
  });

  const registerForEvent = async (participant: Participant, team?: TeamInfo | null) => {
    if (!event) {
      setStep({ name: "saved", participant });
      return;
    }
    const from = confirmRef.current?.getBoundingClientRect();
    setStep({ name: "submitting", label: "Saving your seat" });
    const res = await repo.register(event.id, participant.email, team ?? null);
    if (res.ok) {
      if (from) launchFlight({ x: from.left + from.width / 2, y: from.top + from.height / 2 }, "azure");
      toast.success("Seat saved", event.title);
      setTimeout(() => toast.info("Your pass is ready", "Find it any time in My Pass."), 450);
      window.dispatchEvent(new CustomEvent("cis:registered"));
      repo.listRegistrations(participant.email).then((r) => setTicketCount(r.filter((x) => x.event.status === "upcoming").length)).catch(() => undefined);
      setStep({ name: "success", registration: res.registration });
    } else if (res.reason === "duplicate" && res.registration) {
      setStep({ name: "success", registration: res.registration, duplicate: true });
    } else {
      toast.error(res.reason === "full" ? "Event full" : "Registration failed", res.message);
      setStep({ name: "email" });
    }
  };

  const saveProfileAndContinue = async (v: PValues) => {
    setBusy(true);
    try {
      const saved = await repo.upsertParticipant(toInput(v));
      setLastEmail(saved.email);
      window.dispatchEvent(new CustomEvent("cis:profile-saved", { detail: saved.email }));
      if (!event) {
        toast.success("Profile saved", "Next time an event opens, registering takes one tap.");
        setStep({ name: "saved", participant: saved });
      } else if (isTeamEvent) {
        setStep({ name: "team", participant: saved });
      } else {
        await registerForEvent(saved);
      }
    } catch (e) {
      toast.error("Couldn't save your profile", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const submitTeam = async (participant: Participant, team: TeamInfo, saveForLater: boolean) => {
    setBusy(true);
    try {
      let current = participant;
      if (saveForLater) {
        current = await repo.upsertParticipant({
          email: participant.email,
          fullName: participant.fullName,
          usn: participant.usn,
          branch: participant.branch,
          year: participant.year,
          phone: participant.phone,
          ieeeId: participant.ieeeId,
          savedTeam: team,
        });
        window.dispatchEvent(new CustomEvent("cis:profile-saved", { detail: current.email }));
      }
      if (!event) {
        toast.success("Team saved", "Your team will auto-fill on future team events.");
        setStep({ name: "saved", participant: current });
      } else {
        await registerForEvent(current, team);
      }
    } catch (e) {
      toast.error("Couldn't save team", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const back = step.name === "returning" || step.name === "new" || step.name === "edit" || step.name === "team";
  const done = step.name === "success" || step.name === "saved";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative shrink-0">
        {!done && event && (
          <div className="relative h-44 overflow-hidden [@media(max-height:46rem)]:h-28">
            <EventCover event={event} play />
            <div className="absolute inset-x-0 -bottom-px h-28 bg-gradient-to-t from-[#fcfdfe] to-white/0" />
          </div>
        )}
        <button onClick={close} aria-label="Close" className="glass-strong absolute right-4 top-4 z-20 grid size-11 place-items-center rounded-full text-ink transition-transform hover:rotate-90"><X className="size-5" /></button>
        <div className={cn("relative px-6 sm:px-8", done || !event ? "pb-1 pr-20 pt-7" : "-mt-9")}>
          {step.name === "success" ? (
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={springs.settle}>
              <h2 className="text-[2.6rem] font-bold leading-[0.95] tracking-[-0.05em] text-ink">{step.duplicate ? "You already have a seat" : "You're in!"}</h2>
              <p className="mt-2 text-ink-soft">{step.duplicate ? "It's one seat per person, so here is the pass you already have." : "This is your pass. It's also saved in My Pass."}</p>
            </motion.div>
          ) : step.name === "saved" ? (
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={springs.settle}>
              <h2 className="text-[2.2rem] font-bold leading-[0.95] tracking-[-0.05em] text-ink">Details saved</h2>
              <p className="mt-2 text-ink-soft">No retyping later — your info is ready for one-tap event registration.</p>
            </motion.div>
          ) : event ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-cobalt/10 px-2.5 py-0.5 text-xs font-semibold text-cobalt">
                  {isTeamEvent ? `Team event · ${minTeam}–${maxTeam} members` : "Individual event"}
                </span>
              </div>
              <h2 className="mt-1.5 text-[2rem] font-bold leading-[0.95] tracking-[-0.045em] text-ink">{event.title}</h2>
              <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-ink-soft">
                <span className="flex items-center gap-1.5"><CalendarDays className="size-4 text-azure" /> {formatDate(event.startsAt, { weekday: "short", day: "numeric", month: "long" })}, {formatTime(event.startsAt)}</span>
                <span className="flex items-center gap-1.5"><MapPin className="size-4 text-azure" /> {event.venue}</span>
              </p>
              <StepDots step={step.name} />
            </>
          ) : (
            <>
              <span className="rounded-full bg-cobalt/10 px-2.5 py-0.5 text-xs font-semibold text-cobalt">One-tap ready</span>
              <h2 className="mt-1.5 text-[2rem] font-bold leading-[0.95] tracking-[-0.045em] text-ink">Join &amp; save profile</h2>
              <p className="mt-2 text-sm text-ink-soft">Save your details (and team) once so you never have to refill forms when events open.</p>
              <StepDots step={step.name} />
            </>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-6 pb-8 pt-6 sm:px-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step.name}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={springs.snappy}
          >
            {back && (
              <button type="button" onClick={() => setStep({ name: "email" })} className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-cobalt"><ArrowLeft className="size-4" /> Use a different email</button>
            )}
            {step.name === "email" && (
              <form onSubmit={lookup} noValidate className="space-y-5">
                <p className="text-ink-soft">{event ? "Saved your details before? Your email is all we need." : "Enter your email to save your details or update your saved profile & team."}</p>
                <div>
                  <Label htmlFor="reg-email">Your email</Label>
                  <Input id="reg-email" type="email" autoComplete="email" data-autofocus placeholder="you@cmrit.ac.in" {...emailForm.register("email")} invalid={!!emailForm.formState.errors.email} />
                  <FieldError message={emailForm.formState.errors.email?.message} />
                </div>
                <TactileButton type="submit" size="lg" className="w-full">Continue</TactileButton>
                <p className="text-sm text-ink-muted">
                  Already saved or registered? <AppLink href="/my-pass" onClick={close} className="font-semibold text-cobalt underline underline-offset-2">Open My Pass</AppLink>
                </p>
              </form>
            )}

            {(step.name === "lookup" || step.name === "submitting") && (
              <div className="flex flex-col items-center py-16 text-center">
                <BouncingDots className="scale-150" label={step.name === "lookup" ? "Looking up your profile" : step.label} />
                <p className="mt-6 font-display text-xl font-bold text-ink">{step.name === "lookup" ? "Looking you up" : step.label}</p>
              </div>
            )}

            {step.name === "returning" && (
              <motion.div variants={settleContainer(0.04, 0.2)} initial="hidden" animate="show" className="space-y-5">
                <div className="flex items-center gap-4">
                  <AnimatedCheckmark size={56} />
                  <div className="min-w-0">
                    <motion.h3 variants={settleItem} className="text-2xl font-bold leading-tight tracking-tight text-ink [overflow-wrap:anywhere]">Welcome back, {step.participant.fullName.split(" ")[0]}</motion.h3>
                    <motion.p variants={settleItem} className="text-ink-soft">Your saved details are ready.</motion.p>
                  </div>
                </div>
                <motion.dl variants={settleItem} className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-3xl bg-white p-5 ring-1 ring-ink/[0.07]">
                  {[
                    ["Name", step.participant.fullName],
                    ["USN / Roll No", step.participant.usn],
                    ["Branch and year", `${step.participant.branch}, year ${step.participant.year}`],
                    ["Phone", maskPhone(step.participant.phone)],
                    ...(step.participant.savedTeam ? [["Saved team", `${step.participant.savedTeam.teamName} (${step.participant.savedTeam.members.length + 1})`]] : []),
                  ].map(([k, v]) => (
                    <motion.div key={k} variants={settleItem} className="min-w-0">
                      <dt className="text-sm text-ink-muted">{k}</dt>
                      <dd className="truncate font-medium text-ink">{v}</dd>
                    </motion.div>
                  ))}
                </motion.dl>
                <motion.div variants={settleItem} ref={confirmRef} className="space-y-2.5">
                  {event ? (
                    isTeamEvent ? (
                      <TactileButton size="lg" className="w-full" onClick={() => setStep({ name: "team", participant: step.participant })}>
                        <Users /> {step.participant.savedTeam ? `Continue with team “${step.participant.savedTeam.teamName}”` : "Add team details"}
                      </TactileButton>
                    ) : (
                      <TactileButton size="lg" className="w-full" onClick={() => registerForEvent(step.participant)}>
                        <Zap /> Save my seat
                      </TactileButton>
                    )
                  ) : (
                    <TactileButton size="lg" className="w-full" onClick={() => setStep({ name: "team", participant: step.participant })}>
                      <Users /> {step.participant.savedTeam ? "Edit saved team" : "Save a team for team events"}
                    </TactileButton>
                  )}
                  <TactileButton variant="ghost" className="w-full" onClick={() => setStep({ name: "edit", participant: step.participant })}><Pencil /> Edit personal details</TactileButton>
                </motion.div>
              </motion.div>
            )}

            {step.name === "edit" && (
              <div className="space-y-4">
                <h3 className="text-2xl font-bold tracking-tight text-ink">Update your details</h3>
                <div ref={confirmRef}>
                  <ParticipantForm
                    defaults={{ ...toValues(step.participant), phone: step.participant.phone.includes("•") ? "" : step.participant.phone }}
                    onSubmit={saveProfileAndContinue}
                    submitLabel={!event ? "Save my details" : isTeamEvent ? "Save & add team" : "Save and get my seat"}
                    busy={busy}
                  />
                </div>
              </div>
            )}

            {step.name === "new" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-ink">Nice to meet you</h3>
                  <p className="mt-1 text-ink-soft">Fill this in once — it stays saved so next time takes one tap.</p>
                </div>
                <div ref={confirmRef}>
                  <ParticipantForm
                    useDraft
                    defaults={toValues({ email: step.email })}
                    onSubmit={saveProfileAndContinue}
                    submitLabel={!event ? "Save my profile" : isTeamEvent ? "Continue to team details" : "Save profile & get my pass"}
                    busy={busy}
                  />
                </div>
              </div>
            )}

            {step.name === "team" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-ink">{event ? "Team details" : "Save your team"}</h3>
                  <p className="mt-1 text-sm text-ink-soft">
                    {event
                      ? `This is a team event (${minTeam}–${maxTeam} members including you).${step.participant.savedTeam ? " Your saved team is pre-filled below." : ""}`
                      : "Save your teammates once so team events auto-fill automatically."}
                  </p>
                </div>
                <div ref={confirmRef}>
                  <TeamForm
                    leader={step.participant}
                    initial={step.participant.savedTeam}
                    minTotal={event ? minTeam : 2}
                    maxTotal={event ? maxTeam : 4}
                    busy={busy}
                    showSaveCheckbox={Boolean(event)}
                    submitLabel={event ? "Register team & get pass" : "Save team"}
                    onSubmit={(team, save) => submitTeam(step.participant, team, event ? save : true)}
                  />
                </div>
              </div>
            )}

            {step.name === "saved" && (
              <div className="space-y-5 py-4 text-center">
                <div className="mx-auto grid size-16 place-items-center rounded-full bg-cobalt-50 text-cobalt">
                  <UserCheck className="size-8" />
                </div>
                <div>
                  <p className="font-display text-xl font-bold text-ink">{step.participant.fullName}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {step.participant.usn} · {step.participant.branch}, Year {step.participant.year}
                  </p>
                  {step.participant.savedTeam && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-cobalt-50 px-3 py-1 text-xs font-semibold text-cobalt">
                      <Users className="size-3.5" /> Saved team: {step.participant.savedTeam.teamName} ({step.participant.savedTeam.members.length + 1} members)
                    </p>
                  )}
                </div>
                <div className="space-y-2.5 pt-2">
                  <TactileButton size="lg" variant="outline" className="w-full" onClick={() => setStep({ name: "team", participant: step.participant })}>
                    <Users className="size-4" /> {step.participant.savedTeam ? "Edit saved team" : "Also save a team for team events"}
                  </TactileButton>
                  <TactileButton size="lg" className="w-full" href="/my-pass" onClick={close}>Open My Pass</TactileButton>
                </div>
              </div>
            )}

            {step.name === "success" && (
              <div className="pt-3">
                <motion.div initial={{ y: -260, opacity: 0, rotateX: 38 }} animate={{ y: 0, opacity: 1, rotateX: 0 }} transition={{ ...springs.settle, delay: 0.1 }} style={{ transformPerspective: 1200, transformOrigin: "top" }}>
                  <DigitalPass registration={step.registration} />
                </motion.div>
                <TactileButton variant="ghost" className="mt-3 w-full" href="/my-pass" onClick={close}>Open My Pass</TactileButton>
                {!step.duplicate && <BeadBurst from={burstFrom()} />}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function StepDots({ step }: { step: Step["name"] }) {
  const idx = step === "email" || step === "lookup" ? 0 : step === "success" || step === "saved" ? 2 : 1;
  return (
    <div className="mt-5 flex gap-1.5" role="img" aria-label={`Step ${idx + 1} of 3`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className="relative h-1 flex-1 overflow-hidden rounded-full bg-ink/10">
          <motion.span
            className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-cobalt to-azure"
            initial={false}
            animate={{ scaleX: i <= idx ? 1 : 0 }}
            transition={springs.settle}
          />
        </span>
      ))}
    </div>
  );
}
