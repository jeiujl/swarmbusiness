"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ROUTES } from "@/lib/routes";
import { useWorkspace } from "@/lib/store";
import type { Lead } from "@/lib/types";

const KEPT = 20;
const SHOWN = 4;

/** Contacts opened lately, newest first, across industries. */
const useRecentIds = create<{ ids: string[] }>()(
  persist(() => ({ ids: [] as string[] }), { name: "pulsedesk.recent" }),
);

/** Remembers a contact whenever its page is opened, however the person got there. */
export function useRememberContact(): void {
  const pathname = usePathname();
  useEffect(() => {
    const prefix = ROUTES.contact("");
    if (!pathname.startsWith(prefix) || pathname.length === prefix.length) return;
    const id = decodeURIComponent(pathname.slice(prefix.length));
    useRecentIds.setState(({ ids }) => ({
      ids: [id, ...ids.filter((other) => other !== id)].slice(0, KEPT),
    }));
  }, [pathname]);
}

/** Only those that still exist in this industry, without the one on screen. */
export function useRecentContacts(): Lead[] {
  const { leads } = useWorkspace();
  const pathname = usePathname();
  const ids = useRecentIds((state) => state.ids);
  return ids
    .flatMap((id) => (leads[id] && pathname !== ROUTES.contact(id) ? [leads[id]] : []))
    .slice(0, SHOWN);
}
