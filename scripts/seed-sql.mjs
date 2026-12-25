// Regenerates supabase/seed.sql from data/seed.ts.  Run: node --experimental-strip-types scripts/seed-sql.mjs
import { writeFileSync } from "node:fs";
const { seedEvents } = await import("../data/seed.ts");
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => (v ? `${q(JSON.stringify(v))}::jsonb` : "null");
const arr = (a) => `array[${a.map(q).join(",")}]::text[]`;
let sql = "-- Generated from data/seed.ts — run after schema.sql\n\n";
for (const e of seedEvents) {
  sql += `insert into public.events (id, slug, title, tagline, description, category, status, starts_at, ends_at, venue, capacity, seats_taken, tags, cover_seed, cover_image, art, featured, recap, attendance, speakers, gallery, resources) values (${[
    q(e.id), q(e.slug), q(e.title), q(e.tagline), q(e.description), q(e.category), q(e.status), q(e.startsAt), q(e.endsAt), q(e.venue),
    e.capacity, e.seatsTaken, arr(e.tags), e.coverSeed, q(e.coverImage), q(e.art), e.featured ? "true" : "false", q(e.recap), e.attendance ?? "null",
    j(e.speakers), j(e.gallery), j(e.resources),
  ].join(", ")}) on conflict (id) do nothing;\n`;
}
writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log("wrote supabase/seed.sql");
