import { count, moneyCompact, moneyWhole } from "@/lib/format";
import { gap, say, type Live, type Scene, type Step, type Target, type Words } from "@/lib/pitch";
import type { Cast, Part, PricePart } from "@/lib/pitch-cast";
import { FIRMS } from "@/lib/pitch-market";
import { called, capital, dollars, few, minutes, sender, sentAs, several } from "@/lib/pitch-speech";
import { calculate, rounded } from "@/lib/roi";
import { requestsADay } from "@/lib/roi-fields";
import { CITED } from "@/lib/roi-sources";
import { TOUR } from "@/lib/tour";

/**
 * Six minutes with somebody who may put money in. Same product, same live
 * request. The figures come from public tables, the desk or the calculator, and
 * whatever nobody here can know is a blank for the presenter.
 */

const census = { label: CITED.firms.label, url: CITED.firms.url };

const onOrder = (part: Part, at: Target, rest: Partial<NonNullable<Scene["order"]>> = {}): Scene => ({
  path: `/rfq/${part.docId}`,
  order: { docId: part.docId, moves: [], ...rest },
  at,
});

const problem: Step = {
  id: "problem",
  title: "Who has this problem",
  seconds: 30,
  say: ({ todo, filled }) => [
    say`About ${count(Math.round(FIRMS / 100) * 100)} companies in this country sell electrical, heating, plumbing and industrial parts and take in 5 to 50 million dollars a year.`,
    say`Their customers are contractors, who order by email, by PDF and by text, in their own words.`,
    todo > 0
      ? say`This is one rep's morning: ${several(todo, "request")}.`
      : say`This is one rep's list for the morning. It's empty because I went through it before we spoke.`,
    say`${filled.heard ? "What I hear from them: " : ""}${gap("heard")}.`,
  ],
  notice: "One rep's morning at a parts distributor. No two of these requests look alike.",
  cue: "The company on the screen is made up. Say so if you are asked.",
  scene: { path: "/inbox", at: { tour: TOUR.triage } },
  asks: ["heard"],
  sources: [census],
  expect: ["market", "now"],
};

const byHand = (part: Part): Step => ({
  id: "by-hand",
  title: "Why it is still done by hand",
  seconds: 30,
  say: ({ inputs }) => [
    say`This one is ${sentAs(part)} from ${sender(part)}. A scanner mixes up letters and digits, and plenty of customers don't know the part number at all.`,
    say`So somebody reads it, looks up every part, checks the shelves, checks the price and types it all into the ERP. We count ${minutes(inputs.minutesPerLine)} a line for that, and it's a number you can change.`,
  ],
  notice: "What a request really looks like when it arrives.",
  scene: onOrder(part, { tour: TOUR.source }),
  missing: "The request did not open. Go to the workbench, open the scanned sample and carry on from there.",
  expect: ["reading"],
});

const live = (part: Part, branches: number, another: boolean): Step => ({
  id: "live",
  title: "Read one in front of them",
  seconds: 25,
  say: () => [
    say`Here is ${another ? "another" : "one"}, from ${sender(part)}. Nobody has touched it.`,
    say`It finds the lines, matches each one to the catalog, checks ${few(branches)} branches, looks for a substitute and checks the price.`,
  ],
  notice: "Their own words on one side. The order it makes of them on the other.",
  cue: "Let the five stages run before you go on.",
  scene: { ...onOrder(part, { tour: TOUR.stages }, { live: true }), dim: false },
  missing: "The request did not open. Go to the workbench, open any sample and carry on from there.",
  expect: ["reading", "data"],
});

function reasons(part: Part): Step {
  const { example } = part;
  return {
    id: "reasons",
    title: "It shows its reasons",
    seconds: 30,
    say: () => [
      ...(example ? [say`They typed “${example.typed}”. That's ${example.item}, and every match lists its reasons.`] : []),
      say`This is rules and a catalog, not a guess from a black box. The same request gives the same answer every time.`,
      say`When it isn't sure it says so and stops. That is what a parts house needs, because a wrong breaker comes back on a truck.`,
    ],
    notice: "Every line points back to the words it came from, and says how sure it is.",
    cue: example ? `The mark beside line ${example.n} opens the reasons.` : undefined,
    scene: onOrder(part, example ? { line: example.lineId } : { tour: TOUR.lines }),
    expect: ["reading", "wrong"],
  };
}

