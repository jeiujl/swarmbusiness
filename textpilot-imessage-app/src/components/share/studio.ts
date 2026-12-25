import { create } from "zustand";
import { publicText } from "@/lib/share/clean";
import { CantEncode, makeClip } from "@/lib/share/clip";
import type { Format } from "@/lib/share/layout";
import { encodeShared } from "@/lib/share/link";
import { bestOf, lineFor, outcomeOf, presentable } from "@/lib/share/outcome";
import type { PosterTheme } from "@/lib/share/palette";
import { fitOf, pickAcross, pickFrom, trim } from "@/lib/share/pick";
import type { Look } from "@/lib/share/player";
import { inviteUrl, myCode, siteHost, siteOrigin } from "@/lib/share/referral";
import { penFor, posterFor, ready as drawable } from "@/lib/share/render";
import { sceneOf, type Scene } from "@/lib/share/scene";
import { copyImage, copyText, hasSheet, openSheet, saveFile, sheetTakes, type Sent } from "@/lib/share/send";
import { makeStill } from "@/lib/share/still";
import { exchangesIn, inputsFor, sampleStory, storyOf, type Pick, type Story } from "@/lib/share/story";
import { useSim } from "@/lib/sim/store";
import { slug } from "@/lib/sim/text";
import type { Input } from "@/lib/sim/types";
import { getTheme } from "@/lib/theme";

/*
 * What the studio is showing and what can be done with it. The poster, the line
 * and the link are all worked out here from the visitor's own texts, so the
 * components only draw.
 */

/** One errand by its place in the thread, or the best of all of them on one poster. */
export type Focus = number | "highlights";

/** The next best thing to do, one tap away. A story has room for picks that other shapes don't. */
export type Offer = { do: "still" } | { do: "link" } | { do: "story"; hand: Pick };
export type Note = { text: string; problem?: boolean; offer?: Offer };

type Link =
  | {
      ok: true;
      url: string;
      /** Earlier texts it has to carry, because a reply depends on them. */
      extra: string[];
      /** Something in it was private and has been swapped out. */
      hidden: boolean;
    }
  | { ok: false; why: "long" | "model" | "browser" };

type Choices = {
  story: Story;
  /** Nothing of the visitor's own yet, so this is a made-up conversation. */
  sample: boolean;
  /** Errands the visitor started themselves. */
  errands: number[];
  focus: Focus;
  /** Messages ticked by hand. Null while the studio chooses. */
  hand: Pick | null;
  /** Lines the visitor wrote, by errand. */
  lines: Partial<Record<Focus, string>>;
  format: Format;
  theme: PosterTheme;
};

type Shown = {
  pick: Pick;
  scene: Scene;
  look: Look;
  line: string;
  /** What the line would be without the visitor's edits. */
  ownLine: string;
  /** How many hand-picked messages this format had no room for. */
  left: number;
};

type Studio = {
  now: (Choices & Shown) | null;
  /** The visitor has picked, ticked or written something, so new errands don't take over. */
  settled: boolean;
  /** They chose the poster's colours themselves, so it stops following the page's. */
  themed: boolean;
  link: Link | null;
  note: Note | null;
  /** A clip being made: how much of it, from 0 to 1. */
  making: number | null;
  /** The finished clip of what's on show, kept so a second tap is instant. */
  clip: File | null;
};

export const useStudio = create<Studio>()(() => ({ now: null, settled: false, themed: false, link: null, note: null, making: null, clip: null }));

const { getState: get, setState: set } = useStudio;

/** Whether they ticked messages or wrote words of their own. */
export const edited = ({ now }: Studio) => !!now && (now.hand !== null || now.lines[now.focus] !== undefined);

/**
 * Whether a pasted link comes with the picture that's on show. It's made from
 * the link alone, so it knows nothing of what was picked or written by hand, and
 * it has no photos.
 */
export const onTheLink = (s: Studio) =>
  !edited(s) && !(s.link?.ok && s.link.extra.length) && !s.now?.scene.items.some((item) => item.body.kind === "photo");

/* ------------------------------------------------------------ the poster */

let ruler: CanvasRenderingContext2D | undefined;
const pen = () => penFor((ruler ??= document.createElement("canvas").getContext("2d")!));

