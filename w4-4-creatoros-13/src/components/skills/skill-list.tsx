"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import type { SkillId } from "@/lib/engine/types";
import type { SkillMeta } from "@/lib/skills/catalog";

interface ListedSkill extends Pick<SkillMeta, "id" | "number" | "name" | "summary" | "command" | "savesTo"> {
  /** From the file itself, with the requests that set it off. */
  description: string;
  /** False when the file isn't there yet. */
  isReady: boolean;
}

/** What one skill hands to another. This is why the order matters. */
const MARGIN: Partial<Record<SkillId, string>> = {
  "voice-cloner": "Start here. The other twelve write from the profile this one saves.",
  "reel-scriptwriter": "Opens with the hook you picked in step 3.",
  "comment-reply-drafter": "You paste the comments in, and you post the replies yourself.",
  "content-calendar-planner": "Fills the weeks with the series from step 5.",
};

/** The thirteen skills in the order to run them, like the contents page of a book. */
export function SkillList({ skills }: { skills: readonly ListedSkill[] }) {
  const [query, setQuery] = useState("");
  const wanted = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = skills.filter((skill) => {
    const text = [skill.name, skill.summary, skill.command, skill.description].join(" ").toLowerCase();
    return wanted.every((word) => text.includes(word));
  });

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
        <TextField
          label="Search the skills"
          value={query}
          onChange={setQuery}
          placeholder="Try “rates” or “caption”"
          className="w-full max-w-80"
        />
        <p aria-live="polite" className="text-sm text-graphite sm:pb-3">
          {wanted.length > 0 ? `${found.length} of ${skills.length} skills` : "In the order to run them."}
        </p>
      </div>

      {found.length === 0 ? (
        <div className="mt-6 border-l-2 border-ink pl-5">
          <p className="note">No skill mentions “{query.trim()}”. Try a simpler word, or what you want to end up with.</p>
          <Button size="sm" className="mt-3" onClick={() => setQuery("")}>
            Show all {skills.length}
          </Button>
        </div>
      ) : (
        <ol className="mt-6 border-t border-rule">
          {found.map((skill) => (
            <Row key={skill.id} skill={skill} wanted={wanted} />
          ))}
        </ol>
      )}
    </div>
  );
}

function Row({ skill, wanted }: { skill: ListedSkill; wanted: readonly string[] }) {
  const isInPlainSight = wanted.every((word) => `${skill.name} ${skill.summary} ${skill.command}`.toLowerCase().includes(word));
  const excerpt = isInPlainSight ? null : excerptFor(skill.description, wanted);
  const margin = wanted.length === 0 ? MARGIN[skill.id] : undefined;
  return (
    <li value={skill.number} className="grid border-b border-rule lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-6">
      <div className="relative -mx-3 grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 rounded-md px-3 py-4 transition-colors hover:bg-well has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-ink sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,15.5rem)]">
        <span aria-hidden className="figures pt-1 text-sm text-graphite">
          {skill.number}
        </span>
        <div className="min-w-0">
          <h2 className="text-xl">
            <Link href={`/skills/${skill.id}`} className="outline-none after:absolute after:inset-0">
              {marked(skill.name, wanted)}
            </Link>
          </h2>
          <p className="mt-0.5 text-graphite">{marked(skill.summary, wanted)}</p>
          {excerpt && <p className="mt-2 max-w-[34rem] text-sm">… {marked(excerpt, wanted)}</p>}
          {!skill.isReady && <p className="note mt-1">The file isn’t in the skills folder yet.</p>}
        </div>
        <div className="col-start-2 mt-2 min-w-0 text-sm [overflow-wrap:anywhere] sm:col-start-3 sm:mt-1">
          <p className="font-medium">
            <code>{marked(skill.command, wanted)}</code>
          </p>
          <p className="mt-0.5 text-graphite">
            <span className="sr-only">Saves to </span>
            {skill.savesTo}
          </p>
        </div>
      </div>
      {margin && (
        <div className="mb-4 ml-10 self-stretch border-l-2 border-ink pl-4 lg:my-4 lg:ml-0">
          <p className="note">{margin}</p>
        </div>
      )}
    </li>
  );
}

/** The part of a skill's description where the words turn up: "such as a brand asking for rates". */
function excerptFor(description: string, wanted: readonly string[]): string {
  const parts = description.match(/[^.;,]+/g) ?? [];
  const hits = parts.filter((part) => wanted.some((word) => part.toLowerCase().includes(word)));
  return hits.slice(0, 2).map((part) => part.trim()).join(" … ");
}

/** Underlines what was searched for, in pencil. */
function marked(text: string, wanted: readonly string[]): ReactNode {
  if (wanted.length === 0) return text;
  const lower = text.toLowerCase();
  const out: ReactNode[] = [];
  let at = 0;
  while (at < text.length) {
    const next = wanted
      .map((word) => ({ start: lower.indexOf(word, at), word }))
      .filter((hit) => hit.start !== -1)
      .sort((a, b) => a.start - b.start || b.word.length - a.word.length)[0];
    if (!next) break;
    const end = next.start + next.word.length;
    out.push(
      text.slice(at, next.start),
      <mark key={next.start} className="pencil">
        {text.slice(next.start, end)}
      </mark>,
    );
    at = end;
  }
  out.push(text.slice(at));
  return out;
}
