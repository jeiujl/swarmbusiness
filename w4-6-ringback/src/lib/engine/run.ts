import { getIssue } from "@/data/issues";
import { money } from "../format";
import { isAfterHours, nextOpening } from "../hours";
import { matchKeywords } from "../keywords";
import { URGENCY_LABEL } from "../labels";
import { addMinutes, at, formatSlot, formatTime } from "../time";
import type {
  CallResult,
  DayKey,
  EscalationTrigger,
  IntakeAnswer,
  IntakeQuestion,
  Job,
  JobStatus,
  LocalIso,
  Scenario,
  ScriptStep,
  Shop,
  ShopSettings,
  SimRun,
  Urgency,
  WorkOrder,
} from "../types";
import { BEAT_MS, RING_MS, SILENCE_MS, writingSec } from "./pacing";
import { offerSlots, type SlotOffer } from "./slots";
import { Timeline } from "./timeline";
import { fillTokens, firstNameOf, priceRange, spokenChoice, thumbedPair, valueOf } from "./tokens";
import {
  closeSentence,
  firstText,
  mentions,
  oneSentence,
  quoted,
  servesArea,
  shopTokens,
  unique,
} from "./wording";

export interface RunInput {
  scenario: Scenario;
  shop: Shop;
  settings: ShopSettings;
  demoDay: DayKey;
  /** What is on the board. It may include this scenario's own earlier result, which is ignored. */
  jobs: readonly Job[];
}

type Step<Name extends ScriptStep["do"]> = Extract<ScriptStep, { do: Name }>;
type JobUrgency = Exclude<Urgency, "none">;

/** The one question every shop asks. Settings cannot switch it off. */
const ADDRESS_QUESTION = "address";
const FIRST_JOB_NUMBER = 1001;
/** How long a caller takes to answer when the script does not say. */
const CALLER_PAUSE_SEC = 20;

/** How a call ends without a job: the line on the sheet, and the same thing said aloud. */
const CLOSING: Record<
  Exclude<Step<"close">["result"], "lost">,
  { closing: string; summary: string }
> = {
  wrong_number: {
    closing: "Wrong number. No job created.",
    summary: "Wrong number, so no job was created.",
  },
  no_reply: {
    closing: "No reply. No job created.",
    summary: "No reply, so no job was created.",
  },
  opted_out: {
    closing: "Opted out. No more texts to this number.",
    summary: "Opted out, so this number gets no more texts.",
  },
};

/**
 * Plays a scenario against a shop's Settings and writes down everything that happens. Pure: the same
 * input always gives the same run, so playback, skipping, tests and screenshots agree.
 */
export function buildRun(input: RunInput): SimRun {
  return new Conversation(input).play();
}

/**
 * The next free number on the shop's job pad: NL-4131 after NL-4130. Tickets opened by hand come off a
 * pad of their own, so they never take the number that RingBack is about to give a customer.
 */
export function nextJobId(
  shop: Shop,
  jobs: readonly (Pick<Job, "id"> & Partial<Pick<Job, "source">>)[],
): string {
  const prefix = `${shop.code}-`;
  const numbers = jobs
    .filter((job) => job.id.startsWith(prefix) && job.source !== "by_hand")
    .map((job) => Number(job.id.slice(prefix.length)))
    .filter(Number.isInteger);
  return `${prefix}${Math.max(FIRST_JOB_NUMBER - 1, ...numbers) + 1}`;
}

class Conversation {
  /** One id per scenario, so running it again replaces the earlier result. */
  private readonly callId: string;
  private readonly jobId: string;
  /** The board without this scenario's own earlier run. */
  private readonly otherJobs: Job[];
  private readonly missedAt: LocalIso;
  private readonly value: number | null;
  private readonly timeline: Timeline;
  /** The step in which the caller says what is wrong: their last text before `classify`. */
  private readonly problemAt: number;

