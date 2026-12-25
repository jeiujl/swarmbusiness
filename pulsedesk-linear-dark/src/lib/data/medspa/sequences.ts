import type { Sequence } from "@/lib/types";

const HOUR = 60;
const DAY = 24 * HOUR;

/** Drug names stay out of every text: carriers block them, and lock screens show them. */
export const sequences: Sequence[] = [
  {
    id: "no-reply",
    name: "New inquiry, no reply",
    trigger: "First text sent, nothing back",
    goal: "One real conversation",
    active: true,
    steps: [
      {
        id: "no-reply-1",
        channel: "call_task",
        offsetMin: 15,
        body: "Call {first} once. Say who you are and nothing about a treatment if it goes to voicemail.",
      },
      {
        id: "no-reply-2",
        channel: "sms",
        offsetMin: 3 * HOUR,
        body: "Would a weekday or a Saturday suit you better?",
      },
      {
        id: "no-reply-3",
        channel: "sms",
        offsetMin: DAY,
        body: "It's {agent}, the AI assistant at {business}. Is there a date you're working toward? Reply STOP to opt out.",
      },
      {
        id: "no-reply-4",
        channel: "email",
        offsetMin: 3 * DAY,
        subject: "What a first visit is like",
        body: "Hi {first},\n\nA first visit takes about 45 minutes. A nurse practitioner or a nurse examines you, talks through what would and wouldn't help, and gives you a price before anything happens. The consult is free.\n\nReply with a day that works and we'll find you a time.\n\n{business}",
      },
      {
        id: "no-reply-5",
        channel: "sms",
        offsetMin: 7 * DAY,
        body: "I'll leave it here so I'm not bugging you. Text back any time.",
      },
    ],
    stats: { enrolled: 288, replied: 75, booked: 34, revenue: 7950 },
  },
  {
    id: "missed-consult",
    name: "Missed consult",
    trigger: "Marked as a no-show",
    goal: "Rebooked within a week",
    active: true,
    steps: [
      {
        id: "missed-consult-1",
        channel: "call_task",
        offsetMin: 15,
        body: "Call {first}. \"Are you on your way, or shall we move it?\"",
      },
      {
        id: "missed-consult-2",
        channel: "sms",
        offsetMin: 2 * HOUR,
        body: "We missed you today. Want me to find another time?",
      },
      {
        id: "missed-consult-3",
        channel: "sms",
        offsetMin: DAY,
        body: "Your provider still has a couple of openings this week. Morning or afternoon?",
      },
      {
        id: "missed-consult-4",
        channel: "email",
        offsetMin: 3 * DAY,
        subject: "Picking a new time",
        body: "Hi {first},\n\nWe'd still like to see you. If you rebook within 30 days, your deposit moves to the new visit.\n\nReply with a day and we'll take care of it.\n\n{business}",
      },
    ],
    stats: { enrolled: 71, replied: 38, booked: 24, revenue: 5600 },
  },
  {
    id: "open-plan",
    name: "Open treatment plan",
    trigger: "Plan emailed, not accepted at the visit",
    goal: "A yes, a smaller start, or a clear no",
    active: true,
    steps: [
      {
        id: "open-plan-1",
        channel: "sms",
        offsetMin: 2 * HOUR,
        body: "Hi {first}, your plan is in your email. Any questions, text me here. Reply STOP to opt out.",
      },
      {
        id: "open-plan-2",
        channel: "call_task",
        offsetMin: 2 * DAY,
        body: "Call {first}. Ask what came up after they got home.",
      },
      {
        id: "open-plan-3",
        channel: "email",
        offsetMin: 5 * DAY,
        subject: "Your plan, one visit at a time",
        body: "Hi {first},\n\nYou don't have to do it all at once. Your plan can be split over two or three visits, and we can go over monthly payments if that helps.\n\nReply with any question. A person will answer it.\n\n{owner}\n{business}",
      },
      {
        id: "open-plan-4",
        channel: "sms",
        offsetMin: 14 * DAY,
        body: "Would you like to start with one session and see how you feel?",
      },
      {
        id: "open-plan-5",
        channel: "sms",
        offsetMin: 27 * DAY,
        body: "Your prices are held for three more days. No pressure either way.",
      },
    ],
    stats: { enrolled: 86, replied: 39, booked: 18, revenue: 28800 },
  },
  {
    id: "after-visit",
    name: "After a treatment",
    trigger: "A treatment is marked done",
    goal: "Catch a problem early, then book the next visit",
    active: true,
    steps: [
      {
        id: "after-visit-1",
        channel: "sms",
        offsetMin: HOUR,
        body: "Thanks for coming in, {first}. Your aftercare is in your email. If anything worries you, call {phone} and choose the on-call nurse.",
      },
      {
        id: "after-visit-2",
        channel: "sms",
        offsetMin: 2 * DAY,
        body: "How are you feeling? If something is getting worse, call us rather than text.",
      },
      {
        id: "after-visit-3",
        channel: "sms",
        offsetMin: 14 * DAY,
        body: "Your two-week check is included. Would a morning or an afternoon suit you?",
      },
      {
        id: "after-visit-4",
        channel: "email",
        offsetMin: 16 * DAY,
        subject: "How did we do?",
        body: "Hi {first},\n\nIf you have a minute, we'd like to hear how your visit went, good or bad. Reply here or leave a review wherever you usually do.\n\nWe ask every patient the same thing.\n\n{business}",
      },
      {
        id: "after-visit-5",
        channel: "sms",
        offsetMin: 28 * DAY,
        body: "Time for the next session in your series. Same day of the week as last time?",
      },
    ],
    stats: { enrolled: 800, replied: 212, booked: 58, revenue: 26100 },
  },
  {
    id: "recall",
    name: "Regulars who are due",
    trigger: "11 weeks since the last visit, nothing booked",
    goal: "Back in the chair at week 12 or later",
    active: true,
    steps: [
      {
        id: "recall-1",
        channel: "sms",
        offsetMin: 0,
        body: "Hi {first}, it's {agent}, the AI assistant at {business}. It's been about 11 weeks. Want your next visit on the calendar? Reply STOP to opt out.",
      },
      {
        id: "recall-2",
        channel: "sms",
        offsetMin: 7 * DAY,
        body: "Your provider has a few openings next week. Morning or afternoon?",
      },
      {
        id: "recall-3",
        channel: "email",
        offsetMin: 21 * DAY,
        subject: "Your next visit",
        body: "Hi {first},\n\nYou're past due for your usual visit. Reply with a day that works, or call us at {phone}.\n\nIf you have loyalty points, we'll apply them.\n\n{business}",
      },
      {
        id: "recall-4",
        channel: "call_task",
        offsetMin: 35 * DAY,
        body: "Call {first}. Ask if they'd like to come back, and with whom.",
      },
    ],
    stats: { enrolled: 300, replied: 118, booked: 88, revenue: 45000 },
  },
];
