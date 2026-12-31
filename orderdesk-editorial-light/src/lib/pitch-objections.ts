import { count, moneyWhole, plural } from "@/lib/format";
import { gap, say, type GapId, type Live, type Source, type TrackId, type Words } from "@/lib/pitch";
import type { Cast } from "@/lib/pitch-cast";
import { FIRMS, NEXT_FIRMS } from "@/lib/pitch-market";
import { several } from "@/lib/pitch-speech";
import { calculate, payback, rounded } from "@/lib/roi";
import { requestsADay } from "@/lib/roi-fields";
import { CITED } from "@/lib/roi-sources";

/**
 * What people say back, and a short honest answer to each. An answer that is
 * bad news stays bad news: it costs less now than after the contract.
 */
export interface Objection {
  id: string;
  tracks: TrackId[];
  /** In their words. */
  they: string;
  answer: (live: Live, cast: Cast) => Words[];
  /** Blanks in the answer. */
  asks?: GapId[];
  sources?: Source[];
}

const BOTH: TrackId[] = ["cold", "investor"];

function hoursBack({ inputs }: Live): Words {
  const aDay = calculate(inputs).hours.hours / inputs.workingDays;
  const requests = requestsADay(inputs.requestsPerDay);
  return aDay < 1
    ? say`Even at ${requests} it gives some of that time back.`
    : say`At ${requests} that gives them back about ${several(Math.round(aDay), "hour")} a day.`;
}

function price({ inputs }: Live): Words[] {
  const paid = payback(inputs);
  if (!paid) return [say`${gap("price")} a month. Put it in the calculator and it says when it has paid for itself.`];
  return paid.net >= 0
    ? [say`${gap("price")} a month. With these numbers it has paid for the year after ${plural(Math.ceil(paid.days), "working day")}.`]
    : [say`${gap("price")} a month. With these numbers that does not pay for itself, and I would rather say so now.`];
}

function withoutSpeed({ inputs }: Live): Words[] {
  const left = rounded(calculate({ ...inputs, lostToFaster: 0 }));
  return [
    say`Then set that line to zero. What is left is ${moneyWhole(left.total)} a year${
      left.hours > left.margin ? ", and most of it is hours" : ""
    }.`,
  ];
}

