import type { Metadata } from "next";
import { ContactView } from "@/components/contact/contact-view";

export const metadata: Metadata = { title: "Contact" };

export default async function Page({ params }: PageProps<"/contacts/[id]">) {
  const { id } = await params;
  return <ContactView leadId={decodeURIComponent(id)} />;
}
