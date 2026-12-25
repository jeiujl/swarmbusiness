import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { VERTICALS, VERTICAL_LIST } from "@/lib/data";
import { fill } from "@/lib/fill";
import type { VerticalConfig } from "@/lib/types";
import { trackFor, withWords } from "./track";
import { beatStart } from "./track-time";

/*
 * DEMO.md quotes the scripts word for word, and this test writes its trade pages.
 * After changing a script, `npx vitest run demo-guide -u` brings them up to date.
 */

const GUIDE = "../../../DEMO.md";
const TRADES = "# The words for each trade\n";
const FIRST =
  "Say who you are before you start the clock. The missed call comes in by itself, and M brings it in sooner.";

const guide = readFileSync(new URL(GUIDE, import.meta.url), "utf8");
const writtenByHand = guide.slice(0, guide.indexOf(TRADES));

const clockTime = (ms: number) => `0:${String(ms / 1000).padStart(2, "0")}`;

/** The anchor GitHub gives a heading. */
const anchor = (heading: string) =>
  `#${heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s/g, "-")}`;

/** An industry's words, with a blank wherever the caller fills in a name. */
function wordsFor(vertical: VerticalConfig) {
  const say = (text: string) =>
    fill(text, {
      agent: vertical.business.agentName,
      business: "[their business]",
      owner: "[owner's name]",
      prospect: "[owner's name]",
      caller: "[your name]",
      callerCompany: "[your company]",
    });
  return { say, beats: withWords(trackFor("cold-call", vertical), say).beats };
}

function tradePage(vertical: VerticalConfig): string {
  const { say, beats } = wordsFor(vertical);
  const { gatekeeper, voicemail, objections } = vertical.scripts;
  const { plans, terms } = vertical.pricing;
  const plan = plans.find(({ recommended }) => recommended) ?? plans[0];
  return [
    `## ${vertical.label}\n`,
    "| Time | You say | You do |",
    "|---|---|---|",
    ...beats.map((beat, index) => {
      const lines = beat.say.map((line) => `"${line}"`).join("<br>");
      return `| **${clockTime(beatStart(beats, index))}** ${beat.screen} | ${lines} | ${beat.cue} |`;
    }),
    `\n**The price.** ${plan.name} is $${plan.monthly} a month and $${plan.setup} to set up. ${terms}\n`,
    `**Somebody else answers.** "${say(gatekeeper)}"\n`,
    `**Voicemail.** "${say(voicemail)}"\n`,
    "| They say | You say | Then ask |",
    "|---|---|---|",
    ...objections.map(({ says, reply, ask }) => `| ${say(says)} | ${say(reply)} | ${say(ask)} |`),
  ].join("\n");
}

it("has the words of every trade, as the app says them", async () => {
  const links = VERTICAL_LIST.map(({ label }) => `[${label}](${anchor(label)})`).join(", ");
  const pages = VERTICAL_LIST.map(tradePage).join("\n\n");
  await expect(
    [writtenByHand + TRADES, links, "", FIRST, "", pages, ""].join("\n"),
  ).toMatchFileSnapshot(GUIDE);
});

it("walks through the minute with the words for roofing", () => {
  for (const { say } of wordsFor(VERTICALS.roofing).beats) {
    for (const line of say) expect(writtenByHand).toContain(`"${line}"`);
  }
});
