"use client";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { UserSearch } from "lucide-react";
import { team } from "@/data/chapter";
import { ExpandingSearch } from "@/components/motion/ExpandingSearch";
import { TactileButton } from "@/components/motion/TactileButton";
import { springs } from "@/lib/motion";
import { MemberBadge } from "./HangingBadge";

export function TeamDirectory() {
  const [q, setQ] = React.useState("");
  const search = q.trim().toLowerCase();
  const shown = team
    .map((member, index) => ({ member, index }))
    .filter(({ member: m }) => !search || [m.name, m.role, m.bio, ...m.skills].join(" ").toLowerCase().includes(search));

  // Earlier badges sit in front, so each lanyard disappears behind the badge above it.
  const hang = (i: number) => ({
    layout: true,
    style: { zIndex: shown.length + 1 - i },
    className: "relative pt-16 sm:pt-24",
    initial: { opacity: 0, y: -90 },
    animate: { opacity: 1, y: 0, transition: { ...springs.settle, delay: (i % 4) * 0.08 } },
    exit: { opacity: 0, y: -60, transition: { duration: 0.18 } },
    transition: springs.settle,
  });

  return (
    <div>
      <div className="relative z-20 flex items-center justify-end gap-3">
        <ExpandingSearch value={q} onChange={setQ} placeholder="Name, role or skill" label="Search the team" className="shrink-0" />
      </div>

      <motion.ul layout className="mt-2 grid grid-cols-2 gap-x-3 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {shown.map(({ member, index }, i) => (
            <motion.li key={member.role} {...hang(i)}><MemberBadge member={member} index={index} /></motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      {shown.length === 0 && (
        <div className="glass mt-8 flex flex-col items-center rounded-[2.2rem] p-12 text-center">
          <UserSearch className="size-9 text-azure" />
          <p className="mt-3 font-display text-2xl font-bold text-ink">Nobody matches that</p>
          <TactileButton className="mt-5" variant="outline" onClick={() => setQ("")}>Show the whole team</TactileButton>
        </div>
      )}
    </div>
  );
}
