import { FileText, Hand, type LucideIcon, Rows3, ScrollText, SlidersHorizontal, Store, UsersRound } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  /** Only the phone's tabs and menu show icons. The rail is a plain index. */
  icon: LucideIcon;
}

export const LIVE: NavItem = { href: "/", label: "Live", icon: Rows3 };
/** The hand is the REVIEW stamp's icon: this page is where those requests go. */
export const REVIEW: NavItem = { href: "/queue", label: "Review", icon: Hand };
export const POLICIES: NavItem = { href: "/policies", label: "Policies", icon: SlidersHorizontal };
export const AGENTS: NavItem = { href: "/agents", label: "Agents", icon: UsersRound };
export const VENDORS: NavItem = { href: "/vendors", label: "Vendors", icon: Store };
export const AUDIT: NavItem = { href: "/audit", label: "Audit log", icon: ScrollText };
export const REPORTS: NavItem = { href: "/reports", label: "Reports", icon: FileText };

/** What needs doing, what governs it, and the record of it. The rail sets the three groups apart with space alone. */
export const NAV_GROUPS: readonly (readonly NavItem[])[] = [
  [LIVE, REVIEW],
  [POLICIES, AGENTS, VENDORS],
  [AUDIT, REPORTS],
];

/** The phone's bottom tabs. Everything else is behind "More". */
export const TABS: readonly NavItem[] = [LIVE, REVIEW, POLICIES];

export function isCurrent(item: NavItem, pathname: string): boolean {
  return item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
