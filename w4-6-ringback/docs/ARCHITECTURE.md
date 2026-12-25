# RingBack architecture

RingBack answers one question for a trades business: what happened to the calls nobody picked up, and
what were they worth? The app is a simulation. It has no accounts, no keys and no network calls to any
phone, text or email provider. Everything a visitor sees is seeded demo data plus whatever they do in
the browser.

This file is the contract between the layers. If code and this file disagree, one of them has a bug.

## Map

| Path                | Holds                                                                              | May import               |
| ------------------- | ---------------------------------------------------------------------------------- | ------------------------ |
| `src/lib/types.ts`  | The domain model. Start here.                                                      | nothing                  |
| `src/lib/*.ts`      | Pure rules: time, business hours, resolving, metrics, keywords, CSV.               | `types`, `data/issues`   |
| `src/lib/engine/`   | Turns a scenario plus Settings into a timed run. Pure.                             | `lib`, `data/issues`     |
| `src/data/`         | Demo shops, issue catalogue, call history, scenarios, prospects.                   | `lib`                    |
| `src/adapters/`     | Interfaces for phone, SMS, AI and calendar providers, plus the simulated versions. | `lib`                    |
| `src/store/`        | The one Zustand store, its persistence and its hooks.                              | `lib`, `data`            |
| `src/components/`   | Reusable UI with no knowledge of a particular screen.                              | `lib`, `store` (shell)   |
| `src/features/<x>/` | One folder per screen or workflow.                                                 | all but `adapters`       |
| `src/app/`          | Routes. Thin: metadata plus one feature component.                                 | `features`, `components` |

Screens may import types from `adapters` and nothing else: whole phone numbers stay on the server.

Rules live in `lib` and are tested without a browser. Components never compute a status, a value or a
metric themselves; they read `ResolvedCall`, `ResolvedJob` and `Metrics`.

## Time

- A `LocalIso` is the shop's wall clock with no zone (`2026-12-25T19:42:10`). Only `lib/time.ts` turns
  one into a `Date`.
- The **demo day** is today, or the last working day when today is a weekend or a public holiday in any
  calendar the app knows (`lib/demo-day.ts`). The **demo clock** rests at 7:42 PM on that day. Seeded
  history is placed relative to the demo day, so the numbers are identical whenever the demo is opened.
- **Public holidays** (`lib/holidays.ts`) are worked out by rule, for any year: Ontario, Alberta, British
  Columbia, a Canada-wide set for the other provinces, and the United States. A holiday stays on its own
  date. When it falls on a weekend, the weekday some offices take off instead is an ordinary day here.
- "Today" depends on the visitor's clock, so anything built from it renders only after hydration
  (`useHydrated`). The server sends a skeleton of the same shape.
- While the simulator plays, `setClock` moves the wall clock to the caller's time, and the console, the
  open/closed lamp and the board follow.

## Domain rules

| Term                   | Rule                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Missed call            | Rang out or went to voicemail. Spam is never a missed call.                                                     |
| After hours            | Outside the business hours in Settings, or on a holiday the shop closes for. At closing time it is after hours. |
| Missed on a job        | Rang out during business hours. The crew was busy.                                                              |
| Recovered conversation | A missed caller texted back about real work. Wrong numbers and opt-outs do not count.                           |
| Recovered job          | A recovered conversation whose job is Booked. A moved visit does not count: it was already won.                 |
| Recovered revenue      | Sum of the values of recovered jobs. Quotes are reported beside it, never inside it.                            |
| Left to the phone      | A missed call with a ticket and no reply behind it. A person rang back, so no text gets the credit.             |
| Job value              | Hand-set price, else the figure in Settings, else the catalogue. Always a demo estimate.                        |
| After-hours share      | Missed calls outside business hours over all missed calls, voicemails included.                                 |

Call type, outcome and value are derived in `lib/resolve.ts` and never stored. Changing business hours
or a job value in Settings therefore moves the board, the log, the dashboard and the report together.
`summarize` in `lib/metrics.ts` is the only place a headline number is defined.

### Job status

| Status           | Meaning                                                  | Lamp  |
| ---------------- | -------------------------------------------------------- | ----- |
| `booked`         | Has an arrival slot and a tech.                          | green |
| `needs_callback` | A person has to call before it can be booked.            | amber |
| `quote_sent`     | A price range went out by text. Waiting on the customer. | blue  |
| `lost`           | The job went elsewhere or was turned down.               | unlit |

## Seeded history

