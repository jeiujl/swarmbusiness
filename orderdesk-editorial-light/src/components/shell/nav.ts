import {
  ChartNoAxesColumn,
  Columns2,
  FileChartColumn,
  Inbox,
  Package,
  Plug,
  ReceiptText,
  Scale,
  Stamp,
  type LucideIcon,
} from "lucide-react";

export interface Place {
  /** The last part of its command id: "go.inbox". */
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  keys: string;
  /** Addresses that belong to it besides its own. */
  within?: string[];
  keywords?: string[];
}

/** Doing the work, then what prices come from, then what it adds up to. */
export const PLACES: Place[][] = [
  [
    { id: "workbench", href: "/", label: "Workbench", icon: Columns2, keys: "g w", within: ["/rfq"], keywords: ["order", "home"] },
    { id: "inbox", href: "/inbox", label: "Inbox", icon: Inbox, keys: "g i", keywords: ["requests", "queue"] },
    { id: "approvals", href: "/approvals", label: "Approvals", icon: Stamp, keys: "g a", keywords: ["exceptions", "manager", "floor"] },
    { id: "quotes", href: "/quotes", label: "Quotes", icon: ReceiptText, keys: "g q" },
  ],
  [
    { id: "catalog", href: "/catalog", label: "Catalog", icon: Package, keys: "g c", keywords: ["items", "parts", "stock", "prices"] },
    { id: "margin-rules", href: "/margin-rules", label: "Margin rules", icon: Scale, keys: "g m", keywords: ["floors", "targets"] },
  ],
  [
    {
      id: "reports",
      href: "/reports",
      label: "Reports",
      icon: FileChartColumn,
      keys: "g r",
      keywords: ["monday", "summary", "margin", "short", "fill rate", "account review", "audit trail"],
    },
    { id: "roi", href: "/roi", label: "ROI", icon: ChartNoAxesColumn, keys: "g o", keywords: ["calculator", "savings"] },
    { id: "connections", href: "/connections", label: "Connections", icon: Plug, keys: "g n", keywords: ["api", "keys", "erp", "webhooks"] },
  ],
];

const starts = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The place an address belongs to. */
export const placeAt = (pathname: string): Place | undefined =>
  PLACES.flat().find(({ href, within = [] }) =>
    [href, ...within].some((at) => (at === "/" ? pathname === "/" : starts(pathname, at))),
  );
