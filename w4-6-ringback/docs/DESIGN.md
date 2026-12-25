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

It appears at three scales: full width on the simulator (`RecoveryTrack`), five small dots on each row of
the call log (`RecoveryTrack size="row"`), and as the funnel on the revenue dashboard (`RecoveryFunnel`).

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
- **Emergency** red is solid in two places only: the flag on a work order, and the words in a text that
  raised it.
- `steel-400` is for the edges of inputs. It is too pale to read.
- `handset` is the body of the phone. Nothing else is that dark.

| Status         | Lamp         | Text on white | Tint        |
| -------------- | ------------ | ------------- | ----------- |
| Booked         | `lamp-green` | `green-700`   | `green-100` |
| Needs callback | `lamp-amber` | `amber-800`   | `amber-100` |
| Quote sent     | `lamp-blue`  | `blue-700`    | `blue-100`  |
| Lost           | hollow       | `steel-500`   | `steel-100` |
| Emergency flag | none         | `red-700`     | `red-100`   |

Dimmest text on white is `steel-500`. Dimmest text on navy is `steel-300`.

### Two surfaces, one set of names

A colour that depends on where it sits has a name for the job it does. `text-ink`, `text-muted`,
`border-line`, `border-edge`, `bg-field`, `border-field-edge`, `bg-hover` and `bg-blank` take their value
from the nearest surface: the navy console by default, white inside a `Panel`, `Dialog` or `Drawer`. Reach
for these first. A part written with them works on both surfaces and prints properly without extra work.

The focus ring follows the surface as well: `hivis` on navy, `hivis-700` on paper, where bright orange is
too faint.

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
- Depth comes from surface colour and one-pixel edges. No drop shadows, no gradients. The glow around a lit
  lamp is light, not depth, and it is the only blur in the product.
- Techs are **magnets**: navy blocks with a light top edge, set in Barlow.
- The primary button has a darker lip along its bottom edge, like a physical key.

## Layout

- Desktop: 60px console across the top, 84px rail of icon-and-label keys on the left, content up to
  1500px wide and centred, 24px gutters, 14px between panels.
- The simulator's four columns start at 1280px, the smallest laptop it is shown on:
  `xl:grid-cols-[minmax(13rem,15.625rem)_minmax(19rem,1fr)_minmax(19rem,1.04fr)_minmax(15.5rem,18.125rem)]`.
- Phone: 54px console, 14px gutters, bottom tab bar with Simulator, Board, Calls, Revenue and More. The
  thread comes first, then the work order, then the board. Nothing scrolls sideways.
- Tap targets are at least 44px on touch screens.
- Text is left aligned. Numbers in tables are right aligned with tabular figures.

## Words

- Say it the way a dispatcher would: "Missed on a job", "Needs callback", "Booked tonight".
- Sentence case everywhere. No all-caps labels, no small label sitting above a heading. The rubber stamp is
  the one thing in capitals, because rubber stamps are.
- A button says what it does and keeps that name in the confirmation: "Copy message" then "Message
  copied".
- No middle dots joining facts, no em dashes joining fragments, no arrows in buttons or links. The one em
  dash in the product is the required label "Simulated conversations — demo."
- An empty screen says what would be here and how to get it.
- Never say a text, call or email was sent for real.

## Motion

Only four things move by themselves: lamps lighting, messages arriving, the ticket landing, the stamp.
Everything else moves because somebody touched it. With reduced motion on, all of them simply appear.

The components already carry these. Ask for them with a prop (`live`, `arriving`, `landed`, `hit`) and only
at the moment the thing happens. Something that was already there when the screen opened does not move.

## Charts

- After hours is always orange (`series-after`), business hours always blue (`series-open`).
- Magnitude uses one blue ramp: `#9DB4C9`, `#7090AE`, `#4A7096`, `#2B5278`, `#13314F`.
- Bars are at most 24px thick with a 4px rounded end on the data side and a square foot on the baseline.
- One axis per chart. Labels use text colours, never series colours.
- Every chart answers hover and keyboard focus with exact values, and has a table view.
- In an SVG, use the tokens as variables: `fill="var(--color-series-after)"`.

## Print

Printing keeps the page and drops the shell. Anything on navy turns to ink on white by itself, provided it
uses the surface names above. Add `print:hidden` to controls that mean nothing on paper.

## Components

Build screens from these. If a screen needs something that is not here, add it here first, so the next
screen can use it too.

