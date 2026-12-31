import { moneyWhole, plural } from "@/lib/format";
import { gap, say, type Live, type Scene, type Step, type Target, type Words } from "@/lib/pitch";
import type { Cast, Part, PricePart, SwapPart } from "@/lib/pitch-cast";
import { called, capital, dollars, few, sender, sentAs, several, took } from "@/lib/pitch-speech";
import { calculate, payback, rounded } from "@/lib/roi";
import { TOUR } from "@/lib/tour";

/**
 * Three minutes with an owner or a sales manager. It starts from their morning
 * and ends with their own requests. Steps about something this desk cannot show
 * today are left out.
 */

/** Quotes that took less were clicked through, and the time means nothing. */
const WORTH_SAYING_SECONDS = 20;

const requestPage = (part: Part) => `/rfq/${part.docId}`;

const onOrder = (part: Part, at: Target, rest: Partial<NonNullable<Scene["order"]>> = {}): Scene => ({
  path: requestPage(part),
  order: { docId: part.docId, moves: [], ...rest },
  at,
});

const live = (part: Part): Step => ({
  id: "live",
  title: "Read one in front of them",
  seconds: 18,
  say: () => [
    say`Take this one from ${sender(part)}. It's ${sentAs(part)}, ${several(part.lines, "line")}, the way people really write.`,
    say`Nobody has touched it. Watch what happens.`,
  ],
  notice: "Their own words on one side. The order it makes of them on the other.",
  cue: "Let the five stages run before you go on.",
  scene: { ...onOrder(part, { tour: TOUR.stages }, { live: true }), dim: false },
  missing: "The request did not open. Go to the workbench, open any sample and carry on from there.",
  expect: ["scans", "data"],
});

function found(part: Part): Step {
  const { example, lines, settled } = part;
  const left = lines - settled;
  const verdict: Words =
    left === 0
      ? say`${lines === 1 ? "The one line is" : lines === 2 ? "Both lines are" : `All ${several(lines, "line")} are`} settled. Nobody had to look anything up.`
      : settled === 0
        ? say`It stopped on ${left === 1 ? "that line" : left === 2 ? "both lines" : `all ${several(left, "line")}`}, and says why on each.`
        : say`${capital(few(settled))} of the ${several(lines, "line")} need nothing from anybody. It stopped on ${few(left)}.`;
  return {
    id: "found",
    title: "Show it knows the parts",
    seconds: 15,
    say: () => [
      ...(example ? [say`They typed “${example.typed}”. That's ${example.item}, and it can tell you how it knew.`] : []),
      verdict,
    ],
    notice: "Every line points back to the words it came from, and says how sure it is.",
    cue: example ? `The mark beside line ${example.n} opens the reasons.` : undefined,
    scene: onOrder(part, example ? { line: example.lineId } : { tour: TOUR.lines }),
    expect: ["heart", "wrong"],
  };
}

function stopped(part: PricePart, before: Part | null): Step {
  const { first, asked, named, item, cost, floorPrice, lineId } = part;
  const under = asked < cost;
  const limit = under
    ? say`That is less than you pay for it: ${dollars(cost)}.`
    : say`Your floor would be ${dollars(floorPrice)}.`;
  return {
    id: "stopped",
    title: "One price, stopped at the floor",
    seconds: 20,
    say: () => [
      ...(before?.docId === part.docId
        ? []
        : [say`The next one is from ${sender(part)}${named ? ", with the prices already in it" : ""}.`]),
      named
        ? say`${first} wants the ${called(item)} for ${dollars(asked)}.`
        : say`The last price on file for the ${called(item)} is ${dollars(asked)}. Your cost has moved since then.`,
      limit,
      say`On a busy morning that gets typed in and goes out. Here it stops first, and only your side sees why.`,
    ],
    notice: "A price under the margin floor stops before the customer ever sees it.",
    scene: onOrder(part, { tour: TOUR.marginAlert, line: lineId }),
    missing: `The price on line ${part.n} is not being stopped. Someone may have changed the margin rules.`,
    expect: ["under", "erp"],
  };
}

