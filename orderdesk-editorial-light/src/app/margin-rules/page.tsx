import type { Metadata } from "next";
import { MarginRulesView } from "@/components/catalog/margin-rules-view";

export const metadata: Metadata = { title: "Margin rules" };

export default function MarginRulesPage() {
  return <MarginRulesView />;
}