  private stepIndex = 0;
  private replied = false;
  /** Emergency keywords so far, as typed. */
  private readonly keywords: string[] = [];
  /** False once the times on offer depend on the urgency, and for callers who are never classified. */
  private listening: boolean;
  private urgency: JobUrgency | null = null;
  private readonly alerts = new Set<EscalationTrigger>();
  private readonly asked = new Set<string>();
  private details: WorkOrder["details"] = [];
  private address: string | null = null;
  /** "Got it." waiting for RingBack's next line. */
  private leadIn = "";
  private offers: readonly [SlotOffer, SlotOffer] | null = null;
  private picked: SlotOffer | null = null;
  private job: Job | null = null;
  /** Set once the call is settled. The script is over then, whatever is left of it. */
  private ending: { result: CallResult; note: string } | null = null;

  constructor(private readonly input: RunInput) {
    const { scenario, shop, settings, demoDay, jobs } = input;
    this.callId = `${shop.code}-SIM-${scenario.id}`;
    this.otherJobs = jobs.filter((job) => job.callId !== this.callId);
    this.jobId =
      jobs.find((job) => job.callId === this.callId && job.source !== "by_hand")?.id ??
      nextJobId(shop, this.otherJobs);
    this.missedAt = at(demoDay, scenario.missedAt);
    this.value = scenario.issueId ? valueOf(scenario.issueId, settings) : null;
    this.timeline = new Timeline(this.callId, this.missedAt, scenario.ringSec);

    const classifyAt = scenario.steps.findIndex((step) => step.do === "classify");
    this.listening = classifyAt >= 0;
    this.problemAt = scenario.steps.findLastIndex(
      (step, index) => step.do === "caller" && (classifyAt < 0 || index < classifyAt),
    );
  }

  play(): SimRun {
    const { scenario, shop, settings } = this.input;
    this.ringOut();
    this.greet();
    for (const [index, step] of scenario.steps.entries()) {
      this.stepIndex = index;
      this.perform(step);
      if (this.ending) break;
    }
    // A script that stops in the middle leaves somebody waiting, so a person has to call.
    if (!this.ending) this.createJob("needs_callback", scenario.jobNote);
    this.timeline.fit();

    const { events, thread } = this.timeline;
    const { result, note } = this.ending ?? { result: "job" as const, note: scenario.jobNote };
    return {
      id: this.callId,
      scenarioId: scenario.id,
      shopId: shop.id,
      missedAt: this.missedAt,
      afterHours: isAfterHours(this.missedAt, settings),
      textBackSec: scenario.textBackSec,
      opensAt: nextOpening(this.missedAt, settings),
      events,
      totalMs: events.at(-1)?.playAtMs ?? 0,
      call: {
        id: this.callId,
        shopId: shop.id,
        at: this.missedAt,
        disposition: "missed",
        caller: {
          firstName: scenario.caller.firstName.trim() || null,
          maskedNumber: scenario.caller.maskedNumber,
          area: scenario.caller.area.trim() || null,
        },
        issueId: scenario.issueId,
        urgency: this.job?.urgency ?? this.urgency ?? "none",
        durationSec: scenario.ringSec,
        textBackSec: scenario.textBackSec,
        replied: this.replied,
        result,
        jobId: this.job?.id ?? null,
        note,
        source: "simulated",
        scenarioId: scenario.id,
        thread,
      },
      job: this.job,
    };
  }

  private perform(step: ScriptStep): void {
    switch (step.do) {
      case "greet":
        return; // Every run opens with it, whether or not the script says so.
      case "caller":
        return this.hear(step.text, step.afterSec, { photo: step.photo });
      case "say":
        if (this.isCheckIn()) this.waitOutSilence(0.5);
        return this.say(step.text);
      case "intake":
        return this.intake(step);
      case "classify":
        return this.classify(step);
      case "check_area":
        return this.checkArea(step);
      case "escalate":
        return this.escalate(step);
      case "offer_slots":
        return this.offerSlots(step);
      case "book":
        return this.book(step);
      case "quote":
        this.say(step.text);
        return this.createJob("quote_sent", this.input.scenario.jobNote);
      case "callback":
        return this.callback(step);
      case "close":
        return this.close(step);
    }
  }