export const OBJECTIONS: Objection[] = [
  {
    id: "erp",
    tracks: ["cold"],
    they: "We already have an ERP.",
    answer: () => [
      say`Keep it. This sits in front of it. The email becomes an order here, and your ERP gets a file it can import.`,
      say`Nothing in your ERP changes.`,
    ],
  },
  {
    id: "heart",
    tracks: ["cold"],
    they: "My guys know the parts by heart.",
    answer: (live) => [
      say`They do, and they stay. This does the looking up and the typing, and it stops for them when it isn't sure.`,
      hoursBack(live),
    ],
  },
  {
    id: "wrong",
    tracks: BOTH,
    they: "What if it gets one wrong?",
    answer: () => [
      say`It will, now and then. That is why the customer's own words sit beside every line, and why it says how sure it is.`,
      say`When it isn't sure it stops and asks. And nothing goes out until a person approves it.`,
    ],
  },
  {
    id: "under",
    tracks: ["cold"],
    they: "Sometimes I want to sell under the floor.",
    answer: () => [
      say`Then you do. The rep asks, the manager sees the margin and says yes or no, and the reason stays on file.`,
      say`What stops is doing it by accident.`,
    ],
  },
  { id: "cost", tracks: ["cold"], they: "What does it cost?", answer: price, asks: ["price"] },
  {
    id: "speed",
    tracks: ["cold"],
    they: "We don't lose orders on speed.",
    answer: withoutSpeed,
  },
  {
    id: "portal",
    tracks: ["cold"],
    they: "They can order on our website.",
    answer: () => [
      say`Some do. The ones who write from the truck won't change, and they shouldn't have to. This is for those.`,
    ],
  },
  {
    id: "scans",
    tracks: ["cold"],
    they: "Can it read our PDFs and scans?",
    answer: () => [
      say`Emails, PDFs, spreadsheets and Word files, yes. Drop one of yours in and see.`,
      say`A photo or a scan has to be turned into text first. That is a separate service with its own key, and your rep checks the result against the picture.`,
    ],
  },
  {
    id: "data",
    tracks: BOTH,
    they: "Where does the data go?",
    answer: () => [
      say`What you see here stays in this browser. For real use it sits in a database you choose, in your own account.`,
      say`Email and reading photos go through outside services, and only if you switch them on.`,
    ],
  },
  {
    id: "setup",
    tracks: ["cold"],
    they: "How long does it take to set up?",
    answer: () => [
      say`It needs your item file with cost and stock, your price floors, and somebody who knows your ERP. The import shows what every row would change before anything changes.`,
      say`How long that takes depends on your file. I'll tell you when I have seen it.`,
    ],
  },
  {
    id: "busy",
    tracks: ["cold"],
    they: "We're too busy for this right now.",
    answer: () => [
      say`That is who it's for. All I need is ten old emails and an export of your items with cost and stock. There is nothing to install to find out whether it works.`,
    ],
  },
  {
    id: "info",
    tracks: ["cold"],
    they: "Just send me some information.",
    answer: () => [
      say`I will: two pages with your own numbers on them, and a link to change them.`,
      say`Ten of your own requests and an export of your items, with cost and stock, would tell you more. Could we do that ${gap("when")}?`,
    ],
    asks: ["when"],
  },
  {
    id: "who-else",
    tracks: ["cold"],
    they: "Who else is using it?",
    answer: () => [say`${gap("customers")}.`, say`Judge it on your own requests, not on a list of names.`],
    asks: ["customers"],
  },
  {
    id: "market",
    tracks: ["investor"],
    they: "How big can this get?",
    answer: () => [
      say`${count(FIRMS)} companies in the range we start with, by the Census count. Another ${count(NEXT_FIRMS)} sell machinery and equipment in much the same way.`,
      say`Past that it depends on how much of the desk it takes over, and that isn't proven.`,
    ],
    sources: [{ label: CITED.firms.label, url: CITED.firms.url }],
  },
  {
    id: "now",
    tracks: ["investor"],
    they: "Why now?",
    answer: () => [say`The problem is as old as email. What has changed: ${gap("now")}.`],
    asks: ["now"],
  },
  {
    id: "reading",
    tracks: ["investor"],
    they: "Isn't this just reading a PDF?",
    answer: (_, { messy, branches }) => [
      say`Reading is the easy part.${
        messy?.example ? ` Getting from “${messy.example.typed}” to ${messy.example.item} is harder.` : ""
      }`,
      say`Then come ${several(branches, "branch", "branches")}, a price floor, and a substitute that really fits.`,
    ],
  },
  {
    id: "others",
    tracks: ["investor"],
    they: "Who else does this?",
    answer: () => [
      say`Others do. Proton sells distributors software that reads requests and drafts the quote. Conexiom has more than 15 years of automating orders for manufacturers and distributors.`,
      say`So the problem is real. What I would stand on is what you just saw: a reason on every line, and a price that stops. I haven't run theirs side by side with ours, and whether that wins isn't proven.`,
    ],
    sources: [
      { label: "Proton, order and quote entry", url: "https://www.proton.ai/order-and-quote-entry" },
      { label: "Conexiom", url: "https://conexiom.com/" },
    ],
  },
  {
    id: "erp-vendors",
    tracks: ["investor"],
    they: "Won't the ERP vendors build this?",
    answer: () => [
      say`One has started. Infor's October 2026 release turns emailed requests into quotes. Conexiom writes emailed orders into Prophet 21 and Eclipse, and sells quote automation too.`,
      say`What we do at the quote is stop the price at your floor, and we work in front of whichever ERP a house runs.`,
    ],
    sources: [
      {
        label: "Infor, October 2026 release",
        url: "https://www.infor.com/blog/infor-cloudsuites-distribution-ai-october-2026",
      },
      {
        label: "Conexiom, quote automation",
        url: "https://conexiom.com/glossary/what-is-b2b-quote-automation",
      },
      { label: "Conexiom, Epicor partnership", url: "https://info.conexiom.com/epicor-partnership" },
    ],
  },
  {
    id: "sell",
    tracks: ["investor"],
    they: "How will you sell it?",
    answer: () => [
      say`One call at a time. Three minutes on their screen, then ten of their own requests against their own item file, run while they watch. That call is built into this app.`,
      say`What it costs to win a customer that way, I don't know yet.`,
    ],
  },
  {
    id: "proven",
    tracks: ["investor"],
    they: "What isn't proven yet?",
    answer: () => [
      say`That a real distributor's item file is clean enough to start from. That reps keep using it in a bad week. And what they will pay.`,
    ],
  },
];

/** Those for one track, the ones to expect now first. */
export function objectionsFor(track: TrackId, expect: string[] = []): { now: Objection[]; rest: Objection[] } {
  const all = OBJECTIONS.filter(({ tracks }) => tracks.includes(track));
  return {
    now: expect.flatMap((id) => all.find((objection) => objection.id === id) ?? []),
    rest: all.filter(({ id }) => !expect.includes(id)),
  };
}
