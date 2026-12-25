import type { Sequence } from "@/lib/types";

const HOUR = 60;
const DAY = 24 * HOUR;

/**
 * Lighter than most firms run it: Florida caps sales calls at three a day, and the Bar
 * bars harassment. Every sequence stops on a reply, STOP, or "I have a lawyer".
 */
export const sequences: Sequence[] = [
  {
    id: "no-reply",
    name: "New lead, no reply",
    trigger: "First text sent, nothing back",
    goal: "One real conversation",
    active: true,
    steps: [
      {
        id: "no-reply-1",
        channel: "call_task",
        offsetMin: 2,
        body: "Call {first}, then call again right away. \"You just reached out to us. Is now okay?\"",
      },
      {
        id: "no-reply-2",
        channel: "sms",
        offsetMin: 20,
        body: "Tried you just now. Is later today or tomorrow morning easier? Texting is fine too.",
      },
      {
        id: "no-reply-3",
        channel: "sms",
        offsetMin: DAY,
        body: "It's {agent}, the AI assistant for {business}. Still happy to set up that free call. Reply STOP to opt out.",
      },
      {
        id: "no-reply-4",
        channel: "call_task",
        offsetMin: 2 * DAY,
        body: "One more call. \"No rush. Just making sure somebody got back to you.\"",
      },
      {
        id: "no-reply-5",
        channel: "email",
        offsetMin: 3 * DAY,
        subject: "What we ask on the call",
        body: "Hi {first},\n\nThe first call is free and takes about 20 minutes. An attorney asks what happened, how you're feeling, and whether you have any paperwork. If you don't, that's fine.\n\nReply with a time that suits you.\n\n{business}\n{city}",
      },
      {
        id: "no-reply-6",
        channel: "sms",
        offsetMin: 4 * DAY,
        body: "I'll stop texting after today. If you want to talk later, just reply.",
      },
    ],
    stats: { enrolled: 196, replied: 71, booked: 14, revenue: 118000 },
  },
  {
    id: "missed-consult",
    name: "Missed consult",
    trigger: "No answer at the time of the consult",
    goal: "A new time, ideally the same day",
    active: true,
    steps: [
      {
        id: "missed-consult-1",
        channel: "sms",
        offsetMin: 5,
        body: "We missed each other. Want me to find another time today?",
      },
      {
        id: "missed-consult-2",
        channel: "call_task",
        offsetMin: DAY,
        body: "Call {first} once in the morning. Offer the next opening with an attorney.",
      },
      {
        id: "missed-consult-3",
        channel: "sms",
        offsetMin: 2 * DAY,
        body: "The call with an attorney is still free, and still about 20 minutes. Morning or afternoon?",
      },
    ],
    stats: { enrolled: 24, replied: 15, booked: 12, revenue: 76000 },
  },
  {
    id: "retainer-out",
    name: "Fee agreement not signed",
    trigger: "Agreement sent, no signature after an hour",
    goal: "Every question answered, then a yes or a no",
    active: true,
    steps: [
      {
        id: "retainer-out-1",
        channel: "call_task",
        offsetMin: HOUR,
        body: "Call {first}. \"Any questions on it? Please don't sign something you haven't read.\"",
      },
      {
        id: "retainer-out-2",
        channel: "sms",
        offsetMin: 5 * HOUR,
        body: "No pressure. If any part of the agreement isn't clear, tell me which one and a person will explain it.",
      },
      {
        id: "retainer-out-3",
        channel: "call_task",
        offsetMin: DAY,
        body: "Same person calls. \"Did you get a chance to look it over?\"",
      },
      {
        id: "retainer-out-4",
        channel: "call_task",
        offsetMin: 3 * DAY,
        body: "The attorney calls and answers whatever is holding it up.",
      },
      {
        id: "retainer-out-5",
        channel: "sms",
        offsetMin: 5 * DAY,
        body: "Still thinking it over, or did you go another way? Either is fine to tell me.",
      },
    ],
    stats: { enrolled: 33, replied: 24, booked: 18, revenue: 171000 },
  },
  {
    id: "under-review",
    name: "Under review",
    trigger: "Waiting on a crash report, records or coverage",
    goal: "A clear yes or no, in writing",
    active: true,
    steps: [
      {
        id: "under-review-1",
        channel: "sms",
        offsetMin: 0,
        body: "We're waiting on a document before an attorney decides. You'll hear from us either way.",
      },
      {
        id: "under-review-2",
        channel: "call_task",
        offsetMin: 3 * DAY,
        body: "Call {first}. Say what is still missing and who is getting it.",
      },
      {
        id: "under-review-3",
        channel: "sms",
        offsetMin: 14 * DAY,
        body: "Still waiting on that document. Nothing for you to do. Has anything changed on your side?",
      },
      {
        id: "under-review-4",
        channel: "email",
        offsetMin: 28 * DAY,
        subject: "Where things stand",
        body: "Hi {first},\n\nWe haven't been able to decide yet, and we don't want to hold you up. Time limits can apply, so if you'd like to speak with another lawyer in the meantime, please do.\n\nA person will call you this week either way.\n\n{business}\n{city}",
      },
    ],
    stats: { enrolled: 41, replied: 27, booked: 9, revenue: 88000 },
  },
  {
    id: "client-check-in",
    name: "Signed client check-in",
    trigger: "Fee agreement signed",
    goal: "Nobody wonders what is happening with their case",
    active: true,
    steps: [
      {
        id: "client-check-in-1",
        channel: "sms",
        offsetMin: DAY,
        body: "Welcome, {first}. Your case manager is Desmond Ellery. You can always reach him at {phone}.",
      },
      {
        id: "client-check-in-2",
        channel: "call_task",
        offsetMin: 7 * DAY,
        body: "Call {first}. \"How are the appointments going? Anyone new treating you?\"",
      },
      {
        id: "client-check-in-3",
        channel: "sms",
        offsetMin: 21 * DAY,
        body: "Quick check-in. Any new doctors, tests or missed work since we last spoke?",
      },
      {
        id: "client-check-in-4",
        channel: "sms",
        offsetMin: 42 * DAY,
        body: "Checking in again. Anything new, or any mail from an insurance company?",
      },
    ],
    stats: { enrolled: 96, replied: 74, booked: 0, revenue: 0 },
  },
];
