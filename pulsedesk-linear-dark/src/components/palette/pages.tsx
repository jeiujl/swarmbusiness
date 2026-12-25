"use client";

import { RotateCcw, Undo2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { resetEverything, resetIndustry } from "@/components/shell/reset";
import { VERTICAL_LIST } from "@/lib/data";
import { plural } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { useLeads, usePulse, useVertical } from "@/lib/store";
import { type Command, ON_THIS_PAGE, type PageId, useCommands } from "./commands";
import { useRecentContacts } from "./recent";
import { CommandRow, ContactRow, Group, Row } from "./rows";
import { type Match, searchCommands, searchContacts } from "./search";

export interface PageProps {
  query: string;
  close: () => void;
  /** Opens a list inside the palette, or null for the first screen. */
  goTo: (page: PageId | null) => void;
  clear: () => void;
}

const MAX_COMMANDS = 6;
const MAX_CONTACTS = 8;
/** Past this the list is no faster than typing another letter. */
const MAX_LISTED = 50;

function useOpenContact(close: () => void): (leadId: string) => void {
  const router = useRouter();
  return (leadId) => {
    close();
    router.push(ROUTES.contact(leadId));
  };
}

function groupsOf(commands: Command[]): [string, Command[]][] {
  const groups = new Map<string, Command[]>();
  for (const command of commands) {
    groups.set(command.group, [...(groups.get(command.group) ?? []), command]);
  }
  return [...groups];
}

function NoResults({ query, goTo, clear }: Omit<PageProps, "close">) {
  const vertical = useVertical();
  return (
    <>
      <div className="px-3.5 pt-5 pb-4">
        <p className="text-base font-medium wrap-break-word">Nothing matches “{query.trim()}”</p>
        <p className="mt-1 max-w-[56ch] text-sm text-pretty text-ink-2">
          Search looks at commands and at the names, companies, phone numbers, cities and needs of
          contacts in {vertical.label}. Someone from another industry shows up after you switch.
        </p>
      </div>
      <div className="px-1.5">
        <Row id="no-results clear" onSelect={clear}>
          <Undo2 aria-hidden className="size-4 text-ink-2" strokeWidth={1.75} />
          Clear the search
        </Row>
        <Row id="no-results contacts" onSelect={() => goTo("contact")}>
          <Users aria-hidden className="size-4 text-ink-2" strokeWidth={1.75} />
          See all contacts
        </Row>
      </div>
    </>
  );
}

function best(matches: Match<unknown>[]): number {
  return matches[0]?.score ?? 0;
}

function Results(props: PageProps & { commands: Command[]; run: (command: Command) => void }) {
  const { query, close, commands, run } = props;
  const openContact = useOpenContact(close);
  const people = searchContacts(useLeads(), query);
  const actions = searchCommands(commands, query);
  if (people.length + actions.length === 0) return <NoResults {...props} />;

  const contacts = people.length > 0 && (
    <Group key="contacts" heading={people.length === 1 ? "Contact" : "Contacts"}>
      {people.slice(0, MAX_CONTACTS).map(({ item, field }) => (
        <ContactRow
          key={item.id}
          lead={item}
          field={field}
          query={query}
          onSelect={() => openContact(item.id)}
        />
      ))}
      {people.length > MAX_CONTACTS && (
        <p className="px-2 py-2 text-xs text-ink-3">
          {plural(people.length - MAX_CONTACTS, "more match", "more matches")}. Keep typing to
          narrow it down.
        </p>
      )}
    </Group>
  );
  const verbs = actions.length > 0 && (
    <Group key="commands" heading={actions.length === 1 ? "Command" : "Commands"}>
      {actions.slice(0, MAX_COMMANDS).map(({ item }) => (
        <CommandRow key={item.id} command={item} onSelect={() => run(item)} />
      ))}
    </Group>
  );
  return best(people) > best(actions) ? [contacts, verbs] : [verbs, contacts];
}

export function RootPage(props: PageProps) {
  const { query, close, goTo } = props;
  const commands = useCommands();
  const recent = useRecentContacts();
  const openContact = useOpenContact(close);

  const run = (command: Command) => {
    if (command.page) return goTo(command.page);
    close();
    command.run();
  };

  if (query.trim()) return <Results {...props} commands={commands} run={run} />;

  const groups = groupsOf(commands.filter((command) => !command.onlyWhenTyping)).map(
    ([heading, items]) => (
      <Group key={heading} heading={heading}>
        {items.map((command) => (
          <CommandRow key={command.id} command={command} onSelect={() => run(command)} />
        ))}
      </Group>
    ),
  );
  if (recent.length === 0) return groups;
  const afterThisPage = groups[0].key === ON_THIS_PAGE ? 1 : 0;
  return groups.toSpliced(
    afterThisPage,
    0,
    <Group key="recent" heading="Opened recently">
      {recent.map((lead) => (
        <ContactRow key={lead.id} lead={lead} onSelect={() => openContact(lead.id)} />
      ))}
    </Group>,
  );
}

function ContactPage(props: PageProps) {
  const { query, close } = props;
  const vertical = useVertical();
  const leads = useLeads();
  const openContact = useOpenContact(close);
  const found = query.trim()
    ? searchContacts(leads, query)
    : leads
        .toSorted((a, b) => b.lastActivityAt - a.lastActivityAt)
        .map((item) => ({ item, field: "name" as const }));
  if (found.length === 0) return <NoResults {...props} />;
  return (
    <Group heading={`${plural(found.length, "contact")} in ${vertical.label}`}>
      {found.slice(0, MAX_LISTED).map(({ item, field }) => (
        <ContactRow
          key={item.id}
          lead={item}
          field={field}
          query={query}
          onSelect={() => openContact(item.id)}
        />
      ))}
      {found.length > MAX_LISTED && (
        <p className="px-2 py-2 text-xs text-ink-3">Type a few letters to see the rest.</p>
      )}
    </Group>
  );
}

function IndustryPage(props: PageProps) {
  const { query, close } = props;
  const current = usePulse((state) => state.verticalId);
  const setVertical = usePulse((state) => state.setVertical);
  const options = VERTICAL_LIST.map((vertical, i): Command => ({
    id: vertical.id,
    title: vertical.label,
    group: "",
    keywords: [vertical.shortLabel],
    shortcut: String(i + 1),
    run: () => setVertical(vertical.id),
  }));
  const found = query.trim() ? searchCommands(options, query).map(({ item }) => item) : options;
  if (found.length === 0) return <NoResults {...props} />;
  return (
    <Group heading="Swaps every lead, message, price and script">
      {found.map((option) => (
        <CommandRow
          key={option.id}
          command={option}
          current={option.id === current}
          onSelect={() => {
            close();
            option.run();
          }}
        />
      ))}
    </Group>
  );
}

function ResetPage({ close, goTo }: PageProps) {
  const vertical = useVertical();
  const confirm = (reset: () => void) => () => {
    close();
    reset();
  };
  return (
    <>
      <p className="max-w-[60ch] px-3.5 pt-4 pb-3 text-sm text-pretty text-ink-2">
        This removes simulated leads and undoes every move, message and edit. Export the workspace
        first if you want to keep it.
      </p>
      <div className="px-1.5">
        <Row id="reset cancel" onSelect={() => goTo(null)}>
          <Undo2 aria-hidden className="size-4 text-ink-2" strokeWidth={1.75} />
          Keep everything as it is
        </Row>
        <Row id="reset industry" onSelect={confirm(() => resetIndustry(vertical.id))}>
          <RotateCcw aria-hidden className="size-4 text-ink-2" strokeWidth={1.75} />
          Reset {vertical.label}
        </Row>
        <Row id="reset everything" onSelect={confirm(resetEverything)}>
          <RotateCcw aria-hidden className="size-4 text-ink-2" strokeWidth={1.75} />
          Reset everything, in all industries
        </Row>
      </div>
    </>
  );
}

interface PageDefinition {
  title: string;
  placeholder: string;
  /** A question with a few answers: nothing to type. */
  readOnly?: boolean;
  View: (props: PageProps) => ReactNode;
}

export const PAGES: Record<PageId, PageDefinition> = {
  contact: {
    title: "Open a contact",
    placeholder: "Name, company, phone, city or need",
    View: ContactPage,
  },
  industry: { title: "Switch industry", placeholder: "Find an industry", View: IndustryPage },
  reset: {
    title: "Reset sample data",
    placeholder: "Reset the sample data?",
    readOnly: true,
    View: ResetPage,
  },
};
