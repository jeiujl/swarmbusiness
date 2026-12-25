/**
 * Every scripted call of every shop, from the big button to its ending, the way a rep would go through
 * them: one after another in the same browser, so the board and the month have to keep count.
 */
import assert from "node:assert/strict";
import { LEFTOVERS, SHOPS, at, dollars, open, resetDemo, scene, textOf } from "./support/app.mjs";
import { MONTH } from "./support/figures.mjs";
import {
  callTitles,
  ending,
  key,
  monthOnScreen,
  pickCall,
  simulate,
  skipToEnd,
} from "./support/simulator.mjs";

/** The last station on the track, for each lane a ticket can land in. */
const LANES = ["Booked", "Needs callback", "Quote sent", "Lost"];
const WITHOUT_TICKET = ["No reply", "Wrong number", "Opted out"];

for (const { id, code, short } of SHOPS) {
  for (const size of ["desktop", "phone"]) {
    scene(`${short}'s calls on a ${size}`, { size, timeout: 240_000 }, async ({ page, step }) => {
      await open(page, at("/", id));
      const titles = await callTitles(page);
      assert.ok(titles.length >= 10, `Only ${titles.length} calls to choose from`);
      assert.equal(new Set(titles).size, titles.length, "Two calls have the same title");

      let month = await monthOnScreen(page);
      assert.equal(month.booked, MONTH[id].booked);
      assert.equal(month.revenue, MONTH[id].revenue);
      const numbers = new Set();

      for (const title of titles) {
        await step(title, async () => {
          await pickCall(page, title);
          const pitch = await textOf(page.getByRole("heading", { level: 1 }));
          await simulate(page);
          await skipToEnd(page);
          const end = await ending(page);

          assert.notEqual(end.headline, pitch, "The headline never changed");
          assert.match(end.headline, /[.!?]$/, "The headline is not a sentence");
          const stations = await page
            .getByRole("region", { name: "Recovery track" })
            .getByRole("listitem")
            .evaluateAll((all) =>
              all.map((each) => each.querySelector("span + span, span ~ span")?.textContent),
            );
          assert.equal(stations.length, 5);
          const outcome = await textOf(
            page.getByRole("region", { name: "Recovery track" }).getByRole("listitem").last(),
          );

          for (const [where, text] of Object.entries({
            headline: end.headline,
            conversation: end.thread,
            "work order": end.order,
            month: end.month.text,
          })) {
            assert.doesNotMatch(text, LEFTOVERS, `Something was left unfilled in the ${where}`);
          }
          assert.ok(end.thread.length > 40, "There is hardly any conversation");

          if (end.jobNumber) {
            assert.ok(
              end.jobNumber.startsWith(`${code}-`),
              `${end.jobNumber} is not one of theirs`,
            );
            assert.ok(!numbers.has(end.jobNumber), `${end.jobNumber} is on the board twice`);
            numbers.add(end.jobNumber);
            assert.ok(end.order.includes(end.jobNumber), "The work order has another number");
            const lane = LANES.find((name) => end.lane.includes(name));
            assert.ok(lane, `The ticket is in "${end.lane}"`);
            assert.ok(
              outcome.startsWith(lane) || outcome.startsWith(lane.replace("Needs c", "C")),
              `The track ends with "${outcome}" and the ticket is under ${lane}`,
            );
            const estimate = dollars(/Demo estimate (\$[\d,]+)/.exec(end.order)?.[0] ?? "");
            assert.equal(
              end.value,
              estimate,
              "The ticket and the work order disagree on the value",
            );
            const counts = lane === "Booked" && !end.moved;
            assert.deepEqual(
              { booked: end.month.booked, revenue: end.month.revenue },
              {
                booked: month.booked + (counts ? 1 : 0),
                revenue: month.revenue + (counts ? end.value : 0),
              },
              "The month did not follow",
            );
            await page.getByRole("link", { name: "Open the board" }).waitFor();
          } else {
            assert.ok(
              WITHOUT_TICKET.some((name) => outcome.startsWith(name.split(" ")[0])),
              `No ticket, and the track ends with "${outcome}"`,
            );
            assert.equal(end.month.booked, month.booked, "A call without a job was counted");
            assert.equal(end.month.revenue, month.revenue);
          }
          month = end.month;
        });
      }

      await step("and back to the start", async () => {
        await resetDemo(page);
        await key(page, "Simulate missed call").waitFor();
        const again = await monthOnScreen(page);
        assert.equal(again.booked, MONTH[id].booked);
        assert.equal(again.revenue, MONTH[id].revenue);
      });
    });
  }
}

scene("A link opens the call it names", { size: "desktop" }, async ({ page, step }) => {
  await open(page, "/");
  const all = await page
    .getByRole("radiogroup", { name: "Calls to play" })
    .locator("input")
    .evaluateAll((inputs) =>
      inputs.map((input) => ({
        id: input.value,
        title: input.closest("label").querySelector("span > span").textContent,
      })),
    );
  for (const { id, title } of all) {
    await step(title, async () => {
      await open(page, `/?scenario=${id}`);
      const picked = page
        .getByRole("radiogroup", { name: "Calls to play" })
        .locator("input:checked");
      assert.equal(await picked.inputValue(), id);
    });
  }
});
