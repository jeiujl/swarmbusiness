import type { VerticalScripts } from "@/lib/types";

export const scripts: VerticalScripts = {
  pitch: [
    {
      key: "hook",
      title: "The calls nobody picks up",
      say: [
        "In 2026 a small-business phone company found 48 percent of calls to law offices weren't answered live.",
        "What does your phone log say?",
      ],
      cue: "Point at the grey dots. If pushed: that is law firms of every kind, not only injury.",
    },
    {
      key: "proof",
      title: "Four seconds",
      say: [
        "Watch one come in. Intake is on a long sign-up, so it rings out.",
        "Four seconds. {agent} texts back, says it's an AI assistant and not a lawyer.",
        "It asks about injuries, treatment and other lawyers, then offers an attorney, now or today.",
      ],
      cue: "Start the missed call. Say nothing while the timer runs. A real intake takes minutes, and the screen says it is sped up.",
    },
    {
      key: "board",
      title: "It is already on the board",
      say: [
        "Here's that caller on your board, with the facts and every word.",
        "Value, fault and deadlines always go to a person.",
      ],
      cue: "Point at the card that just landed in Consult set.",
    },
    {
      key: "money",
      title: "Your numbers, not ours",
      say: [
        "Now your numbers. How many new callers a month, and how many wait too long?",
        "We count only the ones worth signing. These are future fees, about fourteen months out.",
      ],
      cue: "Type what they tell you. The recovery rate is our guess, so say so and let them lower it.",
    },
    {
      key: "ask",
      title: "One small step",
      say: [
        "It's 797 a month, flat, never a piece of a case.",
        "Can we take fifteen minutes this week to test it on your own line?",
      ],
      cue: "Point at the Full intake plan, then stop talking.",
    },
  ],
  gatekeeper:
    "Hi, this is {caller} with {callerCompany}. It's a sales call, not a new case. It's about the calls {business} gets after intake goes home. Is {owner} the right person for that, and when is a good time to call?",
  voicemail:
    "Hi {prospect}, this is {caller} with {callerCompany}. It's a sales call. When nobody can pick up at {business}, we text the caller back in seconds, collect the facts and get them to an attorney. I'd like to show you, and it takes a minute. I'll try you once more this week.",
  objections: [
    {
      id: "answering-service",
      says: "We already have an answering service.",
      reply:
        "Good, keep it. I'm asking about the gap between their message and your person calling back. Call your own line at 7:30 tonight and see what someone who just got hit would get. If it's good, you don't need me.",
      ask: "How long does it take for one of their messages to reach intake?",
    },
    {
      id: "the-bar",
      says: "A bot giving legal advice will get me in front of the Bar.",
      reply:
        "That's the right worry. Florida Bar Opinion 24-1 doesn't ban intake chatbots. It says to tell people it's an AI, and that you answer for what it says. So this one collects facts and hands over. Value, fault and deadlines go to a person every time, and your ethics counsel approves the wording first.",
      ask: "Who would need to sign off on the wording at your firm?",
    },
    {
      id: "want-a-human",
      says: "Hurt people want a human.",
      reply:
        "They do, and the numbers back you. One intake company looked at 3.2 million law-firm calls. People booked 59 percent of good leads, AI with a person behind it 52, AI alone 33. So I wouldn't put this in front of your team. It covers the minutes when nobody picks up.",
      ask: "When is nobody free to pick up?",
    },
    {
      id: "have-software",
      says: "We're on Filevine, or Litify, or Lead Docket.",
      reply:
        "Keep it. That's where the case lives, and this doesn't replace it. How the two would connect is something I'd check against your setup before I promise anything.",
      ask: "What does your team retype today?",
    },
    {
      id: "junk-leads",
      says: "My leads are junk. I need better cases, not more calls.",
      reply:
        "Then the sorting is the useful part. If one in five is worth signing, your people spend most of the day on the other four. The ones you don't want get a quick, polite no. The ones you do want get a person.",
      ask: "What's your number? How many out of ten do you sign?",
    },
    {
      id: "piece-of-the-case",
      says: "What's it cost? Just take a piece of each case.",
      reply:
        "It's a flat fee, and it's on this screen. I can't take a piece of a case. The fee-sharing rule makes that your problem as much as mine. If it isn't catching calls you miss today, don't keep paying for it.",
      ask: "What does one new lead cost you now?",
    },
  ],
  ai: {
    missedCall:
      "Hi, this is {agent}, the AI assistant for {business} in {city}. I'm not a lawyer or a staff member and can't give legal advice, but I can get you a free call with one of our attorneys. Are you somewhere safe to text? Reply STOP to opt out.",
    webLead:
      "Hi {first}, this is {agent}, the AI assistant for {business} in {city}. I'm not a lawyer or a staff member and can't give legal advice, but I can get you a free call with an attorney. Are you somewhere safe to text? Reply STOP to opt out.",
    afterHours:
      "Hi, this is {agent}, the AI assistant for {business} in {city}. The office is closed. I'm not a lawyer or a staff member, but I can take the basics and set up a free call with an attorney. Are you somewhere safe to text? Reply STOP to opt out.",
    questions: [
      {
        ask: "When and where did it happen?",
        why: "Starts two clocks for your staff, the filing deadline and the 14 days for no-fault coverage. The AI never mentions either one.",
      },
      {
        ask: "Have you been seen by a doctor or the ER since?",
        why: "Not seen yet and still inside 14 days means a person calls the same day.",
      },
      {
        ask: "Did police come, and did anybody get a ticket?",
        why: "Helps your attorney judge fault. The AI does not.",
      },
      {
        ask: "Do you already have a lawyer on this, or signed anything with a firm?",
        why: "If yes, the AI stops and one of your lawyers takes over.",
      },
      {
        ask: "What's the other driver's name, if you have it?",
        why: "The conflict check comes before anybody digs into the facts.",
      },
      {
        ask: "Do you know the insurance on both cars? A photo of the card is fine.",
        why: "Shows who can pay, including the caller's own uninsured motorist coverage.",
      },
    ],
    booking:
      "You're set for {slot}, by phone, about 20 minutes. Keep your insurance card and any photos nearby. Reply here if you need to move it.",
    handoff:
      "That's a question for an attorney, not for me. I've passed it on, and someone will call you from {phone}.",
    neverDoes: [
      "Say what a case is worth, or whether there is one",
      "Say who was at fault",
      "Say a deadline has passed, or when it is",
      "Tell anyone to sign, settle or give a statement",
      "Suggest a doctor or a clinic",
      "Keep asking once somebody says they have a lawyer",
      "Text anyone who did not contact the firm first",
      "Pretend to be a person",
    ],
  },
};