- Each file is imported by name: `import { Button } from "@/components/ui/button"`. There are no index files.
- Form controls take `value` and call `onChange(value)` with the new value, not the event.
- `className` is for layout: width, height, margin, grid position. Looks come from props.
- Icons come from `lucide-react` and are passed as the component itself: `icon={Download}`.
- Components receive finished data (`ResolvedCall`, `ResolvedJob`, formatted text) and never work out a
  status, a price or a metric.
- Anything built from today's date waits for `useHydrated()`. Until then, draw a `Skeleton` of the same size.

### Page and panels

| Component     | File                | Use it for                                                                                                                                            |
| ------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`  | `shell/page-header` | The top of every screen: the only `h1`, one supporting sentence, and actions that move underneath on a phone.                                         |
| `Panel`       | `ui/panel`          | A sheet of white paper. Everything people read or edit sits on one. It adds no padding, so tables and lanes run edge to edge.                         |
| `PanelHeader` | `ui/panel`          | The title bar of a panel, with an optional `description`, a `lead` lamp, and a count or control on the right. `level={3}` for a panel inside a panel. |
| `PanelBody`   | `ui/panel`          | Padding for plain content in a panel.                                                                                                                 |
| `PanelNumber` | `ui/panel`          | The job or call number in the corner of a panel header.                                                                                               |
| `PanelCount`  | `ui/panel`          | How many of something, beside a panel title.                                                                                                          |
| `Stat`        | `ui/stat`           | One figure and the words that finish its sentence. `lg` for the headline number on a screen.                                                          |
| `StatRow`     | `ui/stat`           | Two to four `Stat`s with rules between them. They stack when space is short.                                                                          |
| `EmptyState`  | `ui/empty-state`    | An empty list, lane or search. Say what would be here and how to get it.                                                                              |
| `Skeleton`    | `ui/skeleton`       | A blank the size of what is coming. Set the size with `className`.                                                                                    |
| `Kbd`         | `ui/kbd`            | A key on the keyboard.                                                                                                                                |

```tsx
<PageHeader title="Call log" description="Every call, and how it ended." actions={<Button icon={Download}>Download CSV</Button>} />
<Panel aria-labelledby="mix"><PanelHeader id="mix" title="Jobs by type" description="Last 30 days" /><PanelBody>…</PanelBody></Panel>
<PanelHeader title="Work order"><PanelNumber>{job.id}</PanelNumber></PanelHeader>
<PanelHeader title="Escalation rules"><PanelCount>{5}</PanelCount></PanelHeader>
<StatRow><Stat value="$17,175" label="in recovered jobs" detail="Demo estimate" /><Stat value="8 s" label="to text back" /></StatRow>
<EmptyState title="No calls match" action={<Button onClick={clear}>Clear filters</Button>}>Try a longer period.</EmptyState>
<Skeleton className="h-8 w-40" />
<Kbd>Ctrl</Kbd>
```

### Status

| Component     | File              | Use it for                                                                                                                      |
| ------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `StatusTag`   | `ui/status-tag`   | A job's status: lamp, word and tint. `plain` drops the tint for dense tables.                                                   |
| `OutcomeTag`  | `ui/status-tag`   | How a call ended. Same look, more endings.                                                                                      |
| `UrgencyFlag` | `ui/urgency-flag` | How urgent the job is. `inline` on tickets and in tables, `block` on the work order, `icon` where only emergencies need a mark. |
| `Lamp`        | `ui/lamp`         | A status light. It is silent to screen readers, so always put the word beside it. `live` for the one thing happening right now. |
| `Magnet`      | `ui/magnet`       | The tech on a job. `name={null}` draws the empty spot.                                                                          |
| `Stamp`       | `ui/stamp`        | The booking stamp, inside `WorkOrderSheet`. `hit` only at the moment a job books.                                               |
| `Chip`        | `ui/chip`         | A short word in a set: an emergency word (`red`), after hours (`orange`), anything else (`plain`). `onRemove` adds the button.  |

```tsx
<StatusTag status={job.status} />
<OutcomeTag outcome={call.outcome} plain />
<UrgencyFlag urgency={job.urgency} variant="block" />
<span className="flex items-center gap-2"><Lamp tone="green" live />Answering now</span>
<Magnet name={job.techName} />
<Stamp hit detail="Marco D. on call">Booked 8:30 PM</Stamp>
<Chip label="After hours" tone="orange" />
```

### Recovery track

| Component        | File                    | Use it for                                                                                                                                        |
| ---------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RecoveryTrack`  | `track/recovery-track`  | The signature. Full width on the console by default, with `times`, a `live` station and an `aside`. `size="row"` for five small lamps in a table. |
| `TrackClock`     | `track/recovery-track`  | The text-back time, as the `aside` of a track. The words finish the sentence the figure starts.                                                   |
| `RecoveryFunnel` | `track/recovery-funnel` | A whole month on one track, in a panel. Pipes are as thick as the share of missed calls that got through.                                         |
| `trackSummary`   | `track/stations`        | The track in words, for an export or a label: "Missed, texted back. No reply."                                                                    |