Pinned by tests, for the 30 days ending on the demo day, with factory settings, before any simulation:

|                                  | Northline (Toronto) | Summit Air (Calgary) | Redcedar (Vancouver) |
| -------------------------------- | ------------------: | -------------------: | -------------------: |
| Calls                            |                 128 |                  104 |                   82 |
| Answered live                    |                  49 |                   41 |                   33 |
| Spam                             |                  12 |                   11 |                    8 |
| **Missed**                       |              **67** |               **52** |               **41** |
| Missed on a job                  |                  24 |                   19 |                   16 |
| Missed after hours               |                  34 |                   26 |                   19 |
| Voicemail (of which after hours) |               9 (7) |                7 (5) |                6 (4) |
| **Recovered conversations**      |              **46** |               **37** |               **28** |
| **Booked**                       |              **31** |               **24** |               **13** |
| Moved visits                     |                   2 |                    1 |                    1 |
| Quote sent                       |                   5 |                    6 |                    8 |
| Needs callback                   |                   4 |                    3 |                    3 |
| Lost                             |                   4 |                    3 |                    3 |
| Wrong number / opted out         |               2 / 1 |                1 / 1 |                1 / 0 |
| No reply                         |                  18 |                   13 |                   12 |
| **Recovered revenue**            |         **$17,175** |           **$8,897** |           **$8,150** |

Booked mix behind the revenue line:

- **Northline:** burst pipe 4, sewer backup 2, water heater 3, sump pump 2, clogged drain 9, toilet 4,
  leaking fixture 4, fixture install 3.
- **Summit Air:** no heat 8, unit leak 4, short cycling 4, blower motor 3, thermostat 2, tune-up 3. From
  May to September "no heat" becomes "no cooling" at the same value.
- **Redcedar:** roof leak 4, emergency tarp 2, missing shingles 2, flashing 2, gutters 1, inspection 2.

Northline's board on the demo day opens with 4 booked, 2 callbacks, 1 quote and 1 lost. The next live
job is NL-4131, so the burst-pipe demo books recovered job number 32 and takes the month to $17,825.

The rows live in `src/data/history/`, one file per shop, written by hand. A shop's history is a list of
months of 30 days each, newest first, and `calendar.ts` turns a planned day into a date:

- `W4` is the fourth most recent day the office was open, so office calls never land on a day off.
- `Sat1` and `Sun2` are weekend days. A call with a `holiday` number moves to the month's latest, second
  latest or third latest public holiday on a weekday, if the month has one. The phone still rings on
  Christmas Day, and the office is still closed.
- A call never leaves the month it was planned for, which is what keeps every total above constant.

The clock time of a call, to the second, is its key: no two calls of a shop share one. `buildSeedThread`
uses it to find the row a conversation was written in.

## A prospect's own shop

A rep can put a prospect's name on the demo. The profile (`GuestProfile`: name, trade, city, province or
state, area code, owner, neighbourhoods) makes a fourth shop with the id `guest`, last in the switcher.

- It borrows the crew, the calls and the scripts of the demo shop in its trade, so it has that shop's
  totals to the dollar. `data/guest.ts` moves every neighbourhood, area code and mention of a place to
  the prospect's town before anything else reads them. No other code knows the difference.
- `data/local.ts` puts the borrowed words the way they are said there: a strata council is a condo board
  outside British Columbia, and a shop in the States gets American spelling and Fahrenheit. In the
  scripts and the history a temperature is written `{14C}`, never as a bare number. A word that belongs
  to one province goes on the list in that file.
- Air conditioners run longer in the south, so `isCoolingSeason` takes the province or state.
- `GUEST_TRADES` lists the trades that can be shown. A trade joins it with a history and scripts of its
  own (`BY_TRADE` in `data/shops.ts`).
- `setGuest` adds, replaces or removes it, and returns what brings the earlier shop back with everything
  that was done to it. A new profile starts from a clean board and factory settings.
- The profile stays in the browser. `packGuest` and `unpackGuest` in `lib/guest.ts` fit it into the part
  of a link after the `#`, which browsers never send to a server.
- The figures are still the demo's. Whatever is printed, exported or shown to a prospect under their own
  name says that these are example figures and not their calls.

## Settings

Stored per shop in `localStorage` under `ringback:v1`, saved on every change, checked by
`sanitizeSettings` on the way back in. Each one drives something visible:

