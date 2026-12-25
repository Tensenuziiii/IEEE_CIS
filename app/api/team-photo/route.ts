import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { team } from "@/data/chapter";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;
const root = process.cwd();
const mapFile = path.join(root, "data", "team-photos.json");

const SAFE_PHOTO = /^\/team\/[a-z0-9-]+\.(jpg|png|webp)$/;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Saves a team photo into public/team and records it in data/team-photos.json. */
export async function POST(req: Request) {
  // The site has no logins, so on the live site anyone could replace photos. Uploads only run on your own computer.
  if (process.env.NODE_ENV !== "development") return fail("Photos can only be uploaded while the site runs with npm run dev.", 403);

  const form = await req.formData().catch(() => null);
  const role = form?.get("role");
  const file = form?.get("file");
  if (typeof role !== "string" || !team.some((m) => m.role === role)) return fail("That role is not in data/chapter.ts.");
  if (!(file instanceof File)) return fail("No photo was sent.");
  const ext = TYPES[file.type];
  if (!ext) return fail("Use a JPG, PNG or WebP picture.");
  if (file.size > MAX_BYTES) return fail("Keep the picture under 5 MB.");

  // The file name comes from the role, never from the upload, so nothing can be written outside public/team.
  const slug = role.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const dir = path.join(root, "public", "team");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${slug}.${ext}`), Buffer.from(await file.arrayBuffer()));

  const map: Record<string, string> = JSON.parse(await readFile(mapFile, "utf8").catch(() => "{}"));
  const old = map[role]?.split("?")[0];
  if (old && old !== `/team/${slug}.${ext}` && SAFE_PHOTO.test(old)) await unlink(path.join(root, "public", old)).catch(() => undefined);
  map[role] = `/team/${slug}.${ext}?v=${Date.now()}`; // ?v= makes browsers drop the old picture
  await writeFile(mapFile, JSON.stringify(map, null, 2) + "\n");

  return NextResponse.json({ photo: map[role] });
}

/** Removes an uploaded team photo from public/team and data/team-photos.json. */
export async function DELETE(req: Request) {
  if (process.env.NODE_ENV !== "development") return fail("Photos can only be removed while the site runs with npm run dev.", 403);

  const role = new URL(req.url).searchParams.get("role");
  if (!role || !team.some((m) => m.role === role)) return fail("That role is not in data/chapter.ts.");

  const map: Record<string, string> = JSON.parse(await readFile(mapFile, "utf8").catch(() => "{}"));
  const old = map[role]?.split("?")[0];
  if (old && SAFE_PHOTO.test(old)) await unlink(path.join(root, "public", old)).catch(() => undefined);
  delete map[role];
  await writeFile(mapFile, JSON.stringify(map, null, 2) + "\n");

  return NextResponse.json({ photo: "" });
}
