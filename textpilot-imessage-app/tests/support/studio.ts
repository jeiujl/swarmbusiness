import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page } from "@playwright/test";

export type Shape = "Story" | "Square" | "Link";

/** The share section: a poster of the conversation, and the ways to take it somewhere. */
export class Studio {
  readonly root: Locator;
  readonly preview: Locator;
  /** What it says about the last thing you did. */
  readonly note: Locator;

  constructor(readonly page: Page) {
    this.root = page.getByTestId("share-studio");
    this.preview = this.root.getByTestId("share-preview");
    this.note = this.root.getByRole("region", { name: "Share it" }).getByRole("status");
  }

  /** Goes there and waits for the poster. It follows the thread a moment behind, so say what should be on it. */
  async open(showing: "a sample" | string) {
    await this.page.locator("#share").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(this.root).toHaveAttribute("data-ready", "true");
    await expect(this.root).toHaveAttribute("data-sample", String(showing === "a sample"));
    if (showing !== "a sample") await expect(this.preview).toHaveAccessibleName(new RegExp(showing));
  }

  async shape(shape: Shape) {
    await this.root.getByRole("group", { name: "Shape" }).getByRole("radio", { name: new RegExp(`^${shape}`) }).check();
    await expect(this.preview.locator("..")).toHaveAttribute("data-format", shape.toLowerCase());
  }

  button(does: "clip" | "still" | "copy" | "link") {
    return this.root.getByTestId(`share-${does}`);
  }

  /** Saves the picture or the clip and hands back the file itself. */
  async save(what: "clip" | "still", timeout = 10_000) {
    const [download] = await Promise.all([this.page.waitForEvent("download", { timeout }), this.button(what).click()]);
    return { name: download.suggestedFilename(), file: await readFile(await download.path()) };
  }

  /** Copies the link and reads it back off the clipboard. */
  async link(): Promise<URL> {
    await this.page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await this.button("link").click();
    await expect(this.note).toContainText(/copied/i);
    return new URL(await this.page.evaluate(() => navigator.clipboard.readText()));
  }
}

/** What the browser makes of a video: whether it plays, how big it is, how long, and whether anything is in it. */
export async function watch(page: Page, film: Buffer, type: string) {
  return page.evaluate(
    async ({ data, type }) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const video = document.createElement("video");
      video.muted = true;
      video.src = URL.createObjectURL(new Blob([bytes], { type }));
      const until = (event: string) =>
        new Promise((done, fail) => {
          video.addEventListener(event, done, { once: true });
          video.addEventListener("error", () => fail(new Error(video.error?.message || "It won’t play")), { once: true });
        });
      await until("loadeddata");
      const { videoWidth: width, videoHeight: height, duration } = video;
      const canvas = Object.assign(document.createElement("canvas"), { width: 60, height: 60 });
      const pen = canvas.getContext("2d", { willReadFrequently: true })!;
      const shot = async (at: number) => {
        video.currentTime = at;
        await until("seeked");
        pen.drawImage(video, 0, 0, 60, 60);
        return [...pen.getImageData(0, 0, 60, 60).data];
      };
      const [early, late] = [await shot(duration * 0.15), await shot(duration * 0.95)];
      const changed = early.filter((v, i) => Math.abs(v - late[i]) > 24).length / early.length;
      return { width, height, duration, changed };
    },
    { data: film.toString("base64"), type },
  );
}

/** How many clearly different colours a picture has. A blank one has one. */
export async function colours(page: Page, picture: Buffer) {
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes]));
    const canvas = Object.assign(document.createElement("canvas"), { width: 120, height: 120 });
    const pen = canvas.getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(image, 0, 0, 120, 120);
    const { data: px } = pen.getImageData(0, 0, 120, 120);
    const seen = new Set<number>();
    for (let i = 0; i < px.length; i += 4) seen.add(((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4));
    return seen.size;
  }, picture.toString("base64"));
}
