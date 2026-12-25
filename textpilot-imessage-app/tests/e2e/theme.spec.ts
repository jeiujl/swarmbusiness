import type { Page } from "@playwright/test";
import { expect, test } from "../support/test";

const theme = (page: Page) => page.locator("html").getAttribute("data-theme");
const toggle = (page: Page) => page.getByRole("button", { name: /^Switch to (dark|light) mode$/ }).filter({ visible: true }).first();
const paper = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** Notes the page colour on every frame it's drawn, from the very first one. */
function watchPaper() {
  const seen: string[] = [];
  Object.assign(window, { seen });
  const look = () => {
    if (document.body) {
      const colour = getComputedStyle(document.body).backgroundColor;
      if (seen.at(-1) !== colour) seen.push(colour);
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen);

test.describe("light and dark", () => {
  test("follows the system until someone chooses", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/?auto=0");
    expect(await theme(page)).toBe("dark");
    expect(await paper(page)).toBe("rgb(0, 0, 0)");

    await expect(toggle(page)).toHaveAccessibleName("Switch to light mode");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(toggle(page)).toHaveAccessibleName("Switch to dark mode");
  });

  test("one tap changes it, and the choice outlives the system’s", { tag: ["@desktop", "@phone"] }, async ({ page }) => {
    await page.goto("/?auto=0");
    expect(await theme(page)).toBe("light");

    await toggle(page).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect.poll(() => paper(page)).toBe("rgb(0, 0, 0)");

    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    expect(await theme(page)).toBe("dark");

    await page.reload();
    expect(await theme(page)).toBe("dark");
    await expect(toggle(page)).toHaveAccessibleName("Switch to light mode");
  });

  test("the keyboard can change it too", async ({ page }) => {
    await page.goto("/?auto=0");
    await toggle(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(toggle(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  for (const { chosen, system, colour } of [
    { chosen: "dark", system: "light", colour: "rgb(0, 0, 0)" },
    { chosen: "light", system: "dark", colour: "rgb(255, 255, 255)" },
  ] as const) {
    test(`a saved ${chosen} choice never flashes ${system} on the way in`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: system });
      await page.goto("/?auto=0");
      if ((await theme(page)) !== chosen) await toggle(page).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", chosen);

      await page.addInitScript(watchPaper);
      await page.reload();
      await expect(toggle(page)).toHaveAccessibleName(chosen === "dark" ? "Switch to light mode" : "Switch to dark mode");
      expect(await seen(page), "every colour the page had, frame by frame").toEqual([colour]);
    });
  }

  test("still works when the browser won’t store anything", async ({ page }) => {
    await page.addInitScript(() => {
      for (const store of ["localStorage", "sessionStorage"]) {
        Object.defineProperty(window, store, {
          get() {
            throw new DOMException("Storage is off", "SecurityError");
          },
        });
      }
    });
    await page.goto("/?auto=0");
    await toggle(page).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });
});
