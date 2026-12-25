"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { ROUTES } from "@/lib/routes";

/** Fetches the contact page when someone reaches for it, not for every row on screen. */
export function ContactLink({
  leadId,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "prefetch" | "onPointerEnter"> & { leadId: string }) {
  const router = useRouter();
  const href = ROUTES.contact(leadId);
  return (
    <Link href={href} prefetch={false} onPointerEnter={() => router.prefetch(href)} {...props} />
  );
}
