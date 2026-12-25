# RingBack design language

RingBack should look like it was bolted to the wall of a dispatch office. The canvas is a dark steel
console, the content is white work paper, and lamps show what is live.

## The idea

The simulator page reads left to right as the recovery itself: pick a call, watch the text thread, watch
the work order fill in, watch the ticket land on the board. One element ties it together and is the
thing people should remember: the **recovery track**, five wired lamps that light in order as a missed
call becomes a booked job.

    (o)------------(o)------------(o)------------(o)------------(o)
    Missed         Texted back    Replied        Qualified      Booked
    7:42:10 PM     7:42:18 PM     7:42:41 PM     7:43:52 PM     7:44:20 PM

It appears at three scales: full width on the simulator, five small dots on each row of the call log, and
as the funnel on the revenue dashboard.

The one flourish is the rubber stamp that hits the work order when a job books. Everything else stays
quiet.

## Colour

Tokens live in `src/app/globals.css`. The default Tailwind palette is switched off, so an unlisted
colour simply does not exist.

- **Navy** is the building: canvas `navy-950`, console `navy-900`, edges `navy-800` and `navy-700`.
- **White** is work: anything you read or edit sits on a white panel.
- **Safety orange** (`hivis`) means one of three things: act here, RingBack is talking, or after hours.
  Never decoration. Lettering on it is always `navy-950`; white on orange fails contrast.
- **Lamps** are red, amber, green and blue. A lamp is a shape, never a text colour, and always has a word
  beside it. An unlit lamp is a hollow ring.
- **Emergency** is the only solid red block in the product.

| Status         | Lamp         | Text on white | Tint        |
| -------------- | ------------ | ------------- | ----------- |
| Booked         | `lamp-green` | `green-700`   | `green-100` |
| Needs callback | `lamp-amber` | `amber-800`   | `amber-100` |
| Quote sent     | `lamp-blue`  | `blue-700`    | `blue-100`  |
| Lost           | hollow       | `steel-500`   | `steel-100` |
| Emergency flag | none         | `red-700`     | `red-100`   |

Dimmest text on white is `steel-500`. Dimmest text on navy is `steel-300`.

## Type

- **Barlow Condensed** (`font-display`) for headings, job titles, times on tickets, money and buttons. It
  is the lettering on a van door. 600 or 700 weight, tight leading, sentence case.
- **Inter** (`font-sans`) for everything you read or type.
- **Roboto Mono** (`font-mono`) for clock times, durations, phone numbers and job numbers. Nothing else.

Condensed type looks a size smaller than it is, so headings use the display sizes: page title `text-4xl`
on desktop and `text-3xl` on a phone, panel title `text-xl`, ticket time `text-2xl`. Body is 14px. Nothing
is smaller than 12px.

## Shape and depth

- Corners are 2 to 4px, like printed forms and board magnets. The phone is the only round thing.
- Depth comes from surface colour and one-pixel edges. No drop shadows, no gradients.
- Techs are **magnets**: navy blocks with a light top edge, set in Barlow.
- The primary button has a darker lip along its bottom edge, like a physical key.

## Layout

- Desktop: 60px console across the top, 84px rail of icon-and-label keys on the left, content up to
  1500px wide, 24px gutters, 14px between panels.
- Phone: 54px console, 14px gutters, bottom tab bar with Simulator, Board, Calls, Revenue and More. The
  thread comes first, then the work order, then the board. Nothing scrolls sideways.
- Tap targets are at least 44px on touch screens.
- Text is left aligned. Numbers in tables are right aligned with tabular figures.

## Words

- Say it the way a dispatcher would: "Missed on a job", "Needs callback", "Booked tonight".
- Sentence case everywhere. No all-caps labels, no small label sitting above a heading.
- A button says what it does and keeps that name in the confirmation: "Copy message" then "Message
  copied".
- No middle dots joining facts, no em dashes joining fragments, no arrows in buttons or links. The one em
  dash in the product is the required label "Simulated conversations — demo."
- An empty screen says what would be here and how to get it.
- Never say a text, call or email was sent for real.

## Motion

Only four things move by themselves: lamps lighting, messages arriving, the ticket landing, the stamp.
Everything else moves because somebody touched it. With reduced motion on, all of them simply appear.

## Charts

- After hours is always orange (`series-after`), business hours always blue (`series-open`).
- Magnitude uses one blue ramp: `#9DB4C9`, `#7090AE`, `#4A7096`, `#2B5278`, `#13314F`.
- Bars are at most 24px thick with a 4px rounded end on the data side and a square foot on the baseline.
- One axis per chart. Labels use text colours, never series colours.
- Every chart answers hover and keyboard focus with exact values, and has a table view.