  /* ---------------------------------------------------------------- */
  /* The call                                                          */
  /* ---------------------------------------------------------------- */

  private ringOut(): void {
    const { shop, scenario } = this.input;
    this.timeline.add("ring", {
      fills: { maskedNumber: scenario.caller.maskedNumber },
      summary: `The phone is ringing at ${shop.shortName}.`,
    });
    this.timeline.wait(scenario.ringSec, RING_MS);
    const time = formatTime(this.missedAt);
    this.timeline.add("missed", {
      lights: "missed",
      message: this.timeline.message("system", `Call at ${time}, no answer`),
      summary: `Nobody picked up at ${time}.`,
    });
  }

  private greet(): void {
    const { scenario, shop, settings } = this.input;
    const { afterHours, onJob } = settings.greetings;
    const greeting = isAfterHours(this.missedAt, settings) ? afterHours : onJob;
    const text = firstText(greeting, shop, settings, this.missedAt);
    // The one wait that plays in real time.
    this.timeline.wait(scenario.textBackSec, scenario.textBackSec * 1000);
    const waited = `${scenario.textBackSec} second${scenario.textBackSec === 1 ? "" : "s"}`;
    this.timeline.text("ringback", text, {
      lights: "texted",
      summary: `RingBack texted back after ${waited}: “${text}”`,
    });
  }

  /* ---------------------------------------------------------------- */
  /* Talking                                                           */
  /* ---------------------------------------------------------------- */

  private say(
    template: string,
    { lights, fills = {} }: { lights?: "qualified"; fills?: Partial<WorkOrder> } = {},
  ): void {
    const text = [this.leadIn, this.fill(template)].filter(Boolean).join(" ");
    this.leadIn = "";
    this.timeline.waitForText(text, writingSec(text));
    this.timeline.text("ringback", text, {
      lights,
      fills: { ...this.spotAddress(text), ...fills },
      summary: `RingBack texted: “${text}”`,
    });
  }

  private hear(
    template: string,
    afterSec: number,
    { photo, fills = {} }: { photo?: string; fills?: Partial<WorkOrder> } = {},
  ): void {
    const text = this.fill(template);
    const spotted = this.listening
      ? matchKeywords(text, this.input.settings.emergencyKeywords).filter((hit) => !hit.negated)
      : [];
    const keywords = unique(spotted.map((hit) => hit.text));
    this.keywords.push(...keywords);

    const reveals: Partial<WorkOrder> = {
      ...(this.replied ? {} : { caller: this.callerName }),
      ...(this.stepIndex === this.problemAt ? this.problem : {}),
      ...this.spotAddress(text),
      ...fills,
    };
    this.replied = true;

    this.timeline.waitForText(text, afterSec);
    this.timeline.text("caller", text, {
      lights: "replied",
      keywords,
      photo,
      fills: reveals,
      summary: photo
        ? `${this.callerName} sent a photo (${photo}) and texted: “${text}”`
        : `${this.callerName} texted: “${text}”`,
    });

    // RingBack keeps listening. "Oh, and there’s sewage" three texts in still makes it an emergency.
    if (keywords.length > 0 && this.urgency !== null && this.urgency !== "emergency") {
      this.grade("emergency", "");
      this.alertOwner();
    }
  }

  /** An address is on file once somebody has typed it, RingBack included. */
  private spotAddress(text: string): Partial<WorkOrder> {
    const { address, area } = this.input.scenario.caller;
    if (this.address !== null || !mentions(text, address)) return {};
    this.address = address;
    return { address, area };
  }

