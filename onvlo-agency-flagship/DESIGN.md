# Design

What the site is made of and the rules that keep it one piece. Read this before changing
anything visual.

## The idea

**Black is work in progress. White paper is finished work. Hatching means a person needs to
look.**

Onvlo Studio sells finished jobs, so the site is built around the document a client gets for
them: the statement of finished work. It is the only white object on a black site. The hero
headline ends up printed on it, each demo ends by adding a line to it, and the booking section
prints the visitor's own.

White is therefore earned. A panel, a pane or a page turns white at the moment work is done and
approved, never as decoration. Hatching appears only on something the system is unsure of and
disappears when a person settles it.

## Colour

Pure monochrome. Tailwind's default palette, radii and shadows are switched off in
`src/app/globals.css`, so only these exist.

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#000000` | Page |
| `surface` | `#0A0A0A` | A panel that needs to separate from the page. Rare: prefer a hairline |
| `ink` | `#FFFFFF` | Headlines, values, active controls |
| `ink-2` | `#D8D8D8` | Body copy, labels |
| `ink-3` | `#9A9A9A` | Notes, inactive controls. The lightest text allowed |
| `line` | `rgba(255,255,255,.14)` | Hairlines. Not text, not the only edge of a control |
| `paper`, `paper-ink`, `paper-ink-2`, `paper-line` | white, black, 64% and 14% black | The same system on paper |

Set `data-paper` on any white region. Every ink token turns over inside it, so `text-ink`,
hairlines, fields, filters, buttons, focus rings and selection work on white as they are. Set
`data-canvas` on anything black that sits inside a white region.
`hatch` and `hatch-paper` are background utilities; keep text off the lines by giving it a solid
`bg-canvas` or `bg-paper` behind it. Never rely on hatching alone: say what needs checking.

## Type

- **Instrument Serif italic** (`Display`, or the `headline` utility) for headlines. Whole lines,
  never one accented word inside a sans headline.
- **Inter** for everything people read or press. Body 16px, notes 14px, nothing smaller than 13px.
- **Geist Mono** (`figures` utility, always tabular) for figures only: times, prices, counts,
  codes, and source text the engine is quoting. Never for labels or prose.

Sizes: `text-display-1` is the hero only. `text-display-2` for section titles,
`text-display-3` and `-4` inside sections, `text-lede`, then `text-base` and `text-sm`.
`text-metric-1` and `text-metric-2` are for big figures. Keep copy under 70 characters a line.

## Layout

- `Section` gives the top rule, gutter and rhythm; `SectionHead` the title and one paragraph.
  Use the `page` utility for anything full width, and 12 columns from `lg`.
- Left aligned. Structure comes from hairlines, space and size, not from boxes.
- No cards in a row, no icon rows, no centred stacks, no rounded corners.
- Phones get their own layout, not a squeezed one. Check 360, 390, 768, 1024, 1280, 1440, 1920.

## Motion

Crisp, short, and only when something happens.

- Interface changes: 140 to 260ms, `ease-crisp`. Nothing bounces.
- Headlines rise once and rules draw once. Those are built into `Display` and `Rule`.
- Scroll scenes are tied to the scroll position through `useScrollScene`, which writes `--p`
  from 0 to 1. Always write `var(--p, 1)`, so the finished state is what shows without scripting.
- No fade-and-slide entrance on every block, no parallax, no scroll-jacking, no cursor effects,
  no looping decoration.
- Hidden starting states live only under
  `@media (scripting: enabled) and (prefers-reduced-motion: no-preference)`.
- Animate `transform`, `opacity` and `clip-path`. Never layout properties.

## Components

