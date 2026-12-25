# RingBack

RingBack is a missed-call recovery and after-hours revenue desk for home-service businesses. When a
plumber, an HVAC company or a roofer misses a call, RingBack texts the caller back within seconds, asks
what is wrong, works out how urgent it is, books the job, and shows the owner what the call was worth.

This is a demo you can put in front of a shop owner on a cold call. **Everything in it is simulated.** No
call, text or email is ever sent, and it needs no API keys, no account and no database. The shops, callers
and prospects are fictional, and every job value is a demo estimate you can change.

## Start it

You need Node 20.9 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 and press **Simulate missed call**. For a live call with a prospect, run the
production build instead, which is faster:

```bash
npm run build
```

```bash
npm start
```

[DEMO.md](DEMO.md) has the 60-second script to read while it plays.

## What is in it

| Screen                   | What it does                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Simulator `/`            | Pick a call and watch it happen: missed, texted back, replied, qualified, booked. The job lands on the board while the prospect is still looking.         |
| Board `/board`           | Today's recovered jobs: booked, needs callback, quote sent, lost. With urgency, tech and arrival time.                                                    |
| Calls `/calls`           | Every call with its outcome. Filter, search, read the conversation, export to CSV.                                                                        |
| Revenue `/revenue`       | Missed calls, conversations, booked jobs, recovered revenue, after-hours share and how fast the first text went out.                                      |
| Report `/report`         | The Recovered Revenue Report for the owner, to print, save or forward.                                                                                    |
| ROI `/roi`               | What missed calls cost a shop, worked out with its own numbers.                                                                                           |
| Prospects `/prospecting` | For agencies: 30 fictional shops called after 6 PM, ranked by opportunity, each with a draft message to copy. Nothing is sent.                            |
| Settings `/settings`     | Business hours, first texts, intake questions, emergency words, owner alerts, service area and job values. Every change shows in the next simulated call. |

Three demo shops come with it: Northline Plumbing & Drain in Toronto, Summit Air Heating & Cooling in
Calgary and Redcedar Roofing in Vancouver. Switch between them at the top of the screen. The demo always
opens at 7:42 PM on the last working day, so the numbers are the same whenever you give it. **Reset demo**
in the menu beside the clock puts everything back.

Settings, board changes and simulated calls stay in the browser (`localStorage`). Nothing is uploaded.

## Adapter seams

RingBack is built so that real providers can take the place of the simulated ones. The app never talks to
a provider itself. Four interfaces in [`src/adapters/types.ts`](src/adapters/types.ts) stand between them:

| Interface              | What a live version has to do                                                          | Simulated version                                         |
| ---------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `TelephonyProvider`    | Check and translate the webhooks that report a call and how it ended.                  | [`simulated.ts`](src/adapters/simulated.ts)               |
| `SmsProvider`          | Send one text, once. Report replies, photos, opt-outs and delivery.                    | [`simulated.ts`](src/adapters/simulated.ts)               |
| `ConversationProvider` | Read the thread and propose the next step: ask, offer times, book, quote or hand over. | [`simulated-intake.ts`](src/adapters/simulated-intake.ts) |
| `CalendarProvider`     | Find times a tech is free, hold them while the caller decides, book one.               | [`simulated.ts`](src/adapters/simulated.ts)               |

`getProviders()` in [`src/adapters/index.ts`](src/adapters/index.ts) decides which set is used. What every
live version has to guarantee (typed errors, nothing sent twice, opt-outs that always hold, whole phone
numbers that never leave the server) is written down under "Adapter seams" in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and
[`tests/adapters/missed-call.test.ts`](tests/adapters/missed-call.test.ts) takes one missed call through
all four.

The browser cannot reach a provider even by mistake: the content security policy in
[`next.config.ts`](next.config.ts) only lets it talk to the app itself.

## Working on it

| Command             | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | Development server                                                   |
| `npm run build`     | Production build                                                     |
| `npm start`         | Serve the production build                                           |
| `npm test`          | Unit and component tests                                             |
| `npm run e2e`       | The finished product in a real browser, screen by screen             |
| `npm run typecheck` | TypeScript, strict                                                   |
| `npm run lint`      | ESLint                                                               |
| `npm run format`    | Prettier                                                             |
| `npm run side`      | A second dev server or build beside the first, for trying things out |

Two documents hold the rest. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) is the contract between the
layers: the rules, the seeded numbers and how a simulated call is put together.
[docs/DESIGN.md](docs/DESIGN.md) is the visual language and the component catalogue.

- **Change a demo shop, its calls or its scripts:** `src/data/`. Tests pin the monthly totals, because a
  rep says them out loud.
- **Change a rule** (what counts as missed, after hours or recovered): `src/lib/`. Screens never work out
  a number themselves.
- **Add a screen:** a thin page in `src/app/`, and a folder in `src/features/`.

Built with Next.js (App Router), React, TypeScript, Tailwind CSS and Zustand. Fonts and icons are part of
the project, so it works without an internet connection.
