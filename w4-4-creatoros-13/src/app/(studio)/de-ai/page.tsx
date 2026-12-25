import { pageMetadata } from "@/components/studio/page-metadata";
import { PageHeader } from "@/components/ui/page";

export const metadata = pageMetadata("/de-ai");

export default function Page() {
  return <PageHeader href="/de-ai" />;
}
