# IEEE CIS student chapter website

A light, glassy site with one 3D background made of 14,000 glossy beads. As you scroll and move between pages, the same beads become a brain, a neural network, a fuzzy surface, a DNA helix, a gyroscope, a globe, and any name you type.

Built with Next.js 16.5 (App Router), React 19, TypeScript, Tailwind CSS 4.3, motion, Lenis, Three.js / React Three Fiber and Supabase (optional).

## Start it

You need [Node.js](https://nodejs.org) 20.9 or newer.

**Windows:** double-click `start-website.bat`. The first time takes a few minutes, then the site opens at http://localhost:3000. Close the black window to stop it.

**By hand:**

```bash
npm install
npm run dev        # work on it, with instant updates
npm run build      # build the fast version
npm run start      # run the fast version
npm run typecheck  # should print no errors
```

Judge the smoothness with the built version: `npm run dev` is always slower.

## Make it yours

| What | Where |
| --- | --- |
| Team names, photos, bios, links | `data/chapter.ts` |
| Team photos, the easy way | run `npm run dev`, open Team, press "Upload photo" on a card (saved to `public/team/`, listed in `data/team-photos.json`) |
| College, email, room, social links | `data/chapter.ts` |
| Member and project counts | `data/chapter.ts` |
| Events, recaps, speakers, slides | `data/seed.ts` |
| Event photos | put them in `public/`, then set `coverImage` or a gallery photo's `src` in `data/seed.ts`. They show on the event page and on `/gallery` |

**No people are made up.** Every name and contact detail in `data/chapter.ts` is blank, and the site shows "to be announced" until you fill it in.

**The seven events are samples.** Their titles, dates, rooms, seat numbers and turnout are examples, so replace them before you share the site.

## Use a real database (optional)

Without any setup, sign-ups are kept in the visitor's own browser, so you will not see them on another computer. To collect them in one place:

1. Create a project at [supabase.com](https://supabase.com).
2. In its SQL editor run `supabase/schema.sql`, then `supabase/seed.sql`.
3. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Start the site again. It switches over by itself.

After changing `data/seed.ts`, refresh the SQL with `node --experimental-strip-types scripts/seed-sql.mjs`. Rows that already exist are left alone, so change those in Supabase's table editor.

If you ran the very first version of `seed.sql`, its events had made-up speakers. Clear them with `update public.events set speakers = null;`.

**Who can see what:** visitors cannot read the `participants` and `registrations` tables. They go through a handful of functions that allow one seat per person, never overbook an event, and hide all but the last four digits of a phone number. Someone who signs in with an email link can read and change only their own details. The price of one-tap repeat sign-up is that anyone who types a person's email can see their name, roll number and passes.

## What is where

```
app/                pages: / , /events , /events/[slug] , /gallery , /team , /my-pass , and the 404
data/
  chapter.ts        your people and contact details (blank, fill in)
  seed.ts           sample events
components/
  three/            the 3D background
  home/             first screen, giant ticket, poster wall, numbers, closing globe
  lab/              the three live demos and the "type your name" scene
  events/  team/  pass/  registration/
  motion/           the micro-interactions (table below)
  layout/           navigation, footer, page transitions, smooth scrolling
  ui/               inputs, buttons, dialogs
hooks/  lib/  store/
  lib/motion.ts     every spring and timing, in one place
  lib/art.ts        the seven animated event artworks
  lib/data/         saves to the browser or to Supabase, same interface
supabase/           schema.sql, seed.sql
scripts/            rebuild the 3D models and the SQL
```

## The 3D background

One WebGL canvas sits in `app/layout.tsx` and is never reloaded. Every bead knows its place in every shape, and the graphics card blends between them, so scrolling scrubs the morph.

A section picks its shape with `data-cue="..."`. What each cue looks like (shape, position, size, tilt) is one line in `components/three/cues.ts`.

| Where | Shape |
| --- | --- |
| First screen | Brain, with signals running along it. Scrolling flies the camera inside |
| Learn | Neural network |
| Reason | Fuzzy control surface |
| Adapt | DNA helix |
| Type your name | The letters you type |
| Next event, Events, event pages | Torus inside gyroscope rings |
| Past events | Rolling waves |
| Team, closing scene | Globe with real coastlines |
| Registration, My Pass | Calm floating beads |
| 404 | "404" |

It stays light: 60% fewer beads on phones, sharpness between 1x and 1.5x, no drawing while the tab is hidden, and it lowers its own detail if the computer struggles. The brain and the coastlines are small files in `public/models`, made by the scripts in `scripts/`.

## The 20 micro-interactions

Put `NEXT_PUBLIC_MOTION_DEMO=true` in `.env.local` for a checklist in the corner of the site that links to each one.

| # | Interaction | Where to see it | File |
| --- | --- | --- | --- |
| 01 | Card lift | Hover an event card | `events/EventCard.tsx` |
| 02 | Elastic toggle | Upcoming / Recent, team divisions | `motion/ElasticToggle.tsx` |
| 03 | Bookmark fold | Ribbon on an upcoming event | `motion/BookmarkRibbon.tsx` |
| 04 | Bouncing dots | While your email is looked up | `motion/BouncingDots.tsx` |
| 05 | Curved paths | Save an event: a bead flies to My Pass | `motion/FlightLayer.tsx` |
| 06 | Inertial scrolling | Everywhere | `layout/SmoothScroll.tsx` |
| 07 | Expanding search | Events, Team | `motion/ExpandingSearch.tsx` |
| 08 | Thumbnail zoom | Hover event artwork | `events/EventCard.tsx` |
| 09 | Menu reversal | The menu on a phone | `layout/Navbar.tsx` |
| 10 | Checkmark draw | Register with an email used before | `motion/AnimatedCheckmark.tsx` |
| 11 | Delayed settle | First screen, forms, pass | `lib/motion.ts` |
| 12 | Folder unfold | Recent events, "Slides and files" | `motion/ResourceFolder.tsx` |
| 13 | Swipe reveal | Swipe a ticket in My Pass, or press its dots | `motion/SwipeableTicketRow.tsx` |
| 14 | Chart highlight | "Who shows up" on the home page | `motion/BeadChart.tsx` |
| 15 | Edge resistance | Throw the past-event posters past the end | `home/RecapReel.tsx` |
| 16 | Meter fill | Every seat bar | `motion/MeterFill.tsx` |
| 17 | Swipe dismissal | Registration panel, photo viewer, messages | `registration/RegistrationDrawer.tsx` |
| 18 | Message stacking | Save a few events quickly | `motion/StackedToasts.tsx` |
| 19 | Pinch zoom | Photo viewer, QR code | `motion/PinchZoomViewer.tsx` |
| 20 | Press cancellation | Press a button, slide off, let go | `motion/TactileButton.tsx` |

## For everyone

- Visitors whose device asks for less motion get the whole site without the camera dive, and the demos wait for a press.
- Everything works from the keyboard. Dialogs keep the focus inside and give it back when closed.
- The bead brain, the event artworks and the team portraits are drawn by the site's own code. Fonts are Space Grotesk, Inter and JetBrains Mono, stored in `app/fonts` with their licences.
