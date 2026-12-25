import type { Metadata } from "next";
import { SequencesView } from "@/components/sequences/sequences-view";

export const metadata: Metadata = { title: "Sequences" };

export default function Page() {
  return <SequencesView />;
}
