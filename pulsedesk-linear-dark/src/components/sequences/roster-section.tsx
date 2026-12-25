"use client";

import { Ellipsis, Pause, Play, Trash2 } from "lucide-react";
import { Fragment, type ReactNode, useRef, useState } from "react";
import { ContactLink } from "@/components/lead";
import {
  Avatar,
  Button,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@/components/ui";
import { useNow } from "@/lib/hooks";
import type { Sequence } from "@/lib/types";
import { removeFrom, setOnHold } from "./enrollment-actions";
import type { Roster, Rostered } from "./roster";
import { standing } from "./sequence-words";

const FEW = 5;

const LINK =
  "rounded-xs underline decoration-line-strong underline-offset-3 hover:decoration-ink-2";

/** Long enough for the menu to close and give focus back to a button that is gone. */
const MENU_CLOSES_MS = 50;

function Inside({
  person,
  sequence,
  onRemoved,
}: {
  person: Rostered;
  sequence: Sequence;
  onRemoved: () => void;
}) {
  const { lead, enrolled } = person;
  const now = useNow();
  const isOnHold = enrolled.status === "paused";
  return (
    <li className="flex items-center gap-3 py-2 pointer-coarse:py-1.5">
      <Avatar name={lead.name} size="sm" className="self-start" />
      <div className="flex min-w-0 flex-1 flex-wrap gap-x-4">
        <ContactLink leadId={lead.id} className={`${LINK} w-44 max-w-full truncate font-medium`}>
          {lead.name}
        </ContactLink>
        <span className="min-w-0 text-pretty text-ink-2">{standing(sequence, enrolled, now)}</span>
      </div>
      <div data-present="hide" className="-my-1 -mr-2 flex shrink-0">
        <IconButton
          icon={isOnHold ? Play : Pause}
          label={`${isOnHold ? "Resume" : "Pause"} for ${lead.name}`}
          size="sm"
          onClick={() => setOnHold(lead, !isOnHold)}
        />
        <Menu>
          <MenuTrigger asChild>
            <IconButton icon={Ellipsis} label={`More for ${lead.name}`} size="sm" />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              icon={Trash2}
              onSelect={() => {
                removeFrom(lead, sequence);
                onRemoved();
              }}
            >
              Remove from this sequence
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </li>
  );
}

function Names({ people }: { people: readonly Rostered[] }): ReactNode {
  return people.map(({ lead }, i) => (
    <Fragment key={lead.id}>
      {i > 0 && ", "}
      <ContactLink leadId={lead.id} className={LINK}>
        {lead.name}
      </ContactLink>
    </Fragment>
  ));
}

/** Who is in it now, where they are, and who it already reached. */
export function RosterSection({
  roster: { inside, out },
  sequence,
  headingLevel: Heading,
}: {
  roster: Roster;
  sequence: Sequence;
  headingLevel: "h2" | "h3";
}) {
  const [showsAll, setShowsAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => window.setTimeout(() => heading.current?.focus(), MENU_CLOSES_MS);
  const replied = out.filter(({ enrolled }) => enrolled.status === "replied");
  const shown = showsAll ? inside : inside.slice(0, FEW);
  return (
    <section>
      <Heading ref={heading} tabIndex={-1} className="w-fit font-semibold outline-hidden">
        In it now
      </Heading>
      {inside.length === 0 ? (
        <p className="mt-1 text-ink-3">Nobody right now.</p>
      ) : (
        <ul className="mt-1 divide-y">
          {shown.map((person) => (
            <Inside
              key={person.lead.id}
              person={person}
              sequence={sequence}
              onRemoved={focusHeading}
            />
          ))}
        </ul>
      )}
      {shown.length < inside.length && (
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setShowsAll(true)}>
          {`Show all ${inside.length}`}
        </Button>
      )}
      {replied.length > 0 && (
        <p className="mt-2 text-pretty text-ink-2">
          Stopped when they replied: <Names people={replied.slice(0, FEW)} />
          {replied.length > FEW && ` and ${replied.length - FEW} more`}.
        </p>
      )}
    </section>
  );
}
