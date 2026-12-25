/** Saves a file the browser already holds. Nothing leaves the visitor's machine. */
export function downloadFile(name: string, content: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  // Safari cancels the save when the URL is revoked in the same tick.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
