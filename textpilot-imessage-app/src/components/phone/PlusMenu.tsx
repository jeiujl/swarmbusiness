"use client";

import { useRef } from "react";
import { SCENARIO_ORDER, SCENARIOS } from "@/lib/sim/data";
import type { ScenarioId } from "@/lib/sim/types";
import { ScenarioGlyph } from "./glyphs";
import { useDialog } from "./useDialog";

/** The menu behind the plus: where Messages keeps its apps, TextPilot keeps what it can do. */
export function PlusMenu({ onPick, onClose }: { onPick: (id: ScenarioId, el: HTMLElement) => void; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  useDialog(menu, onClose, { arrows: true });
  return (
    <>
      <div className="phone-catch" onClick={onClose} />
      <div ref={menu} className="phone-menu glass" role="menu" aria-label="Things to try">
        {SCENARIO_ORDER.map((id) => (
          <button key={id} type="button" role="menuitem" data-scenario={id} onClick={(e) => onPick(id, e.currentTarget.lastElementChild as HTMLElement)}>
            <span className="phone-menu-icon">
              <ScenarioGlyph id={id} size={21} />
            </span>
            <span className="phone-menu-label">{SCENARIOS[id].short}</span>
          </button>
        ))}
      </div>
    </>
  );
}
