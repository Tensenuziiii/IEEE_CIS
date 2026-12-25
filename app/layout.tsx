import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { BackgroundScene } from "@/components/three/BackgroundScene";
import { CursorSynapse } from "@/components/layout/CursorSynapse";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PageTransition } from "@/components/layout/PageTransition";
import { ScrollProgress } from "@/components/layout/ScrollProgress";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { MotionProvider } from "@/components/layout/MotionProvider";
import { RegistrationDrawer } from "@/components/registration/RegistrationDrawer";
import { StackedToasts } from "@/components/motion/StackedToasts";
import { FlightLayer } from "@/components/motion/FlightLayer";
import { MotionChecklist } from "@/components/layout/MotionChecklist";

// Bundled with the project (all three are open-licensed) so builds never depend on a font server.
const display = localFont({ src: "./fonts/space-grotesk.woff2", weight: "300 700", variable: "--font-space-grotesk", display: "swap" });
const body = localFont({ src: "./fonts/inter.woff2", weight: "100 900", variable: "--font-inter", display: "swap" });
const mono = localFont({ src: "./fonts/jetbrains-mono.woff2", weight: "100 800", variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "IEEE CIS", template: "%s · IEEE CIS" },
  description: "IEEE Computational Intelligence Society student community: events, workshops, hackathons and one-click registration.",
};

export const viewport: Viewport = { themeColor: "#F6F9FC", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <MotionProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
            Skip to content
          </a>
          {/* Mounted once: the WebGL context persists across every route change. */}
          <BackgroundScene />
          <PageTransition />
          <SmoothScroll />
          <ScrollProgress />
          <Navbar />
          <main id="main" className="relative overflow-x-clip">{children}</main>
          <Footer />
          <CursorSynapse />
          <RegistrationDrawer />
          <StackedToasts />
          <FlightLayer />
          <MotionChecklist />
        </MotionProvider>
      </body>
    </html>
  );
}
