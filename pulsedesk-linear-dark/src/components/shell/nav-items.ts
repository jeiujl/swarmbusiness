import {
  Calculator,
  Inbox,
  LayoutDashboard,
  type LucideIcon,
  Repeat,
  ScrollText,
  SquareKanban,
  Tag,
  Timer,
  Users,
} from "lucide-react";
import { ROUTES } from "@/lib/routes";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  hotkey: string;
}

const overview = { label: "Overview", href: ROUTES.overview, icon: LayoutDashboard, hotkey: "g o" };
const inbox = { label: "Inbox", href: ROUTES.inbox, icon: Inbox, hotkey: "g i" };
const pipeline = { label: "Pipeline", href: ROUTES.pipeline, icon: SquareKanban, hotkey: "g p" };
const contacts = { label: "Contacts", href: ROUTES.contacts, icon: Users, hotkey: "g c" };
const sequences = { label: "Sequences", href: ROUTES.sequences, icon: Repeat, hotkey: "g s" };
const simulator = { label: "Simulator", href: ROUTES.simulator, icon: Timer, hotkey: "g m" };
const roi = { label: "ROI calculator", href: ROUTES.roi, icon: Calculator, hotkey: "g r" };
const pricing = { label: "Pricing", href: ROUTES.pricing, icon: Tag, hotkey: "g $" };
const scripts = { label: "Call script", href: ROUTES.scripts, icon: ScrollText, hotkey: "g t" };

/** What the business uses every day. */
export const DESK_NAV: NavItem[] = [overview, inbox, pipeline, contacts, sequences];

/** What the caller shows an owner. */
export const PITCH_NAV: NavItem[] = [simulator, roi, pricing, scripts];

/** Phone tab bar. Everything else sits behind More. */
export const TAB_NAV: NavItem[] = [overview, inbox, simulator, pipeline];
export const MORE_NAV: NavItem[] = [contacts, sequences, roi, pricing, scripts];

export function isCurrent(item: NavItem, pathname: string): boolean {
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
