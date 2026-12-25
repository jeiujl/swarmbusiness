/* The ways out of the page: the share sheet, a download, the clipboard. */

/** Whether the system share sheet takes this kind of file. */
export function sheetTakes(type: string, ext: string): boolean {
  try {
    return navigator.canShare?.({ files: [new File([new Uint8Array(1)], `test.${ext}`, { type })] }) ?? false;
  } catch {
    return false;
  }
}

export const hasSheet = () => typeof navigator.share === "function";

/** Copying a picture needs a newer browser and a secure page. */
export const canCopyImage = () => typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

export type Sent = "sent" | "dismissed" | "needs-tap" | "failed";

/** Opens the share sheet. Browsers only allow that shortly after a tap, so it may have to ask for another. */
export async function openSheet(data: ShareData): Promise<Sent> {
  try {
    await navigator.share(data);
    return "sent";
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    return name === "AbortError" ? "dismissed" : name === "NotAllowedError" ? "needs-tap" : "failed";
  }
}

export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // Some browsers read the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Takes a promise, because Safari wants the clipboard asked for during the tap, not once the picture is ready. */
export async function copyImage(png: Promise<Blob>): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyTheOldWay(text);
  }
}

/** For pages without clipboard access, such as an in-app browser. */
function copyTheOldWay(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  const focused = document.activeElement;
  document.body.append(field);
  field.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    // Nothing left to try. The caller shows the text so it can be copied by hand.
  }
  field.remove();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  return copied;
}
