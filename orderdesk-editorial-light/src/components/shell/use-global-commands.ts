"use client";

import { CirclePlay, Columns3Cog, FilePlus2, Keyboard, RotateCcw, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { PEOPLE } from "@/data/company";
import { listenForShortcuts, useCommands, type Command } from "@/lib/commands";
import { useDesk, useMe } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { PLACES } from "./nav";
import { openOverlay, toggleOverlay } from "./overlay";
import { roleLine, signInAs } from "./person-menu";

/** Headings used for what can be done from every screen. Any other heading belongs to the screen on show. */
export const EVERYWHERE = "Anywhere";
export const GO_TO = "Go to";
export const SIGN_IN = "Signed in as";
export const GLOBAL_GROUPS = [EVERYWHERE, GO_TO, SIGN_IN];

/** Focuses something on a page that may not have been drawn yet. Gives up after a second. */
function focusSoon(selector: string, until = performance.now() + 1000) {
  const element = document.querySelector<HTMLElement>(selector);
  if (element) element.focus();
  else if (performance.now() < until) requestAnimationFrame(() => focusSoon(selector, until));
}

function focusSearch() {
  const field = document.querySelector<HTMLInputElement>("main input[type=search]");
  if (!field) return openOverlay("palette");
  field.focus();
  field.select();
}

/** The shortcuts and palette entries that work on every screen. Mounted once, by the shell. */
export function useGlobalCommands() {
  const router = useRouter();
  const me = useMe();
  useEffect(listenForShortcuts, []);

  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "palette.open",
          label: "Search or run a command",
          group: EVERYWHERE,
          keys: "mod+k",
          whileTyping: true,
          unlisted: true,
          run: () => toggleOverlay("palette"),
        },
        {
          id: "search.focus",
          label: "Search this page",
          group: EVERYWHERE,
          keys: "/",
          unlisted: true,
          run: focusSearch,
        },
        {
          id: "request.new",
          label: "New request",
          group: EVERYWHERE,
          keys: "n",
          icon: FilePlus2,
          keywords: ["paste", "drop", "email", "read", "intake"],
          run: () => {
            useDesk.getState().close();
            router.push("/");
            focusSoon(`[data-tour="${TOUR.intake}"] textarea`);
          },
        },
        {
          id: "run.start",
          label: "Run everything that is new",
          group: EVERYWHERE,
          icon: CirclePlay,
          keywords: ["morning", "batch", "inbox", "bulk", "requests"],
          run: () => router.push("/inbox/run"),
        },
        {
          id: "erp.columns",
          label: "Change the columns of the ERP file",
          group: EVERYWHERE,
          icon: Columns3Cog,
          keywords: ["prophet", "eclipse", "netsuite", "import", "export", "mapping", "layout"],
          run: () => router.push("/quotes/erp-file"),
        },
        {
          id: "shortcuts.open",
          label: "Keyboard shortcuts",
          group: EVERYWHERE,
          keys: "?",
          icon: Keyboard,
          keywords: ["keys", "help"],
          run: () => toggleOverlay("shortcuts"),
        },
        {
          id: "demo.reset",
          label: "Reset the demo",
          group: EVERYWHERE,
          icon: RotateCcw,
          keywords: ["start over", "clear"],
          run: () => openOverlay("reset"),
        },
        ...PLACES.flat().map(
          ({ id, href, label, icon, keys, keywords }): Command => ({
            id: `go.${id}`,
            label,
            group: GO_TO,
            keys,
            icon,
            keywords,
            run: () => router.push(href),
          }),
        ),
        ...PEOPLE.map(
          (person): Command => ({
            id: `person.switch.${person.id}`,
            label: `Switch to ${person.name}`,
            group: SIGN_IN,
            icon: UserRound,
            keywords: [person.role, roleLine(person)],
            disabled: person.id === me.id ? "Signed in now" : undefined,
            run: () => signInAs(person),
          }),
        ),
      ],
      [router, me],
    ),
  );
}
