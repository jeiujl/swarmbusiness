import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { describe, expect, it } from "vitest";
import { rulesEngine } from "@/lib/engine";
import { findSlots } from "@/lib/engine/text";
import type { DraftStatus, SkillId, StudioOutputs } from "@/lib/engine/types";
import { contentPackFilename, contentPackMarkdown } from "@/lib/export/content-pack";
import { MAYA } from "@/lib/fixtures/maya";
import { createRun } from "@/lib/studio/pipeline";
import { blankWorkspace, workspaceFromSeed } from "@/lib/workspace/seed";
import type { CreatorWorkspace } from "@/lib/workspace/types";
import { HARD_TEXTS } from "../fixtures/voices";

const KEYS: Record<SkillId, keyof StudioOutputs> = {
  "voice-cloner": "voice",
  "bio-auditor-0-to-100": "bio",
  "hook-scorer": "hooks",
  "reel-scriptwriter": "reel",
  "niche-series-finder": "series",
  "de-ai-humanizer": "humanize",
  "comment-reply-drafter": "comments",
  "dm-reply-drafter": "dms",
  "carousel-architect": "carousel",
  "competitor-teardown": "teardown",
  "retention-editor": "retention",
  "cta-bridge-builder": "cta",
  "content-calendar-planner": "calendar",
};

function outputsFor(workspace: CreatorWorkspace): StudioOutputs {
  const run = createRun(workspace, rulesEngine);
  const all = Object.entries(KEYS).map(([skill, key]) => [key, run.get(skill as SkillId)]);
  return Object.fromEntries(all) as StudioOutputs;
}

const maya = () => workspaceFromSeed(MAYA);
const pack = (workspace: CreatorWorkspace) => contentPackMarkdown(workspace, outputsFor(workspace));