| Import | What it is |
| --- | --- |
| `ui/display` `Display` | Headline. `lines`, `as`, `size` 1 to 4, `immediate` for the hero |
| `ui/section` `Section`, `SectionHead` | Section shell and its title |
| `ui/rule` `Rule` | Hairline that draws once |
| `ui/button` `Button`, `ButtonLink` | `variant` `solid` (one per view) or `line` |
| `ui/section-link` `SectionLink` | Link to a home page section from any page. Use it instead of `href="#…"` |
| `ui/fields` `TextField`, `TextArea`, `NumberField`, `Choice`, `Check` | Form controls. Labels are always visible |
| `ui/filters` `FilterToggles`, `FilterMenu`, `SearchField` | Live filters. Each option says how many jobs it would leave |
| `ui/statement-sheet` `StatementSheet` | The full statement. `SheetStrip`, `SheetTable` and `sheetInset` are its parts, for the hero |
| `ui/statement-slip` `StatementSlip` | How a demo ends: one line on the statement |
| `ui/logo` `Logo`, `LogoMark` | Mark and name |

## Shared state

| Import | What it does |
| --- | --- |
| `lib/statement` | `addStatementLine()` when a visitor approves a job; `useStatement()`; `setProjection()` from the calculator. In memory only |
| `lib/review-clock` `useReviewClock` | Measures the seconds a visitor spends checking. The figure on the statement is always measured |
| `lib/personalization` `usePersonalization` | The company and figures from a prospect's link |
| `lib/desk-requests` | Lets a shortcut or a presenter load a sample into a demo |
| `lib/ledger/types`, `lib/ledger/query` | What a job is, and one tested way to filter, sort, count and total them |
| `lib/ledger/use-job-query` | The filters of the page being looked at, kept in its address |
| `lib/commands` `useCommands` | Offers commands and shortcuts while a component is on screen. The palette and the shortcut list read from it |
| `lib/motion` | `useScrollScene`, `useSeen`, `useInView`, `useMediaQuery`, `useReducedMotion` |
| `lib/format`, `lib/csv`, `lib/browser` | Figures, CSV, downloads, copying |

Prices come from `config/rate-card.ts` and nowhere else. What a job costs us, and so every
margin quoted, comes from `config/unit-economics.ts`.

## Words

- Plain, specific, sentence case. Say what a thing does before saying why it is good.
- One word per idea: **job**, **desk**, **statement**, **human review**, **accepted**. The main
  action is always **Book a call**.
- **Human review** is the time our reviewer spends on a job after the system has done its part.
  Investors call it HURT, human review time. It is our cost: it comes out of our margin and never
  goes on the client's bill. In the demos the visitor sits in the reviewer's chair. It is not the
  same as the client's own **approval** of what goes out in their name.
- Buttons say what happens: "Approve and send", not "Submit".
- Errors say what is wrong and how to fix it. Empty states say what to do.
- US English and US dollars. Canadian addresses and towns are fine in samples.
- Not allowed: all-caps labels, small labels above headlines, arrows on links or buttons, words
  joined by middle dots, 01/02/03 unless it is a real sequence, em dashes, exclamation marks,
  emoji, icons, and words like seamless, unlock, supercharge, revolutionize, game-changing.

## Honesty

This page is used to sell, so nothing on it may be untrue.

- No invented clients, results, testimonials, logos or counts. Sample data says it is sample.
- The demos run real rules in the browser on whatever is typed. Say so, and say what the full
  build adds. Never fake a wait or claim a model is running when it is not.
- Nothing is sent from a demo. Say that where it could be misread.
- Quotes are exact, short, credited and linked.
- Worked examples are labelled as worked examples, with their inputs shown.
- Setup is quoted separately, before anything is built. Say so wherever a monthly figure is
  totalled.

## Floor

- Works by keyboard, with visible focus and focus moved sensibly when content changes.
- Results are announced through a polite live region.
- Text is at least 4.5:1, and control edges at least 3:1.
- Targets are at least 44px on touch screens.
- Readable without scripting, usable with reduced motion, no sideways scroll at 320px.
- Same output on server and client: no dates, randomness or `window` during render.
