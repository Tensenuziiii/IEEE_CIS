"use client";
import * as React from "react";
import { QRCodeCanvas } from "qrcode.react";
import { CalendarPlus, Download, Expand } from "lucide-react";
import type { RegistrationWithEvent } from "@/types";
import { EventCover } from "@/components/CoverArt";
import { Modal } from "@/components/ui/modal";
import { PinchZoomViewer } from "@/components/motion/PinchZoomViewer";
import { TactileButton } from "@/components/motion/TactileButton";
import { downloadPass } from "@/lib/passImage";
import { buildIcs, downloadBlob, formatDate, formatTime } from "@/lib/utils";
import { useSceneStore } from "@/store/useSceneStore";
import { PassCard } from "./PassCard";

export const qrPayload = (r: RegistrationWithEvent) => JSON.stringify({ t: r.ticketCode, e: r.eventId, p: r.participant.email, ...(r.team ? { team: r.team.teamName } : {}), v: 1 });

export const saveToCalendar = (r: RegistrationWithEvent) => downloadBlob(buildIcs(r.event), `${r.event.slug}.ics`, "text/calendar");

/** Somebody's pass. The QR code opens in a Pinch Zoom (19) viewer for check-in. */
export function DigitalPass({ registration: r }: { registration: RegistrationWithEvent }) {
  const qr = React.useRef<HTMLButtonElement>(null);
  const [zoomed, setZoomed] = React.useState(false);
  const close = React.useCallback(() => setZoomed(false), []);
  const setFocusMode = useSceneStore((s) => s.setFocusMode);

  React.useEffect(() => {
    if (!zoomed) return;
    const before = useSceneStore.getState().focusMode;
    setFocusMode(true);
    return () => setFocusMode(before);
  }, [zoomed, setFocusMode]);

  return (
    <>
      <PassCard
        seed={r.event.coverSeed}
        art={<EventCover event={r.event} play />}
        tag={r.event.category}
        title={r.event.title}
        when={`${formatDate(r.event.startsAt, { weekday: "short", day: "numeric", month: "long" })}, ${formatTime(r.event.startsAt)}`}
        where={r.event.venue}
        name={r.participant.fullName}
        detail={r.team ? `Team ${r.team.teamName} (${r.team.members.length + 1}) · ${r.participant.usn}` : `${r.participant.usn}, ${r.participant.branch}, year\u00a0${r.participant.year}`}
        code={r.ticketCode}
        qr={
          <button ref={qr} type="button" onClick={() => setZoomed(true)} aria-label="Enlarge the QR code" className="group relative block rounded-2xl bg-white p-2.5 shadow-[0_10px_24px_-12px_rgb(0_58_99/0.5)]">
            <QRCodeCanvas value={qrPayload(r)} size={320} level="M" fgColor="#0B1A2C" bgColor="#ffffff" marginSize={0} style={{ width: "auto", height: "auto" }} className="!size-24 sm:!size-28" />
            <span aria-hidden className="absolute -bottom-2 -right-2 grid size-8 place-items-center rounded-full bg-gold text-ink shadow-md transition-transform group-hover:scale-110"><Expand className="size-4" /></span>
          </button>
        }
      />
      <div className="mx-auto mt-10 flex w-full max-w-[25rem] gap-2.5">
        <TactileButton className="flex-1 px-3" onClick={() => downloadPass(r, qr.current?.querySelector("canvas") ?? null)}><Download /> Save as picture</TactileButton>
        <TactileButton variant="outline" className="flex-1 px-3" onClick={() => saveToCalendar(r)}><CalendarPlus /> Add to calendar</TactileButton>
      </div>

      <Modal open={zoomed} onClose={close} label="QR code for check-in" className="max-w-md">
        <div className="glass-strong rounded-[2rem] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-2xl font-bold tabular-nums tracking-tight text-ink">{r.ticketCode}</p>
            <TactileButton size="sm" variant="outline" onClick={close}>Done</TactileButton>
          </div>
          <PinchZoomViewer className="mt-4 aspect-square overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5" label="QR code, pinch to zoom">
            <div className="grid h-full w-full place-items-center p-6">
              <QRCodeCanvas value={qrPayload(r)} size={640} level="M" fgColor="#0B1A2C" bgColor="#ffffff" marginSize={0} style={{ width: "100%", height: "auto" }} />
            </div>
          </PinchZoomViewer>
          <p className="mt-4 text-center text-sm text-ink-soft">Hold this up at the door. Pinch or double-tap to make it bigger.</p>
        </div>
      </Modal>
    </>
  );
}
