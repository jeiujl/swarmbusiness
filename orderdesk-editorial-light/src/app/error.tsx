"use client";

import { Broken } from "@/components/shell/broken";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <Broken onRetry={retry} />;
}
