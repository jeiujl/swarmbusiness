"use client";

/** Saves a file to the visitor's downloads. */
export function downloadFile(filename: string, content: BlobPart, type: string) {
  // Excel only reads accents in a CSV correctly when it starts with a byte order mark.
  const parts: BlobPart[] = type.startsWith("text/csv") ? ["\uFEFF", content] : [content];
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Copies text. Returns false when the browser refuses, so the caller can say so. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
