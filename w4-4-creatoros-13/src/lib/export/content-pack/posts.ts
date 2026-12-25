import { SERIES_FORMATS } from "@/lib/engine/rubrics";
import { spokenText } from "@/lib/engine/skills/reel-scriptwriter";
import { clock, countWords, plural } from "@/lib/engine/text";
import type { CarouselPlan, HumanizeReport, ReelScript, SeriesReport, SlideRole } from "@/lib/engine/types";
import { bullets, copyable, inline, quote, table } from "./escape";
import { emptySection, isShown, isStillTrue, stateOf, type Desk, type Section } from "./review";

/** What to make next: the script, the series, the rough draft put right, the carousel. */

function notesOf(notes: readonly string[], desk: Desk): string[] {
  const open = notes.filter((note) => isStillTrue(note, desk));
  return open.length > 0 ? ["**Worth a look**", bullets(open.map(inline))] : [];
}

export function reelSection(script: ReelScript, desk: Desk): Section {
  if (countWords(desk.workspace.brief.topic) === 0) return emptySection("Reel script", "The brief has no topic yet, so there's no script.");
  const beats = script.beats.map((beat) => ({ beat, draft: desk.review(beat.id, beat.spoken) }));
  const draft = desk.review(script.id, spokenText({ ...script, beats: beats.map(({ beat, draft: said }) => ({ ...beat, spoken: said.text })) }));
  if (!isShown(draft)) return { ...emptySection("Reel script", "Archived, so it's left out."), statuses: [draft.status] };
  const rows = beats.map(({ beat, draft: said }) => [`${clock(beat.start)} to ${clock(beat.end)}`, beat.label, inline(said.text), inline(desk.fill(beat.onScreen)), inline(desk.fill(beat.shot))]);
  const caption = desk.fill([script.caption, script.hashtags.join(" ")].filter(Boolean).join("\n\n"));
  const body = [
    `**${inline(desk.fill(script.title))}**: about ${Math.round(script.seconds)} seconds out loud, aimed at ${script.targetSeconds}. ${stateOf(draft)}`,
    table(["Time", "Beat", "Say", "On screen", "Shot"], rows, "No beats."),
    draft.isEdited ? "**To read out loud, with your edits**" : "**To read out loud**",
    copyable(draft.text),
    "**Caption**",
    copyable(caption),
    ...notesOf(script.notes, desk),
  ];
  return { title: "Reel script", body: body.join("\n\n"), drafted: [draft.text, caption, ...rows.flat()], statuses: [draft.status] };
}

const formatName = (id: string) => SERIES_FORMATS.find((format) => format.id === id)?.label ?? id;

export function seriesSection({ niche, ideas }: SeriesReport, desk: Desk): Section {
  const all = ideas.map((idea) => ({ idea, draft: desk.review(idea.id, idea.hook) }));
  const shown = all.filter(({ draft }) => isShown(draft));
  if (shown.length === 0) return emptySection("Series ideas", ideas.length === 0 ? "No series yet. They come from what your transcripts repeat." : "Every series idea is archived.");
  const parts = shown.map(({ idea, draft }) =>
    [
      `### ${inline(idea.name)}`,
      inline(desk.fill(idea.premise)),
      bullets([
        `Kind: ${inline(formatName(idea.format))}. ${inline(idea.cadence)}, ${idea.effort.toLowerCase()} effort, fit ${idea.fit} out of 100.`,
        `Why it's yours: ${inline(idea.rationale)}`,
        `First line: ${inline(draft.text)}`,
        `Every episode: ${idea.recipe.map((step) => inline(desk.fill(step))).join("; ")}`,
        `Episodes: ${idea.episodes.map((title) => inline(desk.fill(title))).join("; ")}`,
      ]),
    ].join("\n\n"),
  );
  const intro = niche ? `Built around ${inline(niche)}. Drafts to choose from, not a promise to anyone.` : "Drafts to choose from, not a promise to anyone.";
  return { title: "Series ideas", body: [intro, ...parts].join("\n\n"), drafted: shown.map(({ draft }) => draft.text), statuses: [] };
}

export function humanizeSection(report: HumanizeReport, desk: Desk): Section {
  if (countWords(report.before.text) === 0) return emptySection("De-AI pass", "No rough draft pasted yet.");
  const draft = desk.review(report.id, report.after.text);
  if (!isShown(draft)) return { ...emptySection("De-AI pass", "Archived, so it's left out."), statuses: [draft.status] };
  const { before, after } = report.naturalness;
  const body = [
    `${inline(report.summary)} It reads as ${before} out of 100 natural before and ${after} after, which is an estimate from the tells it can find.`,
    "**Before**",
    quote(report.before.text),
    "**After**",
    stateOf(draft),
    copyable(draft.text),
    ...(report.needsYou.length > 0 ? ["**Only you can fix**", bullets(report.needsYou.map((line) => inline(line)))] : []),
  ];
  return { title: "De-AI pass", body: body.join("\n\n"), drafted: [draft.text], statuses: [draft.status] };
}

const ROLES: Record<SlideRole, string> = { hook: "Hook", value: "Value", proof: "Proof", recap: "Recap", cta: "Call to action" };

/** A checklist slide has one thing on each line, and a table cell has only one line. */
const onOneLine = (text: string) => inline(text.trim().replace(/\s*\n+\s*/g, " / "));

export function carouselSection(plan: CarouselPlan, desk: Desk): Section {
  if (countWords(desk.workspace.brief.topic) === 0) return emptySection("Carousel", "The brief has no topic yet, so there are no slides.");
  const draft = desk.review(plan.id, plan.caption);
  if (!isShown(draft)) return { ...emptySection("Carousel", "Archived, so it's left out."), statuses: [draft.status] };
  const slides = plan.slides.map((slide) => ({ slide, words: desk.review(slide.id, [slide.headline, slide.body].filter(Boolean).join("\n")) }));
  const rows = slides.map(({ slide, words }) => {
    const [headline = "", ...body] = words.text.trim().split("\n");
    return [String(slide.number), ROLES[slide.role], inline(headline), onOneLine(body.join("\n")), inline(desk.fill(slide.visual)), inline(desk.fill(slide.swipeReason))];
  });
  const body = [
    `**${inline(desk.fill(plan.title))}**: ${plural(plan.slides.length, "slide")}. ${stateOf(draft)}`,
    table(["#", "Slide", "Headline", "Body", "Picture", "Why they swipe"], rows, "No slides."),
    "**Caption**",
    copyable(draft.text),
    ...notesOf(plan.notes, desk),
  ];
  return { title: "Carousel", body: body.join("\n\n"), drafted: [draft.text, ...slides.map(({ words }) => words.text)], statuses: [draft.status] };
}