Pass `call.reached` as `stage` and `call.outcome` as `outcome`. While a run plays, `outcome` is null. The last
lamp takes its word and colour from the outcome.

The funnel's counts come from `summarize()` in `lib/metrics`, in this order: `missed`, `textedBack`,
`missed - noReply`, `conversations`, `booked`.

```tsx
<RecoveryTrack stage="replied" outcome={null} live="qualified" times={times} aside={clock} />
<TrackClock figure="8.0 s">to text back. The shop opens in <span className="whitespace-nowrap">{formatSpan(44280)}</span>.</TrackClock>
<RecoveryTrack size="row" stage="texted" outcome="no_reply" />
<RecoveryFunnel counts={{ missed: 67, texted: 67, replied: 49, qualified: 46, resolved: 31 }} notes={{ replied: "18 never replied" }} />
```

### Jobs

| Component        | File            | Use it for                                                                                                                                                      |
| ---------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Lane`           | `ui/lane`       | One column of the board. `receiving` while a ticket is held over it. Props for dragging go straight on it.                                                      |
| `JobTicket`      | `ui/job-ticket` | One job on the board. `now` names the day when it is not today, `landed` drops it in, `onOpen` makes all of it clickable, `actions` holds a menu in the corner. |
| `WorkOrderSheet` | `ui/work-order` | The body of a work order. Pass `stamp={null}` until the job books, so nothing moves when the stamp lands.                                                       |
| `WorkOrderField` | `ui/work-order` | One ruled line. Empty stays blank. `wide` spans the sheet, `fresh` rules it in orange as RingBack fills it in.                                                  |
| `SlotChoices`    | `ui/work-order` | The arrival times on offer and the one that was taken.                                                                                                          |
| `PickList`       | `ui/pick-list`  | Choosing one item from a panel of them, such as the call to play. Arrow keys move the choice.                                                                   |

```tsx
<Lane title="Booked" lamp="green" count={jobs.length} detail="$2,360 on the books">{jobs.map((job) => <JobTicket key={job.id} job={job} now={now} onOpen={open} />)}</Lane>
<WorkOrderSheet stamp={booked ? <Stamp hit>Booked 8:30 PM</Stamp> : null}><WorkOrderField label="Problem" wide fresh>Burst pipe</WorkOrderField></WorkOrderSheet>
<WorkOrderField label="Slots offered" wide><SlotChoices slots={slots} picked={job.slot} /></WorkOrderField>
<PickList label="Calls" value={scenario} onChange={setScenario} options={[{ value: "burst", title: "Burst pipe under the sink", detail: "7:42 PM, after hours" }]} />
```

### Conversations

Every one of these carries the required simulation label, or belongs inside one that does.

| Component        | File                    | Use it for                                                                                                                                              |
| ---------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PhoneFrame`     | `phone/phone-frame`     | The caller's phone, with the label at its foot. Give it a height; what is inside scrolls. It fills a narrow column and stays phone-sized in a wide one. |
| `Thread`         | `phone/thread`          | A conversation as it happens, inside a `PhoneFrame`. New texts are read out and stay in view, unless somebody has scrolled back.                        |
| `Transcript`     | `phone/transcript`      | A finished conversation, for a drawer. Shows times and brings its own label. `className="min-h-full"` fills the drawer.                                 |
| `MessageBubble`  | `phone/message-bubble`  | A single text, for anywhere a whole thread is too much. Keywords light up from `message.keywords`.                                                      |
| `TypingDots`     | `phone/typing-dots`     | Someone is typing. `Thread` draws these from its `typing` prop.                                                                                         |
| `SimulationNote` | `phone/simulation-note` | The required label on its own, for a conversation shown any other way.                                                                                  |

