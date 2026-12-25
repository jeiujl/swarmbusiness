import type { Metadata } from "next";
import { ReviewDesk } from "@/components/queue";

export const metadata: Metadata = {
  title: "The review desk",
  description:
    "A sample morning at the review desk: every open job, what the system did with it, and the few that need a person.",
  alternates: { canonical: "/desk" },
};

export default function Page() {
  return <ReviewDesk />;
}
