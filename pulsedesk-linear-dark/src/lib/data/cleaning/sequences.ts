import type { Sequence } from "@/lib/types";

const HOUR = 60;
const DAY = 24 * HOUR;

export const sequences: Sequence[] = [
  {
    id: "no-reply",
    name: "No answer to the first text",
    trigger: "Missed call or form, nothing back",
    goal: "The size, the nights and a walkthrough",
    active: true,
    steps: [
      {
        id: "no-reply-1",
        channel: "call_task",
        offsetMin: 15,
        body: "Call once from the office. New building, one we clean, or somebody looking for work?",
      },
      {
        id: "no-reply-2",
        channel: "sms",
        offsetMin: DAY,
        body: "Still need somebody to look at the building? Tell me a day and I'll set the walkthrough.",
      },
      {
        id: "no-reply-3",
        channel: "email",
        offsetMin: 3 * DAY,
        subject: "What a walkthrough covers",
        body: "It takes about 30 minutes. Marisol counts the restrooms, looks at the floors and asks what isn't getting done now. You get a written proposal after that. If you need our certificate of insurance first, reply and we'll send it.",
      },
      {
        id: "no-reply-4",
        channel: "sms",
        offsetMin: 7 * DAY,
        body: "It's {agent}, the AI assistant at {business}. I'll close this out unless you still need the building looked at. Reply STOP to opt out.",
      },
    ],
    stats: { enrolled: 11, replied: 5, booked: 2, revenue: 8900 },
  },
  {
    id: "before-walkthrough",
    name: "Before the walkthrough",
    trigger: "Walkthrough set",
    goal: "Somebody there to let us in",
    active: true,
    steps: [
      {
        id: "before-walkthrough-1",
        channel: "email",
        offsetMin: HOUR,
        subject: "Your walkthrough with Marisol",
        body: "If you have a cleaning spec or a floor plan, reply with it. It helps us price what you actually need. Please have somebody there who knows what isn't getting done now.",
      },
      {
        id: "before-walkthrough-2",
        channel: "sms",
        offsetMin: 20 * HOUR,
        body: "Where should Marisol park, and is there a badge desk?",
      },
    ],
    stats: { enrolled: 10, replied: 8, booked: 0, revenue: 0 },
  },
  {
    id: "proposal-out",
    name: "Proposal out, no answer",
    trigger: "Two days after the proposal",
    goal: "A signature, or a straight no",
    active: true,
    steps: [
      {
        id: "proposal-out-1",
        channel: "call_task",
        offsetMin: 2 * DAY,
        body: "Marisol calls {first}. Any questions on the scope or the nights?",
      },
      {
        id: "proposal-out-2",
        channel: "email",
        offsetMin: 5 * DAY,
        subject: "Insurance certificate and references",
        body: "Our certificate of insurance is attached, with two references from buildings like yours. Please call them. Ask what happens when a cleaner doesn't show up.",
      },
      {
        id: "proposal-out-3",
        channel: "email",
        offsetMin: 10 * DAY,
        subject: "The same work, on a different schedule",
        body: "If the number is the problem, we can go through the task list and see what could happen less often. Reply with a good time and Marisol will call.",
      },
      {
        id: "proposal-out-4",
        channel: "call_task",
        offsetMin: 21 * DAY,
        body: "Call {first}. Did you decide to stay with who you have? Log the reason and when their contract ends.",
      },
    ],
    stats: { enrolled: 9, replied: 6, booked: 2, revenue: 11900 },
  },
  {
    id: "not-now",
    name: "Stayed with their cleaner",
    trigger: "Lost, and we know when their contract ends",
    goal: "A walkthrough before it renews",
    active: true,
    steps: [
      {
        id: "not-now-1",
        channel: "call_task",
        offsetMin: DAY,
        body: "Thank {first}, and ask when the contract renews.",
      },
      {
        id: "not-now-2",
        channel: "email",
        offsetMin: 180 * DAY,
        subject: "Before your cleaning contract renews",
        body: "Your cleaning contract comes up soon. We're happy to walk the building again, so you have a second number to compare. It takes about 30 minutes and costs nothing.",
      },
      {
        id: "not-now-3",
        channel: "call_task",
        offsetMin: 210 * DAY,
        body: "Call {first}. Most contracts need 30 days' notice, so this is the last useful week.",
      },
    ],
    stats: { enrolled: 14, replied: 4, booked: 1, revenue: 7700 },
  },
  {
    id: "new-account",
    name: "First 90 days of a new account",
    trigger: "First clean done",
    goal: "Hear about a miss before they start calling around",
    active: true,
    steps: [
      {
        id: "new-account-1",
        channel: "sms",
        offsetMin: 10 * HOUR,
        body: "How did the building look this morning? If anything got missed, tell me and I'll get it to Tony tonight.",
      },
      {
        id: "new-account-2",
        channel: "call_task",
        offsetMin: 7 * DAY,
        body: "Tony calls {first}. What does the crew keep missing?",
      },
      {
        id: "new-account-3",
        channel: "call_task",
        offsetMin: 30 * DAY,
        body: "Darnell walks the building with {first} and scores it.",
      },
      {
        id: "new-account-4",
        channel: "email",
        offsetMin: 90 * DAY,
        subject: "Three months in",
        body: "Three months in, what would you change? Reply with anything at all, and Renee will read it herself.",
      },
    ],
    stats: { enrolled: 3, replied: 3, booked: 0, revenue: 0 },
  },
];
