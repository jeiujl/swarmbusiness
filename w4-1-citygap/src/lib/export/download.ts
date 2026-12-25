/** Saves text the page already holds as a file. Browser only. */
export function downloadText(
  fileName: string,
  text: string,
  type = "text/csv;charset=utf-8",
): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  /* Safari still reads the blob after the click returns. */
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
