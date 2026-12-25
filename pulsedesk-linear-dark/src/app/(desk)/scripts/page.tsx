import type { Metadata } from "next";
import { ScriptsView } from "@/components/scripts/scripts-view";

export const metadata: Metadata = { title: "Call script" };

export default function Page() {
  return <ScriptsView />;
}