const inCharge = (part: PricePart, { manager, messy }: Cast): Step => ({
  id: "in-charge",
  title: "A person stays in charge",
  seconds: 30,
  say: () => [
    part.named
      ? say`${messy?.docId === part.docId ? part.first : sender(part)} asks for the ${called(part.item)} at ${dollars(part.asked)}. This house doesn't go under ${dollars(part.floorPrice)}.`
      : say`The last price on file for the ${called(part.item)} is ${dollars(part.asked)}. The floor is ${dollars(part.floorPrice)} now, because the cost moved.`,
    say`The software doesn't decide that. It stops the line, says what it would cost, and the rep holds the price or asks ${manager.first}, the branch manager.`,
    say`Holding this one keeps ${dollars(part.kept)}.`,
  ],
  notice: "A price under the margin floor stops before the customer ever sees it.",
  scene: onOrder(part, { tour: TOUR.marginAlert, line: part.lineId }),
  missing: `The price on line ${part.n} is not being stopped. Someone may have changed the margin rules.`,
  expect: ["wrong"],
});

const managerDecides = ({ manager }: Cast): Step => ({
  id: "manager",
  title: "The manager decides the hard ones",
  seconds: 25,
  say: ({ waiting }) => [
    say`This is ${manager.first}'s side. ${waiting === 1 ? "One price is" : `${capital(few(waiting))} prices are`} waiting for an answer.`,
    say`Each comes with what they asked for, what it does to the margin and why the rep wants it. The answer stays on file.`,
  ],
  notice: "The manager sees the price, the margin and the reason, and answers yes or no.",
  scene: { path: "/approvals", as: manager.id, at: { css: "[data-ask]" } },
  missing: "Nothing is waiting for the manager right now. Say your piece and go on.",
});

function orderOut({ final }: Cast): Step | null {
  if (!final) return null;
  return {
    id: "out",
    title: "The order goes out",
    seconds: 25,
    say: ({ quote }) => [
      say`The rep approves it once, and this is the quote ${final.first} gets${quote ? `: ${dollars(quote.total)}` : ""}. Cost and margin are not on it.`,
      say`The same order goes to the ERP as a file, so nobody types it a second time.`,
    ],
    notice: "What the customer gets: the distributor's letterhead, every price, and no word about cost or margin.",
    scene: {
      path: "/quotes/{quote}",
      order: { docId: final.docId, moves: [...final.moves, "approve"] },
      at: { css: '[aria-label="The quote as it prints"]' },
    },
    missing: "The quote was not filed. Go back to the request, approve it by hand and come forward again.",
    expect: ["erp-vendors"],
  };
}

const hardToCopy = ({ catalog, cross }: Cast): Step => ({
  id: "moat",
  title: "What is hard to copy",
  seconds: 40,
  say: () => [
    ...(cross
      ? [say`Reading the email is the easy part. A customer writes ${cross.brand} ${cross.mpn}, and somebody has to know that here it's the ${cross.item}.`]
      : [say`Reading the email is the easy part. Somebody has to know what another maker's number means here.`]),
    say`There are ${count(catalog.crossed)} numbers like that behind these ${count(catalog.items)} items, ${count(catalog.swaps)} substitutes with what differs, and a margin floor for every kind of customer.`,
    say`Every distributor's version of this is different, and I don't expect anybody to want to put it in twice. It doesn't learn from corrections by itself yet. That's what I would build next.`,
  ],
  notice: cross
    ? `Another maker's number, and the item this house stocks for it.`
    : "The catalog, the other makers' numbers, the substitutes and the margin rules behind every answer.",
  scene: cross
    ? { path: `/catalog?q=${encodeURIComponent(cross.mpn)}`, at: { css: '[role="table"][aria-label="Items"]' } }
    : { path: "/catalog" },
  missing: "The search found nothing. Type another maker's number into it, or say your piece and go on.",
  expect: ["others", "erp-vendors"],
});