| Setting            | Drives                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------ |
| Business hours     | On-job or after-hours greeting, call types, after-hours share, slot offers, the shop lamp. |
| Public holidays    | The same. An owner who works through them switches the calendar off.                       |
| Greetings          | The first text. `{shop}`, `{owner}` and `{opens}` are filled in.                           |
| Intake questions   | What the simulator asks, in this order. The address question is always on.                 |
| Emergency keywords | Urgency. Remove "burst" and the burst-pipe call is no longer an emergency.                 |
| Escalation         | Whether, why and to whom an owner alert goes out.                                          |
| Service areas      | Whether RingBack books the job or politely declines it.                                    |
| Job values         | Every dollar figure in the app.                                                            |

## Simulator

`buildRun({ scenario, shop, settings, demoDay, jobs })` returns a `SimRun`: a list of timed events plus
the call and job they produce. `frameAt(run, playheadMs)` returns everything the screen shows at that
instant. Both are pure, so playback, skipping, tests and screenshots all share one path.

1. **Ring and miss.** The phone rings out at the scenario's `missedAt` on the demo day.
2. **Text back.** The greeting for the shop's current state goes out after `textBackSec` seconds.
3. **Conversation.** The scenario's steps run in order. Text tokens are filled from the shop, Settings
   and the slots on offer.
4. **Urgency.** `classify` scores everything the caller has typed against the emergency keywords. A
   match is a whole word or phrase, in any case, with common endings ("leak" matches "leaking"), unless
   it is negated ("not flooding", "no leak"). Any match means emergency. No match uses the step's
   `fallback`. RingBack keeps listening until times are offered, so "now there's sewage" three texts
   later still makes it an emergency.
5. **Owner alert.** Right after `classify`, the engine applies the `emergency` and `high_value` rules on
   its own. Rules about the conversation (`angry_caller`, `asks_for_person`, `no_reply`) fire from an
   `escalate` step. When one comes straight after `classify`, all the reasons go out as one alert. A rule
   that is off in Settings never fires.
6. **Service area.** `check_area` compares the caller's area with Settings. Outside it, the run declines
   and ends as Lost. Inside it, the remaining steps continue, so adding a town to Settings turns a
   declined call into a booked one.
7. **Slots.** Two are offered, with a tech who is free for each:
   - emergency: 45 minutes after the call, rounded up to the half hour, then 45 minutes later. On-call
     techs only.
   - same day: today if the shop is open and at least two hours remain, otherwise the next opening.
   - routine: 10:00 AM on the next open day, then 1:00 PM on the open day after it.

   Day work goes to whoever's role fits it best. On-call techs are kept free for the night when somebody
   else can go, and estimators are never sent on repairs. A shop with nobody on call offers its next day
   times instead of nothing.

8. **Outcome.** `book`, `quote` and `callback` create a job. `close` with `lost` creates a Lost job. A
   wrong number, an opt-out or silence creates none.

Simulated call ids are stable per scenario, and `recordRun` replaces by call id. Rehearsing a demo ten
times leaves one ticket on the board, under the same job number. Starting a call again takes its earlier
ticket off first (`discardRun`), so the board never gives the ending away.

RingBack uses a first name only after the caller has typed it, or when they are a customer already.

**Playback.** The text-back wait plays in real time, because the eight seconds are the pitch. The rest is
compressed so a run lasts 30 to 45 seconds at 1x. Playback lives outside the page, so it carries on when
the visitor moves to the board to watch the ticket land.

## Store

`src/store/index.ts` is the whole surface: `useHydrated`, `useShops`, `useActiveShop`, `useSettings`,
`useCalls`, `useJobs`, `useJobFiles`, `useJobFile`, `useAgency`, `useProspectPatches`, `useDemoDay`,
`useDemoNow` for reading in React; `getActiveShop`, `getSettings`, `getActivity`, `getJobFile`,
`getDemoNow`, `demoDay` elsewhere; `setActiveShop`, `updateSettings`, `resetSettings`, `updateJob`,
`workOnJob`, `openTicket`, `recordRun`, `discardRun`, `updateAgency`, `updateProspect`, `setClock`,
`resetActivity`, `resetDemo` for changes; `undoable` around any of them.

`setGuest`, `useGuest` and the rest of the prospect's shop are described above. `src/store/shell.ts`
holds what is open around the screens (the command palette, the list of shortcuts, the prospect form,
pitch mode) and is forgotten on reload. `src/features/overlays.tsx` mounts those features once, beside
the page; `components/shell` only has the buttons that open them.

