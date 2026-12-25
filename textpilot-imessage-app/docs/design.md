# Design

## The idea

**The page is the conversation.** TextPilot has no app to show off, so the thread is the product, the demo and the call to action, all at once.

A text that hasn't been sent yet is a tinted bubble. Tap one anywhere on the page and it turns blue, lifts off and lands in the thread. Presets, quick replies, "try this" prompts and FAQ questions all work the same way. That is the one bold move. Everything around it stays quiet.

Two people read this site: someone deciding whether they would text this thing, and someone deciding whether it is a business. Both should have sent a text within ten seconds of arriving.

## Type

| Role | Face | Token |
| --- | --- | --- |
| Hero, section titles, big figures | Instrument Serif, regular | `font-display` with `text-hero`, `text-title`, `text-heading` |
| Everything else | Inter (variable, optical sizing on) | `text-lede`, `text-body`, `text-small`, `text-note` |
| Inside the phone | Inter at literal iOS point sizes: 17/22 body, 15/20 secondary, 13/18 footnote, 11/13 caption | written in px |

- Sentence case everywhere, including buttons and labels.
- One serif size per section. The serif never drops below 24px.
- A headline is one colour, one weight and one style. No italic or coloured word picked out.
- Figures that line up use `tabular-nums`.
- Text columns stay under 68 characters.

## Colour

Paper, fog and ink, plus one accent: the blue of a sent message. Tokens live in `src/app/globals.css` and switch with `data-theme`.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `paper` | `#ffffff` | `#000000` | page |
| `fog` | `#f5f5f7` | `#161617` | alternating bands, quiet panels |
| `raised` | `#ffffff` | `#1d1d1f` | things that sit on fog |
| `ink`, `ink-2`, `ink-3` | `#1d1d1f` `#6e6e73` `#86868b` | `#f5f5f7` `#a1a1a6` `#86868b` | text, secondary text, large or decorative text only |
| `action` | `#0071e3` | `#0071e3` | the one solid button per view |
| `link` | `#0066cc` | `#2997ff` | links |

- Blue means "send". Use it for the primary action, sent bubbles and links, and nothing else.
- Tinted bubbles (`tone="tint"`) mean "you could say this". Never use the tint as decoration.
- iOS system colours (`ios-*`) appear only inside the phone, its cards and the companion drawer, where iOS would use them.
- `ink-3` fails contrast for body text. Use it at 24px and up, or for things that aren't text.
- Dark mode is true black with raised greys. Check every surface in both.

## Layout

- Container: `max-w-[75rem]`, side padding 20px on phones, 32px on tablets, 40px from 1024 up.
- Left-aligned by default. Centre only the moments that stand alone, such as the final call to action.
- Sections are separated by space and by switching between paper and fog. Not by boxes, rules or cards.
- Section padding: 96px on phones, 144px from 768 up. The space above a heading is always larger than the space below it.
- Corners are nested: inner radius = outer radius − padding. Large panels 28px, controls 12px or fully round.

### Hero

```
≥ 1280   headline, lede, email      ┌──────────┐┄┄┄┄┄┄┄┄┄┄┄┐
         six unsent texts           │  phone   │  what it   ┊
                                    │          │  remembers ┊
                                    └──────────┘┄┄┄┄┄┄┄┄┄┄┄┘
                                      tray slides out from behind the phone

1024–1279  text | phone, companion as a side sheet

< 1024     headline, one short lede, phone (its top half is above the fold),
           then the email field and the unsent texts.
           A glass composer sits at the bottom of the screen, like Messages.
```

The phone is drawn at its true size, 402 × 874pt inside a 432 × 903pt body, and scaled with a transform, so every measurement inside it is a real iOS point.

## Motion

- Motion answers an action and shows what changed. A bubble flies because you sent it. A row lights up because it was just learned.
- One orchestrated moment on load: the composer types "Book dinner for 4 Friday" by itself, sends it, and stops at "Want it?" so the visitor's first tap is "Book it". Any input takes over instantly.
- Nothing fades or slides in on scroll. Content is there when you arrive.
- Springs come from `src/lib/motion.ts`. CSS uses `ease-ios` for sheets and `ease-spring` for small pops.
- Animate transform and opacity only. If height has to change, animate a wrapper's transform or let the layout spring do it.
- With reduced motion on, every state still appears, just without travel.

## Voice

Plain, warm, specific, brief. Written for someone holding a phone.

- Say what happens. "Add to Contacts" downloads a contact card. "Join the waitlist" joins the waitlist.
- Specific beats impressive. "Osteria Lena, Friday at 7:30, table for 4" beats "seamless dining experiences".
- TextPilot speaks as "I" in the thread. The page calls it "TextPilot" or "it".
- Contractions, curly quotes, no exclamation marks, no em dashes. Full stops in sentences, none on labels.
- Errors say what went wrong and what to do next. Empty states invite the first action.
- Words we don't use: seamless, effortless, powerful, unlock, supercharge, elevate, revolutionise, AI-powered, magic.

## Honesty

This is a demo with a waitlist, and it says so.

- No invented customers, press logos, ratings, user counts, queue positions or countdowns.
- Sample quotes are labelled as samples where they appear, not in a footnote.
- Every business, person and price in the thread is fictional. Phone numbers use 555-01XX.
- Numbers about the visitor come from what they did (`handled(world)`).
- If something wasn't stored, sent or booked, the interface says so.
- Prices, referral rewards, retention rules and forecast assumptions are placeholders until someone approves them. Mark them in code with `PLACEHOLDER`.

## Things this site doesn't do

All-caps labels. A small label above every heading. Middle dots between facts. Arrows after link text. Icon-in-a-circle feature grids. Rows of identical rounded cards. Gradient blobs. Glass on anything that isn't floating over content. Fade-up on scroll. Monospace for flavour. Badges, sparkles or emoji as decoration.

## iOS 26 reference

Measured from screenshots at 402pt wide.

**Hardware.** Screen 402 × 874, corner radius 62. Body 432 × 903, corner radius 77, about 14.5pt of bezel and band. Dynamic Island 126 × 37, 14pt from the top. Status bar 54pt; safe areas 62 top, 34 bottom. Home indicator 139 × 5, 8pt from the bottom.

**Messages header.** Back and video buttons are 44pt glass circles at y 62 with 16pt margins. The avatar is 60pt, centred, at y 61. Below it, overlapping by 5pt, a 32pt glass capsule with the name in 15pt semibold and a small chevron. There is no solid bar: content scrolls underneath and dissolves into a progressive blur.

**Bubbles.** 17/22 text, 14 × 7.5 padding, radius 18.5, so one line is 37pt tall. Widest 74% of the thread. 4pt between bubbles from one sender, 15pt between senders. Only the last bubble of a group has a tail. The blue is a gradient fixed to the screen: lighter near the top, deeper near the composer.

**Typing.** A 59 × 40 pill with three 9.6pt dots at 13.2pt spacing, plus two tail circles (12pt and 6pt) at the bottom left.

**Composer.** A 42pt glass circle with a plus, then a 42pt glass field reading "iMessage" with a microphone. With text in it the microphone becomes a blue circle with an arrow. It floats 25–28pt from the sides, lower and tighter when the keyboard is up.

**Scrolling.** Bubbles are joined by soft springs. Each one lags by `delta × min(1, distance from finger / 1500)` and settles in under a second. It should be felt more than seen.
