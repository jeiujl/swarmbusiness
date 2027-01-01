# OrderDesk Pro

Contractors order parts the way people talk: half a part number in a text message, a scanned form, "same as last time but double the wire". Someone at the distributor's counter turns that into an order by hand, looks up stock at three branches, and tries to remember what the margin should be.

OrderDesk reads the message, matches every line to the catalog, checks stock, offers a substitute when an item is short, and stops any price that falls under the margin floor. A person checks the result next to the original and approves it with one click. Out comes a branded quote and a file the ERP can import.

The matching is plain, deterministic code that runs in the browser. It needs no server, no keys and no network, and it can say why it chose each item.

- To show it to somebody, read [DEMO.md](DEMO.md).
- To connect it to something, read [docs/api.md](docs/api.md).

## Quick start

You need Node 22 or newer.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. For the version that ships:

```bash
npm run build
npm start
```

There is nothing to configure. Work is saved in the browser, and the API runs on an embedded sandbox database until you give it a real one.

## What is in it

| Screen | Address | What it is for |
|---|---|---|
| Workbench | `/`, `/rfq/RFQ-2041` | The request on the left, the order we made of it on the right |
| Inbox | `/inbox` | The day's requests, sorted by what to do next |
| Morning run | `/inbox/run` | Many requests in one sitting: read, decide, approve, done |
| Approvals | `/approvals` | Prices under the floor, for a manager to answer |
| Quotes | `/quotes`, `/quotes/Q-10431` | Every quote on file, and the sheet the customer gets |
| Catalog | `/catalog`, `/catalog/import` | 750 items with stock, prices and substitutes, and a price file import |
| Margin rules | `/margin-rules` | Floors by category and account tier, with their effect on real orders |
| Reports | `/reports` | Six reports as PDF, HTML and CSV |
| ROI | `/roi` | What it is worth, worked out from numbers you can change |
| Connections | `/connections` | What ties the app to an ERP and to email, how each one stands and how to set it up |
| API | `/connections/api` | Keys, a console to try every call, the reference |

Press `mod+k` for the command palette, `?` for the shortcuts and `shift+p` for pitch mode.

## How it works

    document -> engine -> order -> quote

1. A pasted text, an email, a PDF or a spreadsheet becomes a `SourceDoc`: plain text plus who sent it and when.
2. `runEngine(input, book)` returns lines, each with the exact characters it was read from, the matching item, a confidence from 0 to 100 and the reasons for it.
3. The engine's answer plus what a person changed make a `WorkingOrder`. It is worked out again every time and never stored, so no two screens can disagree.
4. Approving freezes the order into a `Quote`. What happens later (sent, won, lost, exported, revised) is added as events.

The browser and the API use the same code for all four steps.

## Map of the code

```
src/app            pages and API routes
src/components     one folder per screen, plus ui (shared controls) and charts
src/data           the demo company: catalog, accounts, requests with answer keys, history
src/lib            the rules of the desk, without any interface
  types.ts         the shared model. Start here
  engine/          reading and matching
  intake/          files and pasted text into documents
  order.ts         engine answer + decisions = order, and order = quote
  desk.ts, store.ts   what is saved in this browser, and everything derived from it
  pricing.ts, stock.ts   margin floors and availability
  export/          quotes, ERP files and reports
  roi.ts           the savings model
  commands.ts      one registry behind the palette, the shortcuts and the shortcut sheet
src/server         database, API keys, email and ERP hand-off
drizzle            SQL migrations
scripts            eval, sample PDFs, database and key tools
tests              unit, api, e2e
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build`, `npm start` | Production build, and running it |
| `npm run lint`, `npm run typecheck`, `npm test` | ESLint, TypeScript, unit and API tests |
| `npm run check` | All of the above and a build |
| `npm run eval` | Scores the engine against requests with known answers |
| `npm run test:e2e` | Browser tests and the visual audit, against a production build |
| `npm run samples` | Rebuilds the sample PDFs in `public/rfqs` |
| `npm run db:generate` | Writes a migration after a change to `src/server/db/schema.ts` |
| `npm run db:migrate`, `npm run db:seed` | Prepares a Postgres database |
| `npm run api:key` | Creates an API key |

## Tests

**Unit and API** (`npm test`). The API tests call the real handlers on an embedded database. Set `TEST_DATABASE_URL` to run the same tests on Postgres, and a few more that need a real one.

**Engine scores** (`npm run eval`). Every seeded request has an answer key written by hand: the right item, the right quantity, the exact words. The script reports how many lines were found, how many were right, and how often each confidence band was right. A second set of 40 harder requests in `tests/fixtures/held-out.ts` was used for practice, so its score flatters the engine. The unseen set is reported in `DEMO.md`.

```bash
npm run eval -- --failures            # every miss, with what was expected
npm run eval -- --only=RFQ-2041       # one request
npm run eval -- --ci                  # exits 1 when the demo requests miss a target
```

**In a browser** (`npm run test:e2e`). Build first. Playwright needs Chromium once: `npx playwright install chromium`. There are two projects:

```bash
npm run build
npm run test:e2e -- --project=flows   # uses the app the way people do, and opens every exported file
npm run test:e2e -- --project=audit   # opens every screen at five widths and measures it
```

The audit looks for sideways scrolling, text that is cut off or printed over other text, buttons too small for a finger, small or pale text, missing names, duplicate ids, skipped heading levels, focus that cannot be seen, and things that move after the page has loaded. Screenshots go to `test-results/audit`, or wherever `AUDIT_OUT` points; `AUDIT_WIDTHS=390,1440` limits the widths. `tests/e2e/audit/self-check.spec.ts` shows it a page full of flaws first, to prove that it would have noticed.

To test a server that is already running, set `E2E_BASE_URL`.

## Environment

Everything on the desk works with no environment variables. Each one you add switches something on, and the Connections page says what is missing. They are described in [.env.example](.env.example).

## Deployment

Any host that runs Next.js 16 on Node will do. Set `DATABASE_URL` to a Postgres database, run `npm run db:migrate`, then deploy. The full checklist is in [docs/api.md](docs/api.md).

## Data, names and licences

Pecatonica Supply Co., its people, its customers and their requests are made up. Emails use the reserved `.example` domain and phone numbers the reserved 555-01xx range. Manufacturers and their part numbers are real and belong to their owners, who have no connection with this project. Costs, prices, stock and lead times are illustrative.

The interface is set in Public Sans and Source Serif 4, both under the SIL Open Font License 1.1. The licence is in [src/fonts/LICENSE.txt](src/fonts/LICENSE.txt).
