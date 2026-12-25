import type { Metadata } from "next";
import { ImportView } from "@/components/catalog/import/import-view";

export const metadata: Metadata = { title: "Import a price file" };

export default function ImportPage() {
  return <ImportView />;
}
