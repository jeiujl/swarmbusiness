# Showing OrderDesk Pro in ten minutes

This is for whoever is about to put it in front of a distributor. It has the click path, what to say, and at the end an honest list of what is real and what is not. Read that part before the call: somebody will ask.

## Before the call

You need Node 22 or newer. From a clean clone, in this folder:

```bash
npm ci
npm run build
npm start
```

Open http://localhost:3000 in Chrome, Edge, Safari or Firefox, in a window at least 1280 pixels wide. Nothing needs a key, an account or the internet. If port 3000 is taken: `npm start -- -p 3005`.

Two minutes before you share your screen:

1. Click the name at the bottom left, choose **Reset the demo** and confirm. Every order, quote and setting goes back to how it shipped.
2. Make sure the name says **Renee Kowalczyk**. She is on inside sales in Rockford. Dale Brandt is her branch manager.
3. If you want your lines in front of you, press `shift+p` for pitch mode. More about that below.

## The ten minutes

The company is Pecatonica Supply, a made-up distributor with branches in Rockford, Madison and Dubuque. It sells HVAC, electrical and industrial parts to contractors. The dates are always today.

### 1. The problem, one minute

Open the **Workbench**. Point at the five requests on the right.

> "These are five ways an order reaches your counter: a foreman typing on his phone, a scanned form, another maker's part numbers, a no-heat call at six in the morning, and a buyer who names his own prices. Somebody at your place turns each one into an order by hand. How long does that take?"

Wait for the answer. You will want it for the calculator.

### 2. From message to order, two minutes

Click the first one, **Typed on a phone**.

What happens: the message stays on the left, exactly as it was written. The lines appear on the right in five short steps: read, match, stock, substitute, margin. Click any line, and the words it came from light up on the left.

> "He wrote half a part number and spelled another one wrong. Each line shows what it was matched to and how sure we are. Click the number and it tells you why."

Click the confidence number on a line and read one of the reasons aloud.

> "When it is not sure, it says so and asks. It never guesses quietly."

### 3. A short item, one minute

Press `n` for the start page again and open the third one, **Other makers' numbers**.

> "He gave us part numbers from a brand you do not stock. We found the same thing in your catalog. And this line is out at all three branches, so here is one that does the same job, with what is different about it and what it does to the price."

Accept the substitute with the button on the line, or press `s`.

### 4. A price under the floor, two minutes

Press `n` and open the fifth one, **A buyer naming prices**.

> "This is where the money goes. He asked for a price that is under your floor. A busy person types it in. Here the line stops, and shows the floor, what you would lose, and what he paid last time."

Hold the price on one line. On another, choose **Ask for approval**, write a reason, and send it.

> "Renee cannot give that away. Dale can. I will be Dale."

Click the name at the bottom left, choose **Dale Brandt**, and open **Approvals**. Approve it, or approve it at another price. Go back to the order: it is ready.

### 5. Approve, quote, ERP, one minute

Press the one button at the bottom of the order. It says **Approve order**, or how many fixes it is about to accept.

> "That is the whole job. One click, and the quote is written."

Press **Open quote**. Download the PDF and open it. Then choose **ERP file** and pick the layout they use.

> "Your customer sees this. Nothing on it mentions cost, margin or what we changed our mind about. And this file goes into your system: Epicor, Infor, NetSuite, or a plain spreadsheet."

### 6. The morning run, one minute

Open the **Inbox** and press **Run everything that is new**.

> "This is what eight in the morning looks like. All of them read at once. You only see the decisions that need a person, grouped so the same question is asked once."

Decide a few lines, approve what is ready, and show the time it took next to the number of lines.

### 7. What it is worth, two minutes

Open **ROI**. Type in the number they gave you at the start.

> "I do not want you to believe my number. Put in yours. Every figure here opens up and shows the sum behind it. And if it still looks high, turn on Be cautious: that takes half off."

Download the business case with their company name on it, and send it after the call.

## What each sample proves