/** The short address on every poster. */
const address = () => `${siteHost()}/r/${myCode()}`;

function sizer({ story, sample, focus, lines, format }: Choices) {
  const written = lines[focus];
  const ownLine = (pick: Pick) => lineFor(exchangesIn(story, pick), story.turns);
  const make = (pick: Pick) => sceneOf(story, pick, { line: written === undefined ? ownLine(pick) : publicText(written), link: address(), sample });
  const fits = (pick: Pick) => fitOf(posterFor(pen(), make(pick), format));
  return { written, ownLine, make, fits };
}

function compose(choices: Choices): Choices & Shown {
  const { story, focus, errands, hand, format, theme } = choices;
  const { written, ownLine, make, fits } = sizer(choices);
  const pick = hand
    ? trim(story, hand, fits)
    : focus === "highlights"
      ? pickAcross(story, errands.map((i) => story.exchanges[i]), fits)
      : pickFrom(story, story.exchanges[focus], fits);
  const scene = make(pick);
  return { ...choices, pick, scene, look: { scene, format, theme }, line: written ?? ownLine(pick), ownLine: ownLine(pick), left: hand ? hand.size - pick.size : 0 };
}

const roomFor = (left: number, format: Format) =>
  `${format === "square" ? "A square" : "A link preview"} has less room, so ${left === 1 ? "one message is" : `${left} messages are`} left out here.`;

/** Every change goes through here: draw it again, drop the old clip, work out the new link. */
function change(next: Partial<Choices>) {
  const { now } = get();
  if (!now) return;
  stop();
  const shown = compose({ ...now, ...next });
  set({ now: shown, clip: null, note: next.format && shown.left ? { text: roomFor(shown.left, shown.format) } : null });
  void prepareLink();
}

/** A change to what's on it, after which it stays theirs. */
function settle(next: Partial<Choices>) {
  change(next);
  set({ settled: true });
}

export const choose = (focus: Focus) => settle({ focus, hand: null });
export const setFormat = (format: Format) => change({ format });

export function setTheme(theme: PosterTheme) {
  change({ theme });
  set({ themed: true });
}

/** The page changed colours. */
export function matchTheme(theme: PosterTheme) {
  const { now, themed } = get();
  if (now && !themed && now.theme !== theme) change({ theme });
}

function putLine(text: string | undefined) {
  const { now } = get();
  if (now) settle({ lines: { ...now.lines, [now.focus]: text } });
}
export const write = (text: string) => putLine(text);
export const unwrite = () => putLine(undefined);

/** Puts a message on the poster or takes it off. Says so when it can't. */
export function toggle(id: string) {
  const { now } = get();
  if (!now) return;
  const next = new Set(now.pick);
  if (next.delete(id)) {
    if (next.size) settle({ hand: next });
    else set({ note: { text: "Leave at least one message in.", problem: true } });
    return;
  }
  next.add(id);
  const { fits } = sizer(now);
  if (fits(next) !== "over") {
    settle({ hand: next });
    return;
  }
  const roomier = now.format !== "story" && sizer({ ...now, format: "story" }).fits(next) !== "over";
  set({
    note: roomier
      ? { text: "There’s no room for that one here. A story has space for it, or take something else out first.", problem: true, offer: { do: "story", hand: next } }
      : { text: "There’s no room for that one as well. Take something else out first.", problem: true },
  });
}

/* --------------------------------------------------- keeping up with the thread */

const isTheirs = (story: Story) => (i: number) =>
  story.exchanges[i].own.some((at) => {
    const input = story.inputs[at];
    return input.t === "text" && !input.auto;
  });