const wedge: Step = {
  id: "wedge",
  title: "Where it starts, and where it goes",
  seconds: 35,
  say: ({ todo, quote }) => [
    todo === 0
      ? say`That was the last order on this list.`
      : quote
        ? say`That order is off the list, ${several(todo, "request")} to go.`
        : say`${capital(several(todo, "request"))} to go.`,
    say`We start here because the hours are here, and nobody has to change their ERP to try it.`,
    say`Next to it sit orders by phone, purchase orders that should match the quote, and buying what ran short. They need the same catalog and the same rules.`,
    say`Those are plans. None of them is built.`,
  ],
  notice: "It starts with quoting, in front of the ERP they already have.",
  scene: { path: "/inbox", at: { tour: TOUR.triage } },
  expect: ["erp-vendors", "sell"],
};

function economics({ inputs }: Live): Words[] {
  const shown = rounded(calculate(inputs));
  const price = inputs.monthlyPrice;
  return [
    say`For a house with ${requestsADay(inputs.requestsPerDay)}, this comes to ${moneyWhole(shown.total)} a year. Hours are ${moneyWhole(shown.hours)} of it. Every number can be changed, and the ones from this desk are made up until a house puts in its own.`,
    price
      ? say`At ${gap("price")} a month, all ${count(FIRMS)} of those companies would be ${moneyCompact(price * 12 * FIRMS)} a year. That is a ceiling, not a forecast.`
      : say`I'd charge ${gap("price")} a month. Multiply that by the ${count(FIRMS)} companies and you have the ceiling, not a forecast.`,
  ];
}

const worth: Step = {
  id: "worth",
  title: "What it is worth to one customer",
  seconds: 35,
  say: economics,
  notice: "Each part opens to show how it was worked out. Every number can be changed.",
  scene: { path: "/roi", at: { tour: TOUR.roiResult } },
  asks: ["requests", "price"],
  sources: [census],
  expect: ["market", "sell"],
};

const built: Step = {
  id: "built",
  title: "What is built, and what is not",
  seconds: 30,
  say: () => [
    say`Everything you saw runs today. Behind it there is a server with a database, email in and out, reading photos, and a hand-off to an ERP, each waiting for its keys.`,
    say`What isn't there: a certified connector for any ERP, and a day on a real distributor's catalog. The company you saw is made up.`,
    say`Who uses it today: ${gap("customers")}.`,
  ],
  notice: "What runs now, and what each connection needs before it does.",
  scene: { path: "/connections", at: { tour: TOUR.connections } },
  asks: ["customers"],
  expect: ["proven", "data"],
};

const ask: Step = {
  id: "ask",
  title: "The ask",
  seconds: 25,
  say: () => [
    say`We're raising ${gap("raising")}, for ${gap("use")}. That gets us to ${gap("until")}.`,
    say`Before you decide, let me run ten real emails from one distributor through it with you watching, against that house's own item export, cost and stock included. If it falls over, you'll be there to see it.`,
  ],
  notice: "One distributor's real requests and items, run with you watching.",
  scene: { path: "/roi", at: { tour: TOUR.roiResult } },
  asks: ["raising", "use", "until"],
  handOver: true,
};

export function investorSteps(cast: Cast): Step[] {
  const { price, messy, scan, asks } = cast;
  const byHandFirst = scan !== null && scan.docId !== messy?.docId;
  return [
    problem,
    ...(byHandFirst ? [byHand(scan)] : []),
    ...(messy ? [live(messy, cast.branches, byHandFirst), reasons(messy)] : []),
    ...(price ? [inCharge(price, cast)] : []),
    ...(asks ? [managerDecides(cast)] : []),
    orderOut(cast),
    hardToCopy(cast),
    wedge,
    worth,
    built,
    ask,
  ].filter((step) => step !== null);
}
