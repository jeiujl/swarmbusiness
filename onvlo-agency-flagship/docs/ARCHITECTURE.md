# How it fits together

A map for whoever changes this next. `DESIGN.md` covers how things look and read. This covers
what the parts are, who may call whom, and where the truth lives.

## Pages

| Route | The question it answers | What it is |
| --- | --- | --- |
| `/` | What do you sell? | The pitch: hero, positioning, two live demos, real projects, rates, human review, calculator, booking, questions |
| `/desk` | Who checks the work? | A sample morning at the review desk. The visitor settles what the system would not guess |
| `/statement` | What do I get at the end of the month? | A sample month of finished work, on paper, with exports |
| `/presenter` | | The presenter's notes for pitch mode, in a window of their own. Not indexed |
| `/api/*` | | See `docs/API.md` |

Pages are prerendered. Anything personal to a visitor (a prospect's link, their statement, the
filters in the address) is read in the browser after the page is running.

## Layers

```
config      prices, costs, contact details, anchors      plain values, no imports from below
content     words and sample lines the page prints        plain values
lib         engines, models, stores                       no components
data        the sample client's jobs                      uses config and lib types
components  what is on screen                             uses everything above
server      database, keys, email, language model         never imported by a component
app         routes and API handlers                       thin: they call components or server
```

An engine is pure TypeScript: no React, no browser, no clock, no randomness. Dates and seeds are
passed in. That is what lets the page, the API and the tests run the same code and get the same
answer.

| Engine | Reads | Gives |
| --- | --- | --- |
| `lib/lead-desk` | An enquiry and the house rules | Facts with their evidence, a score, a decision, a reply |
| `lib/document-desk` | A quote request, invoice or order | Type, lines matched to the catalogue, findings, doubts |
| `lib/roi` | Volumes, minutes, salaries | What the work costs with people and by the job |
| `lib/ledger` | Jobs | Filtering, sorting, counting, totals |
| `lib/reports` | Any of the above | PDF, HTML and CSV |

## A job

One shape, `Job` in `lib/ledger/types.ts`, is used by the queue, the statement, the reports, the
API and the database. An open job is a `QueueItem`: the same job with its payload, which is the
thing that arrived.

- **waiting** has something doubtful in it. **ready** does not. Both are open.
- **accepted** is on the statement and billed at the rate card's price.
- **sent-back** is on the statement at nothing.
- `flags` say why a person had to look. They come from the engines, never from hand.
- `reviewSeconds` is human review: our reviewer's time, measured. It is our cost and never on a
  client's bill.

## Where state lives

| State | Where | For how long |
| --- | --- | --- |
| The visitor's statement and projection | `lib/statement`, in memory | Until the page is reloaded |
| The prospect in a personalised link | `lib/personalization`, session storage | Until the tab is closed |
| Filters on `/desk` and `/statement` | The address, through `lib/ledger/use-job-query` | As long as the link |
| Commands and shortcuts on offer | `lib/commands` | While the component offering them is on screen |
| Clients, jobs, bookings, estimates | Postgres, when `DATABASE_URL` is set | See `docs/API.md` |

## What leaves the browser

Nothing a visitor types into a demo is sent anywhere. Three things talk to the server, each after
the visitor presses something that says so: reading open times, booking a call, and saving or
emailing an estimate.

## Talking across parts

Parts do not import each other's components. They use:

- `requestDesk({ desk, sample, run })` to load and run a sample in a demo on the home page.
- `updatePersonalization(...)` to change the prospect while the page is open.
- `addStatementLine(...)` when a visitor approves a job, anywhere.
- `useCommands([...])` to put something in the palette and on a key while it is on screen.
- `SectionLink` and `anchors` to go to a section, from any page.