| Sample | What it is | What to look at |
|---|---|---|
| Typed on a phone | An email from a foreman | Misspelled words, half part numbers and counts like "half doz" still find the right item |
| Scanned purchase request | A bad scan of a form | The scan mixed up 0 and O, 1 and I, 5 and S. The part numbers come out right |
| Other makers' numbers | A list off the old parts | Cross references to what we stock, and a substitute for what is out at every branch |
| No heat, 6 AM | A text message | Needed today at another branch, with two of the parts somewhere else |
| A buyer naming prices | An email from a buyer | Prices under the floor, one under cost, and an old price that is no longer good |

## Using their own order

This is the part people remember. On an empty workbench (press `n`), paste any order they send you, or drop the file on the page. PDF, `.eml`, Word, Excel, CSV and plain text all work.

Tell them first that it is matched against the demo catalog of 750 items. If they sell something that is not in it, the line will say that we do not carry it, which is the right answer. The button then says **Approve without line 3**, and the quote tells the customer that we do not stock it. A photo or a scan without a text layer needs a key for the reading service, and says so.

## Pitch mode

Press `shift+p`, or add `?pitch=cold` or `?pitch=investor` to the address. A panel on the side has your script, the next step, a timer and short answers to the usual objections. It drives the real app while you talk. The right arrow goes on, the left arrow goes back, and `Esc` ends it and leaves everything as it was.

- **Cold call** takes about three minutes, for an owner or a sales manager.
- **Investor** takes about six. Whatever we do not know is a blank for you to fill in.

**Hide notes** leaves only the highlight, so you can share the whole window. **Open notes in a second window** keeps the script on your other screen.

## Keys worth knowing

| Key | What it does |
|---|---|
| `Ctrl+K` or `Cmd+K` | Find anything, run anything |
| `?` | All shortcuts for the screen you are on |
| `n` | New request |
| `g` then `i`, `a`, `q`, `c`, `r`, `o` | Inbox, approvals, quotes, catalog, reports, ROI |
| `j` and `k` | Next and previous line |
| `a`, `s`, `e`, `x`, `u` | Accept, substitute, edit, leave off, undo |
| `Ctrl+Enter` | Approve the order |

## The API

Open **Connections**. It shows what is connected and what is not, makes a key for a sandbox, and has a console to try each call. The sandbox is a real Postgres database that lives inside the server process and forgets everything when the server stops.

```bash
curl -s http://localhost:3000/api/v1/health
```

[docs/api.md](docs/api.md) has the whole reference.

## What is real and what is not

**Real.** Reading, matching, stock checks, substitutes, floors, approvals, quotes, PDFs, ERP files, reports, the calculator and the API are working code, and you can check each of them by pasting your own text. The matching is ordinary code that runs in the browser: the same text always gives the same answer.

**Sample data.** Pecatonica Supply, its people, its customers and every request are made up. So is the twelve-week history on the ROI page, which is labelled there.

**Illustrative.** The manufacturers and part numbers are real products. The prices, costs and stock are not: they are plausible numbers, not anybody's price list.

**Needs setting up.** With no keys, the app sends no email, reads no photos and posts to no ERP, and Connections says so. Each has its own setting in `.env.example`.

**The ERP files** follow the import layouts these systems publish, but we have not loaded them into a customer's system. Expect to adjust a column or two on day one: **ERP file**, then **Change the columns**.

### How well it reads

`npm run eval` scores the matching against answer keys written by hand.

| | The 54 demo requests | 40 harder ones, for practice | Requests nobody had seen |
|---|---|---|---|
| Lines found | 100% (320 of 320) | 89% (164 of 184) | not measured yet |
| Right item first | 99.7% | 81% | not measured yet |
| Right quantity | 100% | 80% | not measured yet |
| Lines that should not be there | none | 4.7% | not measured yet |
| Right item when it says 90 or more | 100% | 100% | not measured yet |

The last column is the one to quote. The first two sets were used to improve the matching, so they flatter it.

### Known limits

- It reads English, with the usual counter Spanish mixed in. Other languages will mostly not match.
- It knows the 750 items in the demo catalog. A real one has tens of thousands, and needs its cross references and nicknames loaded to do as well.
- Work is saved in one browser. Several people sharing one queue need the API and a database, which exist, but the screens do not use them yet.
- The sign-in in the demo is a menu of names. There are no passwords.
