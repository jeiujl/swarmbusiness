"use client";

import { signInAs } from "@/components/shell/person-menu";
import { Button, KeyHint, type ButtonProps } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { useSettling } from "@/lib/settling";

const MANAGER = PEOPLE.find((person) => person.role === "manager")!;

/**
 * The button that puts something to use only a manager may. For a rep it offers to
 * change places first. It stays the same button, so the keyboard stays on it.
 */
export function ManagersButton({
  allowed,
  onClick,
  disabled,
  children,
  ...props
}: Pick<ButtonProps, "size" | "disabled" | "children"> & { allowed: boolean; onClick: () => void }) {
  const settling = useSettling(allowed);
  return (
    <Button variant="primary" {...props} {...settling} disabled={allowed && disabled} onClick={allowed ? onClick : () => signInAs(MANAGER)}>
      {allowed ? (
        <>
          {children}
          <KeyHint keys="mod+enter" onInk />
        </>
      ) : (
        `Switch to ${MANAGER.name}`
      )}
    </Button>
  );
}
