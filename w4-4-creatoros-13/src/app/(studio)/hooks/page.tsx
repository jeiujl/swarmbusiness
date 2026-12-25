import { pageMetadata } from "@/components/studio/page-metadata";
import { PageHeader } from "@/components/ui/page";

export const metadata = pageMetadata("/hooks");

export default function Page() {
  return <PageHeader href="/hooks" />;
}
