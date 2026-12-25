"use client";

import { useSyncExternalStore } from "react";
import { LinkButton } from "@/components/ui/button";
import { MarkedCopy } from "@/components/ui/marked-copy";
import { PageHeader } from "@/components/ui/page";
import { NAV } from "@/lib/nav";
import { SKILLS } from "@/lib/skills/catalog";

const PLACES = [
  ...NAV.map(({ href, label }) => ({ href, label })),
  ...SKILLS.map(({ id, name }) => ({ href: `/skills/${id}`, label: `the ${name} skill` })),
];

const never = () => () => {};

/** For an address with nothing at it. Shows what was typed, and the page it was probably meant to be. */
export function Lost() {
  // The server renders one 404 page for every address, so only the browser knows which it was.
  const address = useSyncExternalStore(
    never,
    () => safeDecode(window.location.pathname),
    () => "",
  );
  const closest = address ? closestPlace(address) : null;
  return (
    <>
      <PageHeader title="Nothing at this address" summary="The link may be old, or a letter may be missing." />
      <div className="mt-9 max-w-[46rem] space-y-7">
        {address && (
          <MarkedCopy
            label="The address you opened"
            text={address}
            marks={[
              {
                start: 0,
                end: address.length,
                kind: "strike",
                note: closest ? `No page here. The closest one is ${closest.label}.` : "No page here, and nothing with a name like it.",
              },
            ]}
          />
        )}
        <div className="flex flex-wrap gap-2">
          {closest && (
            <LinkButton look="primary" href={closest.href}>
              Go to {closest.label}
            </LinkButton>
          )}
          <LinkButton look={closest ? "secondary" : "primary"} href="/">
            Start at Voice Lock
          </LinkButton>
          <LinkButton href="/skills">See the Skills Library</LinkButton>
        </div>
      </div>
    </>
  );
}

function safeDecode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** The page whose address needs the fewest letters changed, if that is few enough to be a typo. */
function closestPlace(address: string) {
  const typed = address.toLowerCase().replace(/\/+$/, "");
  const ranked = PLACES.filter((place) => place.href !== "/")
    .map((place) => ({ ...place, distance: lettersApart(typed, place.href) }))
    .sort((a, b) => a.distance - b.distance);
  const best = ranked[0]!;
  return best.distance <= Math.max(2, Math.floor(best.href.length / 3)) ? best : null;
}

/** Letters to add, drop or swap to turn one word into another. */
function lettersApart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length]!;
}
