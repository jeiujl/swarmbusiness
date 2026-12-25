"use client";

import { useSearchParams } from "next/navigation";
import { ROUTES } from "@/lib/routes";

const PARAM = "s";
const PERSON_PARAM = "for";

/** A link to one sequence, drawn for one person if you name them. */
export function sequenceHref(id: string, personId?: string): string {
  const params = new URLSearchParams({ [PARAM]: id });
  if (personId) params.set(PERSON_PARAM, personId);
  return `${ROUTES.sequences}?${params}`;
}

const FROM_LIST = { fromList: true };

/**
 * Which sequence is open, kept in the address so it can be linked to. On a phone the
 * list and a sequence are two pages, so Back goes from one to the other.
 */
export function useOpenSequence(): {
  id: string | null;
  /** Who the link was about. */
  personId: string | null;
  /** Instead of the one that is open now. */
  show: (id: string) => void;
  /** As the next page. */
  enter: (id: string) => void;
  /** Back to the list. */
  leave: () => void;
} {
  const params = useSearchParams();
  return {
    id: params.get(PARAM),
    personId: params.get(PERSON_PARAM),
    show: (next) => window.history.replaceState(null, "", sequenceHref(next)),
    enter: (next) => window.history.pushState(FROM_LIST, "", sequenceHref(next)),
    leave: () => {
      const { fromList } = (window.history.state ?? {}) as Partial<typeof FROM_LIST>;
      if (fromList) window.history.back();
      else window.history.replaceState(null, "", ROUTES.sequences);
    },
  };
}
