"use client";

import type { ReactNode } from "react";
import { DraftLabel } from "@/components/ui/draft-label";
import { Icon } from "@/components/ui/icons";
import { DraftEdge } from "@/components/ui/sheet";
import { SlotText } from "@/components/ui/slot-text";
import type { CommentItem, CreatorIdentity, DmItem, DraftStatus } from "@/lib/engine/types";
import { fillSlots } from "@/lib/engine/text";
import { useWorkspace } from "@/lib/workspace/store";
import { Avatar, PhoneFrame, StatusBar, Unknown } from "./frame";

interface ReplyProps {
  creator: CreatorIdentity;
  /** The drafted answer. Empty when the advice is to leave it alone. */
  reply: string;
  status?: DraftStatus;
}

/**
 * Someone's comment with the drafted reply under it, marked as a draft. Facts
 * typed into [gaps] show up by themselves.
 *
 *   <CommentPreview comment={comment} reply={draft.reply} creator={workspace.creator} />
 */
export function CommentPreview({
  comment,
  creator,
  reply,
  status = "draft",
  post,
}: ReplyProps & {
  comment: CommentItem;
  /** Title of the reel the comment is on. */
  post?: string;
}) {
  const { slotValues } = useWorkspace();
  return (
    <PhoneFrame label={`Preview of the reply to @${comment.author}`} screen="bg-soot">
      <div className="shrink-0 bg-soot pb-9 text-sheet">
        <StatusBar className="[&_svg]:text-sheet" />
        <p className="line-clamp-3 min-h-20 px-5 pt-4 font-display text-xl tracking-tight">{post}</p>
      </div>
      <div className="relative -mt-4 min-h-0 grow overflow-hidden rounded-t-[18px] bg-sheet px-4 pt-3">
        <span aria-hidden className="mx-auto block h-1 w-9 rounded-full bg-edge/45" />
        <p aria-hidden className="mt-3 border-b border-rule pb-3 text-center font-semibold">
          Comments
        </p>
        <div className="mt-4 flex gap-3">
          <Avatar name={comment.author} className="size-9 text-lg" />
          <div className="min-w-0 grow">
            <p>
              <span className="font-semibold">{comment.author}</span> <span className="text-xs text-graphite">{comment.age}</span>
            </p>
            <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{comment.text}</p>
            <p aria-hidden className="mt-1 text-xs font-medium text-graphite">
              Reply
            </p>
          </div>
          <span aria-hidden className="grid content-start justify-items-center gap-0.5 pt-1.5 text-xs text-graphite">
            <Icon name="heart" className="size-4" />
            {comment.likes ?? <Unknown className="h-1.5 w-3" />}
          </span>
        </div>
        {reply && (
          <div className="mt-4 ml-12 flex gap-2.5">
            <Avatar name={creator.name || creator.handle} className="size-7 text-sm" />
            <Drafted status={status} className="min-w-0 grow rounded-sm px-3 pt-2 pb-2.5">
              <p className="font-semibold">{creator.handle}</p>
              <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere]">
                <SlotText plain text={fillSlots(reply, slotValues)} />
              </p>
            </Drafted>
          </div>
        )}
        <div aria-hidden className="mt-7 grid gap-6">
          <OtherComment widths={["w-24", "w-52"]} />
          <OtherComment widths={["w-20", "w-40"]} />
          <OtherComment widths={["w-28", "w-48"]} />
        </div>
      </div>
    </PhoneFrame>
  );
}

/** The same for a private message: theirs on the left, the drafted answer on the right. */
export function MessagePreview({
  message,
  creator,
  reply,
  status = "draft",
}: ReplyProps & {
  message: DmItem;
}) {
  const { slotValues } = useWorkspace();
  return (
    <PhoneFrame label={`Preview of the reply to @${message.from}`}>
      <StatusBar />
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-rule px-3">
        <Icon name="back" className="size-5.5" />
        <Avatar name={message.from} />
        <p className="min-w-0 truncate font-semibold">{message.from}</p>
      </div>
      <div className="flex min-h-0 grow flex-col gap-4 overflow-hidden px-3.5 py-5">
        <p className="max-w-[80%] self-start rounded-[16px] rounded-bl-sm bg-well px-3.5 py-2.5 whitespace-pre-wrap [overflow-wrap:anywhere]">
          {message.text}
        </p>
        {reply && (
          <Drafted status={status} className="max-w-[86%] self-end rounded-sm px-3.5 pt-2.5 pb-3">
            <p className="sr-only">{creator.name || creator.handle}</p>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              <SlotText plain text={fillSlots(reply, slotValues)} />
            </p>
          </Drafted>
        )}
      </div>
      <div aria-hidden className="mx-3.5 mb-5 h-10 shrink-0 rounded-full border border-rule" />
    </PhoneFrame>
  );
}

/** Words the creator hasn't sent. They wear the same blue line and label as every other draft. */
function Drafted({ status, className, children }: { status: DraftStatus; className: string; children: ReactNode }) {
  return (
    <div className={`relative ${className}`}>
      <DraftEdge status={status} small />
      {children}
      <div className="mt-2 origin-left">
        <DraftLabel status={status} />
      </div>
    </div>
  );
}

/** Somebody else's comment, which is none of our business. */
function OtherComment({ widths }: { widths: [string, string] }) {
  return (
    <span className="flex items-center gap-3 opacity-60">
      <span className="size-9 rounded-full bg-well" />
      <span className="grid gap-2">
        <Unknown className={`h-2 ${widths[0]}`} />
        <Unknown className={`h-2 ${widths[1]}`} />
      </span>
    </span>
  );
}
