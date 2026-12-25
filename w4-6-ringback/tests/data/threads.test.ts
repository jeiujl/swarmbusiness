import { describe, expect, it } from "vitest";
import { historyOf } from "@/data/history";
import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { buildSeedThread } from "@/data/threads";
import { firstText } from "@/lib/engine";
import { isAfterHours } from "@/lib/hours";
import { resolveActivity } from "@/lib/resolve";
import { DEMO_CLOCK } from "@/lib/demo-day";
import { addMinutes, addSeconds, formatSlot, formatTime } from "@/lib/time";
import type { JobPatch, ResolvedCall, Shop, ShopSettings, ThreadMessage } from "@/lib/types";

/**
 * Weekend rows land in different places on each weekday, July swaps furnaces for coolers, and the days
 * after Christmas crowd the board. In 2029 a tech is wanted twice, and somebody else has to go.
 */
const DAYS = [
  "2026-12-14",
  "2026-12-15",
  "2026-12-16",
  "2026-12-17",
  "2026-12-18",
  "2026-12-24",
  "2027-01-04",
  "2027-07-14",
  "2029-12-31",
];

interface Talk {
  call: ResolvedCall;
  thread: ThreadMessage[];
}

function talksOf(shop: Shop, day: string): Talk[] {
  const settings = defaultSettings(shop);
  const { calls } = resolveActivity({ shop, settings, ...buildSeed(shop, day) });
  return calls.map((call) => ({ call, thread: buildSeedThread(call, shop, day) }));
}

const from = (thread: readonly ThreadMessage[], who: ThreadMessage["from"]) =>
  thread.filter((message) => message.from === who);

/** What is left of RingBack's own words once the questions, names and times are taken out. */
function ownWords({ call, thread }: Talk, settings: ShopSettings): string[] {
  const { job, caller } = call;
  const tech = job?.techName?.split(" ")[0];
  const details = [caller.firstName, caller.area, job?.address, job?.id, tech];
  return from(thread, "ringback")
    .slice(1)
    .map(({ text }) => {
      let plain = text;
      for (const { text: asked } of settings.intakeQuestions) plain = plain.replace(asked, "");
      for (const detail of details) if (detail) plain = plain.replaceAll(detail, "…");
      return plain.replace(/\d+:\d\d( [AP]M)?( (tonight|today|tomorrow|\w+day))?/g, "0:00").trim();
    });
}

