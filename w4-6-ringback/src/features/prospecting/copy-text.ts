/**
 * Puts text on the clipboard. False when the browser refuses, which embedded previews and older
 * browsers do. The caller then has to show the text, so that it can be copied by hand.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyBySelecting(text);
  }
}

/** The old way: select a copy of the text and ask for it. It still works in places the new way does not. */
function copyBySelecting(text: string): boolean {
  const before = document.activeElement;
  // An open dialog makes the rest of the page inert, and nothing in there can be selected.
  const home = before?.closest("dialog") ?? document.body;
  const box = document.createElement("textarea");
  box.value = text;
  box.readOnly = true;
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  home.append(box);
  try {
    box.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
    if (before instanceof HTMLElement) before.focus({ preventScroll: true });
  }
}
