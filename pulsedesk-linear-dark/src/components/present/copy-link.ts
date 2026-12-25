"use client";

import { toast } from "@/components/ui";
import { demoLinkFor } from "@/lib/present/links";
import type { Prospect, VerticalId } from "@/lib/types";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
export const COPY_BLOCKED = "The browser blocked copying";

/** Works without a secure connection and in browsers that refuse the clipboard API. */
function copyWithSelection(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.className = "fixed top-0 opacity-0";
  // Inside an open dialog, or its focus trap takes the selection away again.
  const host = document.querySelector("[role='dialog'][data-state='open']") ?? document.body;
  const before = document.activeElement;
  host.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (before instanceof HTMLElement) before.focus({ preventScroll: true });
  return copied;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
}

export function copyLinkLabel(business: string): string {
  return business ? `Copy the link for ${business}` : "Copy a link to this demo";
}

type LinkOwner = Pick<Prospect, "business" | "contact" | "city">;

/** Copies the link the caller can text to the owner, and says what to know about it. */
export async function copyLink(
  verticalId: VerticalId,
  prospect: LinkOwner,
): Promise<{ isCopied: boolean; advice: string }> {
  const link = demoLinkFor(window.location.origin, verticalId, prospect);
  if (!(await copyText(link))) {
    return { isCopied: false, advice: `Select it here instead: ${link}` };
  }
  return {
    isCopied: true,
    advice: LOCAL_HOSTS.includes(window.location.hostname)
      ? "It only opens on this computer until PulseDesk is online."
      : "Ask them before you text it.",
  };
}

/** The same, answered by a toast. */
export async function copyDemoLink(verticalId: VerticalId, prospect: LinkOwner): Promise<void> {
  const { isCopied, advice } = await copyLink(verticalId, prospect);
  const forWhom = prospect.business ? `the link for ${prospect.business}` : "a link to this demo";
  toast(
    isCopied
      ? { title: `Copied ${forWhom}`, description: advice }
      : { title: COPY_BLOCKED, description: advice, durationMs: 20_000 },
  );
}
