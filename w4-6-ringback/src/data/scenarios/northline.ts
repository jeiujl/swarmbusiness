import type { Scenario } from "@/lib/types";

export const NORTHLINE_SCENARIOS: readonly Scenario[] = [
  {
    id: "burst-pipe",
    shopId: "northline",
    kind: "emergency",
    title: "Burst pipe under the sink",
    setup:
      "Water all over a kitchen floor in East York. If nobody answers, Priya dials the next one.",
    hook: {
      headline: "It’s {time}. A burst pipe just called {shop} and nobody picked up.",
      sub: "That’s a {value} emergency job on its way to the next plumber on Google. Watch RingBack get it back.",
    },
    caller: {
      firstName: "Priya",
      maskedNumber: "416-•••-••27",
      area: "East York",
      address: "42 Fairholt Cres",
    },
    issueId: "burst_pipe",
    missedAt: "19:42:10",
    ringSec: 24,
    textBackSec: 8,
    expectedUrgency: "emergency",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "Pipe burst under my kitchen sink, water everywhere!!",
        afterSec: 23,
      },
      { do: "classify", fallback: "same_day", because: "Water under the kitchen sink" },
      { do: "say", text: "Okay, we’ll get you looked after. Let’s stop the water first." },
      {
        do: "intake",
        answers: {
          shutoff: {
            reply: "ok found it, its off now",
            record: "Closed",
            afterSec: 34,
            ack: "Nice work.",
          },
          address: {
            reply: "42 fairholt cres, east york",
            record: "42 Fairholt Cres",
            afterSec: 13,
            ack: "Thanks.",
          },
          access: { reply: "yes im here all night", record: "Home all night", afterSec: 9 },
        },
      },
      {
        do: "check_area",
        declineText:
          "East York is outside the area we cover right now, so please call another plumber straight away. Keep that shutoff closed until they get there.",
        callerReply: "ok thanks for telling me fast",
      },
      {
        do: "offer_slots",
        text: "I can have a plumber at your door at {slotA} or {slotB}, which works?",
        pick: 0,
        reply: "{timeA} please",
        afterSec: 11,
      },
      { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
    ],
    jobNote: "Supply line let go under the kitchen sink. Main is closed, basement front wall.",
  },

  {
    id: "only-toilet",
    shopId: "northline",
    kind: "same_day",
    title: "Only toilet won’t flush",
    setup: "Five people, one bathroom, and the whole crew is out on jobs.",
    hook: {
      headline: "It’s {time}. The crew is on a job and a family’s only toilet just quit.",
      sub: "A {value} repair goes to whoever answers first. RingBack answers while the crew keeps working.",
    },
    caller: {
      firstName: "Tariq",
      maskedNumber: "647-•••-••58",
      area: "Scarborough",
      address: "118 Pellbrook Dr",
    },
    issueId: "toilet",
    missedAt: "10:18:32",
    ringSec: 29,
    textBackSec: 7,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "hi our toilet wont flush, handle just flops around. its the only bathroom and theres 5 of us",
        afterSec: 31,
      },
      { do: "classify", fallback: "same_day", because: "Only toilet in the house" },
      {
        do: "say",
        text: "Sounds like the chain or the flapper inside the tank. Until we get there, a bucket of water poured in fast will flush it.",
      },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "took the lid off, this it?",
            record: "Flapper chain snapped",
            afterSec: 48,
            ack: "That’s it, the chain snapped.",
            photo: "Toilet tank with the lid off, flapper chain snapped",
          },
          address: {
            reply: "118 pellbrook dr in scarborough",
            record: "118 Pellbrook Dr",
            afterSec: 16,
            ack: "Thanks.",
          },
          access: {
            reply: "my mom is home all day",
            record: "Mother home all day",
            afterSec: 14,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Scarborough is outside the area we cover right now, so I won’t keep you waiting. Any plumber close by can swap that chain in one visit.",
        callerReply: "ok thx for being quick about it",
      },
      {
        do: "offer_slots",
        text: "I can get someone there at {slotA} or {slotB}, which is easier?",
        pick: 1,
        reply: "{timeB} is better for her",
        afterSec: 22,
      },
      { do: "book", text: "Booked. {tech} will be there at {slot}, job {job}." },
    ],
    jobNote: "Flapper chain snapped. Only toilet in the house, bring a full tank kit.",
  },

  {
    id: "water-heater-quote",
    shopId: "northline",
    kind: "quote_request",
    title: "Water heater quote",
    setup: "A 13 year old tank with rust at the base. Giulia is ringing around for prices.",
    hook: {
      headline: "It’s {time}. A {value} water heater just called {shop} and nobody could pick up.",
      sub: "Price calls go to the first shop with a straight answer. Watch RingBack give one while the crew finishes a job.",
    },
    caller: {
      firstName: "Giulia",
      maskedNumber: "416-•••-••63",
      area: "Etobicoke",
      address: "9 Tamsin Gate",
    },
    issueId: "water_heater",
    missedAt: "14:15:46",
    ringSec: 26,
    textBackSec: 9,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "hi how much to replace a hot water tank? ours is 13 yrs old and rusting at the bottom",
        afterSec: 44,
      },
      { do: "classify", fallback: "routine", because: "Tank still works, pricing a replacement" },
      {
        do: "intake",
        answers: {
          tank: { reply: "gas", record: "Gas", afterSec: 11, ack: "Good to know." },
          photo: {
            reply: "is this the label you want",
            record: "50 gallon, power vent",
            afterSec: 64,
            ack: "That’s the one.",
            photo: "Rating plate on the old tank, 50 gallon power vent",
          },
          address: {
            reply: "9 tamsin gate, etobicoke",
            record: "9 Tamsin Gate",
            afterSec: 18,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Etobicoke is outside the area we cover right now, so I won’t quote a job we can’t do. A shop closer to you can price it from that same photo.",
        callerReply: "fair enough, thanks",
      },
      { do: "say", text: "Same size again, or has the house outgrown it?" },
      { do: "caller", text: "same is fine, its just the two of us now", afterSec: 21 },
      {
        do: "quote",
        text: "A 50 gallon gas tank, installed and the old one hauled away, runs {low} to {high}. {owner} will confirm the exact price once we’ve seen the venting.",
      },
    ],
    jobNote: "13 year old 50 gallon power vent, rust at the base but holding. Wants the same size.",
  },

  {
    id: "move-a-visit",
    shopId: "northline",
    kind: "reschedule",
    title: "Needs to move a visit",
    setup:
      "Booked for a new kitchen tap, stuck at work. Left alone, the van drives to an empty house.",
    hook: {
      headline: "It’s {time}. A booked customer can’t make their visit and nobody is at the desk.",
      sub: "Unanswered, the van drives to an empty house. RingBack moves the visit and the route stays full.",
    },
    caller: {
      firstName: "Shanelle",
      maskedNumber: "437-•••-••84",
      area: "Leslieville",
      address: "61 Quillfern Rd",
    },
    issueId: "fixture_install",
    missedAt: "18:35:20",
    ringSec: 22,
    textBackSec: 6,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "hey its shanelle, you guys are putting in my kitchen tap but i got called in to work. can we do another day",
        afterSec: 40,
      },
      { do: "classify", fallback: "routine", because: "Existing visit, needs a new time" },
      { do: "say", text: "No problem, {name}. Still 61 Quillfern Rd?" },
      { do: "caller", text: "yep same place", afterSec: 12 },
      {
        do: "check_area",
        declineText:
          "Leslieville has come off our map since you booked, so I can’t set a new time by text. I’m sorry about that, {name}.",
        callerReply: "oh ok. thanks for letting me know",
      },
      {
        do: "intake",
        answers: {
          fixture: {
            reply: "its here, still in the box",
            record: "Tap on site, in the box",
            afterSec: 19,
            ack: "Perfect.",
          },
          access: {
            reply: "my roommate can let you in",
            record: "Roommate will be home",
            afterSec: 17,
          },
        },
      },
      {
        do: "offer_slots",
        text: "The next openings are {slotA} or {slotB}, which works?",
        pick: 1,
        reply: "{timeB} is good",
        afterSec: 15,
      },
      {
        do: "book",
        text: "All set, you’re moved. {tech} will see you at {slot}.",
        rescheduled: true,
      },
    ],
    jobNote:
      "Kitchen tap install, moved from an earlier visit. Tap is on site, roommate lets us in.",
  },

  {
    id: "price-shopper",
    shopId: "northline",
    kind: "price_shopper",
    title: "Price shopper, slow drain",
    setup: "Nikos already has a $99 offer from somebody else.",
    hook: {
      headline:
        "It’s {time}. Somebody wants a price on a slow drain and the crew has its hands full.",
      sub: "Most shops lose this call to a $99 coupon. RingBack gives an honest range and wins a {value} job.",
    },
    caller: {
      firstName: "Nikos",
      maskedNumber: "416-•••-••39",
      area: "Danforth",
      address: "240 Wrenfield Ave",
    },
    issueId: "clogged_drain",
    missedAt: "11:05:14",
    ringSec: 31,
    textBackSec: 8,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      { do: "caller", text: "how much to clear a drain", afterSec: 26 },
      { do: "classify", fallback: "routine", because: "Slow drain, still usable" },
      {
        do: "say",
        text: "For a single drain it’s {low} to {high}. The difference is how far down the clog sits and whether we can reach it from a cleanout.",
      },
      { do: "caller", text: "other guy said 99", afterSec: 18 },
      {
        do: "say",
        text: "Those are usually a coupon for the first few feet. Ours covers the line out to the main, and you’ll know the price before we start.",
      },
      { do: "caller", text: "ok thats fair actually. when can you come", afterSec: 39 },
      {
        do: "intake",
        answers: {
          drains: {
            reply: "just the tub, slow not blocked",
            record: "Tub only, slow",
            afterSec: 15,
            ack: "Good, that’s the simple kind.",
          },
          address: {
            reply: "240 wrenfield ave just off the danforth",
            record: "240 Wrenfield Ave",
            afterSec: 17,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "The Danforth is outside the area we cover right now, so I can’t book that one. The range I gave you is a fair one to hold another shop to.",
        callerReply: "huh ok, appreciate it",
      },
      {
        do: "offer_slots",
        text: "I’ve got {slotA} or {slotB}, which suits you?",
        pick: 0,
        reply: "{timeA}",
        afterSec: 10,
      },
      { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
    ],
    jobNote: "Slow tub drain, not blocked. Range given by text, agree the price before starting.",
  },

  {
    id: "wrong-number",
    shopId: "northline",
    kind: "wrong_number",
    title: "Wrong number, wants a dentist",
    setup:
      "Walter is trying to move a cleaning. There is no job here and nobody needs to call back.",
    hook: {
      headline: "It’s {time}. The phone rings at {shop}, and it’s for a dentist.",
      sub: "Not every missed call is a job. RingBack sorts it out so nobody spends the evening calling back.",
    },
    caller: {
      firstName: "Walter",
      maskedNumber: "416-•••-••71",
      area: "Leaside",
      address: "14 Ostrander Cres",
    },
    issueId: null,
    missedAt: "20:05:51",
    ringSec: 33,
    textBackSec: 7,
    expectedUrgency: "none",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "Hello, this is Walter. I need to move my cleaning with Dr. Lam",
        afterSec: 52,
      },
      { do: "caller", text: "Any morning next week would be fine", afterSec: 16 },
      {
        do: "say",
        text: "Hi {name}, this is {shop}, so no dentist here I’m afraid. You may be one digit off.",
      },
      {
        do: "caller",
        text: "Oh for heaven’s sake. New glasses. Sorry to bother you",
        afterSec: 38,
      },
      {
        do: "say",
        text: "No bother at all. Would you like me to keep this number off our texts?",
      },
      { do: "caller", text: "Yes please, thank you dear", afterSec: 21 },
      {
        do: "close",
        result: "wrong_number",
        text: "Done. Good luck with the cleaning, {name}.",
        note: "Wanted a dental office. Number kept off future texts, no job created.",
      },
    ],
    jobNote: "No job. Caller wanted a dental office.",
  },

  {
    id: "repeat-leak",
    shopId: "northline",
    kind: "angry_customer",
    title: "Angry about a repeat leak",
    setup: "The same sink is dripping a week after it was fixed, and it was paid in full.",
    hook: {
      headline: "It’s {time}. An unhappy customer is calling back and nobody picked up.",
      sub: "Left alone overnight, this turns into a one-star review. RingBack keeps it calm and gets the owner on it.",
    },
    caller: {
      firstName: "Lorraine",
      maskedNumber: "416-•••-••16",
      area: "North York",
      address: "77 Marlhurst Ave",
    },
    issueId: "leaking_fixture",
    missedAt: "18:50:03",
    ringSec: 34,
    textBackSec: 6,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "you people were here LAST WEEK and the same sink is dripping again. i already paid for this",
        afterSec: 28,
      },
      { do: "classify", fallback: "same_day", because: "Repeat drip a week after the repair" },
      {
        do: "say",
        text: "I’m sorry, {name}, that’s not how it should go. I’m putting this in front of {owner} right now.",
      },
      {
        do: "escalate",
        trigger: "angry_caller",
        summary:
          "Lorraine’s sink is dripping again a week after the repair, and it was paid in full.",
      },
      {
        do: "caller",
        text: "i took a day off work for that visit. im not doing it again",
        afterSec: 33,
      },
      {
        do: "say",
        text: "Understood, you shouldn’t lose another day over it. Is there something under the drip for now?",
      },
      { do: "caller", text: "a salad bowl", afterSec: 24 },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "here. its that nut",
            record: "Drip at the compression nut",
            afterSec: 45,
            photo: "Drip forming on a compression nut under the sink",
          },
        },
      },
      {
        do: "callback",
        text: "Thanks, that helps. {owner} will call you within 20 minutes with your last job open, so you won’t have to explain it twice.",
        withinMin: 20,
      },
    ],
    jobNote:
      "Repeat drip at the compression nut, repaired last week. Find a time that costs no day off.",
  },

  {
    id: "out-of-area",
    shopId: "northline",
    kind: "out_of_area",
    title: "Outside the service area",
    setup: "Desmond’s sump pump is in Ajax, past where the vans go.",
    hook: {
      headline: "It’s {time}. A sump pump won’t stop running, out past where {shop} drives.",
      sub: "RingBack says so in a minute instead of leaving someone waiting. Add Ajax in Settings and the same call books.",
    },
    caller: {
      firstName: "Desmond",
      maskedNumber: "289-•••-••44",
      area: "Ajax",
      address: "15 Corvane St",
    },
    issueId: "sump_pump",
    missedAt: "19:15:38",
    ringSec: 27,
    textBackSec: 11,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "sump pump wont stop running, its been going since i got home",
        afterSec: 37,
      },
      {
        do: "classify",
        fallback: "same_day",
        because: "Pump running nonstop, the motor could burn out",
      },
      {
        do: "say",
        text: "That’s often a stuck float. Is there much water in the pit right now?",
      },
      { do: "caller", text: "barely any, its just sucking air", afterSec: 29 },
      {
        do: "intake",
        answers: {
          address: {
            reply: "15 corvane st, ajax",
            record: "15 Corvane St",
            afterSec: 14,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Ajax is past where we drive, {name}, and I’d rather say so now than keep you waiting. Unplug the pump so the motor doesn’t burn out, and a shop near you can swap the float.",
        callerReply: "didnt think to unplug it. thanks for being straight with me",
      },
      {
        do: "say",
        text: "Unplug it for now so the motor doesn’t burn out. Take a look at the pit every hour until we get there.",
      },
      { do: "caller", text: "ok its unplugged", afterSec: 26 },
      {
        do: "offer_slots",
        text: "I can have someone there at {slotA} or {slotB}, which works?",
        pick: 0,
        reply: "{timeA} pls",
        afterSec: 12,
      },
      { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
    ],
    jobNote: "Float stuck, pump unplugged by the homeowner. Pit was nearly empty.",
  },

  {
    id: "wants-a-person",
    shopId: "northline",
    kind: "wants_a_person",
    title: "Wants a real person",
    setup: "Gerald is planning a basement bathroom and has no patience for typing.",
    hook: {
      headline: "It’s {time}. Somebody with a {value} bathroom job wants to talk to a person.",
      sub: "RingBack doesn’t argue. It finds out what the job is and lines up a call from the owner.",
    },
    caller: {
      firstName: "Gerald",
      maskedNumber: "416-•••-••92",
      area: "The Beaches",
      address: "5 Underhay St",
    },
    issueId: "bathroom_rough_in",
    missedAt: "15:40:27",
    ringSec: 30,
    textBackSec: 9,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      { do: "caller", text: "is this a robot", afterSec: 19 },
      {
        do: "say",
        text: "Yes, I’m {shop}’s text assistant. I can have {owner} call you, so what’s the job about?",
      },
      {
        do: "caller",
        text: "want to put a bathroom in the basement. not typing all that out on my phone",
        afterSec: 47,
      },
      { do: "classify", fallback: "routine", because: "Planning a renovation, nothing broken" },
      {
        do: "escalate",
        trigger: "asks_for_person",
        summary: "Gerald wants to talk to a person about adding a basement bathroom.",
      },
      {
        do: "say",
        text: "You won’t have to, {owner} will go through it with you. Do you know if there’s already a drain roughed in?",
      },
      { do: "caller", text: "theres a capped pipe in the floor so maybe", afterSec: 33 },
      {
        do: "intake",
        answers: {
          address: {
            reply: "5 underhay st in the beaches",
            record: "5 Underhay St",
            afterSec: 20,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "The Beaches is outside the area we cover right now, so I won’t have {owner} call and waste your time. I’m sorry, {name}.",
        callerReply: "well at least you told me",
      },
      {
        do: "callback",
        text: "{owner} will call this number within 30 minutes. Everything you told me goes along with it, so you won’t start from scratch.",
        withinMin: 30,
      },
    ],
    jobNote: "Adding a basement bathroom. Capped pipe in the floor, may already be roughed in.",
  },

  {
    id: "went-quiet",
    shopId: "northline",
    kind: "went_quiet",
    title: "Starts texting, then goes quiet",
    setup: "Mai answers two questions about a dripping tap and then stops replying.",
    hook: {
      headline: "It’s {time}. A dripping tap texts back, answers two questions, then goes quiet.",
      sub: "RingBack checks in once and leaves it there. No pestering, and nothing on the board until it’s real.",
    },
    caller: {
      firstName: "Mai",
      maskedNumber: "647-•••-••07",
      area: "Roncesvalles",
      address: "308 Brindlecombe Rd",
    },
    issueId: "leaking_fixture",
    missedAt: "21:10:44",
    ringSec: 21,
    textBackSec: 8,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      { do: "caller", text: "kitchen tap drips all night, driving me nuts", afterSec: 55 },
      { do: "classify", fallback: "routine", because: "Steady drip, the tap still works" },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "this one",
            record: "Single-handle kitchen tap",
            afterSec: 41,
            ack: "Likely just the cartridge.",
            photo: "Single-handle kitchen tap with a drip forming",
          },
          address: {
            reply: "308 brindlecombe rd, roncesvalles",
            record: "308 Brindlecombe Rd",
            afterSec: 25,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Roncesvalles is outside the area we cover right now, so I can’t book it. Any plumber nearby can swap that cartridge in under an hour.",
        callerReply: "ok thanks",
      },
      {
        do: "say",
        text: "I can get someone out for that. Are mornings or afternoons better for you?",
      },
      {
        do: "say",
        text: "Still here if you want that drip gone, {name}. Text back any time and we’ll pick a slot.",
      },
      {
        do: "escalate",
        trigger: "no_reply",
        summary: "Mai answered two questions about a dripping kitchen tap, then went quiet.",
      },
      {
        do: "close",
        result: "no_reply",
        note: "Went quiet after two answers. One follow-up sent, no job created.",
      },
    ],
    jobNote: "Single-handle kitchen tap, steady drip. Likely the cartridge.",
  },
];
