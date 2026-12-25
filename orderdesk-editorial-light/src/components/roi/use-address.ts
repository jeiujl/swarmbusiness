"use client";

import { useEffect, useRef } from "react";
import { fromParams, withNumbers } from "@/lib/roi-fields";
import { isFilledIn, openLink, remembers, useCalculator, type Roi } from "./roi-state";

/** Marks a history entry whose address this page wrote itself. */
const OWN = "roiOwn";
const isOwn = () => Boolean(window.history.state?.[OWN]);

/**
 * Reads the numbers a link brings, once, and keeps the address saying what the
 * calculator says, so that it can be copied at any time.
 *
 * An address the page wrote itself is no news to it as long as the calculator
 * remembers. Read as a link, going back to one after an order was approved
 * would turn everything measured on the desk into numbers somebody typed.
 */
export function useAddress({ inputs, company, edits }: Roi, ready: boolean) {
  const read = useRef(false);
  useEffect(() => {
    if (!ready || read.current) return;
    read.current = true;
    const link = fromParams(new URLSearchParams(window.location.search));
    if (link && !(isOwn() && remembers())) openLink(link, inputs);
  }, [ready, inputs]);

  const latest = useRef({ inputs, company });
  useEffect(() => {
    latest.current = { inputs, company };
  }, [inputs, company]);

  // Not when only the desk has changed: writing the address stops a change of page that is under way.
  useEffect(() => {
    // The numbers of a link that was just opened are on their way, and are written when they arrive.
    if (!ready || useCalculator.getState().edits !== edits) return;
    const { pathname, search, hash } = window.location;
    const says = withNumbers(search, isFilledIn() ? latest.current : null);
    if (says === search && (isOwn() || !isFilledIn())) return;
    window.history.replaceState({ [OWN]: true }, "", pathname + says + hash);
  }, [ready, edits, company]);
}
