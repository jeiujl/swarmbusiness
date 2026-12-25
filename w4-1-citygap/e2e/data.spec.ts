import { readdirSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { NOTICE, SCREENS } from "./support/app";
import { expect, test } from "./support/test";

const SAMPLES = path.join(__dirname, "../samples");

async function chooseFile(page: Page, file: string | { name: string; content: string }) {
  await page.goto("/data");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(
      typeof file === "string"
        ? file
        : { name: file.name, mimeType: "text/plain", buffer: Buffer.from(file.content) },
    );
}

/** The dataset notice that is on screen. The page holds a second one for the other layout. */
function notice(page: Page, text: string) {
  return page.getByRole("banner").getByText(text).filter({ visible: true });
}

for (const name of readdirSync(SAMPLES).filter((file) => /\.(csv|json)$/.test(file))) {
  test(`the sample ${name} replaces the demo data until it is reset`, async ({ page }) => {
    await chooseFile(page, path.join(SAMPLES, name));
    await page.getByRole("button", { name: /^(Use|Import)/ }).click();
    await expect(notice(page, `Imported dataset: ${name}`)).toBeVisible();

    await page.reload();
    await expect(notice(page, `Imported dataset: ${name}`)).toBeVisible();
    await page.goto("/leaderboard");
    await expect(notice(page, `Imported dataset: ${name}`)).toBeVisible();

    await page.goto("/data");
    await page.getByRole("button", { name: /demo data/i }).click();
    await expect(notice(page, NOTICE)).toBeVisible();
    await page.reload();
    await expect(notice(page, NOTICE)).toBeVisible();
  });
}

test("a file that cannot be read says what is wrong and keeps the current data", async ({
  page,
}) => {
  await chooseFile(page, { name: "listings.csv", content: "colour,shape\nred,round\n" });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(notice(page, NOTICE)).toBeVisible();
});

/* An older version of the app may have saved something this one cannot model. */
test("every screen offers a way back when the saved import is broken", async ({ page }) => {
  for (const { name, path: address } of SCREENS) {
    await test.step(name, async () => {
      await page.goto("/data");
      await expect(notice(page, NOTICE)).toBeVisible();
      await saveBrokenImport(page);
      await page.goto(address);
      await page.getByRole("button", { name: /demo data/i }).click();
      await expect(notice(page, NOTICE)).toBeVisible();
      await expect(page.getByRole("button", { name: /demo data/i })).toBeHidden();
    });
  }
});

function saveBrokenImport(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("citygap", 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore("datasets");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const saving = opening.result.transaction("datasets", "readwrite");
          saving
            .objectStore("datasets")
            .put({ id: "broken", city: "Nowhere", source: { kind: "import" } }, "imported");
          saving.oncomplete = () => {
            opening.result.close();
            resolve();
          };
          saving.onerror = () => reject(saving.error);
        };
      }),
  );
}
