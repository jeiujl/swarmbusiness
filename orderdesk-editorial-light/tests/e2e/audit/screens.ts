import type { Desk } from "../support/app";

/** One screen in one state worth looking at. */
export interface Screen {
  name: string;
  path: string;
  /** Gets from the address to the state. */
  act?: (desk: Desk) => Promise<unknown>;
}

export const SCREENS: Screen[] = [
  { name: "intake", path: "/" },
  { name: "inbox", path: "/inbox" },
  { name: "approvals", path: "/approvals" },
  { name: "quotes", path: "/quotes" },
  { name: "catalog", path: "/catalog" },
  { name: "margin-rules", path: "/margin-rules" },
  { name: "reports", path: "/reports" },
  { name: "roi", path: "/roi" },
  { name: "connections", path: "/connections" },
];
