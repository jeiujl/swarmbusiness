# Architecture

## Three layers

```
src/lib/sim/    the engine      pure functions, no browser, no clock of its own
     ↓
store.ts        the live thread   decides when each step happens
     ↓
src/components/ the page          phone, dock, drawer, landing, share: all read one store
```

The engine takes a `World` and some text and returns a list of `Step`s. The store plays those steps in real time. Everything on the page reads the same `world`, which is why the drawer updates while the reply is still being typed.

Given the same day and the same inputs, the engine always produces the same conversation. Shared links, reload recovery and tests all rely on that: they keep only the inputs and replay them.

### Engine map

| File | What's in it |
| --- | --- |
| `types.ts` | `World`, `Message`, `Card`, `Memory`, `Nudge`, `CalendarEvent`, `Task`, `Step`, `Input`, `Ask` |
| `clock.ts` | time maths and wording. Times are UTC milliseconds standing in for wall-clock time: never use local `Date` getters on them |
| `when.ts` | reads dates, times, repeats and party sizes out of text |
| `data.ts` | the seeded world: presets, contacts, restaurants, receipt, flight, parcel, call |
| `world.ts` | `createWorld`, `applyStep`, `receive`, lookups (`memory`, `event`, `nudge`, `task`, `eventsOn`, `conflict`), `handled` |
| `reply.ts` | what an answer means: yes, no, wait, "I'll do it", or not an answer at all. The consent rule lives here |
| `scenarios/` | one file per preset, each with its card, its open questions and the follow-ups they understand; `outbound.ts` is every message to someone else |
| `skills.ts` | reminders, calendar, tasks, messages to people, sums, memory, product questions |
| `brain.ts` | `plan(world, text, scenario?)`: picks who answers, keeps track of open questions. `ring(world, key)`: something came due |
| `simulate.ts` | `step`, `tap`, `simulate(base, inputs)`: the same thing with no waiting |
| `summary.ts` | `summarize(card, now)` and `describe(message, now)`: any message in plain words |
| `store.ts` | the live runner and all UI state |
| `page.ts` | how the page sends texts from outside the phone |

### Nothing happens without a yes

The product's one promise is that it asks before it books, buys, sends or erases. The engine keeps it like this:

1. A reply that needs a decision leaves an `Ask` open (`world.ask`). Only the handler for that ask can act on it, and only when `reply.ts` reads the text as a yes **to that question**.
2. "Book it" is a yes. "Sure, I guess", "book it if there's parking", "you decide" and "would you?" are not. Those get the question put again, in words that only leave room for a yes or a no.
3. Changing the subject doesn't answer the question or lose it. It moves to `world.parked`, still listens for changes ("make it 8"), and comes back when it's named ("the table"). A stray "yes" after a detour never spends money: it gets asked again.
4. When nothing else understands a text, the open question may guess what it meant, but a guess can only change the offer. It never counts as a yes.

Handlers get a `pass` that says how sure they have to be: `"now"` for the question that's open, `"before"` for one they wandered away from (the text has to say what it's about), `"last"` for that final guess. A new ask that does something real needs an entry in `stake()` in `reply.ts`. `tests/unit/consent.test.ts` walks every suggested reply six deep, says no in all the ways people do, and fails if anything goes out.

Asks ending in `-set` or `-done` (`event-set`, `fare-done`) aren't decisions. They remember what was just done, so "make it 2" and "cancel it" land on the right thing.

## The store

```ts
import { useSim, sim } from "@/lib/sim/store";

const offers = useSim((s) => s.world.offers); // in components, select narrowly
sim().send("Remind me to call Mom at 6");      // anywhere else
```

| State | Meaning |
| --- | --- |
| `world` | the conversation and everything it has changed |
| `ready` | false on the server and first paint, true once the visitor's own date is in |
| `draft`, `ghost` | composer text; `ghost` while the page is typing it, not the visitor |
| `typing`, `busy` | dots showing; a reply still on its way |
| `touched` | the visitor has done something themselves |
| `launch` | `{ messageId, from }`: that bubble should fly in from `from` (viewport pixels) |
| `immersive` | full-screen Messages, on small screens |
| `phoneInView`, `dock` | whether the big phone is visible; whether the dock is open as a thread |
| `tray` | the companion beside the big phone is out (1280 and up) |
| `drawer` | the companion as a sheet: `{ open, section }`, section is `memory`, `nudges`, `calendar` or `tasks` |
| `focus` | `{ on: "message" \| "item", id, n }`: scroll to it and highlight it |
| `undo` | `{ label }` while the last removal can be taken back |

| Action | |
| --- | --- |
| `boot({ date?, pace? })` | once, after mount. Sets the visitor's date and restores a thread kept from this tab |
| `send(text, { from?, scenario?, auto? })`, `play(id, from?)` | send a text. A new text finishes the current reply first |
| `typeAndSend(text, opts)`, `interrupt()` | type into the composer letter by letter; stop doing that |
| `setDraft`, `react(messageId, tapback)`, `toggleTask(key)`, `forgetMemory(key)`, `cancelNudge(key)`, `undoLast()`, `reset()` | things done by hand |
| `setTray(open)`, `setDrawer(open, section?)`, `focusItem(id)`, `focusMessage(id)`, `clearFocus()`, `clearLaunch()`, `setImmersive(on)`, `setPhoneInView(on)`, `setDock(open)`, `setPace(n)` | UI |

