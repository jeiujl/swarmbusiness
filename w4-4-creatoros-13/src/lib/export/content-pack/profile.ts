import { countChars, countWords, plural } from "@/lib/engine/text";
import type { BioAudit, BioVersion, HookReport, Score, VoiceProfile } from "@/lib/engine/types";
import { voiceProfileMarkdown } from "../voice-markdown";
import { copyable, inline, quote, safeProfile, table } from "./escape";
import { emptySection, isShown, stateOf, type Desk, type Reviewed, type Section } from "./review";

/** Who they are: the voice, the bio, and the first lines. */

export function voiceSection(voice: VoiceProfile): Section {
  if (voice.sources.words === 0) return emptySection("Voice profile", "No transcripts yet, so there's no voice to describe.");
  const [title = "", ...rest] = voiceProfileMarkdown(safeProfile(voice)).trim().split("\n");
  // The pack already has a title, so the profile's headings each go one level down.
  const body = rest.join("\n").replace(/^(#{1,5}) /gm, "#$1 ").trim();
  return { title: title.replace(/^# /, ""), body, drafted: [], statuses: [] };
}

const outOf = ({ total }: Score) => `${total} out of 100`;

function breakdown(before: Score, after: Score, audit: BioAudit): string {
  const rows = before.lines.map((line) => {
    const now = after.lines.find((item) => item.id === line.id);
    const fix = audit.fixes.find((item) => item.line === line.id);
    return [line.label, String(line.earned), String(now?.earned ?? 0), String(line.max), fix ? inline(`${fix.problem} ${fix.fix}`) : "Nothing to fix."];
  });
  return table(["Line", "Now", "Rewrite", "Out of", "What to change"], [...rows, ["Total", String(before.total), String(after.total), "100", ""]], "");
}

export function bioSection(audit: BioAudit, desk: Desk): Section {
  const { before, rewrites } = audit;
  if (countWords(before.bio.bio) === 0) return emptySection("Bio", "No bio pasted yet, so there's nothing to score.");
  const all = rewrites.map((version): [BioVersion, Reviewed] => [version, desk.review(version.id, version.bio.bio)]);
  const shown = all.filter(([, draft]) => isShown(draft));
  // The one they approved is the one to compare with. Until then it's the strongest.
  const [chosen] = shown.find(([, draft]) => draft.status === "approved") ?? shown[0] ?? [];
  const versions = shown.map(([version, draft]) =>
    [
      `### ${inline(version.angle)}: ${outOf(version.score)}`,
      `${stateOf(draft)} ${plural(countChars(draft.text), "character")}. Name field: ${inline(version.bio.displayName) || "empty"}.`,
      copyable(draft.text),
    ].join("\n\n"),
  );
  const body = [
    `The bio you have now scores ${outOf(before.score)}. ${chosen ? `The rewrite it's compared with scores ${outOf(chosen.score)}.` : "Every rewrite is archived."} Both are worked out from the same rubric, so treat them as an estimate.`,
    `### Now: ${outOf(before.score)}`,
    quote(before.bio.bio),
    ...versions,
    ...(chosen ? ["### Where the points are", breakdown(before.score, chosen.score, audit)] : []),
  ];
  return { title: "Bio", body: body.join("\n\n"), drafted: shown.map(([, draft]) => draft.text), statuses: all.map(([, draft]) => draft.status), isChoice: true };
}

export function hooksSection({ hooks, verdict }: HookReport, desk: Desk): Section {
  const all = hooks.map((hook) => ({ hook, draft: desk.review(hook.id, hook.text) }));
  const shown = all.filter(({ draft }) => isShown(draft));
  if (shown.length === 0) return { ...emptySection("Ranked hooks", "No hooks to show."), statuses: all.map(({ draft }) => draft.status), isChoice: true };
  const { chosenHook } = desk.workspace;
  const isPicked = shown.some(({ hook }) => hook.text === chosenHook);
  const rows = shown.map(({ hook, draft }) => [
    String(hook.rank),
    inline(draft.text) + (hook.text === chosenHook ? " (the one you picked)" : ""),
    String(hook.score.total),
    hook.origin === "yours" ? "Yours" : "Drafted",
    `${hook.seconds} s`,
    hook.fix ? inline(hook.fix) : "Nothing to add.",
  ]);
  const body = [inline(verdict), table(["Rank", "Hook", "Score", "Whose", "Out loud", "To score higher"], rows, "")].join("\n\n");
  // Picking one for the reel settles it, whether or not it was approved as well.
  const statuses = all.map(({ draft }) => (isPicked && draft.status === "draft" ? "approved" : draft.status));
  return { title: "Ranked hooks", body, drafted: shown.map(({ draft }) => draft.text), statuses, isChoice: true };
}
