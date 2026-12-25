import type { Sequence } from "@/lib/types";

const HOUR = 60;
const DAY = 24 * HOUR;

export const sequences: Sequence[] = [
  {
    id: "no-reply",
    name: "No answer to the first text",
    trigger: "Missed call or form, nothing back",
    goal: "Photos, or a time for the estimate",
    active: true,
    steps: [
      {
        id: "no-reply-1",
        channel: "call_task",
        offsetMin: 10,
        body: "Call {first} from the front desk. New damage, or a car that's already here?",
      },
      {
        id: "no-reply-2",
        channel: "sms",
        offsetMin: DAY,
        body: "Still need the car looked at? Send four to six photos here, or tell me a day for a 30-minute estimate.",
      },
      {
        id: "no-reply-3",
        channel: "call_task",
        offsetMin: 3 * DAY,
        body: "The estimator calls once. Leave one voicemail with the direct number.",
      },
      {
        id: "no-reply-4",
        channel: "sms",
        offsetMin: 7 * DAY,
        body: "It's {agent}, the AI assistant at {business}. I'll close this out unless you still need the car looked at. Reply STOP to opt out.",
      },
    ],
    stats: { enrolled: 54, replied: 21, booked: 12, revenue: 38400 },
  },
  {
    id: "open-estimate",
    name: "Estimate sent, not scheduled",
    trigger: "No approval 24 hours after the estimate",
    goal: "A drop-off day, or a straight no",
    active: true,
    steps: [
      {
        id: "open-estimate-1",
        channel: "call_task",
        offsetMin: DAY,
        body: "The estimator calls {first}. Any questions on it, and does the insurer have a copy?",
      },
      {
        id: "open-estimate-2",
        channel: "sms",
        offsetMin: 3 * DAY,
        body: "If you have another estimate, yours or an insurer's, send it here and Matt will go through both line by line.",
      },
      {
        id: "open-estimate-3",
        channel: "sms",
        offsetMin: 6 * DAY,
        body: "We can order the parts before you drop off, so the car sits here less. Would a Monday work?",
      },
      {
        id: "open-estimate-4",
        channel: "call_task",
        offsetMin: 14 * DAY,
        body: "Call {first}. Has anything changed, and is the car safe to drive as it is?",
      },
      {
        id: "open-estimate-5",
        channel: "sms",
        offsetMin: 30 * DAY,
        body: "I'm closing your file. Was it totaled, fixed somewhere else, or are you leaving it?",
      },
    ],
    stats: { enrolled: 63, replied: 38, booked: 19, revenue: 71900 },
  },
  {
    id: "missed-estimate",
    name: "Missed estimate visit",
    trigger: "20 minutes past the time and no car",
    goal: "A new time this week",
    active: true,
    steps: [
      {
        id: "missed-estimate-1",
        channel: "sms",
        offsetMin: 20,
        body: "No problem if today got away from you. Want another time this week?",
      },
      {
        id: "missed-estimate-2",
        channel: "call_task",
        offsetMin: DAY,
        body: "Front desk calls once, then leaves it alone.",
      },
      {
        id: "missed-estimate-3",
        channel: "sms",
        offsetMin: 7 * DAY,
        body: "Still want that estimate? It takes about 30 minutes, and it's free.",
      },
    ],
    stats: { enrolled: 17, replied: 11, booked: 8, revenue: 26300 },
  },
  {
    id: "before-drop-off",
    name: "Before the drop-off",
    trigger: "Repair scheduled",
    goal: "The car and the parts both show up",
    active: true,
    steps: [
      {
        id: "before-drop-off-1",
        channel: "sms",
        offsetMin: HOUR,
        body: "We'll text you when the parts are in. Do you need a rental while the car is here?",
      },
      {
        id: "before-drop-off-2",
        channel: "sms",
        offsetMin: 3 * DAY,
        body: "Before you drop off, take out car seats, the garage remote and any toll tag. Please leave the wheel-lock key.",
      },
      {
        id: "before-drop-off-3",
        channel: "call_task",
        offsetMin: 5 * DAY,
        body: "Call {first} after teardown. Say what else we found and that a supplement went to the insurer. It's normal.",
      },
    ],
    stats: { enrolled: 171, replied: 118, booked: 0, revenue: 0 },
  },
  {
    id: "after-pickup",
    name: "After pickup",
    trigger: "Car picked up",
    goal: "Hear about a problem before anyone else does",
    active: true,
    steps: [
      {
        id: "after-pickup-1",
        channel: "sms",
        offsetMin: 2 * DAY,
        body: "See anything on the car that isn't right? Tell me here and we'll fix it.",
      },
      {
        id: "after-pickup-2",
        channel: "sms",
        offsetMin: 5 * DAY,
        body: "If you have a minute, an honest review helps the next person. We ask everybody, happy or not.",
      },
      {
        id: "after-pickup-3",
        channel: "call_task",
        offsetMin: 30 * DAY,
        body: "Call {first}. Paint match, warning lights, wind noise, all good?",
      },
    ],
    stats: { enrolled: 164, replied: 61, booked: 4, revenue: 5200 },
  },
];
