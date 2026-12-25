# How CreatorOS 13 is put together

Two products share one idea.

- `.claude/skills/` holds 13 skills for Claude Code. A model reads them and does the work.
- `src/` is the Creator Studio, a Next.js app that demonstrates the same 13 jobs with rules written in TypeScript. It needs no API keys and no network.

They share the scoring rules, the word lists and the names, and `tests/unit/skills-parity.test.ts` fails if they drift apart.

## Draft-only is a design constraint, not a setting

- There is no code that logs in to Instagram, reads from it or writes to it. Everything arrives by paste and leaves by copy or download.
- `DraftStatus` is `draft`, `approved` or `archived`. There is no "sent", so nothing can be marked as such by mistake.
- The page's content security policy allows connections to its own origin only (`next.config.ts`).
- Each skill lists `disallowed-tools`, so Claude Code refuses shell, web and connected-app tools while a skill is running.
- `npm run verify` checks all of this.

## Data flow

```
workspace (what the creator typed)      src/lib/workspace
   │  createRun()                       src/lib/studio/pipeline.ts
   ▼
SkillEngine.run(skill, input)           src/lib/engine
   │  useSkill("hook-scorer")           src/lib/studio/provider.tsx
   ▼
pages, exports, reports, API
```

- **Workspace.** One per creator, kept in the browser's localStorage. It stores inputs and decisions (approved, edited, facts filled in), never drafts. Read it with `useWorkspace()`, change it with `updateWorkspace({ ... })`.
- **Pipeline.** The only place that turns a workspace into skill inputs. If a skill needs another skill's result, that is written here.
- **Engine.** `run(skill, input)` for each of the 13 skills. `rulesEngine` answers instantly. `composeEngine(rulesEngine, overrides)` swaps an LLM in for any one skill. Types for every input and output are in `types.ts`.
- **Pages** call `useSkill(id)` and draw the result. They hold no scoring or writing logic.

## Rules for the engine

These are what make the drafts trustworthy, so tests cover them.

1. **Never make up a fact.** A draft may use what is in the transcripts, the bio or the brief. Anything else becomes a `[bracketed slot]` in lower case, like `[tool name]`, which the studio asks the creator to fill in. A slot scores no points.
2. **Written from the profile.** Phrases, sentence length, contractions and tone come from the voice profile. With no profile to go on, write plainly. Maya's phrases must never appear in anyone else's drafts.
3. **No machine tells.** `findTells()` returns nothing for any copy the engine writes.
4. **Never throws.** Empty text, one word, only emoji, 50,000 characters, no punctuation, another language: every skill returns a sensible result, and says so when there isn't enough to go on.
5. **Same answer every time.** No `Math.random()`, `Intl` or `toLocale*` in the engine, and no reading the clock. Calendar maths works on the date string it is given, in UTC. Results are rendered on the server and again in the browser and have to match. For another take, use the `variant` number.
6. **Scores are earned.** A score is the sum of its checks. No special cases, no hardcoded totals. The demo bio scores 37 because of what it says.
7. **Notes explain themselves.** Every check has a `note` in plain words that quotes the text it is about.

## Drafts, slots and approvals

Every generated piece of copy has an `id` made by `draftId(scope, text)`. It includes the text, so approving or editing a draft never leaks onto a later rewrite. `edits[id]` holds a hand edit, `statuses[id]` holds the decision, and `slotValues[label]` holds a fact once for every draft that needs it. `fillSlots()` puts the facts in at the moment of display, copying or export.

## Working on it

- `npm run show -- hook-scorer maya` prints what a skill writes for a creator. Try `tomas`, `ines`, `bex` and `thin` too: they sound nothing like Maya.
- `npm run dev`, `npm run build`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run test:e2e`, `npm run verify`.
- To run a second dev server next to another one, give it its own folder and port: `NEXT_DIST_DIR=.next-two npx next dev -p 3101`.
- `cacheComponents` is off. Every page is static and all state is in the browser, so it would add rules without adding speed.
