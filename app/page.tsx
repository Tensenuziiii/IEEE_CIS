import { Hero } from "@/components/home/Hero";
import { JoinBanner } from "@/components/home/JoinBanner";
import { NextTicket } from "@/components/home/NextTicket";
import { Numbers } from "@/components/home/Numbers";
import { RecapReel } from "@/components/home/RecapReel";
import { Ribbons } from "@/components/home/Ribbons";
import { Lab } from "@/components/lab/Lab";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Lab />
      <Ribbons />
      <NextTicket />
      <RecapReel />
      <Numbers />
      <JoinBanner />
    </>
  );
}