const held = (part: PricePart): Step => ({
  id: "held",
  title: "Hold it",
  seconds: 12,
  say: () => [
    say`One click and it's back at ${dollars(part.held)}. That keeps ${dollars(part.kept)}, on one line.`,
    say`Want to give it to them anyway? A rep asks the manager, and the reason stays on file.`,
  ],
  notice: `Held at ${dollars(part.held)}. That is ${dollars(part.kept)} of margin kept on this line.`,
  scene: onOrder(part, { line: part.lineId }, { moves: [`hold ${part.lineId}`] }),
  expect: ["under"],
});

function short(part: SwapPart, before: Part | PricePart | null, cast: Cast): Step {
  const { qty, item, instead, network, days, lineId } = part;
  const same = before?.docId === part.docId;
  const everywhere = `${few(cast.branches)} branches`;
  const trouble = !part.short
    ? say`The ${called(item)} would get there too late.`
    : network === 0
      ? say`You're out of the ${called(item)} in all ${everywhere}, and it's ${several(days, "day")} from the vendor.`
      : say`They need ${qty} of the ${called(item)}. You have ${network} across all ${everywhere}.`;
  return {
    id: "short",
    title: "A part they are short of",
    seconds: 15,
    say: () => [
      ...(same ? [] : [say`Another request, from ${sender(part)}.`]),
      trouble,
      say`It offers the ${called(instead)}, which is on the shelf, and says what's different. Your rep decides.`,
    ],
    notice: "The substitute is in stock and says how it compares. Nothing is swapped without a person.",
    scene: onOrder(
      part,
      { tour: TOUR.substitute, line: lineId },
      { moves: same && "held" in before ? [`hold ${before.lineId}`] : [] },
    ),
    missing: `Line ${part.n} is not short any more. Someone may have loaded another price file.`,
    expect: ["wrong"],
  };
}

function approve({ final }: Cast): Step | null {
  if (!final) return null;
  const { fixes, moves } = final;
  return {
    id: "approve",
    title: "Approve it",
    seconds: 10,
    say: () => [
      fixes > 0
        ? say`${capital(several(fixes, "more fix", "more fixes"))} on other lines. One click takes ${fixes === 1 ? "it" : "them"} and approves the order.`
        : say`That's the whole order. One click approves it.`,
      say`Nothing reaches a customer until a person presses that.`,
    ],
    notice: "A person approves every order. One click, and the quote is ready.",
    cue: "Press the button yourself, or go on and it is pressed for you.",
    // Pressed by hand, the button makes room for what was filed.
    scene: onOrder(final, { css: `[data-tour="${TOUR.approve}"], [aria-label^="Quote Q-"]` }, { moves }),
    expect: ["wrong"],
  };
}

function quoteAndFile({ final }: Cast): Step[] {
  if (!final) return [];
  const filed = (at: Target): Scene => ({
    path: "/quotes/{quote}",
    order: { docId: final.docId, moves: [...final.moves, "approve"] },
    at,
  });
  const missing = "The quote was not filed. Go back one step, approve the order by hand and come forward again.";
  return [
    {
      id: "quote",
      title: "The quote",
      seconds: 15,
      say: ({ quote }) => [
        say`This is what ${final.first} gets, with your name and logo on it: a PDF, a web page, or in the email itself.`,
        ...(quote && quote.seconds >= WORTH_SAYING_SECONDS
          ? [say`From opening it to here: ${took(quote.seconds)}, with me talking.`]
          : []),
        say`Your cost and your margin are not on it.`,
      ],
      notice: "What the customer gets: your letterhead, every price, and no word about cost or margin.",
      scene: filed({ css: '[aria-label="The quote as it prints"]' }),
      missing,
      expect: ["cost", "speed"],
    },
    {
      id: "erp",
      title: "The file for their ERP",
      seconds: 15,
      say: () => [
        say`The order goes into your ERP as a file, so nobody types it twice. Which one do you run?`,
        say`There are layouts to start from for Prophet 21, Eclipse, SX.e and NetSuite. Your ERP person lines up the columns once.`,
      ],
      notice: "The same order as a file their ERP can import. Nobody types it a second time.",
      scene: filed({ tour: TOUR.exports }),
      missing,
      expect: ["erp", "setup"],
    },
  ];
}

