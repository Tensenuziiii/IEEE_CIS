"use client";
import * as React from "react";
import { motion, useMotionValue, useScroll, useSpring, useTransform, useVelocity } from "motion/react";
import { Camera, Mail, Trash2 } from "lucide-react";
import { Github, Linkedin } from "@/components/icons/brands";
import uploadedPhotos from "@/data/team-photos.json";
import { LogoMark } from "@/components/layout/Logo";
import { Foil, Tilt } from "@/components/motion/Tilt";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { palette } from "@/lib/palette";
import { cn } from "@/lib/utils";
import { toast } from "@/store/useUIStore";
import type { TeamMember } from "@/types";
import { BeadPortrait } from "./BeadPortrait";
import { looks, type Look } from "./looks";
import { WebmasterPortal } from "./WebmasterPortal";

const initials = (name: string) => name.trim().split(/\s+/).map((p) => p[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("").toUpperCase();

/** An ID badge on a lanyard. It swings when the page scrolls or the pointer brushes past it. */
function Badge({ index, look, mark, photo, alt, band, upload, children }: { index: number; look: Look; mark: string; photo?: string; alt?: string; band?: string; upload?: React.ReactNode; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [held, setHeld] = React.useState(false);

  const { scrollY } = useScroll();
  const speed = useVelocity(scrollY);
  const nudge = useMotionValue(0);
  const side = index % 2 ? 1 : -1;
  const pull = useTransform(() => (reduce ? 0 : Math.max(-5, Math.min(5, speed.get() / 420)) * side + nudge.get()));
  const rotate = useSpring(pull, { stiffness: 44 + ((index * 17) % 26), damping: 3.4, mass: 1 });

  return (
    <motion.div
      style={{ rotate, transformOrigin: "50% -7rem" }}
      onPointerEnter={(e) => {
        setHeld(true);
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        nudge.set(e.clientX < r.left + r.width / 2 ? -7 : 7);
        setTimeout(() => nudge.set(0), 90);
      }}
      onPointerLeave={() => setHeld(false)}
      className="relative h-full"
    >
      {/* Lanyard and clip */}
      <span
        aria-hidden
        className="absolute bottom-[calc(100%-0.1rem)] left-1/2 flex h-32 w-6 -translate-x-1/2 items-end justify-center overflow-hidden mask-[linear-gradient(transparent,#000_45%)] sm:h-44 sm:w-7"
        style={{ background: palette[look.band], color: palette[look.bandText] }}
      >
        <span className="translate-y-2 whitespace-nowrap font-display text-[11px] font-bold tracking-wide [writing-mode:vertical-rl] sm:text-xs">IEEE CIS &nbsp;&nbsp; IEEE CIS &nbsp;&nbsp; IEEE CIS &nbsp;&nbsp; IEEE CIS</span>
      </span>
      <span aria-hidden className="absolute left-1/2 top-0 z-20 h-3 w-9 -translate-x-1/2 -translate-y-2 rounded-[5px] bg-gradient-to-b from-white via-[#c4d0dc] to-[#8b9cb0] shadow-sm sm:w-10" />
      <span aria-hidden className="absolute left-1/2 top-0 z-20 h-6 w-3 -translate-x-1/2 rounded-b-full bg-gradient-to-r from-[#8b9cb0] via-white to-[#9aabbd] shadow-md" />

      <Tilt max={9} className="h-full">
        <article className="relative flex h-full flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-[0_30px_50px_-28px_rgb(4_40_70/0.55),0_2px_6px_rgb(4_40_70/0.08)] ring-1 ring-ink/[0.07] sm:rounded-[2rem]">
          <div aria-hidden className="mx-auto mt-3 h-3.5 w-14 rounded-full bg-[#d5e1ec] shadow-[inset_0_2px_3px_rgb(4_40_70/0.35)] sm:w-16" />
          <div className="relative mx-2.5 mt-2.5 aspect-[10/11] overflow-hidden rounded-[1.1rem] sm:mx-3.5 sm:rounded-[1.4rem]">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={alt} loading="lazy" className="absolute inset-0 size-full object-cover" />
            ) : (
              <BeadPortrait look={look} mark={mark} seed={index + 1} active={held} className="absolute inset-0 size-full" />
            )}
            <Foil strength={held ? 0.7 : 0} className="transition-opacity duration-500" />
            <LogoMark className="absolute left-2.5 top-2.5 size-7 sm:left-3 sm:top-3 sm:size-8" />
            {upload}
          </div>
          <div className="flex flex-1 flex-col px-3.5 pb-4 pt-3.5 sm:px-5 sm:pt-4">{children}</div>
          {band && <p className="px-3.5 py-2.5 font-display text-sm font-bold sm:px-5 sm:py-3 sm:text-base" style={{ background: palette[look.band], color: palette[look.bandText] }}>{band}</p>}
        </article>
      </Tilt>
    </motion.div>
  );
}

const roleClass = "text-lg font-bold leading-[1.02] text-ink sm:text-[1.7rem]";
const linkClass = "grid size-10 place-items-center rounded-full text-ink-soft ring-1 ring-ink/10 transition-colors hover:text-white";

const uploads: Record<string, string> = uploadedPhotos;

/** Only shown while running `npm run dev`: the live site has no logins, so it cannot take uploads. */
function PhotoUpload({ role, hasPhoto, onDone }: { role: string; hasPhoto: boolean; onDone: (photo: string) => void }) {
  const [busy, setBusy] = React.useState(false);
  const send = async (file: File) => {
    setBusy(true);
    const body = new FormData();
    body.append("role", role);
    body.append("file", file);
    try {
      const res = await fetch("/api/team-photo", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "The upload did not go through.");
      onDone(data.photo);
      toast.success("Photo saved", `It is now in public/team for ${role}.`);
    } catch (e) {
      toast.error("Photo not saved", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/team-photo?role=${encodeURIComponent(role)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not remove the photo.");
      onDone("");
      toast.info("Photo removed", `Cleared the picture for ${role}.`);
    } catch (e) {
      toast.error("Photo not removed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5">
      {hasPhoto && (
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          aria-label={`Remove photo for ${role}`}
          title="Remove photo"
          className="glass-strong grid size-8 cursor-pointer place-items-center rounded-full text-ink transition-colors hover:text-red-600 focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-50"
        >
          <Trash2 aria-hidden className="size-3.5" />
        </button>
      )}
      <label className="glass-strong flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:text-cobalt focus-within:ring-2 focus-within:ring-cobalt">
        <Camera aria-hidden className="size-4" /> {busy ? "Saving…" : hasPhoto ? "Change" : "Upload photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={`Upload a photo for ${role}`}
          disabled={busy}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) send(file);
          }}
        />
      </label>
    </div>
  );
}

/** One role. Blank until its details are typed into data/chapter.ts. */
export function MemberBadge({ member: m, index }: { member: TeamMember; index: number }) {
  const [fresh, setFresh] = React.useState<string | null>(null);
  const photo = fresh !== null ? fresh : uploads[m.role] || m.photo;
  const upload = process.env.NODE_ENV === "development" ? <PhotoUpload role={m.role} hasPhoto={Boolean(photo)} onDone={setFresh} /> : null;
  return (
    <Badge index={index} look={looks[m.division]} mark={m.name ? initials(m.name) : "?"} photo={photo} alt={m.name || m.role} upload={upload}>
      <h3 className={roleClass}>{m.role}</h3>
      {m.name ? (
        <p className="mt-1.5 font-semibold text-cobalt sm:text-lg">{m.name}</p>
      ) : (
        <p className="mt-1.5 text-sm text-ink-muted sm:text-base">Name to be announced</p>
      )}
      {m.bio && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{m.bio}</p>}
      {m.skills.length > 0 && (
        <ul aria-label="Skills" className="mt-3 flex flex-wrap gap-1.5">
          {m.skills.map((s) => <li key={s} className="rounded-full bg-cobalt-50 px-2.5 py-1 text-xs font-medium text-cobalt">{s}</li>)}
        </ul>
      )}
      {(m.github || m.linkedin || m.email) && (
        <div className="mt-auto flex gap-2 pt-4">
          {m.linkedin && <a href={m.linkedin} target="_blank" rel="noreferrer" aria-label={`${m.name || m.role} on LinkedIn`} className={cn(linkClass, "hover:bg-cobalt")}><Linkedin className="size-4.5" /></a>}
          {m.github && <a href={m.github} target="_blank" rel="noreferrer" aria-label={`${m.name || m.role} on GitHub`} className={cn(linkClass, "hover:bg-ink")}><Github className="size-4.5" /></a>}
          {m.email && <a href={`mailto:${m.email}`} aria-label={`Email ${m.name || m.role}`} title={m.email} className={cn(linkClass, "hover:bg-azure")}><Mail className="size-4.5" /></a>}
        </div>
      )}
      {m.role === "Webmaster" && <WebmasterPortal defaultEmail={m.email} />}
    </Badge>
  );
}