From outside the phone, use `textFromPage(text, { el, scenario })` or `playFromPage(id, el)` from `@/lib/sim/page`. They work out which thread is on screen (full-screen Messages, the phone, or the dock) and where the bubble leaves from. `<UnsentText text="…" scenario="dinner" />` is the ready-made button.

The same file has `showCompanion(section?)` and `showItem(id)`, which open the companion wherever it fits: the tray if the phone is on screen and the window is wide enough, the sheet otherwise.

Always select the smallest slice of state you need. `useSim((s) => s)` re-renders on every keystroke.

### Cards

`Card` is a union of twelve kinds. A card message has a `rev` that goes up when a later step patches it, so the same card changes in place: "Holding" becomes "Booked".

| Kind | States | From |
| --- | --- | --- |
| `reservation` | held, booked, released | dinner |
| `fare` | watching, dropped, booked | flight |
| `split` | draft, requested, paid | receipt |
| `outbound` | draft, scheduled, sent, replied, discarded | any message to someone else |
| `briefing`, `agenda` | | briefing, calendar questions |
| `tracking` | moving, delivered | package |
| `prep` | | call |
| `event` | added, moved, cancelled | calendar |
| `reminder` | set, done, cancelled | reminders |
| `facts`, `link` | | lists, memory, product questions |

## Components

| Export | From | Where it goes |
| --- | --- | --- |
| `LivePhone` | `components/phone/LivePhone` | the hero, once. Boots the store, runs the opening demo, reports `phoneInView`, opens full-screen Messages on small screens. Its box is the scaled size; it fits the parent's width and `--phone-max-h` |
| `ThreadDock` | `components/phone/ThreadDock` | the shell, once. The thread when the phone isn't on screen |
| `PhoneFrame` | `components/phone/PhoneFrame` | the hardware on its own, with any children as the screen |
| `StaticThread` | `components/phone/StaticThread` | a read-only thread from `Message[]`, for sections and shared pages |
| `MessageCard` | `components/phone/cards/MessageCard` | one card, `{ card, now }` |
| `CompanionTray` | `components/drawer/CompanionTray` | the hero, once. Slides out from behind the phone from 1280 up. Fills its slot; its first `--tray-tuck` (40px) sits under the phone |
| `CompanionSheet` | `components/drawer/CompanionSheet` | the shell, once. Every other case: side sheet, or bottom sheet on small screens |
| `CompanionButton` | `components/drawer/CompanionButton` | opens the drawer and counts what's new |
| `ShareStudio` | `components/share/ShareStudio` | the `#share` section |
| `Shell` | `components/shell/Shell` | the root layout. Everything that floats above every page |

### Shared helpers

| Helper | From | Does |
| --- | --- | --- |
| `goToShare()` | `lib/share/open` | closes whatever is open and scrolls to the share studio |
| `myCode()`, `arrivedFrom()` | `lib/share/referral` | the visitor's referral code; the code they arrived with, sent along with a waitlist sign-up. Browser only |

### Routes

| Route | |
| --- | --- |
| `POST /api/waitlist` | `{ email, source?, ref?, website? }` (`website` is a honeypot) → `200 { ok: true, stored }`. `stored: false` means nothing is connected and the interface must say so. Errors are `{ ok: false, error }` with 400, 413, 415 or 429 |
| `GET /api/contact` | the TextPilot contact card, `text/vcard` |
| `/s/[data]` | a shared conversation, replayed from its inputs |
| `/r/[code]` | a referral link, forwards to `/?ref=code` |

### Page anchors

`#top` `#how` `#less` `#control` `#voices` `#share` `#pricing` `#waitlist` `#faq`. The engine links to `#pricing` and `#control`.

### DOM contract

Tests, focus and pitch mode find things by these. Keep them stable.

| Element | Hook |
| --- | --- |
| big phone, dock, full-screen thread | `data-testid="phone"`, `"dock"`, `"immersive"` |
| the list of messages | `role="log"`, named "Messages with TextPilot" |
| a message | `data-message-id`, `data-from="me\|pilot"`, `data-kind="text\|photo\|card\|marker"` |
| a card | `data-card={kind}`, `data-state={state}` |
| composer | textbox named "Text TextPilot"; button named "Send" |
| quick replies | `data-testid="offers"`, each one a button |
| typing dots | `data-testid="typing"` |
| page presets | `data-preset={scenarioId}` |
| drawer | `data-testid="companion"`; rows `data-item-id={id}` and `data-item={key}` |

### URL flags

| Flag | Effect |
| --- | --- |
| `?auto=0` | no opening demo |
| `?pace=0` | replies arrive instantly |
| `?ref=CODE` | arrived from someone's referral link |

## Next.js 16 notes

- Cache Components is on: pages prerender, and anything that reads the request, the clock or randomness has to sit inside `<Suspense>` or run after mount.
- `new Date()`, `Date.now()`, `Math.random()` and `crypto.randomUUID()` during render break prerendering. Get the date from `world.now`, or in an effect.
- Route segment options `runtime` and `dynamic` are not available. `params` and `searchParams` are promises.
- `node_modules/next/dist/docs/` has the documentation for the installed version. It differs from older guides.

## Styles

Tailwind 4, configured in `src/app/globals.css`. Component CSS that utilities can't express goes in a plain `.css` file beside the component, with class names prefixed by the component's area (`phone-`, `drawer-`). Import motion from `motion/react`. Icons outside the phone come from `@phosphor-icons/react` (`/dist/ssr` in server components); glyphs inside the phone are drawn to match iOS.