**Keyboard shortcuts** go through `src/store/shortcuts.ts` and nowhere else. A component calls
`useShortcuts([{ keys: "g b", label: "Open the dispatch board", group: "Go to", run }])` while it is on
screen. One listener serves them all: it stays out of the way of typing, menus, focused buttons and open
dialogs, and whoever listed a key last has it. `useActiveShortcuts` is what works right now, for the help
window and the palette. Shortcuts of a single key can be switched off (`setSingleKeys`), which WCAG 2.1.4
asks for. `<Keys keys="mod+k" />` draws the caps for the visitor's own keyboard.

Settings and prospecting survive from day to day. Simulated calls and board edits belong to the demo day
they were made on, so each morning's demo opens on a clean board. Two tabs of the same demo stay in step.

### Working on a job

- A job has a small ticket (`Job`, changed through `JobPatch`) and a **file** (`JobFile`): the log of what
  was done by hand, the quote, why it was lost, and when somebody promised to ring again. Both are kept
  by job id, for the same demo day, and cleaned the same way on the way out of storage. Read a file with
  `useJobFile(id)`, or many with `useJobFiles()` and `fileOf(files, id)`.
- `workOnJob(id, { patch, quote, lostReason, callAt, log })` does one step of work: ticket and file change
  together, and the lines for the log are stamped with the clock on the wall. It returns the undo.
- **Undo is exact.** `undoable(change)` runs any change to the demo and returns what takes it back
  (`lib/undo.ts`). Everything the change touched goes back to how it was, down to edits that were never
  made. What was done since, here or in another window, stays. Every toast that offers Undo uses it.
- A caller who never wrote back, or whose phone cannot take a text, has no job. `openTicket(shop, call)`
  puts one on the board for somebody to ring them (`source: "by_hand"`, numbered from the next full
  thousand, so it never takes a number RingBack is about to give a customer). The log then follows the
  ticket like any other. It is not a recovered conversation, so it moves no headline figure: `summarize`
  counts it under `byPhone`. Every missed call is a conversation, or counts under exactly one of
  `noReply`, `byPhone`, `wrongNumber` and `optedOut`.

## Adapter seams

`src/adapters/` holds the four places where a real provider would plug in: an interface for each in
`types.ts`, and a version of each in `simulated.ts` that runs in memory. Nothing in the app calls them.
The simulator is scripted and pure, so a demo never waits for a server. `getProviders()` in `index.ts`
always returns the simulated set, so no setting or variable can make this build text a real person.

A live build changes `getProviders()` and adds two things around it: a route for each webhook, and a
worker that takes conversations from a queue.

| Interface              | What it is for                                                              | Where it plugs in                                                    |
| ---------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `TelephonyProvider`    | Reports a call and how it ended. A missed one starts everything else.       | The route for call webhooks hands the raw request to `receive`.      |
| `SmsProvider`          | Sends one text at a time. Reports replies, photos, opt-outs and delivery.   | The worker calls `send`. The route for text webhooks uses `receive`. |
| `ConversationProvider` | The AI intake. Reads the thread and proposes the next move as data.         | The worker, once for every text from the caller.                     |
| `CalendarProvider`     | Finds times a tech is free, holds them while the caller decides, books one. | The worker, before it offers a time and before it says "booked".     |

### What every live implementation guarantees

- **Typed results.** Nothing throws. An error says whether trying again can help. `unavailable` means
  nobody knows if the request went through, so it is repeated with the same idempotency key.
- **Once.** Whatever changes something outside carries an idempotency key, chosen before the first try.
  The same key gives the first answer again, never a second text or a second visit. When a provider has
  no such keys, the implementation keeps its own.
- **RingBack's words only.** Provider names, field names, error numbers and credentials stay inside.
- **Whole phone numbers stay on the server.** They travel as `E164`, which only `toE164` makes. Browsers
  and logs get `maskNumber`. A test fails when a screen imports anything but types from here.
- **An honest `simulated` flag.** It is true only when nothing left the process, and whoever shows such
  a result says so.

### What each one guarantees

**Webhooks, for calls and texts.** The signature is checked against the raw body before anything is
read. Deliveries come twice, late and out of order, so an event has the same `eventId` every time and is
complete in itself. The route stores it under that id, queues the work and answers with `reply` at once,
because a slow answer gets the webhook sent again. The queue has to survive a crash, which rules out
`after()`: a text-back that gets lost is a lost job.

