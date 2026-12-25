import type { Sequence } from "@/lib/types";

const HOUR = 60;
const DAY = 24 * HOUR;

export const sequences: Sequence[] = [
  {
    id: "no-reply",
    name: "No answer to the first text",
    trigger: "We texted back and heard nothing",
    goal: "One reply",
    active: true,
    steps: [
      {
        id: "no-reply-1",
        channel: "sms",
        offsetMin: 10,
        body: "If it's leaking or the system is down, tell me and I'll move you up the list.",
      },
      {
        id: "no-reply-2",
        channel: "call_task",
        offsetMin: 2 * HOUR,
        body: "Ring {first} once from the office. If they pick up, ask what's going on and offer two windows.",
      },
      {
        id: "no-reply-3",
        channel: "sms",
        offsetMin: DAY,
        body: "It's {agent}, the AI assistant at {business}. Still want somebody to take a look? Tell me a day that works. Reply STOP to opt out.",
      },
      {
        id: "no-reply-4",
        channel: "sms",
        offsetMin: 3 * DAY,
        body: "Did you get that looked at? Glad to still come by.",
      },
      {
        id: "no-reply-5",
        channel: "sms",
        offsetMin: 6 * DAY,
        body: "I'll close this out so I'm not bugging you. Text here any time.",
      },
    ],
    stats: { enrolled: 58, replied: 19, booked: 11, revenue: 9840 },
  },
  {
    id: "open-estimate",
    name: "Open estimate",
    trigger: "Estimate sent, not signed",
    goal: "A yes or a no",
    active: true,
    steps: [
      {
        id: "open-estimate-1",
        channel: "sms",
        offsetMin: 2 * DAY,
        body: "Hi {first}, any questions on the estimate? I can have somebody call you. Reply STOP to opt out.",
      },
      {
        id: "open-estimate-2",
        channel: "call_task",
        offsetMin: 5 * DAY,
        body: "Call {first}. Ask what's holding it up, and who else wants to see it.",
      },
      {
        id: "open-estimate-3",
        channel: "email",
        offsetMin: 9 * DAY,
        subject: "Your options, side by side",
        body: "Hi {first},\n\nHere are the options from your estimate next to each other, with what each one includes. If a monthly payment would help, reply and we'll send the terms.\n\nNobody needs to decide today. Reply to this email with any question and a person will answer it.\n\n{owner}\n{business}",
      },
      {
        id: "open-estimate-4",
        channel: "sms",
        offsetMin: 14 * DAY,
        body: "{first}, your estimate is still open. Want to go over it, or should I leave it?",
      },
      {
        id: "open-estimate-5",
        channel: "sms",
        offsetMin: 30 * DAY,
        body: "Still thinking it over, or did you go another way? Either answer is fine.",
      },
    ],
    stats: { enrolled: 47, replied: 24, booked: 7, revenue: 61350 },
  },
  {
    id: "claim",
    name: "Insurance job",
    trigger: "Homeowner says they opened a claim",
    goal: "Keep the job moving while the insurer decides",
    active: true,
    steps: [
      {
        id: "claim-1",
        channel: "email",
        offsetMin: 30,
        subject: "Photos and our estimate for your roof",
        body: "Hi {first},\n\nHere are the photos from the roof and our estimate. They're yours to share with your adjuster if you'd like.\n\nWe can answer questions about our own estimate. What's covered is between you and your insurer.\n\n{owner}\n{business}",
      },
      {
        id: "claim-2",
        channel: "sms",
        offsetMin: 2 * DAY,
        body: "When the adjuster's visit is set, send me the day. We can be there to answer questions about our estimate.",
      },
      {
        id: "claim-3",
        channel: "sms",
        offsetMin: 7 * DAY,
        body: "When the paperwork comes, send us the scope and we'll line our estimate up to it.",
      },
      {
        id: "claim-4",
        channel: "call_task",
        offsetMin: 21 * DAY,
        body: "Call {first}. Any word from the insurer? Status only. Don't discuss coverage.",
      },
    ],
    stats: { enrolled: 9, replied: 8, booked: 3, revenue: 47600 },
  },
  {
    id: "tune-up",
    name: "Seasonal tune-up",
    trigger: "March 1 for cooling, October 1 for heating",
    goal: "Fill weekday mornings before the rush",
    active: true,
    steps: [
      {
        id: "tune-up-1",
        channel: "sms",
        offsetMin: 0,
        body: "Hi {first}, it's {agent}, the AI assistant at {business}. Time for the seasonal check on your system. Would a morning or an afternoon suit you better? Reply STOP to opt out.",
      },
      {
        id: "tune-up-2",
        channel: "sms",
        offsetMin: 4 * DAY,
        body: "Still have a few weekday mornings open for tune-ups. Want one?",
      },
      {
        id: "tune-up-3",
        channel: "email",
        offsetMin: 10 * DAY,
        subject: "What we check on a tune-up",
        body: "Hi {first},\n\nA tune-up takes about an hour per system. We clean and test it, check the safety shutoffs, and tell you if anything is wearing out. You get photos.\n\nReply with a day and we'll put you down.\n\n{business}",
      },
    ],
    stats: { enrolled: 124, replied: 49, booked: 36, revenue: 7880 },
  },
  {
    id: "hail-check",
    name: "Hail check for past customers",
    trigger: "1-inch hail or bigger in their ZIP code",
    goal: "Look at the roofs we put on before somebody else does",
    active: false,
    steps: [
      {
        id: "hail-check-1",
        channel: "sms",
        offsetMin: 0,
        body: "Hi {first}, it's {agent}, the AI assistant at {business}. Hail came through your area and we put your roof on. Want us to look at it? No charge. Reply STOP to opt out.",
      },
      {
        id: "hail-check-2",
        channel: "call_task",
        offsetMin: 2 * DAY,
        body: "Call {first}. Oldest roofs first.",
      },
      {
        id: "hail-check-3",
        channel: "email",
        offsetMin: 12 * DAY,
        subject: "How to spot hail damage from the ground",
        body: "Hi {first},\n\nYou don't need a ladder. Look for dents in the gutters, the roof vents and the fins on the outside AC unit. If you see any, the shingles are worth a look too.\n\nReply and we'll come by. There's no charge to look.\n\n{business}",
      },
    ],
    stats: { enrolled: 0, replied: 0, booked: 0, revenue: 0 },
  },
];
