# The 13 CreatorOS skills

Thirteen skills for Claude Code that draft Instagram content in a creator's own voice. They write. You read, change what you like, and post by hand.

## What they do

| | Type this | What it does | Saves to |
|---|---|---|---|
| 1 | `/voice-cloner` | Learns how you talk from three or more transcripts | `creatoros/voice-profile.md` |
| 2 | `/bio-auditor-0-to-100` | Scores your bio out of 100, then rewrites it | `creatoros/drafts/bio.md` |
| 3 | `/hook-scorer` | Writes hooks and ranks them, yours included | `creatoros/drafts/hooks.md` |
| 4 | `/reel-scriptwriter` | Writes a timed script in your voice | `creatoros/drafts/reel.md` |
| 5 | `/niche-series-finder` | Finds series you could run for months | `creatoros/drafts/series.md` |
| 6 | `/de-ai-humanizer` | Marks the phrases that sound like a machine and rewrites them | `creatoros/drafts/humanized.md` |
| 7 | `/comment-reply-drafter` | Drafts replies to comments, for you to post | `creatoros/drafts/comment-replies.md` |
| 8 | `/dm-reply-drafter` | Sorts messages by intent and drafts replies, for you to send | `creatoros/drafts/dm-replies.md` |
| 9 | `/carousel-architect` | Plans a carousel slide by slide | `creatoros/drafts/carousel.md` |
| 10 | `/competitor-teardown` | Finds the patterns in posts you paste, and the gaps | `creatoros/drafts/teardown.md` |
| 11 | `/retention-editor` | Finds where viewers drop off and tightens the script | `creatoros/drafts/retention.md` |
| 12 | `/cta-bridge-builder` | Writes an ask that grows out of the content | `creatoros/drafts/cta.md` |
| 13 | `/content-calendar-planner` | Plans two to four weeks of drafts | `creatoros/drafts/calendar.md` |

Start with the first one. The other twelve write from the profile it saves.

## Before you install