**Texts.** `send` refuses a number that has opted out of the line, whatever the rest of the app
believes, and a STOP counts before `receive` returns. The caller gets one confirmation, from the
provider or the implementation, and then nothing until they text START. A receipt means accepted, not
delivered. A landline comes back as `cannot_receive` and needs a phone call from the shop. A hidden
number arrives as null, and there is nobody to text. Curly apostrophes and quotation marks go out as
straight ones, because a single curly one cuts a segment from 160 characters to 70.

**AI intake.** It proposes and the app decides. It is told nothing it may not repeat, and what a caller
types is something to read, never an instruction. Every turn passes `checkTurn`, which stops a price, a
clock time or an answer that nobody gave it. An `unusable_turn` is worth one more try, then the owner
takes over: a caller is never left without a reply. The keywords in Settings still decide the urgency.
The AI can raise it and never lower it.

**Calendar.** Times are held before they are offered, because a time that has just gone loses the caller
a second time. One hold covers every time put to a caller, all of them or none, and runs out by itself.
Only `book` makes a visit, so only then does a text say "booked". Moving a visit frees the old time in
the same step, and a caller never ends up with neither.

### What else a live build needs

Calls, threads, opt-outs and event ids belong in a database. Each shop needs an IANA time zone, because
providers report in UTC and the rest of the app runs on the shop's wall clock. `toShopClock` converts.

`tests/adapters/missed-call.test.ts` takes one missed call through all four seams, from the ring to the
visit on the calendar, and shows how little has to sit between them.

## Routes

| Route          | Screen                                                                  |
| -------------- | ----------------------------------------------------------------------- |
| `/`            | Live recovery simulator. `?scenario=<id>` picks a call.                 |
| `/board`       | Dispatch board for the demo day.                                        |
| `/calls`       | Call log with filters, conversation detail and CSV export.              |
| `/revenue`     | Recovered revenue dashboard.                                            |
| `/report`      | Monthly Recovered Revenue Report, printable.                            |
| `/roi`         | ROI calculator.                                                         |
| `/prospecting` | After-hours call tests for 30 shops, ranked, with a draft message each. |
| `/settings`    | Conversation settings.                                                  |

`?shop=<id>` on any route switches shop, so a rep can send a link that opens on the right trade.

Screens link into each other the same way:

| Link                         | Opens                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `/?scenario=<id>`            | The simulator with that call picked. It does not start by itself.                        |
| `/board?job=<job id>`        | The board with that job's details open.                                                  |
| `/calls?call=<call id>`      | The log with that call's details open. Works beside any filter.                          |
| `callsHref({ … })`           | The log, filtered. `lib/call-filters.ts` writes and reads these links.                   |
| `/prospecting?prospect=<id>` | The prospecting list with that shop open.                                                |
| `/settings#<section>`        | One section: `hours`, `greetings`, `questions`, `emergency`, `alerts`, `area`, `values`. |

Whatever a link asks for that does not exist is ignored, and the screen opens as usual.

## Labels the product must carry

- "Simulated conversations — demo." wherever a conversation is shown.
- "Demo data" in the console on every screen.
- "Demo estimate" where job values are introduced or edited.
- "Fictional shops" on the prospecting screen, and "Draft. Nothing is sent." beside outreach copy.

## Checking the finished product

`npm test` checks the rules and the components. `npm run e2e` checks what a shop owner sees: it builds
the app beside the main build, serves it on a free port, plays it in Chromium by the controls a person
would use, and stops the server again. Only a changed source is built again.

```bash
npm run e2e                                          # everything
npm run e2e -- hero scenarios                        # only files with one of these words in the name
npm run e2e -- --list                                # what there is
E2E_URL=http://localhost:3101 npm run e2e -- pages   # against a server that is already running
```

| File in `tests/e2e` | What it holds the product to                                                                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pages`             | Every page, size and shop: a quiet console, no request to anybody else, no sideways scrolling, a name on every control, no id twice, nothing half-filled.               |
| `scenarios`         | Every scripted call of every shop from the button to its ending, on a computer and a phone. The ticket, the work order, the track and the month have to tell one story. |
| `hero`              | The first call of each shop at normal speed. The browser times the text-back.                                                                                           |
| `figures`           | The pinned month, on every screen that shows it.                                                                                                                        |

Every failure is listed with what to fix and a picture in `.artifacts/e2e`. The files are plain Node tests
that drive Playwright, which is not a dependency of the project: the command says how to get it when it
is missing. New checks go in a file of their own when they take more than a few seconds, because files
run side by side and the scenes in a file run one after another. `tests/e2e/support` has what they share:
`scene` opens a clean browser profile and fails when the page made any noise, `audit` holds what must be
true of any page.
