import type { VerticalScripts } from "@/lib/types";

export const scripts: VerticalScripts = {
  pitch: [
    {
      key: "hook",
      title: "The calls nobody picks up",
      say: [
        "In 2026 a small-business phone company found 41 percent of calls to home service companies weren't answered live.",
        "What does your phone log say?",
      ],
      cue: "Point at the grey dots: how long people used to wait. Then the bright ones.",
    },
    {
      key: "proof",
      title: "Four seconds",
      say: [
        "Watch one come in. Your office is on the other line, so nobody picks up.",
        "Four seconds. {agent} texts back, says it's an AI assistant, and asks what's wrong.",
        "They answer, it offers two windows, and the visit is on your calendar.",
      ],
      cue: "Start the missed call. Say nothing while the timer runs, then point at the slot.",
    },
    {
      key: "board",
      title: "It is already on the board",
      say: [
        "Here's that job on your board, with the address and every word that was said.",
        "Nobody in your office typed a thing.",
      ],
      cue: "Point at the card that just landed in Appt set.",
    },
    {
      key: "money",
      title: "Your numbers, not ours",
      say: [
        "Now your numbers. How many calls a month, and how many get missed?",
        "We only count the ones you'd never have called back. That's gross profit, not revenue.",
      ],
      cue: "Type what they tell you. Let them argue with any line.",
    },
    {
      key: "ask",
      title: "One small step",
      say: [
        "It's 497 a month, and one average job covers two of them.",
        "Can we take fifteen minutes this week to test it on your phone?",
      ],
      cue: "Point at the Front desk plan, then stop talking.",
    },
  ],
  gatekeeper:
    "Hi, this is {caller} with {callerCompany}. It's a sales call, and a short one: it's about the calls {business} misses when every line is busy. Is {owner} the right person for that, and when is a good time to call?",
  voicemail:
    "Hi {prospect}, this is {caller} with {callerCompany}. It's a sales call. When nobody can pick up at {business}, we text the caller back in seconds and book the visit. I'd like to show you, and it takes a minute. I'll try you once more this week.",
  objections: [
    {
      id: "we-answer",
      says: "We answer our phones.",
      reply:
        "You may. Pull last month's call log and count the calls over 15 seconds nobody picked up, plus the web forms that waited more than an hour. If it's under ten, you don't need this.",
      ask: "Could you pull up last month's log while we're talking?",
    },
    {
      id: "robot",
      says: "My customers don't want a robot.",
      reply:
        "Some don't. It says up front that it's an AI assistant, it only texts, and anybody who asks for a person gets one. You can read every thread.",
      ask: "Want to text it yourself and see how it reads?",
    },
    {
      id: "lead-companies",
      says: "I've been burned by lead companies.",
      reply:
        "Fair. This doesn't sell you leads. It answers the ones you already paid for. If your log says you're not losing any, there's nothing to buy.",
      ask: "What did you spend last month to make the phone ring?",
    },
    {
      id: "crews",
      says: "After a storm I need crews, not leads.",
      reply:
        "It won't give you crews. It will sort who's leaking tonight from who can wait three weeks, and tell people an honest wait.",
      ask: "How did you keep track of everybody the last time it hailed?",
    },
    {
      id: "insurance",
      says: "It'll say something dumb about insurance and I'm on the hook.",
      reply:
        "That's the right thing to worry about. Coverage, deductibles and firm prices are off limits and go to a person. You approve the wording before it goes live, and you can switch it off.",
      ask: "What else should it never talk about?",
    },
    {
      id: "have-software",
      says: "I've already got ServiceTitan, or AccuLynx, or JobNimbus.",
      reply:
        "Keep it. Some of those sell a version of this. If yours already answers a 7 PM web lead in under a minute, you're covered.",
      ask: "Want to test it right now and time it?",
    },
  ],
  ai: {
    missedCall:
      "Hi, this is {agent}, the AI assistant at {business}. Sorry we missed your call. Is this about a roof, or heating and air? Reply STOP to opt out.",
    webLead:
      "Hi {first}, this is {agent}, the AI assistant at {business}. I've got your request. Is anything leaking or down right now? Reply STOP to opt out.",
    afterHours:
      "Hi, this is {agent}, the AI assistant at {business}. The office is closed, but I can get you on the schedule. Is this about a roof, or heating and air? Reply STOP to opt out.",
    questions: [
      {
        ask: "Is water coming in right now, or do you just want somebody to take a look?",
        why: "Tells a tarp job tonight from an inspection next week.",
      },
      {
        ask: "What's the address?",
        why: "Keeps the trucks inside the service area.",
      },
      {
        ask: "Do you own the home?",
        why: "Only the owner can approve the work.",
      },
      {
        ask: "About how old is the roof, do you know?",
        why: "The estimator knows what to look for before climbing.",
      },
      {
        ask: "Is it not heating or cooling at all, or just not keeping up?",
        why: "Decides who goes first.",
      },
      {
        ask: "Is there anybody there who can't go without it, like a baby or somebody on oxygen?",
        why: "Those go straight to the on-call phone.",
      },
      {
        ask: "The visit is $89 and it comes off the repair if you go ahead. Is that okay?",
        why: "Nobody is surprised at the door.",
      },
    ],
    booking:
      "You're set for {slot}. You'll get a text when we're on the way. If something changes, just reply here.",
    handoff: "That needs a person. I've sent it to {owner}, and you'll get a call from {phone}.",
    neverDoes: [
      "Give a price for a roof before somebody has measured it",
      "Say what insurance will cover, or speak to an adjuster for the homeowner",
      "Offer to cover, waive or hide a deductible",
      "Tell anyone to climb on a roof or open up a furnace",
      "Keep texting about a gas smell. It says get out, call 911 and the gas company, and pages your on-call person",
      "Pretend to be a person",
    ],
  },
};
