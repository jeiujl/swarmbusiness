import type { Metadata } from "next";
import { PresenterWindow } from "@/components/pitch/presenter-window";

export const metadata: Metadata = { title: "Presenter notes" };

export default function PresenterPage() {
  return <PresenterWindow />;
}
