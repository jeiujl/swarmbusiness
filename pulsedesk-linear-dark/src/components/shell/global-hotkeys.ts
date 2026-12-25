"use client";

import { useRouter } from "next/navigation";
import { undoLatest } from "@/components/ui";
import { VERTICAL_LIST } from "@/lib/data";
import { type HotkeyMap, useHotkeys } from "@/lib/hotkeys";
import { usePresentation } from "@/lib/present";
import { usePulse, useUi } from "@/lib/store";
import { DESK_NAV, PITCH_NAV } from "./nav-items";
import { SIMULATE_LABELS, useSimulate } from "./use-simulate";

const EVERYWHERE = "Everywhere";
const GO_TO = "Go to";
const INDUSTRY = "Switch industry";

/** In the order the help lists them, after the keys of the page you are on. */
export const GLOBAL_GROUPS = [EVERYWHERE, INDUSTRY, GO_TO];

const PAGES = [...DESK_NAV, ...PITCH_NAV];

/** Keys that work on every page. Each one is labelled, so "?" lists it. */
export function useGlobalHotkeys(): void {
  const router = useRouter();
  const simulate = useSimulate();

  useHotkeys(
    { "mod+k": () => useUi.getState().setPaletteOpen(!useUi.getState().paletteOpen) },
    {
      group: EVERYWHERE,
      labels: { "mod+k": "Search and commands" },
      allowInInput: true,
      allowInDialog: true,
    },
  );

  useHotkeys(
    {
      m: () => simulate("missed_call"),
      w: () => simulate("web_lead"),
      p: () => usePresentation.getState().toggle(),
      "mod+z": undoLatest,
      "?": () => useUi.getState().setShortcutsOpen(true),
    },
    {
      group: EVERYWHERE,
      labels: {
        m: SIMULATE_LABELS.missed_call,
        w: SIMULATE_LABELS.web_lead,
        p: "Present, or stop presenting",
        "mod+z": "Undo",
        "?": "Keyboard shortcuts",
      },
    },
  );

  useHotkeys(Object.fromEntries(PAGES.map((page) => [page.hotkey, () => router.push(page.href)])), {
    group: GO_TO,
    labels: Object.fromEntries(PAGES.map((page) => [page.hotkey, page.label])),
  });

  useHotkeys(
    VERTICAL_LIST.reduce<HotkeyMap>((keys, vertical, i) => {
      keys[String(i + 1)] = () => usePulse.getState().setVertical(vertical.id);
      return keys;
    }, {}),
    {
      group: INDUSTRY,
      labels: Object.fromEntries(VERTICAL_LIST.map(({ label }, i) => [String(i + 1), label])),
    },
  );
}
