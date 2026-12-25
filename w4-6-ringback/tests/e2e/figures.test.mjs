/** The same number is the same on every screen, and it is the one the rep has learned by heart. */
import assert from "node:assert/strict";
import { SHOPS, at, open, scene, textOf } from "./support/app.mjs";
import { MONTH } from "./support/figures.mjs";
import { monthOnScreen } from "./support/simulator.mjs";

const money = (value) => `$${value.toLocaleString("en-CA")}`;

for (const { id, short } of SHOPS) {
  const month = MONTH[id];
  scene(`${short}'s month on every screen`, { size: "desktop" }, async ({ page, step }) => {
    await step("simulator", async () => {
      await open(page, at("/", id));
      const { booked, revenue } = await monthOnScreen(page);
      assert.deepEqual({ booked, revenue }, { booked: month.booked, revenue: month.revenue });
    });

    for (const [path, name] of [
      ["/revenue", "revenue"],
      ["/report", "report"],
    ]) {
      await step(name, async () => {
        await open(page, at(path, id));
        const main = await textOf(page.locator("main"));
        const expected = {
          revenue: money(month.revenue),
          "missed calls": `${month.missed} Missed`,
          "texted back": `${month.texted} Texted back`,
          replies: `${month.replied} Replied`,
          conversations: `${month.conversations} Qualified`,
          "booked jobs": `${month.booked} Booked`,
          "money in quotes": money(month.quoted),
          "share after hours": `${Math.round((100 * month.afterHours) / month.missed)}%`,
        };
        const missing = Object.entries(expected).filter(([, text]) => !main.includes(text));
        assert.ok(
          missing.length === 0,
          `Not on the page: ${missing.map(([what, text]) => `${what} as "${text}"`).join(", ")}`,
        );
      });
    }
  });
}
