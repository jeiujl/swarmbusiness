import { pageMetadata } from "@/components/studio/page-metadata";
import { PageHeader } from "@/components/ui/page";

export const metadata = pageMetadata("/series");

export default function Page() {
  return <PageHeader href="/series" />;
}
