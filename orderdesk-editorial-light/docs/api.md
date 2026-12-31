# The OrderDesk API

A program can do everything the screens do: hand in a request, have it matched and priced, settle what is open, approve it, and pass the quote on. The API and the screens share their code, so both come to the same price.

This guide takes one email all the way to an ERP, and then puts the server into production. Every call with all its fields is on your server under Connections, API, and in the OpenAPI document at `/api/v1/openapi.json`.

- [Try it in a minute](#try-it-in-a-minute)
- [Keys](#keys)
- [From an email to the ERP](#from-an-email-to-the-erp)
- [When a call fails](#when-a-call-fails)
- [Repeating a call](#repeating-a-call)
- [Lists, sizes and limits](#lists-sizes-and-limits)
- [Quotes to your ERP](#quotes-to-your-erp)
- [Email in and out](#email-in-and-out)
- [Going live](#going-live)
- [Items, accounts and floors](#items-accounts-and-floors)
- [Backups](#backups)
- [Changing keys and secrets](#changing-keys-and-secrets)
- [What is kept](#what-is-kept)
- [What it does not do yet](#what-it-does-not-do-yet)

## Try it in a minute

Start the app. It needs no settings: without a database, the API runs on a sandbox inside the server.

<!-- not run by the test: it installs and starts the app -->
```bash
npm ci
npm run build
npm start
```

In a second terminal, get a key. You need `curl` and `jq`. The last two lines are a shorthand that the rest of this page uses.

```bash
export ORDERDESK=http://localhost:3000/api/v1
export ORDERDESK_KEY=$(curl -sS -X POST $ORDERDESK/sandbox/key | jq -r .key)

desk() { at=$1; shift; curl -sS -H "Authorization: Bearer $ORDERDESK_KEY" "$ORDERDESK$at" "$@"; }
JSON="Content-Type: application/json"
```

Now have a list read. Nothing is stored:

```bash
desk /parse -H "$JSON" -d '{"text": "12 QO120\n6 ea TRCFD455 round caps\n4 ek163s driers"}' |
  jq -c '.lines[] | {wrote: .source.text, item: .sku.id, qty, unitPrice}'
```

```json
{"wrote":"12 QO120","item":"SQD-QO120","qty":12,"unitPrice":9.88}
{"wrote":"6 ea TRCFD455 round caps","item":"PKD-TRCFD455","qty":6,"unitPrice":17.92}
{"wrote":"4 ek163s driers","item":"EME-EK-163S","qty":4,"unitPrice":37.4}
```

The key opens a copy of the demo company, with its catalog, its accounts and five requests. Nobody else sees what you do with it. It is gone after a day, or when the server restarts, whichever comes first.

The page Connections, API does the same without a terminal. It gets a key by itself, and has an example filled in for every call.

## Keys

Send the key with every call, as `Authorization: Bearer od_live_...`. A key is shown once, when it is made, because only its hash is stored.

| Scope | A key with it can |
|---|---|
| `read` | look up requests, orders, quotes, items, accounts and people, and have a text read with `POST /parse` |
| `write` | hand in requests, settle and approve orders, send and release quotes, change items and accounts |
| `admin` | change margin rules, people, keys and the letterhead, and read the audit log |

No scope includes another, so a program that looks things up and changes them needs both. Keep `admin` for setting things up.

What a key reads includes cost and margin. It belongs on your own machines, never in a web shop or an app for customers. Web pages of other sites cannot call the API.

Changes are recorded under the name of the key, unless the call says who is at work: `OrderDesk-Person: renee`. `GET /people` lists the ids. A key can also belong to one person, and then it speaks for nobody else.

Only a manager can answer a price under the floor, or file a quote that has one. A shared key can name any manager: in the call, or in `exception.approvedBy` on the line, which is what the screens send after a manager has allowed a price there. So where floors have to hold, give each rep a key of their own. What is filed with it goes under that person's name, whatever names come along. A yes covers what the manager saw, which is on the ask as `terms`: the same item, unit and account, a price no lower, no more of it, and no higher cost or floor. When one of these gets worse, the line stops again.

What a manager allowed on a quote also holds on its next revision, by the same rule. For a part you buy in, the part number, maker, unit and description have to be the same. Each yes covers one line. The audit log names the lines that rest on one, and who gave it.

A floor rests on what an item is, what it costs and its category, on the margin rules, and on the tier of an account. What a customer pays in the end also rests on the sales tax, the branch and the payment terms of the account. A call made for a rep can therefore not do any of this, in JSON or as a file:

- add an item, or take one out
- change an item's cost, category, selling unit, pack, part number, maker or description, what can stand in for it, what it replaces, or whether it takes an EPA 608 certificate to buy (`compliance`)
- change a margin rule
- change the tier of an account, or add an account with another tier than `counter`
- change whether an account is tax exempt, or add one that is
- change the branch, the payment terms or the credit hold of an account on file
- make somebody a manager or a manager a rep
- make a key for anyone but themselves
- change the entry of somebody else, or take a manager off the list

The answer is 403 `manager-required`, and names each field. A key that names nobody can do all of it, because that is how a program keeps items and accounts in step with your ERP. Do not hand such a key to a rep.

Two people cannot have one name, whoever asks, because quotes and yeses carry names. A name that only looks different is the same one: with a letter from another alphabet in it, an accent, a character nobody can see, or other spacing and capitals. When a name changes, the audit log has the old one and the new one.

## From an email to the ERP

Mike asks for four things. Three are on the shelf, and the fourth is out of stock everywhere.

### Hand in the request

```bash
desk /documents -H "$JSON" -d '{
  "subject": "Kilburn Ave, parts for Friday",
  "from": { "name": "Mike Dorsey", "email": "mike@dorseymech.example" },
  "text": "Need pricing asap, will call friday am\n\n12 QO120\n6 ea TRCFD455 round caps\n4 ek163s driers\n2 rolls 12 thhn blk stranded\n\nThx, Mike"
}' > order.json

jq '{account: .customer.name, lines: .totals.lines, total: .totals.total, label, nextStep}' order.json
```

```json
{
  "account": "Dorsey Mechanical",
  "lines": 4,
  "total": 541.47,
  "label": "1 fix",
  "nextStep": "Accept 1 fix and approve"
}
```

The address decides which account it is, and with it the prices. When you know the account already, send its id as `customerId`.

A file goes in the same way: a PDF, a saved email (.eml), Word, Excel, CSV, HTML or plain text.

```bash
desk /documents -F file=@public/rfqs/BOM_1162_revC.pdf |
  jq '{account: .customer.name, lines: .totals.lines, nextStep}'
```

```json
{
  "account": "Wexler Controls",
  "lines": 8,
  "nextStep": "Check line 8"
}
```

### See what is open

```bash
ORDER=$(jq -r .id order.json)
desk /orders/$ORDER | jq -c '.lines[] | {id, qty, item: .sku.id, unitPrice, open: .issues[0].message}'
```

```json
{"id":"L1","qty":12,"item":"SQD-QO120","unitPrice":8.28,"open":null}
{"id":"L2","qty":6,"item":"PKD-TRCFD455","unitPrice":13.93,"open":null}
{"id":"L3","qty":4,"item":"EME-EK-163S","unitPrice":29.69,"open":"None on hand at any branch, 4 short. Vendor lead time is 5 days."}
{"id":"L4","qty":2,"item":"SWR-THHN-12-STR-BLK-500","unitPrice":98.1,"open":null}
```

`POST /orders/{orderId}/lines/{lineId}/accept` takes the recommendation for one line, here the direct substitute. Approving the order takes all of them, so there is nothing to do yet. To decide otherwise, change the line: another item, another quantity, another price, or leave it off. Mike calls and wants a third roll of wire:

```bash
desk /orders/$ORDER/lines/L4 -X PATCH -H "$JSON" -d '{"qty": 3}' | jq '{nextStep, total: .totals.total}'
```

```json
{
  "nextStep": "Accept 1 fix and approve",
  "total": 648.15
}
```

`{"notCarried": true}` says that you do not carry what a line asks for, whatever it was read as. The quote then goes out without it, and lists it under `notQuoted`. Lines like that are named before you approve: `readiness.without` has their ids, and `nextStep` says "Accept 1 fix and approve without line 3".

What Mike says about the order as a whole goes under `details`: the PO, the job, whom to talk to, the day it is needed by, where it goes, and whether you deliver or it is picked up. Freight, tax and the quote follow, `null` takes something off again, and `byHand` names what somebody set.

```bash
desk /orders/$ORDER -X PATCH -H "$JSON" -d '{"details": {"job": "Kilburn Ave, unit 4"}}' |
  jq -c '.result.header | {job: .job.value, byHand}'
```

```json
{"job":"Kilburn Ave, unit 4","byHand":["job"]}
```

### Ask for a price under the floor

Mike has a written quote of $7.25 for the breakers. That is under the floor for his account, so a manager has to agree.

```bash
desk /orders/$ORDER/exceptions -H "$JSON" \
  -d '{"lineId": "L1", "price": 7.25, "reason": "Matching a written quote. The rest of the job stays with us."}' |
  jq '{label, nextStep}'
```

```json
{
  "label": "1 fix",
  "nextStep": "Accept 1 fix"
}
```

Dale is a manager. He sees what waits for him, and meets Mike at $7.40.

```bash
ASK=$(desk /exceptions | jq -r '.data[0].id')
desk /exceptions/$ASK/answer -H "$JSON" -H "OrderDesk-Person: dale" \
  -d '{"approved": true, "granted": 7.40, "note": "This job only."}' | jq '{label, nextStep}'
```

```json
{
  "label": "1 fix",
  "nextStep": "Accept 1 fix and approve"
}
```

### Approve it

Renee looked it over. Her name goes on the quote, so that Mike knows whom to ask for. When a program approves without naming anyone, the quote names the branch.

```bash
desk /orders/$ORDER/approve -X POST -H "OrderDesk-Person: renee" -H "Idempotency-Key: approve-$ORDER" > quote.json
QUOTE=$(jq -r .quote.id quote.json)
jq -c '.quote.lines[] | {qty, mpn, unitPrice, availability}' quote.json
jq -c '.quote | {id, revision, total: .totals.total}' quote.json
```

```json
{"qty":12,"mpn":"QO120","unitPrice":7.4,"availability":"In stock, Rockford"}
{"qty":6,"mpn":"TRCFD455","unitPrice":13.93,"availability":"In stock, Rockford"}
{"qty":4,"mpn":"C-163-S","unitPrice":33.81,"availability":"In stock, Rockford"}
{"qty":3,"mpn":"THHN-12-STR-BLK-500","unitPrice":98.1,"availability":"In stock, Rockford"}
{"id":"Q-20001","revision":1,"total":654.59}
```

The quote is frozen now, and a new cost tomorrow does not change it. To change it yourself, reopen the order with `POST /orders/{orderId}/revise`. Approving it again files revision 2 under the same number, and revision 1 stays on file as it was. `revisions` lists them all, and `inHand` is the one the customer has, the last that went out. With `?revision=1`, an earlier one can be read, and printed as HTML or as a PDF.

```bash
desk "/quotes/$QUOTE?revision=1" | jq -c '{inHand, revisions: [.revisions[] | {revision, total, sentAt}]}'
```

```json
{"inHand":null,"revisions":[{"revision":1,"total":654.59,"sentAt":null}]}
```

An order that still needs a person is refused with 409 and the code `order-not-ready`. The answer lists the lines and what they wait for.

One reason is a line that was read and is not certain, such as "2 boxes" of something sold by the foot. Another is a price they wrote that is far above yours. Look at what was written. When the line is right, say so with `PATCH /orders/{orderId}/lines/{lineId}` and `{"approved": true}`. When it is not, send another `skuId`, `qty` or `price`.

### Pass it on

```bash
desk /quotes/$QUOTE/pdf -o quote.pdf
desk "/quotes/erp?ids=$QUOTE&layout=prophet-21" -o quote.csv
```

The PDF is for the contractor, and never shows cost, margin or vendor. The CSV is for your ERP. There are layouts for `prophet-21`, `eclipse`, `sxe` and `netsuite`, and a `generic` one. Check yours against your own import settings before the first real load.

The server can also email the quote, and hand it to your ERP by itself. A sandbox does neither, because anybody can open one. So both calls answer with what is missing, and a database comes first:

```bash
desk /quotes/$QUOTE/send -H "$JSON" -H "Idempotency-Key: send-$QUOTE-1" \
  -d '{"to": ["mike@dorseymech.example"], "message": "Mike, your quote is attached."}' | jq -c '{code, missing}'
desk /quotes/$QUOTE/release -X POST | jq -c '{code, missing}'
```

```json
{"code":"not-configured","missing":["DATABASE_URL","RESEND_API_KEY","QUOTE_FROM_EMAIL"]}
{"code":"not-configured","missing":["DATABASE_URL","ERP_WEBHOOK_URL","ERP_WEBHOOK_SECRET"]}
```

[Quotes to your ERP](#quotes-to-your-erp) shows how to connect the second one on your own machine.

A quote that was approved somewhere else, such as on the screens, is filed with `POST /quotes`. The server takes over what was sold, to whom and at which price. Cost, margin, floor and tier it works out by itself, from what is on file. An item is what your file on the server says it is: when a line has another part number, maker or selling unit for it, the quote is refused with 422 and the line says what differs. The description always comes from the file.

Payment terms, address and branch come from the account on file, and sales tax and freight follow from them. Without an account, a quote is due on receipt. A quote filed for a rep has to have the same ones. It also has to be approved by now, and to stand no longer than your usual days. Otherwise it is refused with 403, and `errors` has the right figure: "Has to be 8.69". A manager may file another one, and then the audit log has both, under `ownTerms`.

A line can say `under`: the heading the customer wrote over their list, such as "Panel B". The quote prints it above the lines that have it, as soon as not all of them have the same one.

For a part you buy in there is nothing on file, so the cost that came along counts, and the audit log says who entered it. Its `skuId` is `SPECIAL-` and the line, such as `SPECIAL-L4`. Any other id that is not in your file is refused.

When its number is one of your part numbers or item ids, or has one in it as a word of its own, it counts as that item, whoever is said to make it. Numbers of fewer than five characters only count when the maker of your item is named as well, so a "10 AMP FUSE" is not your part 10. When several items fit, the one that costs the most counts, and the audit log names them all. The floor then rests on the higher of the two costs and on the category in your file, and the audit log has both costs. When two makers really use one number and the typed cost is right, a manager says yes to the price.

The two costs can be by different units. When the item's pack tells how they go together, such as a reel of 500 ft, the cost on file is converted. When nothing does, the line is refused with the way out: "Our file has Southwire 22964158 by the roll. Give what it costs by the roll. If this is another part, a manager can file it". Once a manager has filed it, a rep can revise that quote, as long as the part number, maker and unit stay the same and the cost is no lower.

A quote that got another number in a browser carries the earlier ones in `formerIds`. They stay with it, go to your ERP, and are in the audit log as `formerly`.

When Mike answers, note it down:

```bash
desk /quotes/$QUOTE/events -H "$JSON" -d '{"kind": "won", "note": "PO 44821"}' | jq '{status}'
```

```json
{
  "status": "won"
}
```

### Close what needs no quote

A quotes mailbox also gets thank-you notes, and the same list twice. Close those with a reason, so that the open list holds only what waits for somebody:

```bash
NOTE=$(desk /documents -H "$JSON" -d '{"subject": "Yesterday", "text": "Thanks for the quick turnaround!"}' | jq -r .id)
desk /orders/$NOTE/close -H "$JSON" -d '{"reason": "Not a request, they only said thank you."}' | jq '{status, reason: .closed.reason}'
```

```json
{
  "status": "closed",
  "reason": "Not a request, they only said thank you."
}
```

Nothing is lost: `GET /documents?status=closed` lists them, and `POST /orders/{orderId}/revise` opens one again.

### When the catalog changes

Open orders are read again with the new catalog. That can also change what a line means, or turn a row that was no line into one, so that the lines after it get other numbers. What somebody decided goes with the words it was about, not with the number of the line. When those words mean another item now, nothing that was said about the old one is kept. The order says so under `warnings`, and cannot be approved until somebody has looked:

> The catalog changed since you decided on line 3. Look at it again.

`readiness` is `look` and names the lines. Change them, or send `{"approved": true}` when they are right. An ask for a price on a line like that is off the manager's list, and an answer to it gets 409 `exception-answered`. A quote on file stays as it is, and revising it starts from the lines it was filed with.

## When a call fails

Every error is a problem document (RFC 9457). `code` is for your program and never changes. `detail` is for the person who reads the log.

```bash
desk /quotes/Q-99999 | jq
```

```json
{
  "type": "/connections#error-not-found",
  "title": "Not found",
  "status": 404,
  "code": "not-found",
  "detail": "There is no quote with that id.",
  "requestId": "req_b6gn8cer61p3fy3emz22"
}
```

When the body or the query is wrong, `errors` lists everything that is, with the path to each field. A field the API does not know is refused as well, so a typing mistake never passes unnoticed.

```bash
desk /documents -H "$JSON" -d '{"txt": "12 QO120"}' | jq '{code, detail, errors}'
```

```json
{
  "code": "validation-failed",
  "detail": "Check the body. text: Is missing. There are 2 problems in all.",
  "errors": [
    {
      "path": "text",
      "message": "Is missing"
    },
    {
      "path": "txt",
      "message": "There is no such field"
    }
  ]
}
```

The server writes one line to its log for each call, with the same `requestId`. To find a call in the logs of both sides, send an id of your own as `X-Request-Id`.

Worth repeating after a pause are 429, 503 and 504, and 409 with `changed-meanwhile` or `idempotency-key-busy`. When the answer has a `Retry-After`, wait that many seconds. For everything else, change the call first.

A 500 or 503 can come after something has left the house. `detail` then says what is known: "The email went out, and our note of it may be missing", or "The ERP took Q-20001 as SO-48210, and that is on file". It says "Nothing was changed" only when that is so. When the database stops answering altogether, a call gives up after about 20 seconds, so let your program wait a little longer than that.

<!-- errors, written by the test -->

| Status | Code | What it means | What to do |
| --- | --- | --- | --- |
| 400 | `malformed-request` | The request could not be read | Check that the body is valid JSON, and that the address and the headers are well formed. |
| 401 | `key-missing` | No API key | Send the header Authorization: Bearer, followed by your key. |
| 401 | `key-invalid` | The API key was not accepted | The key is mistyped, revoked or expired. Make a new one with npm run api:key. |
| 401 | `signature-invalid` | The signature does not match | Check the signing secret and the clock of the server, and pass the body on unchanged. |
| 403 | `scope-missing` | The key may not do this | Use a key with the scope named in the detail. |
| 403 | `manager-required` | Only a manager can do this | Use a manager's key, or name the manager in the OrderDesk-Person header. |
| 404 | `not-found` | Not found | Check the id. A record of another organization is reported the same way. |
| 405 | `method-not-allowed` | That method does not exist here | The Allow header lists the methods this address answers. |
| 409 | `order-not-ready` | The order still needs a person | Look at readiness in the answer: it lists the lines and what they wait for. |
| 409 | `order-approved` | The order is already approved | Reopen it with POST /orders/{orderId}/revise before changing it. |
| 409 | `order-closed` | The order was closed without a quote | Reopen it with POST /orders/{orderId}/revise before changing it. |
| 409 | `order-open` | The order is still open | Only an approved or closed order can be reopened. This one can be changed as it is. |
| 409 | `exception-not-needed` | The price does not need a manager | It clears the floor. Set it with PATCH /orders/{orderId}/lines/{lineId}. |
| 409 | `exception-answered` | That ask is no longer open | The detail says why. Read the order, and ask again with POST /orders/{orderId}/exceptions if the price is still needed. |
| 409 | `quote-number-taken` | Another quote has this number | Send it again under the number in nextId. Without one it is another state of the same quote: read that with GET /quotes/{quoteId}. |
| 409 | `quote-lost` | The quote was lost | Revise the order to put it back in play, then try again. |
| 409 | `quote-expired` | The quote has expired | Revise the order. Approving it again gives it today's prices and a new date. |
| 409 | `quote-revised` | The quote has a newer revision | Read it with GET /quotes/{quoteId}, and use the revision you find there. |
| 409 | `address-taken` | That is already in use | Choose another one. |
| 409 | `key-in-use` | The key is the one making this call | Make a new key first, then revoke this one with it. |
| 409 | `idempotency-key-reused` | The idempotency key was used for something else | Use a new key for every new call, and the same one only to repeat a call unchanged. |
| 409 | `idempotency-key-busy` | The first call with this key is still running | Wait as long as Retry-After says and repeat the call. |
| 409 | `changed-meanwhile` | Someone else changed this at the same moment | Read it again, then repeat the change if it still makes sense. |
| 413 | `too-large` | The request is too large | Send less at a time. The detail says how much is accepted. |
| 415 | `unsupported-type` | That content type is not accepted here | Send one of the types named in the detail. |
| 422 | `validation-failed` | Something in the request is not right | Every problem is listed under errors, with the path to the field. |
| 422 | `document-unreadable` | The document could not be read | The detail says why. A scan can be read with POST /transcribe when that is connected. |
| 429 | `rate-limited` | Too many requests | Wait as long as Retry-After says. The RateLimit headers show what is left. |
| 500 | `internal-error` | Something went wrong on our side | The detail says what was changed or sent before it failed. Look at that first, then try again, and quote the request id if it keeps happening. |
| 500 | `misconfigured` | The server is not set up correctly | The server's log names the setting and what is wrong with it. |
| 501 | `not-configured` | This is not connected yet | Set the variables named under missing and restart the server. |
| 502 | `service-refused` | The other service did not do it | The detail says what it objected to, or what was wrong with its answer. Repeating the call unchanged will not help. |
| 504 | `service-unreachable` | The other service did not answer | Try again in a minute with the same Idempotency-Key. |
| 503 | `database-unavailable` | The database did not answer | The detail says what was changed or sent before that. Try again shortly, with the same Idempotency-Key. |

<!-- end -->

## Repeating a call

When the line drops, you cannot tell whether a call went through. So give every call that creates something an `Idempotency-Key`. Repeated with the same key, it gets the first answer again, and nothing happens twice.

```bash
desk /orders/$ORDER/approve -X POST -H "OrderDesk-Person: renee" -H "Idempotency-Key: approve-$ORDER" \
  -D headers.txt | jq -c '{quote: .quote.id}'
grep -i replayed headers.txt
```

```text
{"quote":"Q-20001"}
idempotent-replayed: true
```

Take a key that belongs to the job, such as the id of the message in your own system. A program that crashed and starts over then comes up with the same one.

- Answers are kept for a day, and only good ones. A call that failed really is tried again when you repeat it.
- It belongs to the API key that sent it, so another program with the same one never gets your answer.
- The same one with another request, or for another person, is refused with `idempotency-key-reused`.
- While the first call is still running, the second gets `idempotency-key-busy`.

These calls take a key:

<!-- repeatable, written by the test -->

- `POST /documents`
- `POST /orders/{orderId}/exceptions`
- `POST /orders/{orderId}/approve`
- `POST /orders/{orderId}/close`
- `POST /quotes`
- `POST /quotes/{quoteId}/send`
- `PUT /items`
- `PUT /customers`
- `POST /keys`

<!-- end -->

The others can be repeated as they are. They come out the same, or tell you that it is done already.

## Lists, sizes and limits

A list comes a page at a time, as `{"data": [...], "next": "..."}`. Send `next` as `cursor` until it is null. Rows that are added in the meantime neither repeat nor hide any.

```bash
at="/items?limit=200"
while [ "$at" ]; do
  desk "$at" > page.json
  jq -r '.data[].id' page.json
  at=$(jq -r 'select(.next) | "/items?limit=200&cursor=" + .next' page.json)
done > items.txt
```

Each key may spend 300 units a minute (`API_RATE_LIMIT_PER_MINUTE`). Every answer says how many are left in `RateLimit-Remaining`, and how many seconds until they are all back in `RateLimit-Reset`. A call that is over the limit gets 429 and `Retry-After`. Most calls cost 1 unit. These cost more:

<!-- costs, written by the test -->

| Units | Calls |
| --- | --- |
| 2 | `POST /parse`, `GET /documents`, `GET /exceptions` |
| 3 | `POST /documents`, `GET /quotes/{quoteId}/html`, `GET /quotes/erp` |
| 5 | `GET /quotes/{quoteId}/pdf`, `POST /quotes/{quoteId}/release` |
| 10 | `POST /transcribe`, `POST /quotes/{quoteId}/send`, `PUT /items`, `PUT /customers` |

<!-- end -->

| What | Largest |
|---|---|
| A body in JSON | 1 MB, and 2 MB for `POST /quotes` |
| Changes to items and accounts, and price files | 10 MB |
| A document for `POST /documents` | 20 MB |
| A request | 500,000 characters and 1,500 lines |
| A quote for `POST /quotes` | 1,500 lines |
| A photo for `POST /transcribe` | 7.5 MB |
| A scanned PDF for `POST /transcribe` | 10 MB, not counting the form around it |
| A page of a list | 100 rows, and 200 for items, accounts and the audit log |

Amounts are in dollars for one selling unit. Margins are fractions of the price, so 0.27 is 27%. Times are ISO 8601 with a time zone.

## Quotes to your ERP

`POST /quotes/{quoteId}/release` sends the quote to `ERP_WEBHOOK_URL`, an address on your side. This is what arrives:

```http
POST /orderdesk HTTP/1.1
Content-Type: application/json
User-Agent: OrderDesk
OrderDesk-Event: quote.released
OrderDesk-Delivery: dlv_4mz81qk0vt2x9c7hw5ba
OrderDesk-Signature: t=1768225320,v1=5cef236628105d82d168f4486e93cc6e69354d403e43e2cc4f3683bf64e5452c

{"id":"dlv_4mz81qk0vt2x9c7hw5ba","event":"quote.released","createdAt":"2026-12-01T14:20:00.000Z","organization":{"id":"org_...","name":"Your Supply Co"},"quote":{"id":"Q-10001","revision":1,...}}
```

`quote` has the same fields as in `GET /quotes/{quoteId}`, cost included.

On your side:

1. Check the signature. When it is wrong, answer 401.
2. Look up `OrderDesk-Delivery`. It is the same for every try. If you have seen it before, answer 2xx again, with the same `reference`, and create nothing. OrderDesk counts on this: when it does not know whether a try arrived, it sends the same delivery again. A receiver that takes it for a new order ends up with two.
3. Store the quote, and answer within 10 seconds. When `quote.formerIds` is there, somebody may know the quote by one of those numbers. An answer of `{"reference": "SO-48210"}` is kept with the quote. That is text of up to 200 characters, or a number. Anything else, such as `null`, counts as no number, and the quote as released all the same.

| Your answer | What happens |
|---|---|
| 2xx | The quote counts as released, whatever else is in the answer. |
| 425 or 429 | You do not have it. It is tried again after 1, 5 and 30 minutes, then after 2, 6, 12 and 24 hours. |
| 408 or 5xx, or none within 10 seconds | Nobody knows whether you have it. It is tried again at the same times. |
| Any other 4xx | You do not have it, and it is not tried again. Whoever released the quote gets your status in the answer. |
| A redirect | It is not followed and not tried again. Nobody knows whether you have it. |

So answer with a 4xx only when you kept nothing.

A scheduler of yours sets off the second and later tries, see [Going live](#going-live). Releasing the quote once more tries at once. A new revision of a quote is a delivery of its own, with the same `quote.id` and a higher `quote.revision`.

Right before each try, OrderDesk checks whether the quote may still go. Once a newer revision has replaced it, or it was marked as lost, nothing is sent any more, not even to find out about an earlier try.

`erp.status` on the quote is one of these:

| Status | What it means |
|---|---|
| `pending` | A try is running, or the next one is set for `nextAttemptAt`. |
| `delivered` | Your ERP answered 2xx. |
| `failed` | Nothing more is sent by itself. `erp.lastError` says why, and whether your ERP may have the quote. Releasing it again starts over, under the same delivery id. |

`erp.lastError` only says that your ERP does not have a quote when it said so itself, or could not be reached at all. A secure connection that did not come about counts as not reached, because nothing was sent: "The ERP's certificate was not accepted." In every other case it reads like this:

> Sent once, and the ERP answered 502. We do not know whether it has it. Look for order Q-1201 there.

Whoever marks such a quote as lost, or files a revision of it, gets the same sentence under `warnings` in the answer. It stays there for that quote, and is in the audit log as `quote.delivery-unknown`. Somebody then has to look in the ERP, and take the order back there if it is in it. The same goes for a quote that was delivered and is lost afterwards: OrderDesk does not take it back.

It can also happen that a revision is replaced while your ERP is answering. When the answer is yes, `warnings` says what to do, and it stays there: "The ERP has revision 1 as SO-31. Revision 2 replaced it. Take it back or change it there." That release is among the events of the quote with its `revision`, and does not count for the new one.

The screens show these sentences when somebody sends a quote to the ERP or marks one as lost, until they are closed.

### Check the signature

The header holds the time in seconds and an HMAC-SHA256, made with `ERP_WEBHOOK_SECRET`, over the time, a dot and the body exactly as it was sent. Refuse anything older than five minutes, so that nobody can send you an old order again.

<!-- snippets, written by the test -->

Node.js, saved as `signature.mjs`:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

// body has to be the text exactly as it arrived, before any JSON parsing.
export function isFromOrderDesk(header, body, secret) {
  const [, t, v1] = header?.match(/^t=(\d+),v1=([0-9a-f]{64})/) ?? [];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const hmac = createHmac("sha256", secret).update(`${t}.${body}`);
  return timingSafeEqual(Buffer.from(v1, "hex"), hmac.digest());
}
```

Python:

```python
import hashlib, hmac, re, time

# body has to be the bytes exactly as they arrived, before any JSON parsing.
def is_from_orderdesk(header: str, body: bytes, secret: str) -> bool:
    part = re.match(r"t=(\d+),v1=([0-9a-f]{64})", header)
    if not part or abs(time.time() - int(part[1])) > 300:
        return False
    signed = part[1].encode() + b"." + body
    wanted = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(wanted, part[2])
```

PHP:

```php
// $body has to be the text exactly as it arrived: file_get_contents('php://input')
function is_from_orderdesk(string $header, string $body, string $secret): bool
{
    if (!preg_match('/^t=(\d+),v1=([0-9a-f]{64})/', $header, $part)) return false;
    $wanted = hash_hmac('sha256', "{$part[1]}.{$body}", $secret);
    return abs(time() - (int) $part[1]) < 300 && hash_equals($wanted, $part[2]);
}
```

<!-- end -->

To try yours without waiting for a quote, use these numbers. Leave the check of the time out while you do, because they are from January 2026.

<!-- specimen, written by the test -->

| Part | Value |
| --- | --- |
| Secret | `made-up-secret-for-testing-only` |
| Time | `1768225320` |
| Body | `{"event":"quote.released"}` |
| Header | `t=1768225320,v1=5cef236628105d82d168f4486e93cc6e69354d403e43e2cc4f3683bf64e5452c` |

<!-- end -->

### Try it on your own machine

A receiver that checks the signature, takes each quote once, and answers with an order number:

```js
// receiver.mjs
import { createServer } from "node:http";
import { isFromOrderDesk } from "./signature.mjs";

const orders = new Map();

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString("utf8");

  if (!isFromOrderDesk(request.headers["orderdesk-signature"], body, process.env.ERP_WEBHOOK_SECRET)) {
    response.writeHead(401).end();
    return;
  }
  const { id, quote } = JSON.parse(body);
  if (!orders.has(id)) {
    orders.set(id, `SO-${48210 + orders.size}`);
    console.log(`${orders.get(id)}: ${quote.id} for ${quote.customer.name}, $${quote.totals.total}`);
  }
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ reference: orders.get(id) }));
}).listen(4000);
```

Start it in a terminal of its own, next to `signature.mjs`:

<!-- in the background -->
```bash
ERP_WEBHOOK_SECRET=made-up-secret-for-testing-only node receiver.mjs
```

OrderDesk needs a database for this. Make an empty one in Postgres 16 or newer. Then put its address and the same secret into `.env.local`, in the folder of the app:

<!-- needs Postgres -->
```dotenv
DATABASE_URL=postgres://user:password@localhost:5432/orderdesk_trial
ERP_WEBHOOK_URL=http://localhost:4000/
ERP_WEBHOOK_SECRET=made-up-secret-for-testing-only
```

In that folder, create the tables, load the demo company and make a key:

<!-- needs Postgres -->
```bash
npm run db:migrate
npm run db:seed
export ORDERDESK_KEY=$(npm run -s api:key -- --name Setup --scopes read,write,admin)
```

Now stop OrderDesk and start it again with `npm start`, so that it reads the settings. Then hand in a request, approve it, and release the quote:

<!-- needs Postgres -->
```bash
ORDER=$(desk /documents -H "$JSON" -d '{"text": "12 QO120"}' | jq -r .id)
QUOTE=$(desk /orders/$ORDER/approve -X POST | jq -r .quote.id)
desk /quotes/$QUOTE/release -X POST | jq '{status, erp: (.erp | {status, attempts, reference})}'
```

```json
{
  "status": "open",
  "erp": {
    "status": "delivered",
    "attempts": 1,
    "reference": "SO-48210"
  }
}
```

## Email in and out

Email goes through [Resend](https://resend.com). Both directions need `RESEND_API_KEY`, and a domain that you have verified there.

**Out.** Set `QUOTE_FROM_EMAIL` to the address quotes come from. `POST /quotes/{quoteId}/send` then sends the quote with the PDF attached. Answers go to the address on your letterhead.

Each email is listed on the quote with a status. `sent` means that Resend took it, and `failed` that it did not go out. `unknown` means that Resend was reached and gave no clear answer: "We do not know whether it went out." Send the same message again then, to the same people. It carries the same key, so Resend sends it once if you do that within a day. Another text or another address makes another message.

**In.** Mail to your quotes address becomes a request, read and priced as it arrives.

1. Give Resend a subdomain to receive on, such as `rfq.yoursupply.example`, and make the MX record it asks for. On a subdomain, the mail you have today stays where it is.
2. Add a webhook for `email.received` that points to `https://your-site/api/v1/inbound/email`, and set `RESEND_WEBHOOK_SECRET` to its signing secret.
3. Say which address is yours: `npm run db:seed -- --organization org_... --inbound quotes@rfq.yoursupply.example`
4. Have your mail server redirect your quotes mailbox to that address. A redirect keeps the contractor as the sender, and the sender decides the account. Forwarding by hand puts you there instead.

One message becomes one request, with what is in its attachments added to the text. The first ten attachments are read, up to 15 MB each, and the first 400,000 characters of the message itself. What cannot be read never holds up the rest. It has a row of its own in the text, such as `[Attached: po.xls, not read: the old Excel format]`, and the order asks about it on a line without an item, because the order may be in there. A tax form or a drawing sent along with a list is only mentioned, and so is a logo. A list of more than 1,500 rows is not read either, because it is a price list and no order. When the message and what came with it have more than 1,500 lines together, the request is filed with all of its text and without lines, and its next step is "Too long to read at once". Hand in the part they want with `POST /documents`, and close the long one. `GET /documents/{documentId}` lists every unread file with the reason, and also says whether the sender's domain vouches for the message. When it says the message is not from there, the request gets no account, and so nobody's prices. When nobody can tell, the request keeps its account. In both cases, and when something was not read, `warnings` on the order says so in words for the rep.

When Resend does not hand out an attachment, or the transcription service is too busy for a photo, the message is refused at first, so that Resend delivers it again. Once it is ten minutes old, it is filed without that attachment, and says why.

Not every message asks for parts. [Close](#close-what-needs-no-quote) the ones that do not. A message is filed once, however often it is delivered. When your server is down, Resend goes on trying for more than a day.

## Going live

1. Create an empty Postgres database, version 16 or newer, with any host.
2. In a terminal in the folder of this app, set its address. Use the direct one, not that of a connection pooler.

   <!-- needs Postgres -->
   ```bash
   export DATABASE_URL=postgres://user:password@host:5432/orderdesk
   ```

3. Create the tables:

   <!-- needs Postgres -->
   ```bash
   npm run db:migrate
   ```

4. Add your company. The name, address and phone are printed on every quote. The manager is the first person who may allow a price under the floor.

   <!-- needs Postgres -->
   ```bash
   npm run db:seed -- --empty "Your Supply Co" --email quotes@yoursupply.example \
     --phone "815-555-0199" --address "14 Mill Road" --address "Rockford, IL 61104" \
     --manager "Dana Cole" --first-quote 5001
   ```

5. Make a key to set things up with. This one stops working after a week.

   <!-- needs Postgres -->
   ```bash
   export ORDERDESK_KEY=$(npm run -s api:key -- --name "Setup" --scopes read,write,admin --days 7)
   ```

6. In `src/data/company.ts`, set the towns and phone numbers of your branches, sales tax and whether it is due on the delivery charge, freight, and how long a quote stands. They are built into the app and printed on every quote.
7. Set these on your host, and deploy. The time zone decides the dates on your quotes. [.env.example](../.env.example) describes the other variables, and there is more to know [on Vercel](#on-vercel) and [on a server of your own](#on-a-server-of-your-own).

   <!-- needs Postgres -->
   ```dotenv
   DATABASE_URL=postgres://user:password@host:5432/orderdesk
   ORDERDESK_TIMEZONE=America/Chicago
   ```

8. See whether it answers, and what is not connected yet. `desk` is the shorthand from [the start of this page](#try-it-in-a-minute).

   <!-- needs Postgres -->
   ```bash
   export ORDERDESK=https://orderdesk.yoursupply.example/api/v1
   curl -sS $ORDERDESK/health | jq -c '{status}'
   desk /status | jq -c '.mode, .access.organization.name, (.connections[] | select(.missing != []) | {id, missing})'
   ```

   ```json
   {"status":"ok"}
   "live"
   "Your Supply Co"
   {"id":"inbound-email","missing":["RESEND_API_KEY","RESEND_WEBHOOK_SECRET"]}
   {"id":"outbound-email","missing":["RESEND_API_KEY","QUOTE_FROM_EMAIL"]}
   {"id":"erp","missing":["ERP_WEBHOOK_URL","ERP_WEBHOOK_SECRET"]}
   {"id":"transcription","missing":["ANTHROPIC_API_KEY","ORDERDESK_TRANSCRIBE_MODEL"]}
   {"id":"scheduler","missing":["CRON_SECRET"]}
   ```

9. Load your [items, accounts and floors](#items-accounts-and-floors).
10. Connect [your ERP](#quotes-to-your-erp) and [your email](#email-in-and-out), and photos and scans if you want them.
11. Set `CRON_SECRET` to something long and random (`openssl rand -hex 32`), and have a scheduler call `POST /api/v1/cron/deliver` every five minutes or so, with `Authorization: Bearer` and that secret. It sends again what the ERP missed, and clears out expired records.
12. Make a key for each program and each person, with no more scopes than they need. Reps paste theirs on the Connections page.
13. Have an uptime check watch `/api/v1/health`. It answers 503 within a few seconds when the database does not. It has a connection of its own, so it also answers while every other one is busy.
14. Set up [backups](#backups), and restore one once.

The screens have no sign-in. They hold none of your data until somebody saves a key in their browser, but they are for your people only, so put them behind your sign-on or your VPN. Leave `/api/v1` reachable for what calls it from outside. It checks every call by itself.

### On Vercel

- Point the project at the folder with this app's `package.json`. It needs no other build settings.
- Vercel starts as many copies of the server as it needs, and each has its own connections. Use the address of your database's connection pooler as `DATABASE_URL`, and a `DATABASE_POOL_MAX` of 1 to 5. The health check takes one more.
- Vercel refuses bodies over 4.5 MB, unless your plan offers more and you switch it on. Larger documents can still come in by email, because the server fetches attachments itself.
- For the scheduler, add a `vercel.json`. Vercel sends `CRON_SECRET` along by itself.

  ```json
  { "crons": [{ "path": "/api/v1/cron/deliver", "schedule": "*/5 * * * *" }] }
  ```

  On the Hobby plan, cron jobs run once a day at most, and a deployment that asks for more fails.

### On a server of your own

You need Node 22 or newer, and something in front that speaks HTTPS, because keys travel in a header. Build it once, then let the system keep it running.

<!-- not run by the test: building is a check of its own -->
```bash
npm ci
npm run build
```

```ini
# /etc/systemd/system/orderdesk.service
[Unit]
Description=OrderDesk
After=network-online.target
Wants=network-online.target

[Service]
User=orderdesk
WorkingDirectory=/srv/orderdesk
EnvironmentFile=/etc/orderdesk.env
ExecStart=/usr/bin/npm start -- --hostname 127.0.0.1 --port 3000
Restart=always

[Install]
WantedBy=multi-user.target
```

The scheduler is a second unit and a timer:

```ini
# /etc/systemd/system/orderdesk-deliver.service
[Unit]
Description=OrderDesk deliveries

[Service]
Type=oneshot
EnvironmentFile=/etc/orderdesk.env
ExecStart=/usr/bin/curl -sSf -X POST -H "Authorization: Bearer ${CRON_SECRET}" http://127.0.0.1:3000/api/v1/cron/deliver
```

```ini
# /etc/systemd/system/orderdesk-deliver.timer
[Unit]
Description=OrderDesk deliveries every five minutes

[Timer]
OnCalendar=*:0/5

[Install]
WantedBy=timers.target
```

- `/etc/orderdesk.env` holds the settings, one `NAME=value` on each line. Make it readable for root only.
- `which npm` says whether yours is in `/usr/bin`.
- The log is in `journalctl -u orderdesk`.
- Let the proxy in front pass bodies of 21 MB. In nginx that is `client_max_body_size 21m;`, and without it nginx stops at 1 MB.
- Several processes or machines can share one database. Limits, repeated calls and deliveries are kept there, not in the process.

### New versions

Make a backup, run `npm run db:migrate`, then deploy. It applies the migrations that are missing. Running it again does no harm, and two at once take turns. When a table is in use for more than 10 seconds, it stops without changing anything, because everyone else would have to wait behind it. Try again when it is quieter.

## Items, accounts and floors

A new company starts without items and accounts, and with the floors of the demo.

### Items

They come from a price file or an export of your ERP. The columns are recognized by their headings and contents. With `dryRun=true`, the call says what would happen and changes nothing.

```bash
cat > items.csv <<'EOF'
Part number,Maker,Description,Category,UOM,Cost,List price,Lead time (days),On hand Rockford
QO120,Square D,BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO,Breakers,EA,6.35,15.25,3,160
QO230,Square D,BREAKER 2P 30A 120/240V 10KAIC PLUG-ON QO,Breakers,EA,14.80,35.75,3,44
EOF
desk "/items?dryRun=true" -X PUT -H "Content-Type: text/csv" --data-binary @items.csv |
  jq -c '{dryRun, added, changed, unchanged, leftOut}'
```

```json
{"dryRun":true,"added":2,"changed":0,"unchanged":0,"leftOut":0}
```

Without `dryRun` it is saved, all of it or nothing. With `skipProblems=true`, the good rows are saved and the ones with a problem are left out.

```bash
desk /items -X PUT -H "Content-Type: text/csv" --data-binary @items.csv | jq -c '.rows[] | {itemId, outcome}'
```

```json
{"itemId":"SQU-QO120","outcome":"added"}
{"itemId":"SQU-QO230","outcome":"added"}
```

Of an old and a new cost in one file, the new one counts. The answer names the column under `columns`.

Each maker and part number can be on file once. A second item with the same ones is refused.

A new item gets an id made of its maker and part number, and the files for your ERP carry that id. If your ERP knows its items by other ids, load them as JSON and set `id` yourself. In an address, an id is percent-encoded: the item `A/50%` is at `/items/A%2F50%25`.

Every night, send only what is different, such as cost and stock:

```bash
desk /items -X PUT -H "$JSON" -d '{"items": [{"id": "SQU-QO120", "cost": 6.41, "stock": {"RFD": 148}}]}' |
  jq -c '{added, changed, unchanged}'
```

```json
{"added":0,"changed":1,"unchanged":0}
```

### Accounts

Use your ERP's account numbers as `id`. `domains` tells whose mail it is, `tier` decides the prices and floors, and `lastPaid` is what an account is offered again when it does not ask for a price.

```bash
desk /customers -X PUT -H "$JSON" -d '{
  "customers": [{
    "id": "C-9001",
    "name": "Prairie Refrigeration",
    "trade": "Refrigeration contractor",
    "tier": "standard",
    "branch": "RFD",
    "terms": "Net 30",
    "domains": ["prairierefrigeration.example"],
    "contacts": [{ "name": "Joan Lindqvist", "email": "joan@prairierefrigeration.example", "phone": "563-555-0147" }]
  }]
}' | jq -c
```

```json
{"added":1,"changed":0,"unchanged":0}
```

### Floors

They are set for each category and tier. `target` is the margin to aim for, and nobody goes under `floor` without a manager. Categories you leave out stay as they are.

```bash
desk /margin-rules -X PUT -H "$JSON" -d '{
  "rules": [{
    "category": "breakers",
    "target": { "key": 0.23, "contract": 0.27, "standard": 0.32, "counter": 0.39 },
    "floor": { "key": 0.17, "contract": 0.20, "standard": 0.24, "counter": 0.29 }
  }]
}' | jq -c '.data[] | select(.category == "breakers") | .floor'
```

```json
{"key":0.17,"contract":0.2,"standard":0.24,"counter":0.29}
```

Open orders follow new costs, stock and floors right away, and say so [when a line means another item now](#when-the-catalog-changes). Approved ones stay as they are.

People are kept with `PUT /people`, and the letterhead with `PATCH /organization`, logo included.

## Backups

Everything is in the database, so its backup is the only one you need. If your host keeps daily copies, check for how long. To make one yourself, use a `pg_dump` that is at least as new as the server:

<!-- needs Postgres -->
```bash
pg_dump --format=custom --no-owner --file orderdesk.dump "$DATABASE_URL"
```

Restore it once before you need to, into an empty database next to the real one:

<!-- needs Postgres -->
```bash
export RESTORED_URL=postgres://user:password@host:5432/orderdesk_restored
pg_restore --no-owner --exit-on-error --dbname "$RESTORED_URL" orderdesk.dump
DATABASE_URL=$RESTORED_URL npm run db:migrate
DATABASE_URL=$RESTORED_URL npm run -s api:key -- --list
```

The third line says that the database is up to date, and the fourth lists your keys. A key that you revoked after the backup was made works again in the copy, so before you put one to use, revoke it there too.

## Changing keys and secrets

**An API key.** Make the new one first, put it to use, and see that nobody uses the old one any more. Then revoke it. It stops working at once.

<!-- needs Postgres -->
```bash
export ORDERDESK_KEY=$(npm run -s api:key -- --name "ERP, 2027" --scopes read,write)
npm run -s api:key -- --list
```

```text
key_8p1nbr960m38dpj2cd78  od_live_IZAn...  read,write        never used            ERP, 2027
key_1q3c7fdgc40eqbs6hq8y  od_live_z7Ik...  read,write,admin  last used 2026-12-25  Setup
```

`npm run api:key -- --revoke key_...` revokes one. Removing a person with `DELETE /people/{personId}` revokes theirs.

**`ERP_WEBHOOK_SECRET`.** Have your ERP accept the old and the new secret for a while. Change it here, restart, and take the old one out over there. Quotes that are waiting are signed when they are sent, so they go out with the new one.

**`RESEND_WEBHOOK_SECRET`.** Change it at Resend and here, right after each other, and restart. Messages that arrive in between are refused, and Resend sends them again.

**`CRON_SECRET`.** Change it here and in the scheduler. A run that is refused in between is made up for by the next.

**The password in `DATABASE_URL`, `RESEND_API_KEY` and `ANTHROPIC_API_KEY`.** Make the new one, set it, restart, and take the old one away.

A setting is read when the server starts, so none of these changes counts before a restart or a new deployment.

## What is kept

- Of a request: its text, its subject, the name and address of the sender, and the names of the files. The files themselves are not kept.
- Every revision of a quote as it was approved, when it was sent, and what happened to it.
- An audit log of who changed what, when, and with which key. `GET /audit-log` reads it.
- Of a key: its hash, never the key.
- Repeated answers for a day, and rate limits for an hour.

The log of the server gets one line of JSON for each call: which call, how long it took, how it ended, and ids. Texts, addresses, prices, keys and secrets are never in it.

Nothing goes to another service unless you connect one. Email goes to Resend, quotes to your ERP, and photos to the transcription service, which only copies the words out of a picture. Matching and pricing happen inside the server.

## What it does not do yet

- The screens work with the data in the browser. A quote is stored on the server once it is emailed or released from there, along with the revisions before it. Every browser numbers its quotes by itself, so two of them can come to the same number. The second one is then offered the next free number when it is emailed or released. When its customer has it under the old number already, the screen says so and offers to email it again. A quote approved there for an item that is not in the catalog on the server is refused, so load the same price file on both sides. Requests that come in by email wait in the API, under `GET /documents?status=open`, and do not show in the inbox of the screens.
- A photo inside a saved email (`.eml`) is not copied out, with or without the transcription connection. The order asks what is in it. Photos on mail that comes in through the webhook are copied out once transcription is connected.
- The facts in `src/data/company.ts` are the same for every company on a server. The branch codes RFD, MSN and DBQ are also in the types and in the database, so other codes or a fourth branch take a developer and a migration (`npm run db:generate`).
- There is no call that deletes a request, an order or a quote. A closed order leaves the open list, and stays on file.
