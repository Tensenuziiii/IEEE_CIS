import type { Metadata } from "next";
import { EventsHub } from "@/components/events/EventsHub";
import { PageHead } from "@/components/layout/PageHead";

export const metadata: Metadata = {
  title: "Events",
  description: "Upcoming workshops, hackathons, tech talks and competitions from the IEEE CIS student chapter, plus recaps of past events.",
};

export default function EventsPage() {
  return (
    <section data-cue="events" className="relative">
      <PageHead title="Events">Find something you like and save a seat. If you have registered before, it takes one tap.</PageHead>
      <div data-fade className="mx-auto max-w-[84rem] px-5 pb-16 sm:px-8">
        <EventsHub />
      </div>
    </section>
  );
}
