import type { Metadata } from "next";
import { NotesView } from "@/components/present/notes-view";

export const metadata: Metadata = { title: "Presenter notes" };

export default function NotesPage() {
  return <NotesView />;
}
