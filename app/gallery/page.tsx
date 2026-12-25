import type { Metadata } from "next";
import { EventGallery } from "@/components/events/EventGallery";
import { PageHead } from "@/components/layout/PageHead";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos from the workshops, hackathons, tech talks and competitions the IEEE CIS student chapter has run.",
};

export default function GalleryPage() {
  return (
    <section data-cue="events" className="relative">
      <PageHead title="Gallery">Moments from the events we have run. Open a photo to look closer.</PageHead>
      <div data-fade className="mx-auto max-w-[84rem] px-5 pb-16 sm:px-8">
        <EventGallery />
      </div>
    </section>
  );
}
