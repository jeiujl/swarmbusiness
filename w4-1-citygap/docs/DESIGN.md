# Design

CityGap looks like a sheet from a city planning office: warm paper, ink linework, one red pencil. The map is the product. Panels are the notes in its margin.

## Colour carries meaning

| Token | Means | Never used for |
| --- | --- | --- |
| `signal` (vermilion) | Opportunity: heat on the map, vacant storefronts, the winning business, spending a new shop could win | Buttons, links, errors, decoration |
| `sage` | A category that already has enough shops | Success messages |
| `ink`, `ink-2`, `ink-3` | Text, linework, controls, primary buttons | |
| `caution`, `danger` | A condition to check, and a failure. Always with an icon and words | Data |

Vermilion fills are for marks. When text must be vermilion, use `signal-ink`, which passes contrast. Text otherwise stays in ink, with a coloured mark beside it.

Ramps: `heat-1` to `heat-5` for opportunity and leakage, `tone-1` to `tone-5` for income and population, `balance-1` to `balance-5` from full (sage) to underserved (vermilion). Both themes define every token, so use tokens and night mode follows.

Seven categories need telling apart on a map, which is more than colour can do. `CategoryMark` gives each one a shape: square for groceries, circle for food, triangle for fitness, cross for care, diamond for laundry, hexagon for pharmacy, half moon for childcare.

## Type

- **Fraunces** (`font-serif`): headlines, place names, verdicts.
- **Inter** (`font-sans`): everything you operate or read in passing.
- **IBM Plex Mono** (`figure` utility): figures only, so digits align. Never for labels.
- **Fraunces italic** (`font-water`): names of water on the map, as on printed charts.

Sizes: `text-micro` 11, `caption` 12, `body` 13, `lead` 15, `title` 17, `heading` 22, `display` 30, `hero` 44. Nothing smaller than 11 px.

## Layout

- Separate with space first, then a hairline rule. A border on four sides means the thing can be picked up: a dialog, a popover, a tooltip, a text field. Panels are not stacks of cards.
- Corners are 2 to 5 px. Shadows appear only on things that float.
- Numbers line up in columns, right-aligned, with the unit in the header.
- Works from 360 px wide. On a phone the map fills the screen and panels rise over it as a sheet.
- Targets are at least 24 px, and 44 px on touch layouts.

## Charts

- Bars are at most 20 px thick with a 2 px gap between them, square at the baseline.
- One axis. Label the bars that matter and leave the rest to hover and focus.
- Demand is an ink outline. What local shops capture is filled ink. What a new shop could win is vermilion.
- Hover adds detail and never holds the only copy of a number.

## Motion

State changes take 100 to 150 ms. One moment is allowed to be a show: the citywide run, where each storefront fills in as its result arrives. Everything stops moving under `prefers-reduced-motion`.

## Words

Plain, specific and short. Sentence case everywhere. Say what a control does ("Simulate all storefronts") and keep the same words in the message that follows ("Simulated 237 storefronts").

| Say | Not |
| --- | --- |
| Storefront, vacant storefront | Vacancy record, unit asset |
| Business type | Use, use case |
| Opportunity score | Rating, index |
| Spending that leaves, leakage | Outflow |
| Winnable spending | Recoverable gap |
| Unmet spending | Whitespace |
| Neighborhood | Area, zone |

Avoid labels in capitals, small labels above headings, dots between facts ("A · B · C"), arrows after link text and dashes used as punctuation. The dataset notice is the one exception, because its wording is fixed.

An empty screen says what to do next. An error says what happened and how to fix it. Neither apologises.

## Figures people will act on

Every screen and report shows the dataset badge. Ranges come before single numbers when money is projected. "Modeled" appears wherever a figure could be mistaken for a fact. Addresses are illustrative and never described as listings.
