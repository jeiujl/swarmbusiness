/**
 * Copies text to the clipboard. The modern API needs a secure page and can be
 * refused, so there is an older way behind it that works from any click.
 * Returns false only when both fail, so the button can say so.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyBySelecting(text);
  }
}

function copyBySelecting(text: string): boolean {
  const focused = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true; // Keeps the phone keyboard from popping up.
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  // Nothing outside an open dialog can be selected.
  (focused?.closest("dialog") ?? document.body).append(field);
  field.select();
  field.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    // Blocked as well. The caller tells the creator.
  }
  field.remove();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  return copied;
}
