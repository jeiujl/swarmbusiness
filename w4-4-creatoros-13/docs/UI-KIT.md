# UI kit

Everything a studio page is made of. Read `DESIGN.md` first: it says why things look the way they do. This file says which piece to reach for.

Two habits keep ten pages looking like one product. Use a piece from here before you make a new one, and use the named colours and sizes from `DESIGN.md`, because nothing else compiles.

## A whole page

The page file is a server component with a title. The panel does the work and is a client component. Panels go in `src/components/panels/`.

```tsx
// src/app/(studio)/bio/page.tsx
import { BioPanel } from "@/components/panels/bio-panel";
import { pageMetadata } from "@/components/studio/page-metadata";
import { PageHeader } from "@/components/ui/page";

export const metadata = pageMetadata("/bio");

export default function Page() {
  return (
    <>
      <PageHeader href="/bio" />
      <BioPanel />
    </>
  );
}
```

```tsx
// src/components/panels/bio-panel.tsx
"use client";

import { useSkill } from "@/lib/studio/provider"; // what the skill says
import { useWorkspace } from "@/lib/workspace/store"; // what the creator typed

export function BioPanel() {
  const { transcripts } = useWorkspace();
  const audit = useSkill("bio-auditor-0-to-100");
  const best = audit.rewrites[0];
  return (
    <PageLayout aside={<ProfilePreview bio={best?.bio ?? audit.before.bio} reels={transcripts} />}>
      <ScoreHeadline
        label="Bio score"
        value={best?.score.total ?? audit.before.score.total}
        valueLabel="Best rewrite"
        before={audit.before.score.total}
        beforeLabel="Your bio now"
        headline="before"
      >
        An estimate from a fixed checklist, not a number from Instagram.
      </ScoreHeadline>
      <Section title="Where the points went" summary="Open a line to see each check.">
        <ScoreBreakdown score={audit.before.score} />
      </Section>
      {audit.rewrites.map((version) => (
        <DraftCard key={version.id} id={version.id} title={version.angle} text={version.bio.bio} copyLabel="Copy bio" />
      ))}
    </PageLayout>
  );
}
```

The shell already shows the nav, the creator menu, the draft-only badge, the Back and Next bar and the toasts. Pages don't repeat any of it.

## Layout: `ui/page`

| Piece | Use it for |
|---|---|
| `PageHeader` | The `h1` and its one sentence. `href` reads both from `lib/nav.ts`. Children are buttons for the whole page. |
| `PageLayout` | Everything under the header. Give it an `aside` and that sits on the right, in view, from 1280px up. Below that it comes last. |
| `Section` | One part of a page: `title`, `summary` and `actions` on the right. |
| `EmptyState` | Nothing to show yet. Say what to paste and where, and offer the button that does it. |

```tsx
<Section title="Hooks" summary="Best first." actions={<Button size="sm" onClick={() => nextVariant("hook-scorer")}>Draft another take</Button>}>

<EmptyState title="No comments yet" action={<Button onClick={loadExample}>Use an example</Button>}>
  Copy a few comments from your latest reel and paste them here, one per line.
</EmptyState>
```

`Sheet` (`ui/sheet`) is paper with writing on it. With a `status` it gets the dashed or solid blue line. `DraftCard` uses it for you.

## Buttons: `ui/button`, `ui/copy-button`

```tsx
<Button look="primary">Draft three hooks</Button>   {/* one per view */}
<Button>Approve</Button>
<Button look="quiet">Set aside</Button>             {/* text with an underline */}
<Button pressed={isOn} onClick={toggle}>Safe area</Button>
<LinkButton href="/hooks">Next: Hook Lab</LinkButton>
<IconButton icon="close" label="Remove this reel" />
<CopyButton text={script} label="Copy script" />
<DownloadButton filename="reel.md" content={() => reelMarkdown(script)} />
```

- `size="sm"` inside cards and beside headings. Both sizes are 44px tall on touch screens.
- `CopyButton` works without clipboard permission, turns into "Copied" and says it out loud. Pass a function when the text is slow to work out.
- `IconButton` only where words won't fit. `label` is required, and the names are in `ui/icons`.

## Fields: `ui/fields`

Every field takes `label`, and can take `hint`, `error`, `hideLabel` and `disabled`. `onChange` gets the value itself, never an event.

```tsx
<TextField label="Topic" value={topic} onChange={setTopic} hint="A few words is enough." />
<TextField label="Handle" prefix="@" value={handle} onChange={setHandle} />
<TextField label="First day" type="date" value={startDate} onChange={setStartDate} />
<TextArea label="Your bio" value={bio} onChange={setBio} limit={150} size="lg" />
<Choice label="Length" value={seconds} onChange={setSeconds}
  options={[15, 30, 45, 60].map((value) => ({ value, label: `${value} s` }))} />
<NumberStepper label="Slides" value={slides} min={5} max={10} unit="slides" onChange={setSlides} />
<Select label="Which reel?" value={id} onChange={setId} options={reels} />
```

- `TextArea` grows with its text up to `maxRows`, then scrolls. Use `size="lg"` for the creator's own words.
- `Choice` is for two to five short options that should all be visible. Longer lists are a `Select`.
- `limit` counts characters the way the engine does. Going over is allowed and shown.
- An `error` says what to do: "Start it with https://", not "Invalid link".

## Marks on text: `ui/marked-copy`

Someone's words with pencil marks, and a note in the margin for each. This is the heart of the product, so use it wherever CreatorOS has something to say about a text.

