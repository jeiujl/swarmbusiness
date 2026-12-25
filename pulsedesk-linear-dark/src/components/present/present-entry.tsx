"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { usePresentation } from "@/lib/present";
import { ROUTES } from "@/lib/routes";

/** STUB: agent 5 reads ?v= &business= &contact= &city= here, then starts the pitch. */
export function PresentEntry() {
  const router = useRouter();
  useEffect(() => {
    usePresentation.getState().start();
    router.replace(ROUTES.overview);
  }, [router]);
  return null;
}