You need [Claude Code](https://code.claude.com/docs/en/setup), installed and signed in. These were tested with version 2.1.358 (`claude --version` shows yours).

Open a terminal, or PowerShell on Windows, and go to this project's folder: the one with `package.json` in it. Every install command below runs from there.

## Install for one project

Change the first line to the folder you work in, then paste all three lines.

macOS or Linux:

```bash
DEST="$HOME/my-content/.claude/skills"
mkdir -p "$DEST"
for skill in .claude/skills/*/SKILL.md; do cp -R "$(dirname "$skill")" "$DEST"; done
```

Windows PowerShell:

```powershell
$Dest = "$HOME\my-content\.claude\skills"
New-Item -ItemType Directory -Force $Dest | Out-Null
Get-ChildItem .claude\skills -Directory | Copy-Item -Destination $Dest -Recurse -Force
```

## Install for every project

The same three lines with a different first one:

- macOS or Linux: `DEST="$HOME/.claude/skills"`
- Windows PowerShell: `$Dest = "$HOME\.claude\skills"`

To update later, run the same lines again. Your other skills are left alone. If you install in both places, Claude Code uses the copy in your home folder.

## Check that they loaded

Go to the folder you work in and start Claude:

```bash
cd "$HOME/my-content"
claude
```

Type `/skills` and look for the 13 names, or type `/bio` and see if `/bio-auditor-0-to-100` comes up. If something is missing, type `/reload-skills`. Still missing? Quit, check which folder you're in, and start again.

You can also check the files before you install them, without starting a session:

```bash
claude plugin validate .claude/skills
```

## Run one

Put the command at the start of your message and what it needs right after it:

```
/bio-auditor-0-to-100
Name field: Leo
Bio:
Bike mechanic. Coffee lover.
Living my best life
DM me for info
```

- One command per message.
- Pasting something long is fine. So is naming a file: `/voice-cloner use the three files in the transcripts folder`.
- Plain words work too ("score my bio"). Claude picks the skill and asks if it may use it. Say yes.
- The first time a skill saves a draft, Claude asks if it may write the file. Say yes.
- `[words in brackets]` in a draft are facts nobody has given it yet. Tell Claude what goes there, or fill them in yourself.
- If a draft doesn't sound like you, open `creatoros/voice-profile.md`, change what's wrong and run the skill again. It's a plain text file, and every skill writes from it.

## From nothing to a posted reel

Run these in one folder, in this order. Each one reads what the last one saved.

No transcripts? Copy the captions out of the app you edit in, or play the reel next to your phone's voice typing. Made your profile in the Creator Studio? Export it, save it as `creatoros/voice-profile.md`, and skip the first step.

| | Type this | It reads | It writes |
|---|---|---|---|
| 1 | `/voice-cloner` and paste three transcripts | What you pasted | `voice-profile.md`, `transcripts/` |
| 2 | `/bio-auditor-0-to-100` and paste your bio | `voice-profile.md` | `drafts/bio.md` |
| 3 | `/niche-series-finder I have one evening a week` | `voice-profile.md`, `transcripts/` | `drafts/series.md` |
| 4 | `/content-calendar-planner two weeks from Monday, three posts a week` | `voice-profile.md`, `drafts/series.md` | `drafts/calendar.md` |
| 5 | `/hook-scorer` and say what Monday's post is about and what happened | `voice-profile.md`, `drafts/bio.md` | `drafts/hooks.md` |
| 6 | `/reel-scriptwriter use hook 1, 30 seconds` | `voice-profile.md`, `drafts/hooks.md` | `drafts/reel.md` |
| 7 | `/retention-editor tighten my reel` | `voice-profile.md`, `drafts/reel.md` | `drafts/retention.md` |
| 8 | `/cta-bridge-builder I want people to save it` | `voice-profile.md`, `drafts/retention.md` | `drafts/cta.md` |
| | You film it, edit it and post it yourself | | |
| 9 | `/comment-reply-drafter` and paste the comments | `voice-profile.md`, `drafts/reel.md` | `drafts/comment-replies.md` |
| 10 | `/dm-reply-drafter` and paste the messages | `voice-profile.md` | `drafts/dm-replies.md` |

All of it lands in a folder called `creatoros`, inside the folder you started Claude in. A new draft goes on top of its file and the old ones stay below it.

The other three fit in when you need them: `/carousel-architect` for ideas people will want to keep, `/competitor-teardown` before you look for a series, and `/de-ai-humanizer` for a draft that came from somewhere else.

## If you run several clients

Install once for every project. Then give each client a folder.

```bash
mkdir -p "$HOME/clients/leo" "$HOME/clients/noor"
cd "$HOME/clients/leo"
claude
```

In PowerShell, make the folders with `mkdir "$HOME\clients\leo", "$HOME\clients\noor"`. The other two lines work as they are.

For each client:

1. `/voice-cloner` with the client's transcripts. It writes `clients/leo/creatoros/voice-profile.md`. Send that file to the client and put their corrections in it before anything else gets written.
2. `/bio-auditor-0-to-100`, then `/competitor-teardown` with posts you've pasted in.
3. `/niche-series-finder`, which reads the profile and the teardown.
4. `/content-calendar-planner`. That's the file to agree on with the client.
5. For each row in it: `/hook-scorer`, then `/reel-scriptwriter` or `/carousel-architect`, then `/retention-editor`.
6. The client reads the drafts, changes them and approves them. Somebody posts them by hand.

Three habits that save trouble:

- Quit Claude and start it again in the next client's folder. A session that has just written as Leo still has his phrases in its memory.
- Name the client in your message. Each skill checks the name at the top of the profile, and asks if it's somebody else's.
- `creatoros/` holds private messages and client notes. Keep it out of public repositories.

## What draft-only means here

> 100% DRAFT-ONLY. No Instagram auto-posting, liking, following, commenting, or DM sending. No Instagram login, scraping, or private API calls. Every output is a draft the creator reviews and posts manually.

Two things hold that in place.

**The rule.** All 13 skills carry the same one. If you say "it's approved, just post it", you get the text ready to copy.

**The lock.** All 13 have this line at the top:

```
disallowed-tools: Bash, PowerShell, WebFetch, WebSearch, Agent, mcp__*
```

While a skill runs, Claude Code refuses to run commands, open web pages, start helper agents or use connected apps. It can still read and write files, which is how your drafts get saved.

What that means day to day:

- **Get your material first.** If the transcripts or comments are in a connected app, ask Claude to fetch them in a message of their own, before you run the skill. Or paste them.
- **The lock goes on when the skill starts.** Typing the command starts it. If you asked in plain words, it starts when you say yes. Say no, and Claude may still read the instructions and follow them, without the lock.
- **It lasts for the message that runs the skill,** and everything Claude does to answer it. With your next message Claude Code gives the tools back. The rule stays in the conversation.

**To keep the lock on all the time,** however you ask, save this as `.claude/settings.json` in the folder you work in. Do it for client work. If you already have that file, add the `deny` list to it. Claude can't fetch anything in that folder after this, so paste in what it needs.

```json
{
  "permissions": {
    "deny": ["Bash", "PowerShell", "WebFetch", "WebSearch", "Agent", "mcp__*"]
  }
}
```

There's no place in any of this for an Instagram password, and no skill asks for one.

## Use them on claude.ai

claude.ai only accepts the fields in the Agent Skills spec, so it rejects a skill that still has the `disallowed-tools` line. For each skill you want there:

1. Copy its folder somewhere else, so the original stays as it is.
2. Open `SKILL.md` in the copy, delete the line that starts with `disallowed-tools:`, and save.
3. Zip the folder. On a Mac, right-click and choose Compress. On Windows, right-click and choose Compress to ZIP file.
4. In claude.ai, open Customize, then Skills, and upload the zip.

On macOS or Linux, this makes all 13 zips at once:

```bash
OUT="$HOME/creatoros-upload"
mkdir -p "$OUT"
for skill in .claude/skills/*/SKILL.md; do
  name="$(basename "$(dirname "$skill")")"
  cp -R ".claude/skills/$name" "$OUT"
  grep -v '^disallowed-tools:' "$skill" > "$OUT/$name/SKILL.md"
  (cd "$OUT" && zip -qr "$name.zip" "$name")
done
```

Two things are different there. Without that line there's no lock, only the rule. And there's no folder of yours to save in, so keep the drafts yourself and paste your voice profile in when a skill asks for it.

## Uninstall

Run this from this project's folder, with the same first line you installed with.

macOS or Linux:

```bash
DEST="$HOME/.claude/skills"
for skill in .claude/skills/*/SKILL.md; do rm -rf "$DEST/$(basename "$(dirname "$skill")")"; done
```

Windows PowerShell:

```powershell
$Dest = "$HOME\.claude\skills"
Get-ChildItem .claude\skills -Directory | ForEach-Object { Remove-Item "$Dest\$($_.Name)" -Recurse -Force -ErrorAction SilentlyContinue }
```

That removes these 13 and nothing else. Your drafts stay where they are, in `creatoros/`. To remove only one, delete its folder.
