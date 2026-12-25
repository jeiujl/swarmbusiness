/**
 * Prints a whole HTML document, and nothing of the page around it, by way of a
 * frame nobody sees.
 */
export function printHtml(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.title = "Printing";
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    frame.srcdoc = html;
    frame.onload = async () => {
      const view = frame.contentWindow;
      if (!view) return reject(new Error("The page to print did not load."));
      await view.document.fonts.ready;
      view.addEventListener("afterprint", () => frame.remove());
      view.focus();
      view.print();
      resolve();
    };
    document.body.append(frame);
  });
}
