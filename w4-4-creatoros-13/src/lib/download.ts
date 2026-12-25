/** Saves a file to this device. Nothing is uploaded anywhere. */
export function downloadFile(filename: string, content: BlobPart, type = "text/markdown;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari still reads the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
