import type { VerticalScripts } from "@/lib/types";

export const scripts: VerticalScripts = {
  pitch: [
    {
      key: "hook",
      title: "The calls nobody picks up",
      say: [
        "In 2026 a small-business phone company found 38 percent of calls to auto businesses weren't answered live.",
        "What does your call log say?",
      ],
      cue: "Point at the grey dots. If pushed: that is the whole auto trade, not body shops alone.",
    },
    {
      key: "proof",
      title: "Four seconds",
      say: [
        "Watch one come in. The front desk is checking in a drop-off, so line two rings out.",
        "Four seconds. {agent} texts back, says it's an AI assistant, and asks if it's new damage or a car that's already here.",
        "Then it gets the car, the photos and the claim number.",
      ],
      cue: "Start the missed call. Say nothing while the timer runs. A real thread takes minutes, and the screen says it is sped up.",
    },
    {
      key: "board",
      title: "It is already on the board",
      say: [
        "Here's that car on your board, with the photos and the claim.",
        "The estimate is on the calendar, and nobody promised a price.",
      ],
      cue: "Point at the card that just landed in Estimate scheduled.",
    },
    {
      key: "money",
      title: "Your numbers, not ours",
      say: [
        "Now your numbers. How many new cars a month, and how many wait until morning?",
        "We leave out insurer assignments, because those never come through the phone.",
      ],
      cue: "Type what they tell you. The recovery rate is our guess, so say so and let them lower it.",
    },
    {
      key: "ask",
      title: "One small step",
      say: [
        "It's 397 a month. Profit on one average repair covers four months.",
        "Can we take fifteen minutes this week to test it on your line?",
      ],
      cue: "Point at the Front desk plan, then stop talking.",
    },
  ],
  gatekeeper:
    "Hi, this is {caller} with {callerCompany}. It's a sales call, and I'm not calling about a car. It's about the calls {business} misses when the counter is busy. Is {owner} the right person for that, and when is a good time to call?",
  voicemail:
    "Hi {prospect}, this is {caller} with {callerCompany}. It's a sales call. When nobody can pick up at {business}, we text the caller back in seconds, get the photos and the claim number, and book the estimate. I'd like to show you, and it takes a minute. I'll try you once more this week.",
  objections: [
    {
      id: "insurance-work",
      says: "My work comes from the insurance companies.",
      reply:
        "Then this won't touch most of it. Those assignments don't come through the phone. It only covers people who call you directly or fill out your form. If that's five a month, you don't need this.",
      ask: "How many people a month find you on their own?",
    },
    {
      id: "no-estimate-by-text",
      says: "You can't write an estimate over text.",
      reply:
        "Agreed, and it doesn't. It gets the car, the photos and the claim number, and puts them on your estimator's calendar. The price comes from your estimator, after they've seen the car.",
      ask: "What does your estimator wish they had before the car shows up?",
    },
    {
      id: "front-desk",
      says: "I've got somebody at the front desk.",
      reply:
        "Keep them. This is for when they're checking in a drop-off and line two rings, and for 7 at night. Pull last month's call log. If you're missing under one in ten and nobody calls after five, I'd leave it alone.",
      ask: "Can you see missed calls in your phone system?",
    },
    {
      id: "already-have-software",
      says: "I already pay for CCC and BodyShop Booster.",
      reply:
        "Booster does texting, photo estimates and follow-up. If yours answers in seconds at 7 PM, you may be covered. Call your own shop tonight and see. And what I'm showing you is a demo, not a live hookup to CCC.",
      ask: "What happens today when somebody calls at seven?",
    },
    {
      id: "no-techs",
      says: "I can't find techs. I don't need more cars.",
      reply:
        "If you're booked out a month, more leads won't help, and I'd say wait. The national average in the third quarter was about a week and a half. If you're closer to that, a missed call is an open stall in two weeks.",
      ask: "How far out are you booked right now?",
    },
    {
      id: "robot",
      says: "My customers don't want to talk to a robot. If it says something stupid, I'm the one who eats it.",
      reply:
        "It says it's AI in the first text. Anyone hurt, unhappy or asking for a person goes to your people. You approve the wording and can read every thread. It will get something wrong at some point, so it's set up not to give prices, promise dates or talk about coverage.",
      ask: "What would you never want it to say?",
    },
  ],
  ai: {
    missedCall:
      "Hi, this is {agent}, the AI assistant at {business}. Sorry we missed you. Is this about new damage, or a car that's already here? Reply STOP to opt out.",
    webLead:
      "Hi {first}, this is {agent}, the AI assistant at {business}. We got your note, and an estimate is free. Is the car safe to drive? Reply STOP to opt out.",
    afterHours:
      "Hi, this is {agent}, the AI assistant at {business}. We're closed right now, but I can get things started. Is this about new damage, or a car that's already here? Reply STOP to opt out.",
    questions: [
      {
        ask: "Is this about new damage, or a car that's already here with us?",
        why: "Status questions go straight to the front desk. Only new damage gets the rest.",
      },
      {
        ask: "Is it safe to drive, with the lights working and nothing dragging?",
        why: "If not, we line up a tow and explain the charge first.",
      },
      {
        ask: "What are we working on? Year, make, model and color.",
        why: "White pearl and some reds take more paint labor. A truck bed may be aluminum.",
      },
      {
        ask: "Are you going through insurance or paying yourself?",
        why: "Sets up the file. The AI never says which one to choose.",
      },
      {
        ask: "Can you send four to six pictures, one of each corner and a close-up?",
        why: "So the estimator knows what is coming. Nobody prices from them.",
      },
    ],
    booking:
      "You're set for {slot}, about 30 minutes. Bring the claim number and the insurer's estimate if you have one. Reply here if you need to move it.",
    handoff:
      "That's one for a person. I've passed it on, and someone from the shop will call you from {phone}.",
    neverDoes: [
      "Give a price from a photo",
      "Promise a finish date before the car is apart",
      "Say whether to file a claim, or what is covered",
      "Offer to hide or absorb a deductible",
      "Tell anyone to drive a car with a bent wheel or open airbags",
      "Chat with somebody whose family is in the hospital",
      "Pretend to be a person",
    ],
  },
};