function refresh() {
  const { ready, busy, touched, world } = useSim.getState();
  const { now, settled, making } = get();
  // Let a reply finish first, and a clip.
  if (!ready || making !== null || (busy && now)) return;
  let story = touched ? storyOf(world.base, world.log) : null;
  const errands = story ? story.exchanges.map((_, i) => i).filter(isTheirs(story)) : [];
  const sample = !story || !errands.some((i) => presentable(story!.exchanges[i], story!.turns));
  if (!story || sample) {
    if (now?.sample) return;
    story = sampleStory(world.base);
    errands.splice(0, errands.length, 0);
  }

  const last = now?.story;
  // The same thread, only longer. After a fresh start nothing they chose applies any more.
  const same = !!now && now.sample === sample && !!last && last.inputs.every((input, i) => JSON.stringify(input) === JSON.stringify(story.inputs[i]));
  if (same && last.inputs.length === story.inputs.length) return;
  const keep = same && settled;
  const best = bestOf(errands.map((i) => story.exchanges[i]), story.turns);
  const choices: Choices = {
    story,
    sample,
    errands,
    focus: keep ? now.focus : best ? story.exchanges.indexOf(best) : errands[0],
    hand: keep ? now.hand : null,
    lines: same ? now.lines : {},
    format: now?.format ?? "story",
    theme: now?.theme ?? getTheme(),
  };
  set({ now: compose(choices), settled: keep, note: null, clip: null });
  void prepareLink();
}

/** Follows the thread for as long as the studio is on the page. */
export function follow(): () => void {
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let gone = false;
  const soon = () => {
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      if (!gone) refresh();
    }, 120);
  };
  void drawable().then(soon);
  const unsubscribe = useSim.subscribe((s, last) => {
    if (s.world.log !== last.world.log || s.busy !== last.busy || s.ready !== last.ready || s.touched !== last.touched) soon();
  });
  const caughtUp = useStudio.subscribe((s, last) => {
    if (s.making === null && last.making !== null) soon();
  });
  return () => {
    gone = true;
    clearTimeout(waiting);
    unsubscribe();
    caughtUp();
    stop();
  };
}

/* --------------------------------------------------------------- the link */

const textsOf = (inputs: Input[]) => inputs.flatMap((i) => (i.t === "text" ? [i.text] : []));

/** Made ahead of time, so copying it is instant and allowed. */
async function prepareLink() {
  const { now } = get();
  if (!now) return;
  const { story, sample, pick, theme } = now;
  set({ link: null });
  const inputs = inputsFor(story, pick);
  const made = await encodeShared({ base: story.base, theme, code: myCode(), inputs });
  if (get().now !== now) return;
  if (!made.ok) {
    set({ link: made });
    return;
  }
  const chosen = exchangesIn(story, pick);
  const own = new Set(chosen.flatMap((e) => e.own));
  const leant = [...new Set(chosen.flatMap((e) => e.needs))].filter((i) => !own.has(i)).map((i) => story.inputs[i]);
  const carried = new Set(textsOf(inputs));
  const typed = sample ? [] : textsOf(useSim.getState().world.log);
  set({
    link: {
      ok: true,
      url: `${siteOrigin()}/s/${made.data}`,
      extra: textsOf(leant),
      hidden: typed.some((text) => publicText(text) !== text && carried.has(publicText(text))),
    },
  });
}

const NO_LINK: Record<"long" | "model" | "browser", string> = {
  long: "That’s too much for one link, so this is your invite link instead. The clip and the image still have all of it.",
  model: "A link can only replay the demo’s own answers, so this is your invite link instead. The clip and the image have the real thing.",
  browser: "This browser can’t pack the conversation into a link, so this is your invite link instead.",
};

/** Set when copying was refused, so the address can be shown for copying by hand. */
export const useByHand = create<{ url: string | null }>()(() => ({ url: null }));

/** On a phone a link goes out through the share sheet, which can also copy it. */
export const sendsLinks = () => hasSheet() && matchMedia("(pointer: coarse)").matches;

async function copyUrl(url: string, done: string) {
  const copied = await copyText(url);
  useByHand.setState({ url: copied ? null : url });
  set({ note: copied ? { text: done } : { text: "This browser won’t let a page copy. Here’s the link to copy by hand.", problem: true } });
}

export async function copyLink() {
  const { link } = get();
  if (!link) return;
  if (link.ok) await copyUrl(link.url, "Link copied. It plays the conversation for whoever opens it.");
  else await copyUrl(inviteUrl(myCode()), `Copied. ${NO_LINK[link.why]}`);
}

export async function sendLink() {
  const { link, now } = get();
  if (!link || !now) return;
  const url = link.ok ? link.url : inviteUrl(myCode());
  const sent = await openSheet({ url, title: now.ownLine });
  if (sent === "sent" || sent === "dismissed") set({ note: link.ok ? null : { text: NO_LINK[link.why] } });
  else await copyLink();
}