```tsx
<MarkedCopy
  label="Your bio"
  text={audit.before.bio.bio}
  marks={audit.marks.map(({ kind, ...mark }) => ({
    ...mark,
    kind: kind === "cut" ? "strike" : kind === "fix" ? "underline" : "quiet",
  }))}
/>
```

- Marks are `{ start, end, kind, note }`, with the offsets the engine gives. `underline` asks for a change, `strike` asks to cut, `quiet` points something out.
- Leave out `note` and it is only a line on the words. The same `note` twice becomes one note about two places.
- Marks may overlap, wrap and run over blank lines. Forty is fine: the notes shrink to one line each and open when pointed at.
- `draw` draws the marks one after another. It belongs to the moment a voice is locked and nowhere else. Change the `key` to play it again.
- `size="base"` for text nobody says out loud. `bare` when it already sits on a sheet.

## Scores: `ui/score`, `ui/ruler`

Every score is a ruler. There is no other way to show one.

```tsx
<ScoreHeadline label="Hook score" value={74} valueLabel="This hook" />
<ScoreBreakdown score={hook.score} />
<ScoreBreakdown score={after.score} before={before.score} />
<Ruler label="Fit" value={idea.fit} />
<Points earned={18} max={20} />
```

- At most one `ScoreHeadline` on a page. Its children are the one sentence that says the score is an estimate.
- Give `Ruler` a `label` unless the number is written beside it. Leaving the label out hides the ruler from screen readers.

`ToneRuler` (`ui/tone-ruler`) is a slider drawn as the blue mark on a ruler. The grey mark stays where the transcripts put it.

```tsx
<ToneRuler axis={axis} locked={workspace.voiceLocked} onChange={(value) => setTone(axis.id, value)} onReset={() => clearTone(axis.id)} />
```

## Drafts: `ui/draft-card`

One generated piece of copy and everything the creator can do with it. It reads and writes the workspace itself, so a page only passes the draft in.

```tsx
<DraftCard
  id={hook.id}
  title="Claim on trial"
  meta={`${hook.words} words, ${hook.seconds} seconds`}
  text={hook.text}
  copyLabel="Copy hook"
  actions={<Button size="sm" onClick={() => updateWorkspace({ chosenHook: hook.text })}>Use in the reel</Button>}
>
  <ScoreBreakdown score={hook.score} />
</DraftCard>
```

- `id` has to be the engine's id. Approvals, edits and facts are stored under it.
- `text` is exactly what gets copied. Gaps like `[tool name]` stand out in blue and get an input each. An answer fills that gap in every draft that asks for it.
- `display` replaces the text on screen for drafts with a layout of their own, such as a timed script. Copying still uses `text`, and an edited draft always shows as text.
- Say who a reply answers above the card, not inside it.

`useDraft(id, text)` gives the same draft anywhere else: with the edit, the facts and the status. Use it to keep a phone in step with a card.

```tsx
const reply = useDraft(draft.id, draft.reply);
<CommentPreview comment={comment} reply={reply.text} status={reply.status} creator={workspace.creator} />
```

`SlotText` (`ui/slot-text`) shows gaps in any other text. `DraftLabel` is the "Draft — not sent" label on its own. `CodeBlock` (`ui/code-block`) is for something to paste into a terminal.

## Phones: `phone/*`

Pictures of how a draft would look. Nothing inside one can be pressed. They fill in the facts the creator has typed, and they go in the `aside`.

```tsx
<ProfilePreview bio={version.bio} reels={workspace.transcripts} />
<ReelPreview script={script} creator={workspace.creator} beat={beat} onBeat={setBeat} />
<CarouselPreview plan={plan} creator={workspace.creator} slide={slide} onSlide={setSlide} />
<CommentPreview comment={comment} reply={reply.text} status={reply.status} creator={workspace.creator} post={reel?.title} />
<MessagePreview message={dm} reply={reply.text} status={reply.status} creator={workspace.creator} />
```

- `beat` and `slide` count from 0 and are optional. With them, a list on the page and the phone stay in step both ways.
- An empty script or plan draws nothing, so show an `EmptyState` in its place.
- To build another preview, start from `PhoneFrame`. Its screen is 360 pixels wide at any size, and `p-4`, `text-sm` and the rest count in those pixels. Real controls go in `beside`. Numbers nobody knows are `<Unknown />`, a grey bar.

## Things that open: `ui/disclosure`, `ui/menu`, `ui/dialog`

```tsx
<Disclosure label="How this was measured">…</Disclosure>

<Menu label="More actions" button="More">
  <MenuGroup label="This reel">
    <MenuItem onSelect={duplicate}>Duplicate</MenuItem>
    <MenuItem onSelect={remove} hint="You can undo this.">Remove</MenuItem>
  </MenuGroup>
</Menu>

<Dialog open={open} onClose={() => setOpen(false)} title="Use a new transcript?"
  footer={<Button look="primary" onClick={replace}>Replace it</Button>}>
  The marks on the old one go away. Your approvals stay.
</Dialog>
```

Reach for `Disclosure` first. Don't use a dialog to ask "are you sure": do it, and offer an undo.

## Saying something happened: `ui/live`

```tsx
announce("Copied");                                              // screen readers only
toast("Saved to your downloads.");                               // everyone, for six seconds
toast("Reel removed.", { label: "Undo", run: () => putBack() }); // stays until it's closed
```

One toast at a time. Nothing in it may say "posted", "sent" or "scheduled".

## Before you call a page done

- Look at it at 1440, 1024, 768, 390 and 360 wide, with Maya, with a creator who has pasted nothing, and with a gap still open.
- Go through it with Tab only. Then turn on reduced motion and look again.
- Read every word on it out loud. Sentence case, no exclamation marks, no word the De-AI Pass would flag.
