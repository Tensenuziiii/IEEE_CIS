import type { Metadata } from "next";
import { JoinBanner } from "@/components/home/JoinBanner";
import { PageHead } from "@/components/layout/PageHead";
import { TeamDirectory } from "@/components/team/TeamDirectory";
import { team } from "@/data/chapter";

export const metadata: Metadata = {
  title: "Team",
  description: "The students who run the IEEE CIS student chapter: chairs, secretaries, treasurer, webmasters, membership, sponsorship and PR.",
};

export default function TeamPage() {
  const waiting = team.some((m) => !m.name);
  return (
    <>
      <section data-cue="team" className="relative">
        <PageHead title="Team">
          {waiting ? "These badges are waiting for their owners. Names go up here as soon as they are announced." : "The students who plan the events and keep the chapter running."}
        </PageHead>
        <div data-fade className="mx-auto max-w-[84rem] px-5 pb-16 sm:px-8">
          <TeamDirectory />
        </div>
      </section>
      <JoinBanner />
    </>
  );
}
