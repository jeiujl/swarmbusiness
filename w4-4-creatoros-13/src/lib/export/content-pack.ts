import { parseDay, sayDate, shiftDays } from "@/lib/engine/skills/calendar/dates";
import { fold, plural } from "@/lib/engine/text";
import type { StudioOutputs } from "@/lib/engine/types";
import { DRAFT_ONLY_BADGE } from "@/lib/skills/catalog";
import type { CreatorWorkspace } from "@/lib/workspace/types";
import { bullets, inline } from "./content-pack/escape";
import { calendarSection, ctaSection, retentionSection, teardownSection } from "./content-pack/plans";
import { carouselSection, humanizeSection, reelSection, seriesSection } from "./content-pack/posts";
import { bioSection, hooksSection, voiceSection } from "./content-pack/profile";
import { commentsSection, messagesSection } from "./content-pack/replies";
import { openDesk, openFacts, type Section } from "./content-pack/review";

/** "Monday 4 January 2027 to Sunday 17 January 2027" */
function datesOf({ calendar }: CreatorWorkspace): string {
  if (parseDay(calendar.startDate) === null) return "The calendar has no start date yet.";
  return `Covers ${sayDate(calendar.startDate)} to ${sayDate(shiftDays(calendar.startDate, calendar.weeks * 7 - 1))}.`;
}

const listed = (items: readonly string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

function needsYou(sections: readonly Section[]): string {
  // No colon after the bracket: "[app name]: somewhere" is how Markdown defines a link.
  const facts = [...openFacts(sections)].map(([label, places]) => `[${inline(label)}], for the ${listed([...places].map((place) => place.toLowerCase()))}`);
  const drafts = sections.flatMap(({ title, statuses, isChoice }) => {
    const live = statuses.filter((status) => status !== "archived");
    const waiting = live.filter((status) => status === "draft").length;
    if (waiting === 0) return [];
    if (isChoice) return live.includes("approved") ? [] : [`${title}: none of the ${live.length} approved yet`];
    return [`${title}: ${live.length === 1 ? "not approved yet" : `${waiting} of ${live.length} not approved yet`}`];
  });
  if (facts.length === 0 && drafts.length === 0) return "Nothing. Every fact is filled in and every draft is approved.";
  return [
    ...(facts.length > 0 ? ["**Facts only you know.** Fill one in and every draft that asks for it has it.", bullets(facts)] : ["Every fact is filled in."]),
    ...(drafts.length > 0 ? ["**Drafts to decide on**", bullets(drafts)] : ["Every draft is approved."]),
  ].join("\n\n");
}

/** The whole studio as one Markdown file, with the creator's edits, facts and decisions applied. */
export function contentPackMarkdown(workspace: CreatorWorkspace, outputs: StudioOutputs): string {
  const desk = openDesk(workspace);
  const sections = [
    voiceSection(outputs.voice),
    bioSection(outputs.bio, desk),
    hooksSection(outputs.hooks, desk),
    reelSection(outputs.reel, desk),
    seriesSection(outputs.series, desk),
    humanizeSection(outputs.humanize, desk),
    commentsSection(outputs.comments, desk),
    messagesSection(outputs.dms, desk),
    carouselSection(outputs.carousel, desk),
    teardownSection(outputs.teardown),
    retentionSection(outputs.retention, desk),
    ctaSection(outputs.cta, desk),
    calendarSection(outputs.calendar, desk),
  ];
  const { name, handle } = workspace.creator;
  const who = inline(name) || "you";
  const archived = sections.flatMap((section) => section.statuses).filter((status) => status === "archived").length;
  return (
    [
      `# Content pack${name.trim() ? `: ${inline(name)}` : ""}${handle.trim() ? ` (@${inline(handle)})` : ""}`,
      `> ${DRAFT_ONLY_BADGE}. Every piece of copy in here is a draft for ${who} to review and post by hand.`,
      datesOf(workspace),
      ...(workspace.isDemo ? [`${inline(name)} is made up. This is the demo that comes with the studio.`] : []),
      ...(archived > 0 ? [`Left out: ${plural(archived, "draft")} you archived.`] : []),
      `## What still needs you\n\n${needsYou(sections)}`,
      ...sections.map(({ title, body }) => `## ${title}\n\n${body}`),
    ].join("\n\n") + "\n"
  );
}

/** "Élodie & Co." to "elodie-co" */
function slug(text: string): string {
  return fold(text.normalize("NFKD").replace(/\p{M}/gu, ""))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

export function contentPackFilename({ creator, label, id, calendar }: CreatorWorkspace): string {
  const who = [creator.name, creator.handle, label, id].map(slug).find(Boolean) ?? "creator";
  const from = parseDay(calendar.startDate) === null ? "" : `-${shiftDays(calendar.startDate, 0)}`;
  return `content-pack-${who}${from}.md`;
}
