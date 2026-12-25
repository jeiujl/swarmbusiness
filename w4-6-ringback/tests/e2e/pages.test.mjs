/** Every page, in every size of window and for every shop: quiet, complete and nothing sticking out. */
import assert from "node:assert/strict";
import { SCREENS, SHOPS, SIZES, at, open, scene } from "./support/app.mjs";
import { audit } from "./support/audit.mjs";

const list = (problems) => assert.ok(problems.length === 0, problems.join("\n"));

for (const size of Object.keys(SIZES)) {
  scene(`Every page on a ${size}`, { size, timeout: 120_000 }, async ({ page, step }) => {
    const titles = new Set();
    for (const { path, name } of SCREENS) {
      await step(name, async () => {
        await open(page, path);
        list(await audit(page));
        const title = await page.title();
        assert.match(title, /RingBack/);
        assert.ok(!titles.has(title), `Another page is called "${title}" as well`);
        titles.add(title);
        await page.getByText("Demo data", { exact: true }).first().waitFor();
      });
    }
  });
}

for (const { id, name } of SHOPS.slice(1)) {
  for (const size of ["desktop", "phone"]) {
    scene(
      `Every page for ${name} on a ${size}`,
      { size, timeout: 120_000 },
      async ({ page, step }) => {
        for (const { path, name: screen } of SCREENS) {
          await step(screen, async () => {
            await open(page, at(path, id));
            list(await audit(page));
            await page.locator("header").getByText(name).first().waitFor();
          });
        }
      },
    );
  }
}

scene("An address that does not exist", { size: "phone", allow: [/404/] }, async ({ page }) => {
  await page.goto("/no-such-page");
  list(await audit(page));
  await page
    .getByRole("link", { name: /simulator|board/i })
    .first()
    .click();
  await page.locator("header time").first().waitFor();
  assert.notEqual(new URL(page.url()).pathname, "/no-such-page");
});