```tsx
<PhoneFrame time={now} title={shop.name} className="h-[36rem]"><Thread messages={messages} typing="caller" callerName="Priya" empty="The texts show up here once the call rings out." /></PhoneFrame>
<Transcript messages={messages} callerName={job.customer} className="min-h-full" />
<MessageBubble message={message} showTime />
<TypingDots from="ringback" />
<SimulationNote />
```

### Buttons and menus

| Component    | File             | Use it for                                                                                                                                                                                                      |
| ------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`     | `ui/button`      | Doing something. One orange `primary` on a screen: the thing to press next. `secondary` is the default, `quiet` sits beside others, `danger` removes. `lg` is for the simulator's main key. `busy` keeps focus. |
| `ButtonLink` | `ui/button`      | Going somewhere. Same looks, real link.                                                                                                                                                                         |
| `IconButton` | `ui/icon-button` | An action everybody knows by its icon. `label` is required, read out, and shown on hover.                                                                                                                       |
| `Menu`       | `ui/menu`        | Up to about eight actions behind a button, or a pick-one list when every item has `checked`.                                                                                                                    |
| `Tooltip`    | `ui/tooltip`     | A short extra fact on hover and focus. Phones never see it, so nothing may depend on it.                                                                                                                        |

```tsx
<Button variant="primary" size="lg" icon={PhoneMissed} onClick={start}>Simulate missed call</Button>
<ButtonLink href="/board" icon={SquareKanban}>Open the board</ButtonLink>
<IconButton label="Copy message" icon={Copy} onClick={copy} />
<Menu label="Move NL-4131 to" align="end" items={[{ label: "Booked", checked: true, onSelect: move }, "divider", { label: "Lost", danger: true, onSelect: move }]}>{(trigger) => <Button {...trigger}>Move</Button>}</Menu>
<Tooltip label="Median of 67 calls"><Button variant="quiet">8 s</Button></Tooltip>
```

### Forms

Put every control in a `Field`, which ties the label, hint and error to it. `Switch` and `Checkbox` carry their
own label.

| Component     | File            | Use it for                                                                                                            |
| ------------- | --------------- | --------------------------------------------------------------------------------------------------------------------- |
| `Field`       | `ui/field`      | Label, control, and a hint or an error. The error says how to fix it. `group` when the label covers several controls. |
| `TextInput`   | `ui/inputs`     | One line of text.                                                                                                     |
| `TextArea`    | `ui/inputs`     | Several lines. Grows as you type where the browser can.                                                               |
| `NumberInput` | `ui/inputs`     | Whole numbers, with a `prefix` or `suffix`. Half-typed figures never reach `onChange`.                                |
| `TimeInput`   | `ui/inputs`     | A time of day as 24-hour "HH:MM".                                                                                     |
| `Select`      | `ui/inputs`     | One of many, using the browser's own list.                                                                            |
| `SearchInput` | `ui/inputs`     | Filtering what is on screen. Needs no `Field`. Escape clears it.                                                      |
| `Segmented`   | `ui/toggles`    | One of two to four short choices, all in view. Pass `label` when it is not in a `Field`.                              |
| `Switch`      | `ui/toggles`    | A setting that takes effect at once. `hideLabel` when the row already names it.                                       |
| `Checkbox`    | `ui/toggles`    | Yes or no within a form or a set of filters.                                                                          |
| `ChipInput`   | `ui/chip-input` | Words. Enter, a comma or a paste adds, Backspace removes. Says why it refuses: repeats, `maxLength`, `maxEntries`.    |

```tsx
<Field label="Owner's first name" error={name ? undefined : "Type a name, so alerts say who they are for."}><TextInput value={name} onChange={setName} /></Field>
<Field label="After-hours text" hint="{shop} and {opens} fill themselves in."><TextArea value={text} onChange={setText} rows={4} /></Field>
<Field label="Burst pipe" hint="Demo estimate"><NumberInput prefix="$" max={50000} value={price} onChange={setPrice} /></Field>
<Field label="Opens"><TimeInput value={opens} onChange={setOpens} /></Field>
<Field label="Tech on call"><Select value={tech} onChange={setTech} options={[{ value: "marco", label: "Marco D." }]} /></Field>
<SearchInput label="Search callers" value={query} onChange={setQuery} />
<Segmented label="Period" value={period} onChange={setPeriod} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }]} />
<Switch label="Text the owner about emergencies" hint="One text with the address and the problem." checked={on} onChange={setOn} />
<Checkbox label="Only after-hours calls" checked={on} onChange={setOn} />
<Field label="Emergency words"><ChipInput value={words} onChange={setWords} tone="red" placeholder="Add a word" /></Field>
```

### Tables

Tables sit straight in a `Panel`. The header sticks under the console, so do not wrap the table in a box that
scrolls sideways. On a phone, hide columns with `max-md:hidden` or draw the rows as a list.

| Component                         | File       | Use it for                                                                                                            |
| --------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| `Table`, `TableHead`, `TableBody` | `ui/table` | The frame. `caption` is required and tells screen readers what is listed. `TableHead` brings its own row.             |
| `Th`                              | `ui/table` | A plain column heading. `align="right"` for numbers.                                                                  |
| `SortHeader`                      | `ui/table` | A heading that sorts. `first="desc"` for dates and money. `nextSort` is the same rule for sorting from anywhere else. |
| `Tr`                              | `ui/table` | A row. `selected` while its details are open, `onOpen` to open them from anywhere on it.                              |
| `Td`                              | `ui/table` | A cell. `align="right"` also lines the digits up.                                                                     |

```tsx
<Table caption="Calls in the last 30 days">
  <TableHead>
    <SortHeader column="caller" sort={sort} onSort={setSort}>
      Caller
    </SortHeader>
    <Th align="right">Value</Th>
  </TableHead>
  <TableBody>
    <Tr selected={on} onOpen={open}>
      <Td>
        <button type="button" className="stretch-target font-medium" onClick={open}>
          Priya
        </button>
      </Td>
      <Td align="right">$650</Td>
    </Tr>
  </TableBody>
