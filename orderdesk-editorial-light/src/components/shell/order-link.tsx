"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useGoTo } from "@/lib/inbox";
import type { SourceDoc } from "@/lib/types";

/**
 * The way to a request. A seed one has an address of its own. A pasted one
 * lives in this browser only, so it is put on the workbench instead: a link to
 * it would lead to a page that does not exist.
 */
export function OrderLink({
  doc: { id, origin },
  ...props
}: {
  doc: Pick<SourceDoc, "id" | "origin">;
  /** Text by default. For the look of a button pass `buttonClass(...)`. */
  className?: string;
  children: ReactNode;
  "data-list-item"?: string;
  onFocus?: () => void;
}) {
  const goTo = useGoTo();
  return origin === "rfq" ? (
    <Link href={`/rfq/${id}`} {...props} />
  ) : (
    <button type="button" onClick={() => goTo(id)} {...props} />
  );
}
