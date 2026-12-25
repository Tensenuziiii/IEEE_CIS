import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { mergeEvents, readEventStore, unlinkEventPhoto, writeEventStore } from "@/lib/eventStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isWebmasterAuthenticated } from "@/lib/webmaster";
import type { GalleryPhoto } from "@/types";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;
const root = process.cwd();

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

function isReadOnlyFs(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

/** Uploads a cover or gallery photo for an event (Webmaster only). */
export async function POST(req: Request) {
  if (!(await isWebmasterAuthenticated())) {
    return fail("Only the Webmaster can upload event photos.", 401);
  }

  const form = await req.formData().catch(() => null);
  const eventId = form?.get("eventId");
  const kind = form?.get("kind") === "gallery" ? "gallery" : "cover";
  const caption = typeof form?.get("caption") === "string" ? String(form.get("caption")).trim().slice(0, 80) : "";
  const file = form?.get("file");

  if (typeof eventId !== "string" || !eventId) return fail("Missing event id.");
  if (!(file instanceof File)) return fail("No photo was sent.");
  const ext = TYPES[file.type];
  if (!ext) return fail("Use a JPG, PNG or WebP picture.");
  if (file.size > MAX_BYTES) return fail("Keep the picture under 5 MB.");

  const safeId = eventId.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
  const stamp = Date.now().toString(36);
  const fileName = `${safeId}-${kind}-${stamp}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: ev, error: evErr } = await admin.from("events").select("id, title, gallery").eq("id", eventId).maybeSingle();
    if (evErr || !ev) return fail("Event not found.", 404);

    const { error: upErr } = await admin.storage.from("event-photos").upload(fileName, bytes, { contentType: file.type, upsert: true });
    if (upErr) return fail(upErr.message, 500);

    const { data: pub } = admin.storage.from("event-photos").getPublicUrl(fileName);
    const src = pub.publicUrl;

    if (kind === "cover") {
      const { error } = await admin.from("events").update({ cover_image: src }).eq("id", eventId);
      if (error) return fail(error.message, 500);
    } else {
      const prev = Array.isArray(ev.gallery) ? (ev.gallery as GalleryPhoto[]).filter((g) => Boolean(g.src)) : [];
      const next: GalleryPhoto[] = [...prev, { id: `up-${stamp}`, caption: caption || ev.title, seed: (Date.now() % 800) + 100, src }];
      const { error } = await admin.from("events").update({ gallery: next }).eq("id", eventId);
      if (error) return fail(error.message, 500);
    }
    return NextResponse.json({ src, kind }, { status: 201 });
  }

  const store = await readEventStore();
  const target = mergeEvents(store).find((e) => e.id === eventId);
  if (!target) return fail("Event not found.", 404);

  try {
    const dir = path.join(root, "public", "events");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, fileName), bytes);

    const src = `/events/${fileName}`;
    const current = store.photos[eventId] ?? {};

    if (kind === "cover") {
      await unlinkEventPhoto(current.coverImage);
      store.photos[eventId] = { ...current, coverImage: src };
    } else {
      const gallery = [
        ...(current.gallery ?? []),
        { id: `up-${stamp}`, caption: caption || target.title, seed: (Date.now() % 800) + 100, src },
      ];
      store.photos[eventId] = { ...current, gallery };
    }

    await writeEventStore(store);
    return NextResponse.json({ src, kind }, { status: 201 });
  } catch (err) {
    if (isReadOnlyFs(err)) {
      return fail("Hosting storage is read-only. Set SUPABASE_SERVICE_ROLE_KEY in your host env vars to upload photos live.", 503);
    }
    throw err;
  }
}

/** Removes a cover photo or a specific gallery photo from an event (Webmaster only). */
export async function DELETE(req: Request) {
  if (!(await isWebmasterAuthenticated())) {
    return fail("Only the Webmaster can remove event photos.", 401);
  }

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  const photoId = url.searchParams.get("photoId");
  if (!eventId) return fail("Missing event id.");

  const admin = getSupabaseAdmin();
  if (admin) {
    if (!photoId) {
      await admin.from("events").update({ cover_image: null }).eq("id", eventId);
    } else {
      const { data: ev } = await admin.from("events").select("gallery").eq("id", eventId).maybeSingle();
      const prev = Array.isArray(ev?.gallery) ? (ev.gallery as GalleryPhoto[]) : [];
      await admin.from("events").update({ gallery: prev.filter((g) => g.id !== photoId) }).eq("id", eventId);
    }
    return NextResponse.json({ ok: true });
  }

  const store = await readEventStore();
  const current = store.photos[eventId];
  if (!current) return NextResponse.json({ ok: true });

  if (!photoId) {
    await unlinkEventPhoto(current.coverImage);
    delete current.coverImage;
  } else {
    const target = (current.gallery ?? []).find((g) => g.id === photoId);
    if (target) await unlinkEventPhoto(target.src);
    current.gallery = (current.gallery ?? []).filter((g) => g.id !== photoId);
  }

  if (!current.coverImage && (!current.gallery || current.gallery.length === 0)) {
    delete store.photos[eventId];
  } else {
    store.photos[eventId] = current;
  }

  await writeEventStore(store);
  return NextResponse.json({ ok: true });
}
