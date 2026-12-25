import type { Metadata } from "next";
import { LeaderboardScreen } from "@/components/leaderboard/leaderboard-screen";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Every vacant storefront, ranked by the business type that fits it best.",
};

export default function LeaderboardPage() {
  return <LeaderboardScreen />;
}