  private intake({ answers }: Step<"intake">): void {
    const { caller } = this.input.scenario;
    for (const question of this.input.settings.intakeQuestions) {
      const required = question.id === ADDRESS_QUESTION;
      const text = question.text.trim() || (required ? "What’s the address?" : "");
      // A built-in question without an answer does not apply to this caller.
      const answer = question.custom ? demoAnswer(question) : answers[question.id];
      if (!answer || !text || this.asked.has(question.id)) continue;
      if (!question.enabled && !required) continue;
      this.asked.add(question.id);

      this.say(text);
      let fills: Partial<WorkOrder>;
      if (required) {
        this.address = caller.address;
        fills = { address: caller.address, area: caller.area };
      } else {
        const label = question.label.trim() || text;
        this.details = [
          ...this.details,
          { id: question.id, label, value: this.fill(answer.record) },
        ];
        fills = { details: this.details };
      }
      this.hear(answer.reply, answer.afterSec, { photo: answer.photo, fills });
      this.leadIn = this.fill(answer.ack ?? "").trim();
    }
  }

  /* ---------------------------------------------------------------- */
  /* Judging                                                           */
  /* ---------------------------------------------------------------- */

  private classify({ fallback, because }: Step<"classify">): void {
    this.grade(this.keywords.length > 0 ? "emergency" : fallback, this.fill(because));
    // When the next step has news for the owner too, it goes out as one alert.
    const next = this.input.scenario.steps[this.stepIndex + 1];
    const more = next?.do === "escalate" && next.trigger !== "no_reply";
    if (!more || !this.shouldAlert(next.trigger)) this.alertOwner();
  }

  private grade(urgency: JobUrgency, because: string): void {
    const matchedKeywords = unique(this.keywords);
    const heard = matchedKeywords.length > 0;
    const reason = heard ? `${this.callerName} said ${quoted(matchedKeywords)}` : because;
    this.urgency = urgency;
    this.timeline.wait(1, BEAT_MS);
    this.timeline.add("classified", {
      fills: {
        ...this.problem,
        urgency,
        urgencyReason: reason,
        matchedKeywords,
        value: this.value,
      },
      summary: heard
        ? `Flagged as an emergency because ${reason}.`
        : oneSentence(`Marked ${URGENCY_LABEL[urgency].toLowerCase()}`, [reason], this.names),
    });
  }

  /** A rule that is off never fires, and none fires twice. */
  private shouldAlert(trigger: EscalationTrigger): boolean {
    const { rules, highValueThreshold } = this.input.settings.escalation;
    if (!rules[trigger] || this.alerts.has(trigger)) return false;
    if (trigger === "emergency") return this.urgency === "emergency";
    if (trigger === "high_value") return this.value !== null && this.value >= highValueThreshold;
    return true;
  }

  /**
   * Passes on whatever the owner asked to hear about and has not heard yet: an emergency or a big job
   * once the call is classified, plus the news from an `escalate` step.
   */
  private alertOwner(step?: Step<"escalate">): void {
    const graded = this.urgency !== null;
    const news: [EscalationTrigger, string][] = [];
    if (graded && this.shouldAlert("emergency")) news.push(["emergency", "Emergency call."]);
    if (step && this.shouldAlert(step.trigger)) {
      news.push([step.trigger, closeSentence(this.fill(step.summary))]);
    }
    if (graded && this.shouldAlert("high_value")) {
      news.push(["high_value", `Job worth ${money(this.value ?? 0)}.`]);
    }
    if (news.length === 0) return;

    for (const [trigger] of news) this.alerts.add(trigger);
    const owner = this.input.settings.escalation.ownerName.trim() || "Owner";
    this.timeline.wait(2, BEAT_MS);
    const time = formatTime(this.timeline.now);
    const reasons = news.map(([, reason]) => reason);
    this.timeline.add("owner_alerted", {
      fills: { ownerAlert: `${owner} alerted at ${time}. ${reasons.join(" ")}` },
      summary: oneSentence(`${owner} was alerted at ${time}`, reasons, this.names),
    });
  }

  private escalate(step: Step<"escalate">): void {
    // The minutes pass whether or not anybody is told about them.
    if (step.trigger === "no_reply") this.waitOutSilence();
    if (this.shouldAlert(step.trigger)) this.alertOwner(step);
  }

  /** A second text to somebody who has stopped answering, as opposed to one thought in two texts. */
  private isCheckIn(): boolean {
    if (!this.timeline.awaitingReply) return false;
    const next = this.input.scenario.steps
      .slice(this.stepIndex + 1)
      .find((step) => step.do !== "say");
    return (
      (next?.do === "escalate" && next.trigger === "no_reply") ||
      (next?.do === "close" && next.result === "no_reply")
    );
  }