const render = (markdown: string) => renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, markdown));
const count = (html: string, tag: string) => (html.match(new RegExp(`<${tag}[ >]`, "g")) ?? []).length;
const headings = (markdown: string) => markdown.split("\n").filter((line) => /^## /.test(line)).map((line) => line.slice(3));
const section = (markdown: string, title: string) => {
  const from = markdown.indexOf(`\n## ${title}`);
  const next = markdown.indexOf("\n## ", from + 5);
  return markdown.slice(from, next === -1 ? undefined : next);
};

/** Every id that has a decision attached to it. */
function draftIds(outputs: StudioOutputs): string[] {
  return [
    ...outputs.bio.rewrites,
    ...outputs.hooks.hooks,
    outputs.reel,
    outputs.humanize,
    ...outputs.comments.drafts,
    ...outputs.dms.drafts,
    outputs.carousel,
    outputs.retention,
    ...outputs.cta.options,
  ].map((draft) => draft.id);
}

describe("content pack", () => {
  const workspace = maya();
  const text = pack(workspace);

  it("opens with the draft-only rule and the dates it covers", () => {
    const [title, statement, dates] = text.split("\n\n");
    expect(title).toBe("# Content pack: Maya (@maya.ai.demo)");
    expect(statement).toMatch(/^> Draft-only — nothing is posted or sent\./);
    expect(dates).toBe("Covers Monday 4 January 2027 to Sunday 17 January 2027.");
  });

  it("puts what needs the creator first, then everything in a steady order", () => {
    expect(headings(text).map((title) => title.replace(/: Maya.*/, ""))).toEqual([
      "What still needs you",
      "Voice profile",
      "Bio",
      "Ranked hooks",
      "Reel script",
      "Series ideas",
      "De-AI pass",
      "Comment replies",
      "Message replies",
      "Carousel",
      "Teardown",
      "Retention edit",
      "Call to action",
      "Calendar",
    ]);
  });

  it("never says anything went out", () => {
    const own = text.replace(/^>.*$/gm, "");
    expect(own).not.toMatch(/\b(?:has been|was|were|is|are|will be) (?:posted|sent|published|scheduled)\b(?! or)/i);
    expect(own).not.toMatch(/\bscheduled\b/i);
  });

  it("quotes each comment and marks every reply as a draft", () => {
    const replies = section(text, "Comment replies");
    for (const comment of workspace.comments) expect(replies).toContain(comment.author);
    const written = outputsFor(workspace).comments.drafts.filter((draft) => draft.reply !== "").length;
    expect(replies.match(/Draft — not sent\. Not approved yet\./g)).toHaveLength(written);
    expect(section(text, "Message replies")).toContain("Sends you to a site that isn't Instagram");
  });

  it("shows both bio scores and where the points are", () => {
    const { before, rewrites } = outputsFor(workspace).bio;
    const bio = section(text, "Bio");
    expect(bio).toContain(`### Now: ${before.score.total} out of 100`);
    expect(bio).toContain(`| Total | ${before.score.total} | ${rewrites[0]!.score.total} | 100 |`);
    for (const line of before.score.lines) expect(bio).toContain(`| ${line.label} | ${line.earned} |`);
  });

  it("nests the voice profile one level down", () => {
    const voice = section(text, "Voice profile");
    expect(voice).toContain("\n### Tone\n");
    expect(voice).not.toMatch(/^# /m);
  });
});

describe("the creator's own decisions", () => {
  it("lists every open fact once, with where it's needed, until it's filled in", () => {
    const workspace = maya();
    const before = section(pack(workspace), "What still needs you");
    expect(before).toContain("- [app name], for the comment replies");
    expect(before).toContain("- [mic name], for the message replies");

    workspace.slotValues = { "app name": "Fernlight Notes" };
    const text = pack(workspace);
    expect(section(text, "What still needs you")).not.toContain("[app name]");
    expect(section(text, "Comment replies")).toContain("It was Fernlight Notes.");
  });

  it("has nothing left to ask when every fact is in and every draft is approved", () => {
    const workspace = maya();
    const outputs = outputsFor(workspace);
    const open = [...JSON.stringify(outputs).matchAll(/\[([a-z][^[\]\n"]{1,60})\]/gi)].map((match) => match[1]!.trim().toLowerCase());
    workspace.slotValues = Object.fromEntries(open.map((label) => [label, "done"]));
    workspace.statuses = Object.fromEntries(draftIds(outputs).map((id): [string, DraftStatus] => [id, "approved"]));
    const needs = section(contentPackMarkdown(workspace, outputs), "What still needs you");
    expect(needs).toContain("Nothing. Every fact is filled in and every draft is approved.");
  });

  it("only needs one version approved when there are several to choose from", () => {
    const workspace = maya();
    const outputs = outputsFor(workspace);
    expect(section(contentPackMarkdown(workspace, outputs), "What still needs you")).toContain("- Bio: none of the 3 approved yet");
    workspace.statuses = { [outputs.bio.rewrites[1]!.id]: "approved" };
    const text = contentPackMarkdown(workspace, outputs);
    expect(section(text, "What still needs you")).not.toContain("- Bio:");
    expect(section(text, "Bio")).toContain(`The rewrite it's compared with scores ${outputs.bio.rewrites[1]!.score.total} out of 100.`);
  });

  it("uses the edited words and says they were edited", () => {
    const workspace = maya();
    const outputs = outputsFor(workspace);
    const [first] = outputs.comments.drafts;
    workspace.edits = { [first!.id]: "It was Fernlight. Don't paste the call in.", [outputs.reel.id]: "One line. That's the reel." };
    workspace.statuses = { [first!.id]: "approved" };
    const text = contentPackMarkdown(workspace, outputs);
    expect(section(text, "Comment replies")).toContain("Draft — not sent. Approved, with your edits.\n\n```text\nIt was Fernlight. Don't paste the call in.\n```");
    expect(section(text, "Comment replies")).not.toContain(first!.reply);
    expect(section(text, "Reel script")).toContain("```text\nOne line. That's the reel.\n```");
  });

  it("leaves archived drafts out and says how many", () => {
    const workspace = maya();
    const outputs = outputsFor(workspace);
    const [a, b] = outputs.comments.drafts;
    workspace.statuses = { [a!.id]: "archived", [b!.id]: "archived", [outputs.carousel.id]: "archived" };
    const text = contentPackMarkdown(workspace, outputs);
    expect(text).toContain("Left out: 3 drafts you archived.");
    expect(text).not.toContain(a!.reply);
    expect(section(text, "Carousel").trim()).toBe("## Carousel\n\nArchived, so it's left out.");
    expect(section(text, "What still needs you")).not.toContain("Carousel");
  });

  it("says when somebody is made up, and only then", () => {
    expect(pack(maya())).toContain("Maya is made up.");
    expect(pack({ ...maya(), isDemo: false })).not.toContain("made up. This is the demo");
  });
});

describe("a workspace with nothing in it", () => {
  const text = pack(blankWorkspace("blank", "", ""));

  it("skips what's empty in one line, with no empty tables", () => {
    for (const title of ["Voice profile", "Bio", "Reel script", "Series ideas", "De-AI pass", "Comment replies", "Message replies", "Carousel", "Teardown", "Retention edit", "Call to action"]) {
      const [, , ...body] = section(text, title).trim().split("\n");
      expect(body, title).toHaveLength(1);
    }
    for (const table of text.matchAll(/^\| --- .*$/gm)) expect(text.slice(table.index + table[0].length)).toMatch(/^\n\| /);
  });

  it("still opens with the draft-only rule", () => {
    expect(text).toMatch(/^# Content pack\n\n> Draft-only — nothing is posted or sent\./);
  });
});

/** Things people paste that try to be Markdown, HTML or a link. */
const HOSTILE: readonly string[] = [
  ...Object.values(HARD_TEXTS).map((item) => item.slice(0, 400)),
  "| a | b |\n|---|---|\n| 1 | 2 |",
  "```\n# not a heading\n```\n## A heading?",
  "``````` seven ``` three",
  "~~~\ncode\n~~~",
  "[click me](javascript:alert(1)) ![pixel](https://evil.example/p.png) <javascript:alert(1)>",
  "[app name]: javascript:alert(1)\n\n[app name]",
  "Setext\n======\n\nAnother\n---",
  "> quoted\n> # heading in a quote\n- [x] done\n- [ ] not done\n1. one\n* star\n+ plus",
  "https://insta-verify.example/login www.evil.example me@evil.example &#106;avascript:alert(1) &lt;b&gt;",
  '<details><summary>x</summary>\n\n# hi\n\n</details> <!-- hidden --> <a href="javascript:alert(1)">x</a>',
  "\\`\\`\\` \\| \\[a\\](javascript:alert(1)) \\",
  "[a][b] [^1]\n\n[^1]: note\n[b]: https://evil.example",
  "***bold*** __under__ _it_ ~~gone~~ snake_case_name",
  "# one\n## two\n### three",
];

function overrunBy(text: string): CreatorWorkspace {
  const workspace = maya();
  const line = text.replace(/\n/g, " ");
  return {
    ...workspace,
    creator: { name: line, handle: line },
    transcripts: [...workspace.transcripts, { id: "extra", title: text, text }],
    selectedTranscripts: [...workspace.selectedTranscripts, "extra"],
    bio: { displayName: line, handle: line, bio: `I bake. ${text}`, link: line },
    brief: { topic: text, claim: text, did: text, found: text, stakes: text, takeaway: text },
    hookCandidates: [text],
    chosenHook: text,
    humanizeText: `I bake. ${text}`,
    comments: [
      { id: "c1", author: text, text },
      { id: "c2", author: "x", text: `Which app was it? ${text}` },
    ],
    dms: [
      { id: "d1", from: text, text },
      { id: "d2", from: "y", text: `Do you do weddings? ${text}` },
    ],
    competitorPosts: [{ id: "p1", account: text, kind: "caption", text: `I bake. ${text}` }],
    retentionScript: `I bake. ${text}`,
    cta: { content: `I bake. ${text}`, goal: "save", offer: text },
    slotValues: { "app name": text },
  };
}

describe("text that tries to take over the document", () => {
  it.each(HOSTILE.map((item) => [item.slice(0, 40).replace(/\s+/g, " "), item]))("keeps %j as words", (_, item) => {
    const workspace = overrunBy(item);
    const outputs = outputsFor(workspace);
    const reply = outputs.comments.drafts[1]!;
    workspace.edits = { [reply.id]: `Edited: ${item}`, [outputs.carousel.slides[1]!.id]: item, [outputs.calendar.entries[0]!.id]: item };
    const html = render(contentPackMarkdown(workspace, outputs));

    expect(count(html, "h1")).toBe(1);
    expect(count(html, "h2")).toBe(14);
    for (const tag of ["a", "img", "script", "details", "iframe", "input", "del", "sup", "b"]) expect(count(html, tag), tag).toBe(0);
    for (const [, body = ""] of html.matchAll(/<table>([\s\S]*?)<\/table>/g)) {
      const widths = [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, row = ""]) => count(row, "th") + count(row, "td"));
      expect(new Set(widths).size, body.slice(0, 200)).toBe(1);
    }
  });

  it("keeps an edited reply exactly as it was typed", () => {
    const workspace = maya();
    const outputs = outputsFor(workspace);
    const typed = "Use ``` for code | and # for a heading, <b>obviously</b>.";
    workspace.edits = { [outputs.comments.drafts[0]!.id]: typed };
    const html = render(contentPackMarkdown(workspace, outputs));
    expect(html).toContain("Use ``` for code | and # for a heading, &lt;b&gt;obviously&lt;/b&gt;.\n</code>");
  });

  it("shows a link so it can be read and not opened", () => {
    const workspace = { ...maya(), dms: [{ id: "d1", from: "help.desk", text: "Verify here: https://secure-verify.example/login" }] };
    const text = pack(workspace);
    expect(text).toContain("> Verify here: `https://secure-verify.example/login`");
    expect(render(text)).not.toContain("<a ");
  });

  it("takes out characters that make text read backwards", () => {
    const workspace = { ...maya(), comments: [{ id: "c1", author: "a", text: "photo\u202Egnp.exe\u202C\u0007" }] };
    expect(pack(workspace)).toContain("> photognp.exe\n");
  });
});

describe("content pack filename", () => {
  const named = (name: string, handle = "", extra: Partial<CreatorWorkspace> = {}) => contentPackFilename({ ...blankWorkspace("ws1", name, handle), label: "", ...extra });

  it("is the creator and the first day", () => {
    expect(contentPackFilename(maya())).toBe("content-pack-maya-2027-01-04.md");
    expect(named("Élodie & Co.")).toBe("content-pack-elodie-co-2027-01-04.md");
  });

  it("falls back until it finds letters it can use", () => {
    expect(named("مريم", "maryam.bakes")).toBe("content-pack-maryam-bakes-2027-01-04.md");
    expect(named("🔥", "😂")).toBe("content-pack-ws1-2027-01-04.md");
    expect(named("🔥", "😂", { id: "✨" })).toBe("content-pack-creator-2027-01-04.md");
  });

  it("is always safe to save", () => {
    for (const name of [...Object.values(HARD_TEXTS), "../../etc/passwd", "con", "a/b\\c:d*e?f\"g<h>i|j", ".hidden"]) {
      const file = named(name, name, { calendar: { weeks: 2, postsPerWeek: 3, startDate: name, focus: "trust" } });
      expect(file).toMatch(/^content-pack-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/);
      expect(file.length).toBeLessThan(80);
    }
  });
});

it("finds no gap in the pack's own words", () => {
  const workspace = maya();
  workspace.slotValues = Object.fromEntries(findSlots(pack(workspace)).map((slot) => [slot.label.toLowerCase(), "done"]));
  expect(findSlots(pack(workspace)).map((slot) => slot.token)).toEqual([]);
});
