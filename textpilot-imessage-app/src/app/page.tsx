import type { Metadata } from "next";
import { Control } from "@/components/landing/Control";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { How } from "@/components/landing/How";
import { Less } from "@/components/landing/Less";
import { Nav } from "@/components/landing/Nav";
import { Pricing } from "@/components/landing/Pricing";
import { Questions } from "@/components/landing/Questions";
import { Share } from "@/components/landing/Share";
import { Voices } from "@/components/landing/Voices";
import { Waitlist } from "@/components/landing/Waitlist";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <How />
        <Less />
        <Control />
        <Voices />
        <Share />
        <Pricing />
        <Waitlist />
        <Questions />
      </main>
      <Footer />
    </>
  );
}
