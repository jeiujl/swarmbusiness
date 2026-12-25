import { pageMetadata } from "@/components/studio/page-metadata";
import { PageHeader } from "@/components/ui/page";

export const metadata = pageMetadata("/carousel");

export default function Page() {
  return <PageHeader href="/carousel" />;
}