  /** Lets the silence from Settings run out, or part of it. */
  private waitOutSilence(share = 1): void {
    const limit = this.input.settings.escalation.noReplyMinutes * 60;
    const left = limit - this.timeline.unansweredSec;
    if (left > 0) this.timeline.wait(Math.round(left * share), SILENCE_MS);
  }

  private checkArea({ declineText, callerReply }: Step<"check_area">): void {
    const { area } = this.input.scenario.caller;
    const inArea = servesArea(this.input.settings.serviceAreas, area);
    this.timeline.wait(1, BEAT_MS);
    this.timeline.add("area_checked", {
      fills: { area, inArea },
      summary: `${area} is ${inArea ? "in" : "outside"} the service area.`,
    });
    if (inArea) return;

    this.listening = false;
    this.say(declineText);
    if (callerReply.trim()) this.hear(callerReply, CALLER_PAUSE_SEC);
    this.createJob("lost", `Outside the service area (${area}). Declined by text.`);
  }

  /* ---------------------------------------------------------------- */
  /* Settling                                                          */
  /* ---------------------------------------------------------------- */

  private offerSlots({ text, pick, reply, afterSec }: Step<"offer_slots">): void {
    const offers = this.findSlots();
    const [a, b] = offers;
    const choice = spokenChoice(a.slot.start, b.slot.start, this.missedAt);
    this.offers = offers;
    this.listening = false;
    this.say(text.replace(/\{slotA\} or \{slotB\}/, choice));
    this.timeline.wait(0, BEAT_MS / 2);
    this.timeline.add("slots_offered", {
      lights: "qualified",
      fills: { slotsOffered: [a.slot, b.slot] },
      summary: `Offered ${choice}.`,
    });
    this.hear(reply, afterSec, { fills: this.pick(offers[pick]) });
  }

  private findSlots(): [SlotOffer, SlotOffer] {
    const { shop, settings } = this.input;
    return offerSlots({
      shop,
      settings,
      jobs: this.otherJobs,
      urgency: this.jobUrgency,
      issueId: this.input.scenario.issueId,
      calledAt: this.missedAt,
    });
  }

  private pick(offer: SlotOffer): Partial<WorkOrder> {
    this.picked = offer;
    return { slotPicked: offer.slot, techName: offer.tech?.name ?? null };
  }

  private book({ text, rescheduled = false }: Step<"book">): void {
    const fills = this.picked ? {} : this.pick(this.findSlots()[0]);
    this.say(text, { lights: "qualified", fills });
    this.createJob("booked", this.input.scenario.jobNote, rescheduled);
  }

  private callback({ text, withinMin }: Step<"callback">): void {
    this.say(text);
    const due = formatTime(addMinutes(this.timeline.now, withinMin));
    const note = `${closeSentence(this.input.scenario.jobNote)} Call by ${due}.`;
    this.createJob("needs_callback", note);
  }

  private close({ result, text = "", note }: Step<"close">): void {
    if (result === "no_reply") this.waitOutSilence();
    if (text.trim()) this.say(text);
    if (result === "lost") return this.createJob("lost", note);

    const { closing, summary } = CLOSING[result];
    this.ending = { result, note };
    this.timeline.wait(1, BEAT_MS);
    this.timeline.add("closed", { fills: { ...this.noAlert, closing }, summary });
  }

