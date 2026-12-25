import type { Metadata } from "next";
import { PresentEntry } from "@/components/present/present-entry";

export const metadata: Metadata = { title: "Present" };

export default function Page() {
  return <PresentEntry />;
}
