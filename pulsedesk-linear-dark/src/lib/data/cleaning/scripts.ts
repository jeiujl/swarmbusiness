import type { VerticalScripts } from "@/lib/types";

export const scripts: VerticalScripts = {
  pitch: [
    {
      key: "hook",
      title: "The calls nobody picks up",
      say: [
        "In 2026 a small-business phone company found 47 percent of calls to small businesses weren't answered live.",
        "What does your phone log say?",
      ],
      cue: "Point at the grey dots. If pushed: that is every kind of small business. Nobody has measured cleaning on its own.",
    },
    {
      key: "proof",
      title: "Four seconds",
      say: [
        "Watch one come in. Your estimator is walking a building, so nobody picks up.",
        "Four seconds. {agent} texts back, says it's an AI assistant, and asks if it's a new building, one you clean, or somebody looking for work.",
        "Then it gets the size and the nights.",
      ],
      cue: "Start the missed call. Say nothing while the timer runs. A real thread takes minutes, and the screen says it is sped up.",
    },
    {
      key: "board",
      title: "It is already on the board",
      say: [
        "Here's that building on your board, with the square feet and the nights.",
        "The walkthrough is on the calendar, and nobody gave a price.",
      ],
      cue: "Point at the card that just landed in Walkthrough set.",
    },
    {
      key: "money",
      title: "Your numbers, not ours",
      say: [
        "Now your numbers. How many real inquiries a month, leaving out job seekers? And how many wait until the next day?",
        "We count a signed building for twelve months, and no longer.",
      ],
      cue: "Type what they tell you. The recovery rate is our guess, so say so and let them lower it.",
    },
    {
      key: "ask",
      title: "One small step",
      say: [
        "It's 297 a month. Profit on one average contract covers ten months.",
        "Can we take fifteen minutes this week to test it on your line?",
      ],
      cue: "Point at the Front office plan, then stop talking. An average contract here is $9,600 in its first year at about a third margin. That is an estimate.",
    },
  ],
  gatekeeper:
    "Hi, this is {caller} with {callerCompany}. It's a sales call, and I'm not after a job or a bid. It's about the calls {business} misses when everybody is out in buildings. Is {owner} the right person for that, and when is a good time to call?",
  voicemail:
    "Hi {prospect}, this is {caller} with {callerCompany}. It's a sales call. When nobody can pick up at {business}, we text the caller back in seconds, find out what kind of building it is, and set the walkthrough. I'd like to show you, and it takes a minute. I'll try you once more this week.",
  objections: [
    {
      id: "referrals",
      says: "We get our work from referrals and property managers.",
      reply:
        "That's how most of this trade grows. A referral still calls once, and often while you're walking a building. If your phone log says you caught everybody last month, you don't need this.",
      ask: "Who picks up when you're both out on a walkthrough?",
    },
    {
      id: "want-a-person",
      says: "My clients want a person, not a robot.",
      reply:
        "Agreed, and it tells them it's an assistant. It asks a few questions and sets the walkthrough. You do the walk, the bid and the relationship. Complaints skip it and ring your cell.",
      ask: "Which calls would you always want to take yourself?",
    },
    {
      id: "price-by-text",
      says: "You can't price a building over text.",
      reply:
        "Right, so it doesn't. It gets the type of space, the size, the nights and the start date, then books your estimator.",
      ask: "What do you wish you knew before you drive out to walk one?",
    },
    {
      id: "job-seekers",
      says: "Half my calls are people looking for work.",
      reply:
        "That's normal. It sends them your application and keeps them off your board. They also hear back in seconds, which helps when you're short.",
      ask: "Where do you send people who want a job today?",
    },
    {
      id: "no-cleaners",
      says: "Leads aren't my problem. I can't find cleaners.",
      reply:
        "Then this won't fix it. In a 2026 trade survey, three out of four contractors called recruiting their top labor problem. If you can't staff another building right now, I'd wait.",
      ask: "Do you want me to check back in a few months?",
    },
    {
      id: "another-bill",
      says: "I already have someone on the phones, and I don't want another bill.",
      reply:
        "Keep them. This covers lunch, the second line and after five. A monthly account is maybe 500 a month in gross profit. If you don't lose one or two of those a year, skip it.",
      ask: "Will you call your own number at 12:15 and 5:30 and see what happens?",
    },
  ],
  ai: {
    missedCall:
      "Hi, this is {agent}, the AI assistant at {business}. Sorry we missed you. Is this about getting a building cleaned, one we already clean, or a job with us? Reply STOP to opt out.",
    webLead:
      "Hi {first}, this is {agent}, the AI assistant at {business}. We got your note. About how many square feet is it? A guess is fine. Reply STOP to opt out.",
    afterHours:
      "Hi, this is {agent}, the AI assistant at {business}. The office is closed, but I can get things started. Is this about getting a building cleaned, one we already clean, or a job with us? Reply STOP to opt out.",
    questions: [
      {
        ask: "What kind of space is it, and about how many square feet? A guess is fine.",
        why: "Tells you if it is worth the drive, and which of your people should walk it.",
      },
      {
        ask: "How many nights a week, and is there a time we have to wait until?",
        why: "A price per square foot means nothing without the nights.",
      },
      {
        ask: "Who's cleaning it now, and what's not getting done?",
        why: "Most new accounts come from somebody else's missed work. It is also what to look at on the walk.",
      },
      {
        ask: "How many restrooms, and is it mostly carpet or hard floor?",
        why: "Restrooms and floor type drive the hours.",
      },
      {
        ask: "Who'll walk it with us, and when would you want us to start?",
        why: "You want the person who signs, and enough time to staff it.",
      },
    ],
    booking:
      "You're set for {slot}. Marisol Fuentes will meet you there, and it takes about 30 minutes. Reply here if you need to move it.",
    handoff:
      "That's one for a person. I've passed it on, and somebody will call you from {phone}.",
    neverDoes: [
      "Give a price before somebody has walked the building",
      "Ask for a client's budget, or what they pay now",
      "Handle a complaint, a lockout or a theft claim by itself",
      "Say whose fault it was when somebody slips",
      "State insurance limits or add anyone to a policy",
      "Promise hood, mold, biohazard or high-rise work",
      "Ask a job seeker about immigration status",
      "Pretend to be a person",
    ],
  },
};
