"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { SlotText } from "@/components/ui/slot-text";
import type { BioInput, Transcript } from "@/lib/engine/types";
import { fillSlots, words } from "@/lib/engine/text";
import { useWorkspace } from "@/lib/workspace/store";
import { CutText } from "./cut-text";
import { Avatar, PhoneFrame, StatusBar, Unknown } from "./frame";

/** Lines of a bio that show before the rest hides behind "more". Close to what the app does, not exact. */
const BIO_LINES = 4;
const COVERS = 9;

/**
 * A profile with this bio on it, and the creator's reels as covers set in type.
 * Facts typed into [gaps] show up by themselves.
 *
 *   <ProfilePreview bio={version.bio} reels={workspace.transcripts} />
 */
export function ProfilePreview({
  bio,
  reels = [],
}: {
  bio: BioInput;
  /** Their titles become the covers. */
  reels?: readonly Pick<Transcript, "id" | "title" | "text">[];
}) {
  const { slotValues } = useWorkspace();
  const [isCut, setIsCut] = useState(false);
  const fill = (text: string) => fillSlots(text, slotValues).trim();
  const name = fill(bio.displayName);
  const text = fill(bio.bio);
  const link = fill(bio.link).replace(/^https?:\/\/(?:www\.)?/, "").replace(/\/$/, "");
  const covers = reels.map((reel) => ({ id: reel.id, title: coverTitle(reel) })).filter((cover) => cover.title);

  return (
    <PhoneFrame
      label={`Preview of ${bio.handle ? `the profile @${bio.handle}` : "a profile"} with this bio`}
      beside={
        <div>
          {isCut && (
            <div className="mb-3 border-l-2 border-ink pl-3.5">
              <p className="note">About four lines show. The rest hides behind “more”, so put what matters first.</p>
            </div>
          )}
          <p className="text-sm text-graphite">Grey bars are numbers we don’t know.</p>
        </div>
      }
    >
      <StatusBar />
      <div className="flex h-11 shrink-0 items-center justify-between px-3.5">
        <Icon name="back" className="size-5.5" />
        <p className="truncate px-2 text-base font-semibold">{bio.handle || <Unknown className="h-2.5 w-28" />}</p>
        <Icon name="more" className="size-5.5" />
      </div>

      <div className="shrink-0 px-4 pt-2">
        <div className="flex items-center gap-6">
          <Avatar name={name || bio.handle} className="size-20 text-3xl" />
          <div className="flex grow justify-between pr-1 text-center" aria-hidden>
            {["posts", "followers", "following"].map((what) => (
              <span key={what} className="grid justify-items-center gap-1.5">
                <Unknown className="h-2.5 w-9" />
                {what}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-3">
          {name && (
            <p className="font-semibold">
              <SlotText plain text={name} />
            </p>
          )}
          {text ? <CutText text={text} lines={BIO_LINES} onCut={setIsCut} /> : <NoBio />}
          {link && (
            <p className="mt-0.5 flex items-center gap-1 font-semibold">
              <Icon name="link" className="size-4" />
              <span className="truncate">{link}</span>
            </p>
          )}
        </div>
        <div aria-hidden className="mt-3.5 grid grid-cols-2 gap-1.5 text-center font-semibold">
          <span className="rounded-md bg-soot py-1.5 text-sheet">Follow</span>
          <span className="rounded-md bg-well py-1.5">Message</span>
        </div>
      </div>

      <div aria-hidden className="mt-4 grid shrink-0 grid-cols-3 border-t border-rule">
        {(["grid", "reel", "person"] as const).map((icon, index) => (
          <span key={icon} className={`grid h-10 place-items-center ${index === 0 ? "border-b-2 border-soot" : "text-graphite"}`}>
            <Icon name={icon} className="size-5" />
          </span>
        ))}
      </div>
      <ul className="grid min-h-0 grid-cols-3 gap-0.5">
        {Array.from({ length: COVERS }, (_, index) => (
          <Cover key={covers[index]?.id ?? index} title={covers[index]?.title} index={index} />
        ))}
      </ul>
    </PhoneFrame>
  );
}

/** The title as typed, or the first few words said out loud when there isn't one. */
function coverTitle({ title, text }: Pick<Transcript, "title" | "text">): string {
  const typed = title.trim();
  if (typed && !/^reel \d+$/i.test(typed)) return typed;
  return text.trim() ? words(text).slice(0, 6).join(" ") : "";
}

const TONES = ["bg-well", "bg-soot text-sheet", "bg-sheet outline outline-rule -outline-offset-1"];

/** A reel cover made of nothing but its title. Longer titles are set smaller. */
function Cover({ title, index }: { title?: string; index: number }) {
  if (!title) return <li aria-hidden className="aspect-[3/4] bg-well/55" />;
  const size = title.length < 18 ? "text-xl" : title.length < 34 ? "text-lg" : "text-base";
  // Shifted by one on every row, so no column is all one tone.
  const tone = TONES[(index + Math.floor(index / 3)) % TONES.length];
  return (
    <li className={`relative flex aspect-[3/4] items-end p-2.5 ${tone}`}>
      <Icon name="reel" className="absolute top-2 right-2 size-4" />
      <p className={`line-clamp-5 font-display leading-[1.08] tracking-tight [overflow-wrap:anywhere] ${size}`}>{title}</p>
    </li>
  );
}

function NoBio() {
  return (
    <span className="grid gap-2 pt-1.5">
      <Unknown className="h-2 w-52" />
      <Unknown className="h-2 w-40" />
      <Unknown className="h-2 w-46" />
    </span>
  );
}
