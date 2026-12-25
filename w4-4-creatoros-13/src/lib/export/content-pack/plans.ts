import { CALENDAR_FORMATS, CALENDAR_GOALS, CTA_GOALS, HOOK_FORMULAS, POST_FORMATS } from "@/lib/engine/rubrics";
import { sayShort } from "@/lib/engine/skills/calendar/dates";
import { countWords, percent, plural } from "@/lib/engine/text";
import type { CalendarFormat, CalendarGoal, CalendarPlan, CtaReport, RetentionReport, TeardownReport } from "@/lib/engine/types";
import { skillMeta } from "@/lib/skills/catalog";
import { bullets, copyable, inline, quote, table } from "./escape";
import { emptySection, isShown, stateOf, type Desk, type Section } from "./review";

/** What others do, where a script loses people, how it ends, and what goes on which day. */

const labelIn = (list: readonly { id: string; label: string }[], id: string) => list.find((item) => item.id === id)?.label ?? id;

export function teardownSection({ posts, patterns, gaps, doNotCopy }: TeardownReport): Section {
  if (posts.length === 0) return emptySection("Teardown", "No posts from others pasted yet.");
  const rows = posts.map((post) => [
    inline(post.account) || "Unnamed",
    inline(post.hook),
    inline(labelIn(HOOK_FORMULAS, post.formula)),
    inline(labelIn(POST_FORMATS, post.format)),
    String(post.hookScore.total),
    post.cta ? inline(post.cta) : "None",
  ]);
  const part = (heading: string, items: readonly string[]) => (items.length > 0 ? [`**${heading}**`, bullets(items)] : []);
  const body = [
    `${plural(posts.length, "post")} you pasted in yourself. Learn the shape and leave the words alone.`,
    table(["Account", "First line", "Move", "Kind of post", "Hook score", "Asks for"], rows, ""),
    ...part("What they have in common", patterns.map((item) => `${inline(item.label)}: ${item.count} of ${item.of}. ${inline(item.example)}`)),
    ...part("What nobody is doing", gaps.map((gap) => `${inline(gap.title)}: ${inline(gap.evidence)} ${inline(gap.idea)}`)),
    ...part("Leave alone", doNotCopy.map((line) => inline(line))),
  ];
  return { title: "Teardown", body: body.join("\n\n"), drafted: [], statuses: [] };
}

export function retentionSection(report: RetentionReport, desk: Desk): Section {
  if (countWords(report.before.text) === 0) return emptySection("Retention edit", "No script pasted yet.");
  const draft = desk.review(report.id, report.after.text);
  if (!isShown(draft)) return { ...emptySection("Retention edit", "Archived, so it's left out."), statuses: [draft.status] };
  const { before, after } = report;
  const rows = report.cuts.map((cut) => [inline(cut.before), cut.after ? inline(cut.after) : "Cut", inline(cut.reason), `${cut.secondsSaved} s`]);
  const body = [
    `${inline(report.summary)} The model puts ${percent(before.watchThrough)} of people at the end before and ${percent(after.watchThrough)} after. It's an estimate from the words, not a measurement.`,
    table(["Line", "Now", "Why", "Saves"], rows, "Nothing needed cutting."),
    "**The tighter script**",
    stateOf(draft),
    copyable(draft.text),
  ];
  return { title: "Retention edit", body: body.join("\n\n"), drafted: [draft.text], statuses: [draft.status] };
}

export function ctaSection({ bolted, options }: CtaReport, desk: Desk): Section {
  const all = options.map((option) => ({ option, draft: desk.review(option.id, option.full) }));
  const shown = all.filter(({ draft }) => isShown(draft));
  if (countWords(desk.workspace.cta.content) === 0 || all.length === 0) return emptySection("Call to action", "Nothing pasted for the ending to grow out of yet.");
  const parts = shown.map(({ option, draft }, at) =>
    [`### Ending ${at + 1}: ${option.score.total} out of 100`, stateOf(draft), copyable(draft.text), `Why it works: ${inline(option.why)}`].join("\n\n"),
  );
  const body = [
    `Asking them to: ${CTA_GOALS[desk.workspace.cta.goal].label.toLowerCase()}.`,
    ...(bolted ? [`The ending you have now scores ${bolted.score.total} out of 100:`, quote(bolted.text)] : []),
    ...(parts.length > 0 ? parts : ["Every ending is archived."]),
  ];
  return { title: "Call to action", body: body.join("\n\n"), drafted: shown.map(({ draft }) => draft.text), statuses: all.map(({ draft }) => draft.status), isChoice: true };
}

const FORMATS: readonly CalendarFormat[] = ["reel", "carousel", "story", "photo"];
const GOALS: readonly CalendarGoal[] = ["reach", "trust", "community", "leads"];
const MANY: Record<CalendarFormat, string> = { reel: "reels", carousel: "carousels", story: "stories", photo: "photos" };

export function calendarSection(plan: CalendarPlan, desk: Desk): Section {
  const all = plan.entries.map((entry) => ({ entry, draft: desk.review(entry.id, entry.hook) }));
  const shown = all.filter(({ draft }) => isShown(draft));
  if (shown.length === 0) return emptySection("Calendar", "No days planned yet.");
  const rows = shown.map(({ entry, draft }) => [
    sayShort(entry.date),
    CALENDAR_FORMATS[entry.format],
    CALENDAR_GOALS[entry.goal].label,
    entry.series ? inline(entry.series) : "One-off",
    inline(desk.fill(entry.title)),
    inline(draft.text),
    inline(desk.fill(entry.note)),
    skillMeta(entry.nextSkill).name,
  ]);
  const formats = FORMATS.flatMap((format) => (plan.formats[format] ? [plural(plan.formats[format], CALENDAR_FORMATS[format].toLowerCase(), MANY[format])] : []));
  const goals = GOALS.flatMap((goal) => (plan.goals[goal] ? [`${plan.goals[goal]} for ${CALENDAR_GOALS[goal].label.toLowerCase()}`] : []));
  const body = [
    `${plural(shown.length, "post")} to make: ${formats.join(", ")}. That's ${goals.join(", ")}. The dates are yours to follow. Nothing goes out by itself.`,
    table(["Day", "Format", "Goal", "Series", "Title", "First line", "Note", "Draft it with"], rows, ""),
    ...(plan.notes.length > 0 ? ["**Before you start**", bullets(plan.notes.map((note) => inline(note)))] : []),
  ];
  return { title: "Calendar", body: body.join("\n\n"), drafted: shown.map(({ draft }) => draft.text), statuses: [] };
}