</Table>
```

`onOpen` makes the whole row respond to a press. The keyboard and screen readers cannot reach a row, so the first
cell always holds a button that does the same, stretched to fill it.

### Charts

Every chart on a screen sits in a `ChartPanel`. Charts draw counts and finished text; the sums behind them
belong in `lib/trends`.

| Component       | File                    | Use it for                                                                                                                                                                                     |
| --------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ChartPanel`    | `charts/chart-panel`    | The panel of a chart: a title that says what it shows, one sentence on what to see in it, the legend, and the same numbers as a table. `empty` takes its place while there is nothing to draw. |
| `ColumnChart`   | `charts/column-chart`   | Counts by day, week or bin, stacked by series. A column with an `href` is a link. `guides` draw a line worth knowing about, such as the median, with its words above it.                       |
| `ColumnDrawing` | `charts/column-drawing` | The same columns without anything to press, for paper. `label` says the whole chart in a sentence.                                                                                             |
| `WeekChart`     | `charts/week-chart`     | When in the week something happens: days across, hours down, darker where there is more, and an outline around the opening hours.                                                              |
| `RankedBars`    | `charts/ranked-bars`    | Kinds or endings to compare, one row each with its figure printed. A row with an `href` is a link.                                                                                             |
| `SplitBars`     | `charts/split-bars`     | How the same two sides share several wholes.                                                                                                                                                   |
| `Legend`        | `charts/legend`         | What the colours mean, from two series up. `ChartPanel` draws one from `legend`.                                                                                                               |
| `ChartTooltip`  | `charts/chart-tooltip`  | The exact values of the mark somebody is looking at. The charts above bring their own.                                                                                                         |
| `useMarks`      | `charts/use-marks`      | Hover, touch, focus and arrow keys for the marks of a new chart.                                                                                                                               |

```tsx
<ChartPanel title="Missed calls by day" description="67 calls, 41 of them after hours." legend={series} table={{ caption: "Missed calls by day", columns: [{ label: "Day" }, { label: "Missed" }], rows, total: ["Total", "67"] }}>
  <ColumnChart unit={["missed call", "missed calls"]} series={series} columns={days} linkLabel="Open these calls" />
</ChartPanel>
<WeekChart label="Missed calls by hour and weekday" unit={["missed call", "missed calls"]} hours={hours} days={week} />
<RankedBars label="Recovered revenue by kind of job" bars={[{ id: "clogged_drain", label: "Clogged drain", value: 5130, figure: "$5,130", detail: "18 jobs", href, linkLabel: "Open these calls" }]} />
<SplitBars series={series} bars={[{ id: "missed", label: "Missed calls", parts: [{ value: 41, figure: "41" }, { value: 26, figure: "26" }] }]} />
<ColumnDrawing label="Missed calls by day. 67 calls in all, 41 of them after hours." series={series} columns={days} height={120} />
```

