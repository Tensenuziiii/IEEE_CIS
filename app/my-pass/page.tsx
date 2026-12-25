import type { Metadata } from "next";
import { MyPassHub } from "@/components/pass/MyPassHub";

export const metadata: Metadata = {
  title: "My Pass",
  description: "Find your IEEE CIS event passes, update your details and see the events you have been to.",
};

export default function MyPassPage() {
  return (
    <section data-cue="calm" className="relative">
      <MyPassHub />
    </section>
  );
}
