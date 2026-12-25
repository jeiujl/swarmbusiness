# Design language: blue pencil on paper

Editors mark drafts in blue pencil. CreatorOS is an editor for creators, and everything it makes is a draft, so the whole interface comes from that desk: paper, a blue pencil, margin notes and a printer's rule.

Four rules carry the identity. If a screen follows them it will look like this product.

1. **Black is the creator's words. Blue is CreatorOS.** Transcripts, bios and drafts are soot black. Marks, reasons, suggestions and actions are ink blue. Nothing else is coloured: no red, green, amber or second accent. Severity is shown with words and with ink versus graphite.
2. **Dashed means draft. Solid means approved.** A generated piece of copy sits in a sheet with a dashed blue border. When the creator approves it the border turns solid. Nothing in the product ever says "posted", "sent" or "scheduled" as a state.
3. **Notes sit in the margin.** When CreatorOS comments on someone's words, the words are on the left, a vertical blue line runs beside them, and the notes are on the right in Fraunces italic. On a phone the notes move under the words and keep their blue line.
4. **Every score is a ruler.** One component, `Ruler`, everywhere: a grey mark for before, a blue mark for now. No donuts, gauges, progress bars, star ratings or coloured pills.

## Colour

| Token | Hex | Use |
|---|---|---|
| `paper` | `#FAF7F2` | Page background |
| `sheet` | `#FFFEFB` | Surfaces that hold writing, inputs |
| `well` | `#F1ECE2` | Hovers, tracks, quiet panels |
| `rule` | `#DFD8CB` | Lines that only separate |
| `edge` | `#8F8676` | Lines you interact with: input borders, ruler ticks |
| `soot` | `#1B1916` | The creator's words, headings |
| `graphite` | `#5F594F` | Everything said about them |
| `ink` | `#1F3FB5` | The blue pencil |
| `ink-deep` | `#152D87` | Ink, pressed or on `wash` |
| `wash` | `#E5EAF8` | The blue pencil laid flat: selection, current page |

Tailwind's stock palette is removed, so `bg-gray-100` or `text-red-500` compile to nothing. One theme only, light.

## Type

| Face | Where |
|---|---|
| Fraunces | Headings, and margin notes in italic (`note`) |
| Inter | Everything in the interface, and the creator's copy |
| Geist Mono | Scores, points, timecodes and step numbers (`figures`). Commands and file names (`code`). Nothing else |

Sizes use Tailwind's names with this product's values: `text-xs` 12.5, `text-sm` 13.5, `text-base` 15, `text-lg` 17, `text-xl` 20, `text-2xl` 26, `text-3xl` 34, `text-4xl` 46, `text-5xl` 68. The creator's copy is `text-lg`. A page has one `h1` (`text-3xl` on phones, `text-4xl` from `lg` up) and at most one `text-5xl` score. Copy stays under about 70 characters a line.

## Shape and depth

- Sheets and labels: `rounded-sm`, like cut paper. Things you press: `rounded-md`. Phones: `rounded-phone`.
- Only things that float cast a shadow: the phone preview, menus, dialogs. Sheets have a border instead.
- Space comes from a 4px grid. Sections on a page are 40 to 56px apart; things that belong together are 8 to 16px apart. The gap shows what belongs together, so don't put a box around everything.

## Layout

```
wide (lg and up)
┌──────────────┬──────────────────────────────────────────────────┐
│ CreatorOS 13 │ [- Draft-only — nothing is posted or sent -]  … │  sticky
│ Maya  ⌄      ├──────────────────────────────────────────────────┤
│ 1 Voice Lock │ Bio Audit                                        │
│ 2 Bio Audit  │ See what your bio scores…              ┌───────┐ │
│ 3 Hook Lab   │                                        │ phone │ │
│ …            │ words on a sheet      │ margin notes   │ sticky│ │
│ More tools   │                       │                └───────┘ │
│ Library      │                                                  │
└──────────────┴──────────────────────────────────────────────────┘

narrow
┌──────────────────────────────┐
│ CreatorOS 13        ☰        │  sticky
│ Draft-only — nothing is …    │  always visible, full sentence
├──────────────────────────────┤
│ 2 of 7  Bio Audit            │
│ sheet                        │
│ │ note                       │
│ phone preview                │
├──────────────────────────────┤
│ Back            Next: Hooks  │
└──────────────────────────────┘
```

Text is left aligned, and a page is at most 71rem wide so the header, the words and the phone share both edges. The numbers 1 to 7 on the main steps are real: it is a sequence. Don't number anything that isn't.

## Phone previews

- They are pictures of what the draft would look like, not a working app. Buttons inside a phone (`Follow`, hearts) are plain text with `aria-hidden`, never real buttons.
- Never invent numbers. Followers, likes and views show as short grey bars, because we don't know them.
- A phone's screen is 360 of its own pixels wide, however big the picture is, so lines break where they would in someone's hand. It has a plain camera hole, no logo, and a grey bar for the time.
- The profile preview uses the exact bio text with its line breaks, and cuts to "more" where Instagram would.
- The reel preview is 9:16. It plays the script beat by beat with the on-screen text inside the safe area (clear of the top 14%, the bottom 24% and the right-hand 14%).
- There is no footage yet, so the reel is a storyboard: what to film is a sketch in blue pencil, because that is CreatorOS's suggestion, and the words are the creator's. A carousel's pictures are notes in a dashed box for the same reason.

## Motion

One orchestrated moment: when a voice is locked, the pencil marks draw themselves across the transcript and the rulers settle. Everything else moves only in answer to the person using it (a menu opening, a score sliding to its new place). `prefers-reduced-motion` turns all of it off, and the result must read the same without it.

## Words

- Sentence case everywhere. No all-caps labels, no small label above a heading, no "A · B · C" strings, no arrows stuck to button text.
- A button says what happens: "Copy bio", "Approve", "Draft another take". The word stays the same all the way through: "Copy" leads to "Copied".
- Explain in plain words what something is. No "unlock", "supercharge", "seamless" or anything else the De-AI Pass would flag. No exclamation marks.
- Two strings are fixed and come from `lib/skills/catalog.ts`: the badge "Draft-only — nothing is posted or sent" and the label "Draft — not sent". Everywhere else, use a full stop or a comma instead of a dash.
- An empty page says what to paste and where. An error says what to do next.
- Scores, timings and retention curves are estimates. Say so once, near the number.

## Quality floor

Works from 360px wide with no sideways scrolling. Every target is at least 44px tall on touch screens. Everything works from the keyboard with a visible focus ring, in reading order. Form fields have real labels. Text contrast is at least 4.5 to 1. Changes that matter are announced with `aria-live`. Icons only where they replace words that wouldn't fit; draw them inline as simple SVG strokes, no icon library.
