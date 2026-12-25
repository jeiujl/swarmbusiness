import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Workbench } from "@/components/workbench/workbench";
import { RFQS } from "@/data/rfqs";
import { findRfq } from "@/lib/documents";

export const dynamicParams = false;

export const generateStaticParams = () => RFQS.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: PageProps<"/rfq/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: findRfq(id)?.subject ?? id };
}

export default async function RfqPage({ params }: PageProps<"/rfq/[id]">) {
  const { id } = await params;
  if (!findRfq(id)) notFound();
  return <Workbench rfqId={id} />;
}
