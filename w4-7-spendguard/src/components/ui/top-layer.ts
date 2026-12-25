import { useSyncExternalStore } from "react";

/**
 * Open modal dialogs, innermost last. Everything outside the last one is inert: it cannot be clicked, and screen
 * readers do not hear it. Toasts therefore move into the dialog while one is open.
 */
let dialogs: readonly HTMLDialogElement[] = [];
const listeners = new Set<() => void>();

function change(next: readonly HTMLDialogElement[]) {
  dialogs = next;
  for (const listener of listeners) listener();
}

export function enterTopLayer(dialog: HTMLDialogElement) {
  change([...dialogs.filter((open) => open !== dialog), dialog]);
}

export function leaveTopLayer(dialog: HTMLDialogElement) {
  if (dialogs.includes(dialog)) change(dialogs.filter((open) => open !== dialog));
  if (dialogs.length === 0) document.documentElement.style.scrollbarGutter = "";
}

/** Call it just before a dialog opens and hides the page's scrollbar. Keeping its space stops a sideways jump. */
export function keepScrollbarSpace() {
  const page = document.documentElement;
  if (dialogs.length === 0 && window.innerWidth > page.clientWidth) page.style.scrollbarGutter = "stable";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The innermost open dialog, or the page body. Null while rendering on the server and hydrating. */
export function useTopLayer(): HTMLElement | null {
  return useSyncExternalStore(
    subscribe,
    () => dialogs[dialogs.length - 1] ?? document.body,
    () => null,
  );
}