  /** Puts a ticket on the board. Lost jobs get one too: the owner should see what got away. */
  private createJob(status: JobStatus, note: string, rescheduled = false): void {
    const { scenario, shop } = this.input;
    const booked = status === "booked" ? this.picked : null;
    this.timeline.wait(1, BEAT_MS);
    const job: Job = {
      id: this.jobId,
      shopId: shop.id,
      callId: this.callId,
      createdAt: this.timeline.now,
      status,
      issueId: scenario.issueId ?? "service_call",
      urgency: this.jobUrgency,
      customer: this.callerName,
      area: scenario.caller.area,
      // Nobody can be sent to a visit without one, even when it never came up in the texts.
      address: this.address ?? (booked ? scenario.caller.address : null),
      slot: booked?.slot ?? null,
      techId: booked?.tech?.id ?? null,
      note,
      rescheduled,
      ownerAlerted: this.alerts.size > 0,
      valueOverride: null,
      source: "simulated",
    };
    this.job = job;
    this.ending = { result: "job", note };
    this.timeline.add("job_created", {
      lights: booked ? "resolved" : "qualified",
      fills: { ...this.noAlert, jobId: job.id, status },
      summary: this.describe(job, booked),
    });
  }

  private describe({ id, status, rescheduled }: Job, booked: SlotOffer | null): string {
    switch (status) {
      case "booked": {
        const verb = rescheduled ? "has moved to" : "is booked for";
        const when = booked ? formatSlot(booked.slot, this.missedAt) : "a later date";
        const who = booked?.tech ? `with ${booked.tech.name}` : "and still needs a tech";
        return closeSentence(`Job ${id} ${verb} ${when} ${who}`);
      }
      case "quote_sent":
        return `Job ${id} is on the board, waiting for an answer to the price.`;
      case "needs_callback":
        return `Job ${id} is on the board and needs a callback.`;
      case "lost":
        return `Job ${id} is on the board as lost.`;
    }
  }

  /* ---------------------------------------------------------------- */
  /* What is known                                                     */
  /* ---------------------------------------------------------------- */

  private get callerName(): string {
    return this.input.scenario.caller.firstName.trim() || "The caller";
  }

  /** What keeps its capital in the middle of a sentence. */
  private get names(): string[] {
    const { scenario, shop, settings } = this.input;
    const { firstName, area } = scenario.caller;
    return [firstName, area, settings.escalation.ownerName, shop.shortName, shop.city];
  }

  /** Slots need an urgency even when a script never classifies. */
  private get jobUrgency(): JobUrgency {
    return this.urgency ?? getIssue(this.input.scenario.issueId ?? "")?.defaultUrgency ?? "routine";
  }

  private get problem(): Partial<WorkOrder> {
    const issue = getIssue(this.input.scenario.issueId ?? "");
    return issue ? { problem: issue.label } : {};
  }

  /** Writes "nobody was alerted" on the sheet, which is different from a line still blank. */
  private get noAlert(): Partial<WorkOrder> {
    return this.alerts.size === 0 ? { ownerAlert: null } : {};
  }

  private fill(template: string): string {
    const { scenario, shop, settings } = this.input;
    const { value, offers, picked } = this;
    const range = value === null ? null : priceRange(value);
    const [a, b] = offers ?? [];
    const [timeA, timeB] = a && b ? thumbedPair(a.slot.start, b.slot.start, this.missedAt) : [];
    const spoken = (offer?: SlotOffer | null) =>
      offer ? formatSlot(offer.slot, this.missedAt) : null;
    // While two times are on the table there is only a name to give if one tech can do both.
    const tech = picked ? picked.tech : a?.tech === b?.tech ? a?.tech : null;
    return fillTokens(template, {
      ...shopTokens(shop, settings, this.missedAt),
      name: scenario.caller.firstName.trim() || "there",
      job: this.jobId,
      tech: tech ? firstNameOf(tech) : "a tech",
      value: value === null ? null : money(value),
      low: range && money(range.low),
      high: range && money(range.high),
      slot: spoken(picked),
      slotA: spoken(a),
      slotB: spoken(b),
      timeA,
      timeB,
    });
  }
}

/** A custom question is answered the way the owner wrote it in Settings. */
function demoAnswer({ demoReply }: IntakeQuestion): IntakeAnswer {
  const reply = demoReply.trim();
  return reply
    ? { reply, record: reply.charAt(0).toUpperCase() + reply.slice(1), afterSec: 14 }
    : { reply: "not sure, can you check when you get here?", record: "Not sure", afterSec: 14 };
}
