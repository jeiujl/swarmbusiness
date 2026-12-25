"use client";

import type { ComponentPropsWithoutRef } from "react";
import { showThread } from "@/lib/sim/page";

/** Brings the live thread on screen, wherever it is right now. */
export function OpenThread(props: Omit<ComponentPropsWithoutRef<"button">, "type" | "onClick">) {
  return <button type="button" onClick={showThread} {...props} />;
}
