/**
 * Every page in the studio, in one list. The side nav, the mobile step bar, the
 * Back and Next links, and the command palette all read it, so adding a page
 * here is all it takes to make it reachable.
 */
export interface NavItem {
  href: string;
  label: string;
  /** Position in the main flow, or null for tools you dip into. */
  step: number | null;
  group: "flow" | "tools" | "library";
  /** One sentence for the palette and the page header. */
  summary: string;
  /** Extra words people might type to find it. */
  keywords: string;
}

export const NAV: readonly NavItem[] = [
  {
    href: "/",
    label: "Voice Lock",
    step: 1,
    group: "flow",
    summary: "Paste three of your reels. Every draft after this sounds like you.",
    keywords: "transcripts tone profile phrases avoid banned words",
  },
  {
    href: "/bio",
    label: "Bio Audit",
    step: 2,
    group: "flow",
    summary: "See what your bio scores, and what a better one looks like.",
    keywords: "score rewrite profile 100 keywords proof",
  },
  {
    href: "/hooks",
    label: "Hook Lab",
    step: 3,
    group: "flow",
    summary: "Three openings, scored and ranked. Add your own to compare.",
    keywords: "first line opening score curiosity",
  },
  {
    href: "/reel",
    label: "Reel Writer",
    step: 4,
    group: "flow",
    summary: "A timed script in your voice, with the words for the screen.",
    keywords: "script beats caption on-screen text",
  },
  {
    href: "/series",
    label: "Series Finder",
    step: 5,
    group: "flow",
    summary: "Ideas you could repeat for months, taken from what you already do.",
    keywords: "niche ideas episodes fact or hype",
  },
  {
    href: "/de-ai",
    label: "De-AI Pass",
    step: 6,
    group: "flow",
    summary: "Marks the phrases that sound like a machine and rewrites them.",
    keywords: "humanize delve game-changer em dash",
  },
  {
    href: "/replies",
    label: "Comment & DM Drafts",
    step: 7,
    group: "flow",
    summary: "Replies drafted by intent. You copy them, you send them.",
    keywords: "inbox comments messages dms collab lead spam",
  },
  {
    href: "/carousel",
    label: "Carousel",
    step: null,
    group: "tools",
    summary: "Plan a carousel slide by slide, from hook to ask.",
    keywords: "slides swipe",
  },
  {
    href: "/teardown",
    label: "Competitor Teardown",
    step: null,
    group: "tools",
    summary: "Paste posts from your niche. See the patterns and the gaps.",
    keywords: "competitors analysis formats gaps",
  },
  {
    href: "/retention",
    label: "Retention Editor",
    step: null,
    group: "tools",
    summary: "Find where viewers drop off, then tighten the script.",
    keywords: "watch-through pacing drop-off",
  },
  {
    href: "/cta",
    label: "CTA Bridge",
    step: null,
    group: "tools",
    summary: "An ask that grows out of what you just said.",
    keywords: "call to action save share follow",
  },
  {
    href: "/calendar",
    label: "Calendar",
    step: null,
    group: "tools",
    summary: "Two to four weeks of drafts, mixed by format and goal.",
    keywords: "plan schedule weeks content",
  },
  {
    href: "/skills",
    label: "Skills Library",
    step: null,
    group: "library",
    summary: "The 13 skill files, and how to install them in Claude Code.",
    keywords: "install claude code skill.md",
  },
];

export const FLOW = NAV.filter((item) => item.step !== null);

/** The nav item for a path, ignoring query strings and trailing slashes. */
export function navItemFor(pathname: string): NavItem | undefined {
  const path = pathname.split("?")[0]!.replace(/\/+$/, "") || "/";
  return NAV.find((item) => item.href === path) ?? NAV.find((item) => item.href !== "/" && path.startsWith(`${item.href}/`));
}