/** The visitor's own invite, by whichever way out suits the device. True once it's on its way, null if they changed their mind. */
export async function sendInvite(): Promise<boolean | null> {
  const url = inviteUrl(myCode());
  if (sendsLinks()) {
    const sent = await openSheet({ url, title: "TextPilot" });
    if (sent === "sent") return true;
    if (sent === "dismissed") return null;
  }
  return copyText(url);
}

/* ----------------------------------------------------- pictures and clips */

export const canShareClip = () => sheetTakes("video/mp4", "mp4");
export const canShareImage = () => sheetTakes("image/png", "png");

/** "textpilot-dinner-for-four-booked-story.png" */
function nameFor({ story, pick, format }: Choices & Shown, ext: string): string {
  const [first, ...others] = exchangesIn(story, pick);
  const what = others.length || !first ? "highlights" : slug(outcomeOf(first, story.turns).text);
  return ["textpilot", what, format === "link" ? "wide" : format].filter(Boolean).join("-") + `.${ext}`;
}

/** What to say after the share sheet has been and gone. */
function after(sent: Sent, file: File): Note | null {
  if (sent === "sent") return { text: "Shared." };
  if (sent === "dismissed") return null;
  if (sent === "needs-tap") return { text: "Ready. Tap once more to share it." };
  saveFile(file);
  return { text: `The share sheet wouldn’t open, so it’s saved as ${file.name}.` };
}

export async function still() {
  const { now } = get();
  if (!now) return;
  try {
    const file = new File([await makeStill(now.look)], nameFor(now, "png"), { type: "image/png" });
    if (canShareImage()) set({ note: after(await openSheet({ files: [file] }), file) });
    else {
      saveFile(file);
      set({ note: { text: `Saved as ${file.name}.` } });
    }
  } catch {
    set({ note: { text: "The image didn’t come out. Try again, or copy the link instead.", problem: true, offer: { do: "link" } } });
  }
}

export async function copyStill() {
  const { now } = get();
  if (!now) return;
  const copied = await copyImage(makeStill(now.look));
  set({ note: copied ? { text: "Image copied. Paste it anywhere." } : { text: "This browser won’t copy images. Save it instead.", problem: true, offer: { do: "still" } } });
}

let running: AbortController | null = null;

/** Stops a clip that's being made. */
export function stop() {
  if (!running) return;
  running.abort();
  running = null;
  set({ making: null });
}

const megabytes = (file: File) => `${Math.max(0.1, file.size / 1_048_576).toFixed(1)} MB`;

async function deliver(file: File) {
  if (canShareClip() && file.type === "video/mp4") {
    set({ note: after(await openSheet({ files: [file] }), file) });
    return;
  }
  saveFile(file);
  const webm = file.type === "video/webm" ? " It’s a WebM, because this browser can’t make MP4. If an app won’t take it, save the image." : "";
  set({ note: { text: `Saved as ${file.name}, ${megabytes(file)}.${webm}`, ...(webm ? { offer: { do: "still" } as const } : null) } });
}

export async function clip() {
  const { now, clip: made } = get();
  if (!now || running) return;
  if (made) return deliver(made);
  const job = new AbortController();
  running = job;
  set({ making: 0, note: null });
  try {
    const { blob, ext } = await makeClip(now.look, {
      signal: job.signal,
      onProgress: (share) => {
        // Whole percents are as fine as anyone can see.
        if (running === job && Math.floor(share * 100) !== Math.floor((get().making ?? 0) * 100)) set({ making: share });
      },
    });
    const file = new File([blob], nameFor(now, ext), { type: `video/${ext}` });
    running = null;
    set({ making: null, clip: file });
    await deliver(file);
  } catch (error) {
    if (running !== job) return;
    running = null;
    set({
      making: null,
      note:
        error instanceof CantEncode
          ? { text: "This browser can’t make video. The image says it all too.", problem: true, offer: { do: "still" } }
          : { text: "The clip didn’t come out. Try again, or save the image.", problem: true, offer: { do: "still" } },
    });
  }
}

/** Acts on the suggestion under a message. */
export function take(offer: Offer) {
  if (offer.do === "still") void still();
  else if (offer.do === "link") void copyLink();
  else settle({ format: "story", hand: offer.hand });
}
