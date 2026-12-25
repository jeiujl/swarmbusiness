"use client";

import { useRouter } from "next/navigation";
import { announce, toast } from "@/components/ui/live";
import { Menu, MenuGroup, MenuItem } from "@/components/ui/menu";
import {
  addCreator,
  removeCreator,
  replaceWorkspace,
  resetCreator,
  switchCreator,
  useStudioState,
} from "@/lib/workspace/store";
import type { CreatorWorkspace } from "@/lib/workspace/types";

/** "Maya, AI creator" for a demo, the creator's own name for everyone else. */
function nameOf(workspace: CreatorWorkspace, own: readonly CreatorWorkspace[]): string {
  if (workspace.isDemo) return workspace.label;
  const position = own.indexOf(workspace) + 1;
  return workspace.creator.name.trim() || (position > 1 ? `My content ${position}` : "My content");
}

/** Whose content is open, and the way to someone else's or to your own. */
export function CreatorSwitcher({ onSwitch }: { onSwitch?: () => void }) {
  const router = useRouter();
  const { activeId, order, creators } = useStudioState();
  const all = order.map((id) => creators[id]!);
  const demos = all.filter((item) => item.isDemo);
  const own = all.filter((item) => !item.isDemo);
  const active = creators[activeId]!;
  const activeName = nameOf(active, own);
  const shortName = active.creator.name.trim() || activeName;

  function startOwn() {
    addCreator();
    router.push("/");
    announce("Empty workspace open. Paste three of your reels to start.");
    onSwitch?.();
  }

  function startOver() {
    resetCreator(active.id);
    toast(active.isDemo ? `${shortName} is back to the start.` : `${shortName} is empty again.`, {
      label: "Undo",
      run: () => replaceWorkspace(active),
    });
  }

  function remove() {
    removeCreator(active.id);
    toast(`${shortName} is removed from this browser.`, { label: "Undo", run: () => replaceWorkspace(active) });
  }

  return (
    <Menu
      label="Creator"
      buttonClassName="w-full py-1.5"
      button={
        <>
          <span className="block truncate">{activeName}</span>
          <span className="block truncate text-xs font-normal text-graphite">
            {active.isDemo ? "Demo, a made-up person" : "Your own content"}
          </span>
        </>
      }
    >
      <MenuGroup label="Demo creators, all made up">
        {demos.map((demo) => (
          <MenuItem
            key={demo.id}
            checked={demo.id === activeId}
            onSelect={() => {
              switchCreator(demo.id);
              onSwitch?.();
            }}
          >
            {demo.label}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuGroup label="Your own content">
        {own.map((item) => (
          <MenuItem
            key={item.id}
            checked={item.id === activeId}
            onSelect={() => {
              switchCreator(item.id);
              onSwitch?.();
            }}
          >
            {nameOf(item, own)}
          </MenuItem>
        ))}
        <MenuItem onSelect={startOwn} hint={own.length === 0 ? "Paste three. The drafts will sound like you." : undefined}>
          {own.length === 0 ? "Use my own reels" : "Add another creator"}
        </MenuItem>
      </MenuGroup>
      <MenuGroup>
        <MenuItem
          onSelect={startOver}
          hint={active.isDemo ? "Puts the demo back to how it came." : "Clears the reels and drafts, keeps the name."}
        >
          Start over with {shortName}
        </MenuItem>
        {!active.isDemo && (
          <MenuItem onSelect={remove} hint="Deletes everything in it from this browser.">
            Remove {shortName}
          </MenuItem>
        )}
      </MenuGroup>
    </Menu>
  );
}