A plot is a single stop for the Tab key, on its newest or largest mark, and the arrow keys move from there. A
mouse or a finger picks whatever part of the plot it is over, so no mark is too thin to hit. A tap only shows the
numbers: the link under the plot, which has room for a thumb, opens the calls.

### Windows and notes

Escape, the close button and a press outside all call `onClose`. Focus goes back to whatever opened it.

| Component       | File        | Use it for                                                                                                                                 |
| --------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `Drawer`        | `ui/dialog` | The details of something in a list, from the right. Fills the screen on a phone. `lg` for a conversation beside facts.                     |
| `Dialog`        | `ui/dialog` | A small form or a decision that has to be finished first.                                                                                  |
| `ConfirmDialog` | `ui/dialog` | Asking before something that cannot be undone. Opens on the safe answer. If it can be undone, do it and offer Undo instead.                |
| `BottomSheet`   | `ui/dialog` | A list of places or actions on a phone. The More sheet is one.                                                                             |
| `toast`         | `ui/toast`  | Confirming what just happened, in the words of the button. Call it from any event handler. `undo` adds the button and leaves it up longer. |

```tsx
<Drawer open={on} onClose={close} title="Burst pipe, Priya in East York" description="Call NL-C2041" size="lg">…</Drawer>
<Dialog open={on} onClose={close} title="Set a price" footer={<Button variant="primary" onClick={save}>Save price</Button>}>…</Dialog>
<ConfirmDialog open={on} onClose={close} onConfirm={save} title="Restore the original settings?" confirmLabel="Restore settings" danger>Your hours, texts and prices go back to how they opened.</ConfirmDialog>
<BottomSheet open={on} onClose={close} title="More">…</BottomSheet>
<Button onClick={() => toast("NL-4128 moved to Booked", { undo: move })}>Move to Booked</Button>
```

### Shell

`AppShell` is already in the root layout, so a page is only its own content.

| Export               | File                   | Use it for                                                                                                             |
| -------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `DESTINATIONS`       | `shell/nav`            | The one list of screens: address, label, short label, icon, description. The rail, the tab bar and More all read it.   |
| `GlobalOverlays`     | `shell/overlays`       | Mounting something that floats above every screen, such as a command palette.                                          |
| `switchShop`         | `shell/shop-link`      | Changing shop from anywhere outside the console. It keeps a shared link in step, which `setActiveShop` alone does not. |
| `copyShopLink`       | `shell/copy-shop-link` | Copying a link that opens this screen on this shop.                                                                    |
| `ResetDemoDialog`    | `shell/reset-demo`     | Asking before the demo is reset. `onReset` runs once it is done.                                                       |
| `describeShopStatus` | `shell/shop-status`    | "Closed since 6:00 PM" or "Open until 6:00 PM", from the demo clock and the hours in Settings.                         |
| `Logomark`           | `shell/logomark`       | The mark on its own, for the printed report. Set the size with `className`.                                            |

```tsx
<ul>{DESTINATIONS.map(({ href, label, icon: Icon }) => <li key={href}><Link href={href} className="flex items-center gap-2"><Icon className="size-5" />{label}</Link></li>)}</ul>
<Button onClick={() => switchShop("summit")}>See it for an HVAC shop</Button>
<Button icon={Link2} onClick={() => void copyShopLink()}>Copy link to this shop</Button>
<ResetDemoDialog open={on} onClose={close} />
<p>{describeShopStatus(now, hours).text}</p>
<Logomark className="size-9" />
```

### Classes worth knowing

| Class                               | What it does                                                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `surface-paper`, `surface-console`  | Turns any element into one of the two surfaces, for the rare box that is not a `Panel`.                     |
| `tap-target`                        | Grows the press area to 44px on touch screens without changing the look.                                    |
| `stretch-target`                    | Lets one link or button respond anywhere in its card or table cell. A card needs `relative`; a `Td` has it. |
| `scroll-thin`                       | A slim scrollbar in the colour of the surface.                                                              |
| `h-(--console-h)`, `h-(--tabbar-h)` | The heights of the bars, for anything that has to fill the space between them.                              |
| `[--table-top:0px]`                 | On a box that scrolls by itself, so a sticky table header inside it stops at the top of the box.            |
