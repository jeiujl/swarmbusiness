import type { Metadata } from "next";
import { Statement } from "@/components/ledger";

export const metadata: Metadata = {
  title: "A sample statement",
  description:
    "What a client gets each month: every finished job, the human review it took and what it cost. Sample data for an invented company.",
  alternates: { canonical: "/statement" },
};

export default function Page() {
  return <Statement />;
}
