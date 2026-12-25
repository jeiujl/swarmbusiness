"use client";

import { create } from "zustand";

/** Half-written replies by lead id. Switching threads must never carry one to another person. */
const useDrafts = create<Record<string, string>>()(() => ({}));

export function useDraft(leadId: string): [body: string, setBody: (body: string) => void] {
  const body = useDrafts((drafts) => drafts[leadId] ?? "");
  return [body, (next) => useDrafts.setState({ [leadId]: next })];
}
