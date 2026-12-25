import "server-only";
import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { seedEvents } from "@/data/seed";
import type { CisEvent, GalleryPhoto } from "@/types";

export interface EventPhotoOverride {
  coverImage?: string;
  gallery?: GalleryPhoto[];
}

export interface EventStore {
  custom: CisEvent[];
  hiddenIds: string[];
  photos: Record<string, EventPhotoOverride>;
}

const root = process.cwd();
const storeFile = path.join(root, "data", "events-store.json");
const SAFE_EVENT_PHOTO = /^\/events\/[a-z0-9-]+\.(jpg|png|webp)$/;

export async function readEventStore(): Promise<EventStore> {
  try {
    const raw = await readFile(storeFile, "utf8");
    const parsed = JSON.parse(raw) as Partial<EventStore>;
    return {
      custom: Array.isArray(parsed.custom) ? parsed.custom : [],
      hiddenIds: Array.isArray(parsed.hiddenIds) ? parsed.hiddenIds : [],
      photos: parsed.photos && typeof parsed.photos === "object" ? parsed.photos : {},
    };
  } catch {
    return { custom: [], hiddenIds: [], photos: {} };
  }
}

export async function writeEventStore(store: EventStore): Promise<void> {
  await writeFile(storeFile, JSON.stringify(store, null, 2) + "\n", "utf8");
}

export function mergeEvents(store: EventStore): CisEvent[] {
  const hidden = new Set(store.hiddenIds);
  const seen = new Set<string>();
  const combined = [...store.custom, ...seedEvents].filter((e) => {
    if (hidden.has(e.id) || seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });

  return combined.map((e) => {
    const ov = store.photos[e.id];
    if (!ov) return e;
    const uploadedGallery = ov.gallery ?? [];
    // If real photos were uploaded, show them first (and drop empty placeholder frames if any).
    const existingReal = (e.gallery ?? []).filter((g) => Boolean(g.src));
    const gallery = uploadedGallery.length > 0 ? [...uploadedGallery, ...existingReal] : e.gallery;
    return {
      ...e,
      ...(ov.coverImage ? { coverImage: ov.coverImage } : {}),
      ...(gallery ? { gallery } : {}),
    };
  });
}

export async function unlinkEventPhoto(src: string | undefined): Promise<void> {
  const clean = src?.split("?")[0];
  if (clean && SAFE_EVENT_PHOTO.test(clean)) {
    await unlink(path.join(root, "public", clean)).catch(() => undefined);
  }
}
