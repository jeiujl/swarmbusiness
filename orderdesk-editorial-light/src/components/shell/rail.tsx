"use client";

import clsx from "clsx";
import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { Kbd } from "@/components/ui";
import { useAsks } from "@/lib/asks";
import { isMine, useInbox } from "@/lib/inbox";
import { useMe } from "@/lib/store";
import { LogoMark } from "./logo";
import { PLACES, placeAt, type Place } from "./nav";
import { openOverlay } from "./overlay";
import { PersonMenu } from "./person-menu";

/** What waits for this person. Undefined until every request has been read, so the number never flickers. */
function useWaiting(): Record<string, { count: number; of: string } | undefined> {
  const rows = useInbox(true);
  const { asks, done } = useAsks();
  const me = useMe();
  return useMemo(() => {
    const read = rows.length > 0 && rows.every((row) => row.open !== null);
    return {
      inbox: read
        ? { count: rows.filter((row) => row.standing === "todo" && isMine(row, me)).length, of: "to do" }
        : undefined,
      approvals:
        read && done
          ? { count: asks.filter((ask) => ask.exception.status === "waiting").length, of: "waiting" }
          : undefined,
    };
  }, [rows, asks, done, me]);
}

/**
 * The way around. The place you are in is drawn as the tab of the white sheet
 * beside it. onLeave is called on the way out, for the menu on small screens.
 */
export function Rail({ onLeave }: { onLeave?: () => void }) {
  const pathname = usePathname();
  const here = placeAt(pathname);
  const waiting = useWaiting();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Link href="/" onClick={onLeave} className="mx-3 mt-4 flex h-10 items-center gap-2.5 rounded-control px-2">
        <LogoMark className="size-7" />
        <span className="font-semibold tracking-[-0.01em]">OrderDesk Pro</span>
      </Link>
      <div className="px-3 pt-4 pb-5">
        <button
          type="button"
          aria-label="Search or run a command"
          aria-haspopup="dialog"
          onClick={() => openOverlay("palette")}
          className="flex h-9 w-full items-center gap-2 rounded-control border border-line-2 bg-paper pr-1.5 pl-2.5 text-ink-3 transition-colors hover:border-edge touch:h-10"
        >
          <Search aria-hidden="true" className="size-4" />
          Search
          <Kbd keys="mod+k" className="ml-auto max-lg:hidden" />
        </button>
      </div>
      <nav aria-label="Main" className="min-h-0 flex-1 space-y-5 overflow-y-auto pl-3">
        {PLACES.map((group) => (
          <ul key={group[0].id}>
            {group.map((place) => (
              <RailLink
                key={place.id}
                place={place}
                here={place === here}
                waiting={waiting[place.id]}
                onLeave={onLeave}
              />
            ))}
          </ul>
        ))}
      </nav>
      <div className="p-3">
        <PersonMenu />
      </div>
    </div>
  );
}

function RailLink({
  place: { href, label, icon: Icon },
  here,
  waiting,
  onLeave,
}: {
  place: Place;
  here: boolean;
  waiting?: { count: number; of: string };
  onLeave?: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onLeave}
        aria-current={here ? "page" : undefined}
        className={clsx(
          // The list scrolls, so a ring outside the link would be cut off.
          "relative z-1 flex h-9 items-center gap-2.5 rounded-l-control border border-r-0 pr-4 pl-2.5 focus-visible:-outline-offset-2 touch:h-11",
          here
            ? "border-line bg-paper font-medium text-ink"
            : "border-transparent text-ink-2 transition-colors hover:text-ink",
        )}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {label}
        {waiting && waiting.count > 0 ? (
          <span className="ml-auto text-small font-normal text-ink-2">
            {waiting.count}
            <span className="sr-only"> {waiting.of}</span>
          </span>
        ) : null}
      </Link>
    </li>
  );
}
