"use client";

import { type ReactNode, useRef } from "react";
import {
  Menu,
  MenuContent,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@/components/ui";
import { useVertical } from "@/lib/store";
import { STAGE_KEYS, type StageKey } from "@/lib/types";
import { StageIcon } from "./stage";

/** "Move to" for anyone who is not dragging. The current stage is checked. */
export function StageMenu({
  stage,
  onPick,
  align = "end",
  children,
}: {
  stage: StageKey;
  onPick: (stage: StageKey) => void;
  align?: "start" | "end";
  /** The button that opens it. */
  children: ReactNode;
}) {
  const { stageLabels } = useVertical();
  const picked = useRef<StageKey | null>(null);
  return (
    <Menu>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent
        align={align}
        onCloseAutoFocus={() => {
          const next = picked.current;
          picked.current = null;
          /* The menu gives focus back to its button first. The move can then take it further. */
          if (next && next !== stage) queueMicrotask(() => onPick(next));
        }}
      >
        <MenuLabel>Move to</MenuLabel>
        <MenuRadioGroup
          value={stage}
          onValueChange={(next) => {
            picked.current = next as StageKey;
          }}
        >
          {STAGE_KEYS.map((key) => (
            <MenuRadioItem key={key} value={key}>
              <StageIcon stage={key} />
              {stageLabels[key]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