describe.each(SHOPS.map((shop) => [shop.shortName, shop] as const))("%s", (_, shop) => {
  const settings = defaultSettings(shop);
  const wordingOf = (id: string) =>
    settings.intakeQuestions.find((one) => one.id === id)?.text ?? "";

  describe.each(DAYS)("on %s", (day) => {
    const talks = talksOf(shop, day);
    const texted = talks.filter(({ call }) => call.textBackSec !== null);
    const withJob = talks.flatMap(({ call, thread }) =>
      call.job ? [{ call, thread, job: call.job }] : [],
    );

    it("has a conversation for every text that went out and for nothing else", () => {
      expect(texted.length).toBeGreaterThan(30);
      for (const { call, thread } of talks) {
        expect(thread.length > 0, call.id).toBe(call.textBackSec !== null);
      }
    });

    it("opens with the missed call and the greeting for that hour", () => {
      for (const { call, thread } of texted) {
        const [missed, greeting] = thread;
        const how = call.disposition === "voicemail" ? "left a voicemail" : "no answer";
        expect(missed).toMatchObject({
          from: "system",
          text: `Call at ${formatTime(call.at)}, ${how}`,
          at: call.at,
        });
        const { afterHours, onJob } = settings.greetings;
        const wording = isAfterHours(call.at, settings) ? afterHours : onJob;
        expect(greeting).toMatchObject({
          from: "ringback",
          text: firstText(wording, shop, settings, call.at),
          at: addSeconds(call.at, call.textBackSec ?? 0),
        });
        expect(greeting?.text).toContain(shop.name);
        expect(greeting?.text).toMatch(/\bSTOP\b/);
      }
    });

    it("keeps its messages in order and out of the future", () => {
      for (const { call, thread } of texted) {
        expect(thread.map(({ id }) => id)).toEqual(thread.map((_, i) => `${call.id}-m${i + 1}`));
        const times = thread.map(({ at }) => at);
        expect(times, call.id).toEqual(times.toSorted());
        expect((times.at(-1) ?? "") <= `${day}T${DEMO_CLOCK}`, call.id).toBe(true);
      }
    });

    it("ends the moment the job is written up", () => {
      for (const { call, thread, job } of withJob) {
        const last = thread.findLast(({ at }) => at <= job.createdAt);
        expect(last?.at, `${call.id} ${job.customer}`).toBe(job.createdAt);
        if (job.status !== "booked") expect(last).toBe(thread.at(-1));
      }
    });

    it("promises the visit that is on the board", () => {
      for (const { call, thread, job } of withJob) {
        if (job.status !== "booked" || !job.slot) continue;
        const promise = thread.find(({ at }) => at === job.createdAt);
        const tech = job.techName?.split(" ")[0] ?? "nobody";
        expect(promise?.from).toBe("ringback");
        expect(promise?.text).toContain(`${tech} `);
        expect(promise?.text).toContain(formatSlot(job.slot, call.at));
        // A visit that was already booked keeps the number it had.
        if (job.rescheduled) expect(promise?.text).toMatch(/^(All m|M)oved\b(?!.*, job )/);
        else expect(promise?.text).toContain(`, job ${job.id}.`);
      }
    });

    it("books the time the caller took", () => {
      for (const { thread, job } of withJob) {
        if (job.status !== "booked" || !job.slot) continue;
        const done = thread.findIndex(({ at }) => at === job.createdAt);
        const [offer, choice] = thread.slice(done - 2, done);
        const [first = "", second = "", ...rest] = offer?.text.match(/\d+:\d\d [AP]M/g) ?? [];
        expect(rest).toEqual([]);
        expect(choice?.from).toBe("caller");
        const said = choice?.text.toLowerCase() ?? "";
        // "8" is 8:00 AM and "7:15" is 7:15 PM to anybody who was just offered both.
        const clock = said.match(/\d+(:\d\d)?/)?.[0];
        const taken = said.includes("first")
          ? first
          : said.includes("second")
            ? second
            : [first, second].find((time) => time.replace(/(:00)? [AP]M/, "") === clock);
        expect(taken, `${job.customer}: ${offer?.text} ${said}`).toBe(formatTime(job.slot.start));
      }
    });

    it("does not ask a regular for the address it has on file", () => {
      const planned = historyOf(shop.id)?.months.flatMap(({ recovered }) => recovered) ?? [];
      const regulars = planned.filter(({ onFile }) => onFile);
      expect(regulars.length).toBeGreaterThan(0);
      for (const { at, address } of regulars) {
        const talk = withJob.find(({ call }) => call.at.endsWith(`T${at}`));
        expect(talk?.job.address).toBe(address);
        const asked = talk?.thread.filter(({ text }) => text.includes(wordingOf("address")));
        expect(asked).toEqual([]);
      }
    });

    it("settles the address before it books", () => {
      for (const { thread, job } of withJob) {
        if (job.status !== "booked") continue;
        const question = job.rescheduled
          ? `Is this still for ${job.address}?`
          : wordingOf("address");
        const asked = thread.findIndex(({ text }) => text.endsWith(question));
        const answer = thread[asked + 1];
        expect(asked, job.customer).toBeGreaterThan(0);
        expect(answer?.from).toBe("caller");
        const typed = answer?.text.toLowerCase().replaceAll(",", "") ?? "";
        const street = job.address?.toLowerCase().replaceAll(",", "") ?? "";
        expect(job.rescheduled || typed.includes(street), job.customer).toBe(true);
      }
    });

    it("gives a price whenever a quote went out", () => {
      for (const { thread, job } of withJob) {
        if (job.status !== "quote_sent") continue;
        const texts = from(thread, "ringback").map(({ text }) => text);
        expect(
          texts.some((text) => /\$\d/.test(text)),
          job.customer,
        ).toBe(true);
      }
    });

    it("shows a photo only after asking for one", () => {
      const photos = texted.flatMap(({ thread }) =>
        thread.flatMap((message, index) => (message.photo ? [{ message, index, thread }] : [])),
      );
      expect(photos.length).toBeGreaterThan(3);
      for (const { message, index, thread } of photos) {
        expect(message.from).toBe("caller");
        expect(message.photo).toMatch(/^\p{Lu}/u);
        expect(thread[index - 1]?.text).toContain(wordingOf("photo"));
      }
    });

    it("lights up emergency words in emergencies and nowhere else", () => {
      for (const { call, thread } of texted) {
        const said = from(thread, "caller").flatMap(({ keywords = [] }) => keywords);
        expect(said.length > 0, `${call.id} ${call.note}`).toBe(call.urgency === "emergency");
        for (const message of thread) {
          for (const word of message.keywords ?? []) expect(message.text).toContain(word);
        }
      }
    });

    it("goes quiet, stops or says sorry when there is no job", () => {
      for (const { call, thread } of texted) {
        const heard = from(thread, "caller").length;
        expect(heard > 0, call.id).toBe(call.replied);
        if (call.result === "no_reply") {
          // The greeting and at most one more try.
          expect(heard).toBe(0);
          const [greeting, nudge, ...more] = from(thread, "ringback");
          expect(more).toEqual([]);
          // After that the owner would be told, so the second try has to come first.
          const alarm = addMinutes(greeting?.at ?? "", settings.escalation.noReplyMinutes);
          if (nudge) expect(nudge.at < alarm, call.id).toBe(true);
        }
        if (call.result === "wrong_number") {
          expect(from(thread, "ringback").length).toBeLessThanOrEqual(3);
          expect(thread.at(-1)?.from).toBe("ringback");
        }
        if (call.result === "opted_out") {
          expect(thread.at(-1)).toMatchObject({ from: "system" });
          expect(thread.at(-1)?.text).toMatch(/^Opted out/);
          expect(from(thread, "caller").at(-1)?.text).toMatch(/stop/i);
        }
      }
    });

    it("reads like texts, not like a form", () => {
      for (const { call, thread } of texted) {
        for (const [index, { from: who, text, photo = "" }] of thread.entries()) {
          for (const line of [text, photo]) {
            expect(line, call.id).toBe(line.trim());
            expect(line, call.id).not.toMatch(/[{}]|undefined|null|NaN| {2}/);
            expect(line, call.id).not.toMatch(/[—–·→]|\p{Extended_Pictographic}|lorem|acme/iu);
          }
          if (who !== "ringback") continue;
          expect(text, call.id).toMatch(/^[\p{Lu}\d].*[.?]$/su);
          // One text is one message on a phone plan, or two at most.
          expect(text.length, call.id).toBeLessThanOrEqual(306);
          if (index > 1) {
            expect(text.split(/[.?] (?=\p{Lu})/u).length, text).toBeLessThanOrEqual(2);
          }
        }
        // Being sent the same words twice is how people spot a machine.
        const sent = from(thread, "ringback").map(({ text }) => text);
        expect(new Set(sent).size, call.id).toBe(sent.length);
      }
    });

    it("does not read like a template when five are opened in a row", () => {
      const spoken = texted.filter(({ call }) => call.result === "job");
      // "Got it." may come back. A whole sentence may not.
      const lines = spoken.map((talk) =>
        ownWords(talk, settings).filter((line) => line.length > 20),
      );
      for (const [index, talk] of spoken.entries()) {
        const nextFour = lines.slice(index + 1, index + 5).flat();
        const again = lines[index]?.filter((line) => nextFour.includes(line));
        expect(again, `${talk.call.id} ${talk.call.caller.firstName}`).toEqual([]);
      }
      // Callers have their own words all month long.
      const openers = spoken.map(({ thread }) => from(thread, "caller")[0]?.text);
      expect(new Set(openers).size).toBe(openers.length);
    });
  });

  it("keeps the words of its day when Settings or the board change", () => {
    const day = "2026-12-16";
    const edited: ShopSettings = {
      ...settings,
      hours: settings.hours.map((hours) => ({ ...hours, open: false })) as ShopSettings["hours"],
      greetings: { afterHours: "Closed for good.", onJob: "Closed for good." },
      intakeQuestions: [],
      emergencyKeywords: [],
      escalation: { ...settings.escalation, ownerName: "Somebody else" },
      jobValues: Object.fromEntries(Object.keys(settings.jobValues).map((id) => [id, 1])),
    };
    const seed = buildSeed(shop, day);
    const patch: JobPatch = {
      status: "lost",
      techId: null,
      slot: null,
      note: "",
      valueOverride: 5,
    };
    const { calls } = resolveActivity({
      shop,
      settings: edited,
      ...seed,
      patches: Object.fromEntries(seed.jobs.map((job) => [job.id, patch])),
    });
    const before = new Map(talksOf(shop, day).map(({ call, thread }) => [call.id, thread]));
    for (const call of calls) {
      expect(buildSeedThread(call, shop, day), call.id).toEqual(before.get(call.id));
    }
  });
});

it("hands back a stored conversation untouched", () => {
  const shop = SHOPS[0] as Shop;
  const [talk] = talksOf(shop, "2026-12-16").filter(({ thread }) => thread.length > 0);
  if (!talk) throw new Error("There is no conversation.");
  const stored: ThreadMessage[] = [
    { id: "m1", from: "caller", text: "hi", at: "2026-12-16T19:43:00" },
  ];
  const call = { ...talk.call, thread: stored };
  expect(buildSeedThread(call, shop, "2026-12-16")).toBe(stored);
});

it("has nothing to say for a call it does not know", () => {
  const [northline, summit] = SHOPS as [Shop, Shop];
  const [talk] = talksOf(northline, "2026-12-16").filter(({ thread }) => thread.length > 0);
  if (!talk) throw new Error("There is no conversation.");
  const stranger: Shop = { ...summit, id: "constructor" };
  expect(buildSeedThread(talk.call, stranger, "2026-12-16")).toEqual([]);
});
