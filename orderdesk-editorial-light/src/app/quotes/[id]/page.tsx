import type { Metadata } from "next";
import { QuoteView } from "@/components/quotes/quote-view";

export async function generateMetadata({ params }: PageProps<"/quotes/[id]">): Promise<Metadata> {
  return { title: (await params).id };
}

export default async function QuotePage({ params }: PageProps<"/quotes/[id]">) {
  const { id } = await params;
  return <QuoteView id={id} />;
}
