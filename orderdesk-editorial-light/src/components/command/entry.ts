import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One thing in the catalog, the inbox, the ledger or the accounts that has more to it than opening it. */
export interface Subject {
  kind: "item" | "request" | "quote" | "account";
  id: string;
}

/** One row in the palette. */
export interface Entry {
  /** "item:SQD-QO120". Remembered when it is picked, and unique in the list. */
  key: string;
  icon: LucideIcon;
  title: string;
  detail?: ReactNode;
  /** Figures or a state, lined up on the right. */
  end?: ReactNode;
  /** Shortcut that does the same. */
  keys?: string;
  /** Why it cannot be picked now. */
  disabled?: string;
  /** Tab opens a list of what else can be done with it. */
  subject?: Subject;
  run: () => void;
}

export interface EntryGroup {
  heading: string;
  entries: Entry[];
}
