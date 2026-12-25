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

export const DESK_NAV: NavItem[] = [
  { label: "Overview", href: ROUTES.overview, icon: LayoutDashboard, hotkey: "g o" },
  { label: "Inbox", href: ROUTES.inbox, icon: Inbox, hotkey: "g i" },
  { label: "Pipeline", href: ROUTES.pipeline, icon: SquareKanban, hotkey: "g p" },
  { label: "Contacts", href: ROUTES.contacts, icon: Users, hotkey: "g c" },
  { label: "Sequences", href: ROUTES.sequences, icon: Repeat, hotkey: "g s" },
];

export const PITCH_NAV: NavItem[] = [
  { label: "Simulator", href: ROUTES.simulator, icon: Timer, hotkey: "g m" },
  { label: "ROI calculator", href: ROUTES.roi, icon: Calculator, hotkey: "g r" },
  { label: "Pricing", href: ROUTES.pricing, icon: Tag, hotkey: "g $" },
  { label: "Call script", href: ROUTES.scripts, icon: ScrollText, hotkey: "g t" },
];
