"use client";
import * as React from "react";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { CisEvent, GalleryPhoto } from "@/types";
import { CoverArt } from "@/components/CoverArt";
import { PinchZoomViewer } from "@/components/motion/PinchZoomViewer";
import { Modal } from "@/components/ui/modal";
import { ZoomThumb } from "./EventCard";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Photo gallery + lightbox. Lightbox supports Pinch Zoom (19) and Swipe
 * Dismissal (17): drag down at 1x to dismiss, short drags spring back.
 */
export function Gallery({ photos, event }: { photos: GalleryPhoto[]; event: CisEvent }) {
  const [index, setIndex] = React.useState<number | null>(null);
  const [zoom, setZoom] = React.useState(1);
  const controls = useDragControls();
  const close = React.useCallback(() => setIndex(null), []);
  const go = (d: number) => setIndex((i) => (i === null ? i : (i + d + photos.length) % photos.length));

  React.useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const photo = index !== null ? photos[index] : null;
  // The first photo is twice as big; the last one stretches over whatever is left of its row.
  const last = photos.length - 1;
  const wide = last < 3 ? 1 : 1 + ((3 - ((last - 2) % 3)) % 3);
  const lastClass = cn(last % 2 === 1 && "col-span-2", ["sm:col-span-1", "sm:col-span-2", "sm:col-span-3"][wide - 1]);

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p, i) => (
          <li key={p.id} className={i === 0 ? "col-span-2 row-span-2" : i === last ? lastClass : ""}>
            <button type="button" onClick={() => setIndex(i)} className="group relative block h-full w-full overflow-hidden rounded-3xl ring-1 ring-ink/5" aria-label={`Open ${p.caption}`}>
              <ZoomThumb className={cn("h-full", i === last && i > 0 ? "min-h-32" : "aspect-[4/3]")}>
                <CoverArt seed={p.seed} art={event.art} category={event.category} zoom={i === 0 ? 1 : 1.5 + (p.seed % 3) * 0.45} src={p.src} alt={p.src ? p.caption : ""} />
              </ZoomThumb>
              <span className="glass-strong absolute bottom-3 left-3 rounded-full px-3 py-1.5 text-sm font-medium text-ink">{p.caption}</span>
            </button>
          </li>
        ))}
      </ul>

      <Modal open={photo !== null} onClose={close} label="Photo viewer" className="max-w-4xl" backdropClassName="bg-[#0b1a2c]/70">
        {photo && (
          <motion.div
            drag="y"
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.1, bottom: 0.7 }}
            dragSnapToOrigin
            onDragEnd={(_, info: PanInfo) => {
              if (info.offset.y > 120 || info.velocity.y > 700) close();
            }}
            className="glass-strong overflow-hidden rounded-3xl"
          >
            <div className="relative aspect-[4/3] bg-ink/5 sm:aspect-[16/10]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={photo.id} className="absolute inset-0" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={springs.settle}>
                  <PinchZoomViewer
                    className="h-full"
                    label={photo.caption}
                    onZoomChange={setZoom}
                    onPanAtRest={(e) => controls.start(e)}
                  >
                    <CoverArt seed={photo.seed} art={event.art} category={event.category} src={photo.src} alt={photo.src ? photo.caption : `Artwork holding the place of the photo “${photo.caption}”`} play={!photo.src} />
                  </PinchZoomViewer>
                </motion.div>
              </AnimatePresence>
              <button onClick={close} aria-label="Close viewer" className="glass-strong absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full text-ink">
                <X className="size-5" />
              </button>
              {photos.length > 1 && zoom === 1 && (
                <>
                  <button onClick={() => go(-1)} aria-label="Previous photo" className="glass-strong absolute left-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink"><ChevronLeft className="size-5" /></button>
                  <button onClick={() => go(1)} aria-label="Next photo" className="glass-strong absolute right-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink"><ChevronRight className="size-5" /></button>
                </>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-3.5">
              <p className="font-medium text-ink">{photo.caption}{!photo.src && <span className="font-normal text-ink-muted">, photo to be added</span>}</p>
              <p className="shrink-0 text-sm tabular-nums text-ink-muted">{(index ?? 0) + 1} of {photos.length}</p>
            </div>
          </motion.div>
        )}
      </Modal>
    </>
  );
}