const numbers: Step = {
  id: "numbers",
  title: "Their numbers",
  seconds: 18,
  say: ({ volumeKnown }) => [
    volumeKnown
      ? say`Now your numbers instead of mine. You said ${gap("requests")} requests a day. What does a typical order come to?`
      : say`Now your numbers instead of mine. How many requests a day? What does a typical order come to?`,
    say`And what would you guess you lose because somebody else answered first? Change anything you don't believe.`,
  ],
  notice: "Every number here can be changed, and says where it came from.",
  cue: "Type while they talk. The answer moves with every number.",
  scene: { path: "/roi", at: { tour: TOUR.roiInputs } },
  asks: ["requests", "price"],
  expect: ["speed", "cost"],
};

function whatItComesTo({ inputs }: Live): Words[] {
  const shown = rounded(calculate(inputs));
  const paid = payback(inputs);
  return [
    say`With these numbers it's ${moneyWhole(shown.total)} a year. ${moneyWhole(shown.hours)} is hours, ${moneyWhole(shown.first)} is orders won by answering first, ${moneyWhole(shown.margin)} is margin you keep.`,
    inputs.cautious
      ? say`The last two are already cut in half.`
      : say`If you don't buy the last two, cut them in half. There's a switch for that.`,
    ...(paid && paid.net >= 0
      ? [say`At ${gap("price")} a month it has paid for the year after ${plural(Math.ceil(paid.days), "working day")}.`]
      : []),
  ];
}

const worth: Step = {
  id: "worth",
  title: "What it comes to",
  seconds: 15,
  say: whatItComesTo,
  notice: "Each part opens to show how it was worked out, with your own numbers in it.",
  cue: "The switch is called “Be cautious”, above their numbers.",
  scene: { path: "/roi", at: { tour: TOUR.roiResult } },
  asks: ["price"],
  expect: ["cost", "speed"],
};

const next: Step = {
  id: "next",
  title: "Ask for ten requests and an item export",
  seconds: 12,
  say: () => [
    say`Don't trust me. Send me ten of last week's emails, names blacked out, and an item export with cost and stock.`,
    say`I'll run them while you watch, ${gap("when")}, wrong ones included.`,
  ],
  notice: "Ten of your own requests, against your own items, run in front of you.",
  scene: { path: "/roi", at: { tour: TOUR.roiResult } },
  asks: ["when"],
  expect: ["info", "busy", "who-else"],
  handOver: true,
};

export function coldSteps(cast: Cast): Step[] {
  const { price, swap, messy } = cast;
  const morning: Step = {
    id: "morning",
    title: "Start with their morning",
    seconds: 15,
    say: ({ todo }) => [
      todo > 0
        ? say`${gap("who")}, this is one inside sales rep, first thing in the morning. ${capital(several(todo, "request"))} to do, out of emails, PDFs and text messages.`
        : say`${gap("who")}, this is one inside sales rep's list for the morning. It's empty because I went through it before we spoke.`,
      say`How many did ${gap("company")} get yesterday?`,
    ],
    notice: "Every request in one list, however it came in. What is needed first is on top.",
    cue: "Type their number in below. The script and the calculator use it.",
    scene: { path: "/inbox", at: { tour: TOUR.triage } },
    asks: ["who", "company", "requests"],
    expect: ["heart", "portal"],
  };
  return [
    morning,
    ...(messy ? [live(messy), found(messy)] : []),
    ...(price ? [stopped(price, messy), held(price)] : []),
    ...(swap ? [short(swap, price ?? messy, cast)] : []),
    approve(cast),
    ...quoteAndFile(cast),
    numbers,
    worth,
    next,
  ].filter((step) => step !== null);
}
