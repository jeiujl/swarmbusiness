import type { Metadata } from "next";
import { RevenueScreen } from "@/features/revenue/revenue-screen";

export const metadata: Metadata = { title: "Recovered revenue" };

export default function RevenuePage() {
  return <RevenueScreen />;
}
