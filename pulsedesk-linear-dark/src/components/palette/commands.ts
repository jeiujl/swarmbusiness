"use client";

import {
  CircleQuestionMark,
  Download,
  Globe,
  Link2,
  type LucideIcon,
  MonitorOff,
  MonitorPlay,
  Pencil,
  PhoneMissed,
  RotateCcw,
  Store,
  Upload,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { DESK_NAV, PITCH_NAV } from "@/components/shell/nav-items";
import { SIMULATE_LABELS, useSimulate } from "@/components/shell/use-simulate";
import { toast } from "@/components/ui";
import { VERTICAL_LIST } from "@/lib/data";
import { type PaletteCommand, usePaletteRegistry } from "@/lib/palette";
import { prospectLink, usePresentation } from "@/lib/present";
import { usePulse, useUi } from "@/lib/store";
import { exportWorkspace, importWorkspace } from "./workspace-file";

/** Lists inside the palette, for things that need a second choice. */
export type PageId = "industry" | "contact" | "reset";

export interface Command extends PaletteCommand {
  group: string;
  icon?: LucideIcon;
  /** Opens a list instead of doing something. */
  page?: PageId;
  /** A shortcut past a list: only worth showing once somebody types. */
  onlyWhenTyping?: boolean;
}

export const ON_THIS_PAGE = "On this page";
const GO_TO = "Go to";
const SIMULATE = "Simulate";
const INDUSTRY = "Industry";
const PRESENT = "Present";
const WORKSPACE = "Workspace";

const stay = () => {};

async function copyProspectLink(): Promise<void> {
  const link = prospectLink();
  const forWhom = usePulse.getState().prospect.business || "this demo";
  try {
    await navigator.clipboard.writeText(link);
    toast({ title: `Copied the link for ${forWhom}`, description: link });
  } catch {
    toast({
      title: "The browser blocked copying",
      description: `Here is the link for ${forWhom}: ${link}`,
      tone: "missed",
      durationMs: 20_000,
    });
  }
}

/** Everything Cmd+K can do, in the order an empty search lists it. */
export function useCommands(): Command[] {
  const router = useRouter();
  const simulate = useSimulate();
  const byOwner = usePaletteRegistry((state) => state.byOwner);
  const current = usePulse((state) => state.verticalId);
  const prospect = usePulse((state) => state.prospect.business);
  const presenting = useUi((state) => state.presenting);

  const onThisPage = Object.values(byOwner)
    .flat()
    .map((command): Command => ({ ...command, group: command.group ?? ON_THIS_PAGE }));

  return [
    ...onThisPage,
    ...[...DESK_NAV, ...PITCH_NAV].map((page): Command => ({
      id: `go ${page.href}`,
      title: page.label,
      group: GO_TO,
      keywords: ["open"],
      icon: page.icon,
      shortcut: page.hotkey,
      run: () => router.push(page.href),
    })),
    {
      id: "contact",
      title: "Open a contact",
      group: GO_TO,
      keywords: ["find", "person", "lead", "search"],
      icon: Users,
      page: "contact",
      run: stay,
    },
    {
      id: "simulate missed_call",
      title: SIMULATE_LABELS.missed_call,
      group: SIMULATE,
      keywords: ["demo", "run", "test", "phone"],
      icon: PhoneMissed,
      shortcut: "m",
      run: () => simulate("missed_call"),
    },
    {
      id: "simulate web_lead",
      title: SIMULATE_LABELS.web_lead,
      group: SIMULATE,
      keywords: ["demo", "run", "test", "form", "website"],
      icon: Globe,
      shortcut: "w",
      run: () => simulate("web_lead"),
    },
    {
      id: "industry",
      title: "Switch industry",
      group: INDUSTRY,
      keywords: ["vertical", "trade", "business type"],
      icon: Store,
      page: "industry",
      run: stay,
    },
    ...VERTICAL_LIST.map((vertical, i): Command => ({
      id: `industry ${vertical.id}`,
      title: `Switch to ${vertical.label}`,
      group: INDUSTRY,
      keywords: [vertical.shortLabel],
      icon: Store,
      shortcut: String(i + 1),
      onlyWhenTyping: true,
      run: () => usePulse.getState().setVertical(vertical.id),
    })).filter(({ id }) => id !== `industry ${current}`),
    presenting
      ? {
          id: "present",
          title: "Stop presenting",
          group: PRESENT,
          keywords: ["exit", "end", "pitch"],
          icon: MonitorOff,
          shortcut: "p",
          run: () => usePresentation.getState().stop(),
        }
      : {
          id: "present",
          title: "Present",
          group: PRESENT,
          keywords: ["start", "pitch", "cold call", "screen share"],
          icon: MonitorPlay,
          shortcut: "p",
          run: () => usePresentation.getState().start(),
        },
    {
      id: "personalize",
      title: "Personalize for this call",
      group: PRESENT,
      keywords: ["prospect", "business name", "rename", "city"],
      icon: Pencil,
      run: () => useUi.getState().setPersonalizeOpen(true),
    },
    {
      id: "copy link",
      title: prospect ? `Copy the link for ${prospect}` : "Copy a link to this demo",
      group: PRESENT,
      keywords: ["share", "send", "url", "text"],
      icon: Link2,
      run: () => void copyProspectLink(),
    },
    {
      id: "shortcuts",
      title: "Keyboard shortcuts",
      group: WORKSPACE,
      keywords: ["keys", "help", "hotkeys"],
      icon: CircleQuestionMark,
      shortcut: "?",
      run: () => useUi.getState().setShortcutsOpen(true),
    },
    {
      id: "export",
      title: "Export the workspace",
      group: WORKSPACE,
      keywords: ["download", "backup", "save", "json", "file"],
      icon: Download,
      run: exportWorkspace,
    },
    {
      id: "import",
      title: "Import a workspace",
      group: WORKSPACE,
      keywords: ["upload", "restore", "load", "json", "file"],
      icon: Upload,
      run: importWorkspace,
    },
    {
      id: "reset",
      title: "Reset sample data",
      group: WORKSPACE,
      keywords: ["clear", "start over", "undo"],
      icon: RotateCcw,
      page: "reset",
      run: stay,
    },
  ];
}
