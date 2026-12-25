import {
  Calculator,
  ChartColumn,
  FileText,
  History,
  PhoneOutgoing,
  SlidersHorizontal,
  SquareKanban,
  TextAlignStart,
} from "lucide-react";
import type { IconComponent } from "../ui/icon";

export interface Destination {
  href: string;
  /** The screen's full name. */
  label: string;
  /** Fits under an icon. */
  short: string;
  icon: IconComponent;
  /** What you can do there, in one line. */
  description: string;
  /** Has its own key in the phone tab bar. The others are behind More. */
  tab: boolean;
}

/** Every screen, in order. The rail, the tab bar and the More sheet all read this list. */
export const DESTINATIONS: readonly Destination[] = [
  {
    href: "/",
    label: "Simulator",
    short: "Simulator",
    icon: History,
    description: "Miss a call and watch RingBack win it back.",
    tab: true,
  },
  {
    href: "/board",
    label: "Dispatch board",
    short: "Board",
    icon: SquareKanban,
    description: "Every recovered job, who has it and when.",
    tab: true,
  },
  {
    href: "/calls",
    label: "Call log",
    short: "Calls",
    icon: TextAlignStart,
    description: "Each call, the texts that followed and how it ended.",
    tab: true,
  },
  {
    href: "/revenue",
    label: "Recovered revenue",
    short: "Revenue",
    icon: ChartColumn,
    description: "What missed calls brought back in the last 30 days.",
    tab: true,
  },
  {
    href: "/report",
    label: "Monthly report",
    short: "Report",
    icon: FileText,
    description: "The month on one page, ready to print.",
    tab: false,
  },
  {
    href: "/roi",
    label: "ROI calculator",
    short: "ROI",
    icon: Calculator,
    description: "What missed calls cost a shop, in its own numbers.",
    tab: false,
  },
  {
    href: "/prospecting",
    label: "Prospecting",
    short: "Prospects",
    icon: PhoneOutgoing,
    description: "Shops that did not pick up after hours.",
    tab: false,
  },
  {
    href: "/settings",
    label: "Settings",
    short: "Settings",
    icon: SlidersHorizontal,
    description: "Hours, texts, questions, emergency words and job values.",
    tab: false,
  },
];

/** Whether `pathname` is this screen or something under it. */
export function isActive({ href }: Pick<Destination, "href">, pathname: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}
