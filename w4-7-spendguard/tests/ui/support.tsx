import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { RULES } from "@/lib/policy/rules";
import type { CheckStatus, RuleCheck, RuleId } from "@/lib/types";

afterEach(cleanup);

/**
 * jsdom has <dialog> but none of its methods. This adds what our components rely on: which dialogs are open, the focus
 * going back to where it came from, and Escape arriving at the innermost one as a `cancel` event. Keeping the focus
 * inside and the page behind inert is the browser's own work, and jsdom cannot show it.
 */
const openDialogs: { dialog: HTMLDialogElement; openedFrom: Element | null }[] = [];

HTMLDialogElement.prototype.showModal = function showModal() {
  openDialogs.push({ dialog: this, openedFrom: document.activeElement });
  this.setAttribute("open", "");
};

HTMLDialogElement.prototype.close = function close() {
  const at = openDialogs.findIndex(({ dialog }) => dialog === this);
  if (at === -1) return;
  const [{ openedFrom }] = openDialogs.splice(at, 1);
  this.removeAttribute("open");
  if (openedFrom instanceof HTMLElement) openedFrom.focus();
  queueMicrotask(() => this.dispatchEvent(new Event("close")));
};

window.addEventListener(
  "keydown",
  (event) => {
    if (event.key !== "Escape") return;
    // Like a browser: only once every listener has had the key, and only when none of them claimed it.
    queueMicrotask(() => {
      const top = openDialogs.at(-1)?.dialog;
      if (event.defaultPrevented || !top) return;
      if (top.dispatchEvent(new Event("cancel", { cancelable: true }))) top.close();
    });
  },
  { capture: true },
);

/** jsdom hides every element with a `popover` attribute, and has no way to show one. */
HTMLElement.prototype.showPopover = function showPopover() {
  this.style.display = "block";
};

/** Twelve checks in rule order, all passed except the ones named. */
export function checksWith(statuses: Partial<Record<RuleId, CheckStatus>> = {}): RuleCheck[] {
  return RULES.map(({ id, name }) => ({
    ruleId: id,
    status: statuses[id] ?? "pass",
    finding: `What ${name.toLowerCase()} found.`,
    risk: 0,
    evidence: null,
  }));
}
