import type { VerticalScripts } from "@/lib/types";

export const scripts: VerticalScripts = {
  pitch: [
    {
      key: "hook",
      title: "The calls nobody picks up",
      say: [
        "In 2026 a small-business phone company found 44 percent of calls to health care providers weren't answered live.",
        "What does your phone log say?",
      ],
      cue: "Point at the grey dots. If pushed: that is health care of every kind, not only med spas.",
    },
    {
      key: "proof",
      title: "Four seconds",
      say: [
        "Watch one come in. Your coordinator is checking somebody out, so it rings out.",
        "Four seconds. {agent} texts back, says it's an AI assistant, and asks how to help.",
        "It asks what a coordinator would, never anything medical, and books the right provider.",
      ],
      cue: "Start the missed call. Say nothing while the timer runs, then point at the slot.",
    },
    {
      key: "board",
      title: "It is already on the board",
      say: [
        "Here's that patient on your board, with the provider, the time and the whole conversation.",
        "Nobody at the desk typed a thing.",
      ],
      cue: "Point at the card that just landed in Consult booked.",
    },
    {
      key: "money",
      title: "Your numbers, not ours",
      say: [
        "Now your numbers. How many inquiries a month, and how many get missed?",
        "This counts first visits only, after product and labor. Repeat visits would be on top.",
      ],
      cue: "Type what they tell you. The recovery rate is our assumption, so say so and let them lower it.",
    },
    {
      key: "ask",
      title: "One small step",
      say: [
        "It's 397 a month, and two new patients cover it.",
        "Can we take fifteen minutes this week to test it on your own front desk?",
      ],
      cue: "Point at the Front desk plan, then stop talking.",
    },
  ],
  gatekeeper:
    "Hi, this is {caller} with {callerCompany}. It's a sales call, and a short one: it's about calls {business} misses while the desk is checking somebody out. Is {owner} the right person for that, and when is a good time to call?",
  voicemail:
    "Hi {prospect}, this is {caller} with {callerCompany}. It's a sales call. When the desk can't pick up at {business}, we text the caller back in seconds and book the consult. I'd like to show you, and it takes a minute. I'll try you once more this week.",
  objections: [
    {
      id: "call-back",
      says: "We call everyone back.",
      reply:
        "You may well. Across one big spa software network, 57 percent of missed callers never got a call back, and most misses came in open hours. That's salons and spas together, so it may not be you. Your phone system will have a missed-call report.",
      ask: "What would the last 30 days show?",
    },
    {
      id: "have-software",
      says: "Zenoti, or PatientNow, or Podium already does that.",
      reply:
        "It might. If yours is switched on, texts back in seconds and books the right provider, keep it. The thing to check is whether a missed call at 11 on a Tuesday gets offered a time, or just \"we'll call you.\"",
      ask: "Want to ring your own front desk from your cell now and see what comes back?",
    },
    {
      id: "medical-advice",
      says: "I can't have a bot giving medical advice. What about HIPAA?",
      reply:
        "Agreed, and it shouldn't. It books, gives your price ranges and asks scheduling questions. Symptoms, medications, doses and \"is this normal\" go straight to your nurse. Nothing goes live until whoever handles HIPAA for you has signed off.",
      ask: "Who on your side would need to approve the wording?",
    },
    {
      id: "personal-touch",
      says: "My patients pay for a personal touch.",
      reply:
        "Some of them won't like it. In one software company's survey, 71 percent of med spa regulars were comfortable with an AI receptionist, so nearly three in ten weren't. It says what it is, and anybody who asks for a person gets one.",
      ask: "If it only spoke when your desk couldn't, would that still bother you?",
    },
    {
      id: "price-shoppers",
      says: "Those leads are all price shoppers.",
      reply:
        "A lot are. It gives your price once, doesn't discount, and asks when they want to come in. The ones who only want nine dollars a unit drop off without using up your coordinator. It won't turn bad ads into good patients.",
      ask: "What do you say now when someone texts \"how much is Botox\"?",
    },
    {
      id: "locked-in",
      says: "I've been burned by agencies. Am I locked in?",
      reply:
        "Fair. This isn't ads or new leads. It answers people already contacting you. The price and terms are on this screen, and it's month to month. What it brings in is a guess until we put your numbers in.",
      ask: "What's a first visit worth to you, on average?",
    },
  ],
  ai: {
    missedCall:
      "Hi, this is {agent}, the AI assistant at {business}. Sorry we missed your call. How can we help? Reply STOP to opt out.",
    webLead:
      "Hi {first}, this is {agent}, the AI assistant at {business}. Thanks for your request. Would this be your first visit with us? Reply STOP to opt out.",
    afterHours:
      "Hi, this is {agent}, the AI assistant at {business}. We're closed right now, but I can find you a time. If you were treated recently and something feels wrong, call {phone} and choose the on-call nurse. Reply STOP to opt out.",
    questions: [
      {
        ask: "Have you been in to see us before, or would this be your first visit?",
        why: "A first visit needs an exam and 45 minutes. A regular goes to their own provider.",
      },
      {
        ask: "What are you hoping to work on?",
        why: "Picks the provider, the room and the length of the visit.",
      },
      {
        ask: "Have you had it done before? If so, about when?",
        why: "Tox is spaced at least three months apart.",
      },
      {
        ask: "Is there a date you're working toward, like a wedding or a trip?",
        why: "Tox takes about two weeks to settle, and lips can bruise.",
      },
      {
        ask: "Is there anything that would rule out treatment right now, like being under 18, pregnant or nursing? Just yes or no, we don't take medical history by text.",
        why: "Nobody drives in for a visit they can't have.",
      },
      {
        ask: "Any sun, self-tanner or spray tan in the last couple of weeks?",
        why: "Laser waits until a tan has faded.",
      },
    ],
    booking:
      "You're set for {slot}. We hold new-patient visits with a card on file, and nothing is charged today. Reply here if you need to move it.",
    handoff:
      "I'm getting a nurse for you now. Please also call us at {phone}. If you notice any change in your vision, call 911.",
    neverDoes: [
      "Say a symptom is normal, or guess at the cause",
      "Suggest a treatment, a dose or a number of units",
      "Tell someone they are a candidate before the exam",
      "Ask for medications, a diagnosis or a photo of your face by text",
      "Confirm to anyone that somebody else is a patient",
      "Name a treatment in a reminder that shows on a lock screen",
      "Book tox right before an event, or laser on a fresh tan",
      "Pretend to be a person",
    ],
  },
};
