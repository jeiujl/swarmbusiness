import { COMMENT_INTENTS, DM_INTENTS } from "@/lib/engine/rubrics";
import { capitalize, plural } from "@/lib/engine/text";
import type { CommentReport, DmReport, ReplyAdvice, ReplyDraft } from "@/lib/engine/types";
import { bullets, copyable, inline, quote } from "./escape";
import { emptySection, isShown, isStillTrue, stateOf, type Desk, type Reviewed, type Section } from "./review";

/** Comments and messages, each with what the person wrote and what to say back. */

const ADVICE: Record<ReplyAdvice, string> = {
  reply: "",
  "your-call": "Your call: read it yourself before you use this.",
  leave: "No reply is the better reply.",
};

interface Answered {
  /** What they wrote, and who they are. */
  said: string;
  who: string;
  label: string;
  draft: ReplyDraft<string>;
  extra: string[];
}

function part({ said, who, label, draft, extra }: Answered, reviewed: Reviewed, at: number, desk: Desk): string {
  const others = reviewed.status === "draft" && !reviewed.isEdited ? draft.alternates.map((line) => inline(desk.fill(line))) : [];
  return [
    `### ${at + 1}. ${label} from ${inline(who) || "somebody with no name"}`,
    quote(said) || "> (nothing written)",
    ...(reviewed.text.trim() ? [`${stateOf(reviewed)} ${ADVICE[draft.advice]}`.trim(), copyable(reviewed.text)] : [ADVICE.leave]),
    ...(others.length > 0 ? ["Other ways to say it:", bullets(others)] : []),
    ...(draft.note && isStillTrue(draft.note, desk) ? [`Note to you: ${inline(draft.note)}`] : []),
    ...extra,
  ].join("\n\n");
}

function repliesSection(title: string, what: string, all: readonly Answered[], desk: Desk): Section {
  if (all.length === 0) return emptySection(title, `No ${what}s pasted yet.`);
  const reviewed = all.map((item) => ({ item, draft: desk.review(item.draft.id, item.draft.reply) }));
  const shown = reviewed.filter(({ draft }) => isShown(draft));
  const written = reviewed.filter(({ draft }) => draft.text.trim() !== "");
  const left = shown.filter(({ draft }) => draft.text.trim() === "").length;
  const intro = `${capitalize(plural(shown.length, what))}${left > 0 ? `, ${left} better left alone` : ""}. Copy the replies you like and answer by hand.`;
  return {
    title,
    body: shown.length === 0 ? "Every reply is archived." : [intro, ...shown.map(({ item, draft }, at) => part(item, draft, at, desk))].join("\n\n"),
    drafted: shown.map(({ draft }) => draft.text),
    // Spam that gets no answer has nothing in it to approve.
    statuses: written.map(({ draft }) => draft.status),
  };
}

export function commentsSection({ drafts }: CommentReport, desk: Desk): Section {
  const all = drafts.map((draft): Answered => {
    const comment = desk.workspace.comments.find((item) => item.id === draft.sourceId);
    return { said: comment?.text ?? "", who: comment?.author ?? "", label: COMMENT_INTENTS[draft.intent].label, draft, extra: [] };
  });
  return repliesSection("Comment replies", "comment", all, desk);
}

export function messagesSection({ drafts }: DmReport, desk: Desk): Section {
  const all = drafts.map((draft): Answered => {
    const message = desk.workspace.dms.find((item) => item.id === draft.sourceId);
    const extra = [
      ...(draft.redFlags.length > 0 ? ["Careful:", bullets(draft.redFlags.map((line) => inline(line)))] : []),
      ...(draft.checklist.length > 0 ? ["Before you answer:", bullets(draft.checklist.map((line) => inline(line)))] : []),
    ];
    return { said: message?.text ?? "", who: message?.from ?? "", label: capitalize(DM_INTENTS[draft.intent].label), draft, extra };
  });
  return repliesSection("Message replies", "message", all, desk);
}
