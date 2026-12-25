import type { Scenario } from "@/lib/types";

export const REDCEDAR_SCENARIOS: readonly Scenario[] = [
  {
    id: "hallway-leak",
    shopId: "redcedar",
    kind: "emergency",
    title: "Rain through the hallway light",
    setup: "Sideways rain, and it’s finding its way out of a light fixture.",
    hook: {
      headline: "It’s {time}. Rain is coming through a ceiling and nobody picked up at {shop}.",
      sub: "That’s a {value} leak on its way to the next roofer on Google. Watch RingBack get it back.",
    },
    caller: {
      firstName: "Soraya",
      maskedNumber: "604-•••-••52",
      area: "Hastings-Sunrise",
      address: "2218 Saltgrass St",
    },
    issueId: "roof_leak",
    missedAt: "20:26:18",
    ringSec: 25,
    textBackSec: 8,
    expectedUrgency: "emergency",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "roof is leaking thru the hallway light!! its coming down sideways out there",
        afterSec: 19,
      },
      { do: "classify", fallback: "same_day", because: "Water at a light fixture" },
      {
        do: "say",
        text: "Okay, let’s make it safe first. Turn that light off at the breaker and don’t touch the fixture.",
      },
      { do: "caller", text: "breaker off, got a pot under it", afterSec: 47 },
      {
        do: "intake",
        answers: {
          storeys: { reply: "2", record: "Two storeys", afterSec: 9, ack: "Thanks." },
          address: {
            reply: "2218 saltgrass st near hastings",
            record: "2218 Saltgrass St",
            afterSec: 17,
            ack: "Good.",
          },
          ladder: {
            reply: "yes side gate is open",
            record: "Side gate is open",
            afterSec: 15,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Hastings-Sunrise is outside the area we cover right now, so please call another roofer straight away. Leave that breaker off until the ceiling is dry.",
        callerReply: "ok thanks, calling around",
      },
      {
        do: "offer_slots",
        text: "I can have a crew there to cover it at {slotA} or {slotB}, which works?",
        pick: 0,
        reply: "{timeA} yes please hurry",
        afterSec: 7,
      },
      { do: "book", text: "Booked. {tech} and the crew arrive at {slot}, job {job}." },
    ],
    jobNote:
      "Active leak at the hallway light, breaker is off. Side gate is open, bring the big tarp.",
  },

  {
    id: "shingles-on-lawn",
    shopId: "redcedar",
    kind: "same_day",
    title: "Shingles on the lawn",
    setup: "The wind took a strip off the south side overnight.",
    hook: {
      headline:
        "It’s {time}. Somebody’s shingles are on the lawn and the crew is up on another roof.",
      sub: "After a windy night every roofer’s phone is ringing. The {value} repair goes to the one who answers.",
    },
    caller: {
      firstName: "Graham",
      maskedNumber: "778-•••-••14",
      area: "Dunbar",
      address: "3907 Tidewrack Ave",
    },
    issueId: "missing_shingles",
    missedAt: "08:45:33",
    ringSec: 28,
    textBackSec: 9,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "woke up to a bunch of shingles on the lawn. can see bare wood up there",
        afterSec: 36,
      },
      { do: "classify", fallback: "same_day", because: "Bare decking showing after the wind" },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "best i can get from the driveway",
            record: "Bare strip near the ridge",
            afterSec: 55,
            ack: "That’s clear enough, thanks.",
            photo: "Bare strip of decking near the ridge, seen from a driveway",
          },
          address: {
            reply: "3907 tidewrack ave, dunbar",
            record: "3907 Tidewrack Ave",
            afterSec: 14,
            ack: "Got it.",
          },
          ladder: {
            reply: "yep from the driveway side",
            record: "From the driveway side",
            afterSec: 16,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Dunbar is outside the area we cover right now, so I can’t send the crew. Get someone to cover that bare wood before the next rain.",
        callerReply: "will do, thx for the quick reply",
      },
      {
        do: "offer_slots",
        text: "A crew can patch that at {slotA} or {slotB}, which is better?",
        pick: 0,
        reply: "{timeA}, before it rains again",
        afterSec: 13,
      },
      { do: "book", text: "Booked. {tech} will be there at {slot}, job {job}." },
    ],
    jobNote: "Strip gone near the ridge on the south side, bare decking. Bring charcoal laminates.",
  },

  {
    id: "new-roof-quote",
    shopId: "redcedar",
    kind: "quote_request",
    title: "Whole roof, original to the house",
    setup: "The neighbours just did theirs, and now Harpreet’s looks tired.",
    hook: {
      headline: "It’s {time}. A {value} roof just called {shop} and the crew was up a ladder.",
      sub: "One missed call like this can outweigh a month of repairs. RingBack gets the estimate moving.",
    },
    caller: {
      firstName: "Harpreet",
      maskedNumber: "604-•••-••88",
      area: "Burnaby",
      address: "6140 Larkbend Cres",
    },
    issueId: "roof_replacement",
    missedAt: "13:10:02",
    ringSec: 31,
    textBackSec: 7,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "looking to replace the whole roof, its original to the house. neighbours just did theirs and ours looks sad now",
        afterSec: 52,
      },
      { do: "classify", fallback: "routine", because: "Planned replacement, the roof is holding" },
      {
        do: "intake",
        answers: {
          storeys: {
            reply: "2 plus the garage",
            record: "Two storeys plus the garage",
            afterSec: 12,
            ack: "Thanks.",
          },
          age: {
            reply: "24 yrs",
            record: "24 years",
            afterSec: 10,
            ack: "That’s a full life for shingles.",
          },
          address: {
            reply: "6140 larkbend cres, burnaby",
            record: "6140 Larkbend Cres",
            afterSec: 16,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Burnaby is outside the area we cover right now, so I won’t price a roof we can’t do. Get two or three quotes, and ask each one if tear-off is included.",
        callerReply: "great tip, thank you",
      },
      {
        do: "quote",
        text: "Two storeys and a garage in new shingles runs {low} to {high}, tear-off and disposal included. {owner} will send our estimator to measure before anything is final.",
      },
    ],
    jobNote:
      "Original 24 year old roof, two storeys plus the garage. The neighbours just had theirs done.",
  },

  {
    id: "inspection-moved",
    shopId: "redcedar",
    kind: "reschedule",
    title: "Inspection has to move up",
    setup: "The house is being sold and the buyers want to close early.",
    hook: {
      headline:
        "It’s {time}. A house sale moved its date and the roof inspection has to move with it.",
      sub: "Leave it until morning and they’ll book whoever is free. RingBack finds the new time tonight.",
    },
    caller: {
      firstName: "Annika",
      maskedNumber: "604-•••-••33",
      area: "North Vancouver",
      address: "815 Fernspray Pl",
    },
    issueId: "roof_inspection",
    missedAt: "17:25:49",
    ringSec: 20,
    textBackSec: 6,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "hi its annika, you have our roof inspection booked but the buyers moved everything up. can you come sooner",
        afterSec: 45,
      },
      { do: "classify", fallback: "routine", because: "Existing visit, the sale date moved" },
      {
        do: "say",
        text: "Let’s find you something sooner, {name}. This is still for 815 Fernspray Pl?",
      },
      { do: "caller", text: "yes north van", afterSec: 13 },
      {
        do: "check_area",
        declineText:
          "North Vancouver has come off our map since you booked, so I can’t set a new time. Any certified inspector can turn a report around in a day or two.",
        callerReply: "oh no. ok thanks",
      },
      {
        do: "intake",
        answers: {
          ladder: {
            reply: "yes, deck side is best",
            record: "Best from the deck side",
            afterSec: 18,
            ack: "Noted.",
          },
        },
      },
      {
        do: "offer_slots",
        text: "The soonest I have is {slotA}, or there’s {slotB}, so which one works?",
        pick: 0,
        reply: "{timeA} is perfect",
        afterSec: 9,
      },
      { do: "book", text: "Moved. {tech} will see you at {slot}.", rescheduled: true },
    ],
    jobNote: "Pre-sale inspection, moved up for the buyers. Set the ladder on the deck side.",
  },

  {
    id: "moss-price",
    shopId: "redcedar",
    kind: "price_shopper",
    title: "Price on moss",
    setup: "Moss on a rental, and the kid next door owns a pressure washer.",
    hook: {
      headline:
        "It’s {time}. Somebody wants a price on moss, and there’s a cheaper option next door.",
      sub: "You won’t win them all. RingBack gives an honest range and leaves a reason to call back.",
    },
    caller: {
      firstName: "Derek",
      maskedNumber: "778-•••-••95",
      area: "Richmond",
      address: "7720 Heronmarsh Rd",
    },
    issueId: "moss_treatment",
    missedAt: "11:35:26",
    ringSec: 30,
    textBackSec: 11,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      { do: "caller", text: "whats it cost to get rid of moss on a roof", afterSec: 28 },
      { do: "classify", fallback: "routine", because: "Moss cleaning, no leak mentioned" },
      {
        do: "say",
        text: "Usually {low} to {high}. It depends how steep the roof is and how thick the moss has grown.",
      },
      { do: "caller", text: "kid next door said 150 with a pressure washer", afterSec: 33 },
      {
        do: "say",
        text: "That’s a good price, but a pressure washer strips the grit that keeps shingles watertight. We brush it off by hand and treat it so it stays gone.",
      },
      {
        do: "caller",
        text: "yeah maybe. its just a rental tho, gonna go with the cheap one",
        afterSec: 46,
      },
      {
        do: "say",
        text: "Fair enough. Ask for low pressure, aimed down the slope and never up under the shingles.",
      },
      { do: "caller", text: "good tip thx", afterSec: 17 },
      {
        do: "close",
        result: "lost",
        text: "Any time. If the moss comes back, so can we.",
        note: "Went with the kid next door and a pressure washer. Rental property in Richmond.",
      },
    ],
    jobNote: "Moss on a rental, lost on price. Worth a check-in when it grows back.",
  },

  {
    id: "fence-boards",
    shopId: "redcedar",
    kind: "wrong_number",
    title: "Wrong number, wants fence boards",
    setup: "Omid saw the word cedar and needs forty boards.",
    hook: {
      headline: "It’s {time}. Somebody saw the word cedar and called {shop} for fence boards.",
      sub: "The name does that sometimes. RingBack sets them straight and nobody has to call back.",
    },
    caller: {
      firstName: "Omid",
      maskedNumber: "604-•••-••09",
      area: "Marpole",
      address: "1408 Wharfside Ave",
    },
    issueId: null,
    missedAt: "18:45:37",
    ringSec: 26,
    textBackSec: 10,
    expectedUrgency: "none",
    steps: [
      { do: "greet" },
      { do: "caller", text: "hi do you have 1x6 cedar fence boards", afterSec: 25 },
      { do: "caller", text: "need about 40, can pick up", afterSec: 12 },
      {
        do: "say",
        text: "Fair guess from the name, but {shop} fixes roofs and doesn’t sell lumber. A lumber yard will have those by the lift.",
      },
      { do: "caller", text: "haha ok makes sense. sorry", afterSec: 30 },
      { do: "say", text: "No trouble. Want me to keep this number off our texts?" },
      { do: "caller", text: "yes pls", afterSec: 14 },
      {
        do: "close",
        result: "wrong_number",
        text: "Done. Good luck with the fence.",
        note: "Wanted cedar fence boards. Number kept off future texts, no job created.",
      },
    ],
    jobNote: "No job. Caller wanted a lumber yard.",
  },

  {
    id: "nails-in-driveway",
    shopId: "redcedar",
    kind: "angry_customer",
    title: "Nails in the driveway",
    setup: "The flashing got fixed. The driveway got left full of nails.",
    hook: {
      headline:
        "It’s {time}. The crew left nails behind, and a customer just found one with a tire.",
      sub: "It’s the worst call to leave until morning. RingBack takes it calmly and gets the owner on the phone.",
    },
    caller: {
      firstName: "Rosalind",
      maskedNumber: "604-•••-••47",
      area: "Kerrisdale",
      address: "2455 Thornquay Ave",
    },
    issueId: "flashing",
    missedAt: "19:05:52",
    ringSec: 33,
    textBackSec: 5,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "your crew left NAILS all over my driveway. i have a flat tire and work in the morning",
        afterSec: 22,
      },
      {
        do: "classify",
        fallback: "same_day",
        because: "Nails left behind after a flashing repair",
      },
      {
        do: "say",
        text: "That’s on us to sort out, {name}, and I’m sorry. I’m passing this straight to {owner}.",
      },
      {
        do: "escalate",
        trigger: "angry_caller",
        summary: "Rosalind has a flat tire from nails our crew left in the driveway.",
      },
      {
        do: "caller",
        text: "it was a flashing repair not a demolition",
        afterSec: 31,
      },
      {
        do: "say",
        text: "You’re right, it should have been swept. Is anyone else due to drive over it tonight?",
      },
      { do: "caller", text: "my husband gets in at 10", afterSec: 26 },
      {
        do: "say",
        text: "Have him park on the street until we’ve run a magnet over the driveway. Hang on to the nail if you still have it.",
      },
      { do: "caller", text: "its still in the tire", afterSec: 20 },
      {
        do: "callback",
        text: "{owner} will call you within 15 minutes about the tire and the cleanup. You won’t need to chase us.",
        withinMin: 15,
      },
    ],
    jobNote:
      "Nails left after the flashing repair, one flat tire. Magnet sweep the driveway first thing.",
  },

  {
    id: "squamish-gutter",
    shopId: "redcedar",
    kind: "out_of_area",
    title: "Outside the service area",
    setup: "A gutter is hanging off Callum’s house, an hour up the highway.",
    hook: {
      headline:
        "It’s {time}. A gutter is hanging off a house in Squamish, further than {shop} goes.",
      sub: "An honest no takes a minute, and people remember it. Add Squamish in Settings and the same call books.",
    },
    caller: {
      firstName: "Callum",
      maskedNumber: "236-•••-••21",
      area: "Squamish",
      address: "40 Ravenscarp Rd",
    },
    issueId: "gutters",
    missedAt: "09:50:41",
    ringSec: 23,
    textBackSec: 8,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "back gutter ripped off the house, hanging by 2 brackets over the deck",
        afterSec: 41,
      },
      { do: "classify", fallback: "same_day", because: "Gutter hanging over the deck" },
      {
        do: "intake",
        answers: {
          storeys: {
            reply: "2 at the back",
            record: "Two storeys at the back",
            afterSec: 13,
            ack: "Keep people off the deck for now.",
          },
          address: {
            reply: "40 ravenscarp rd, squamish",
            record: "40 Ravenscarp Rd",
            afterSec: 15,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Squamish is further up the highway than we go, so I’ll save you the wait. A local crew can have that down in an hour, and please stay clear of the deck until then.",
        callerReply: "no worries, thanks for the fast answer",
      },
      {
        do: "say",
        text: "Please don’t pull it down yourself. Those last two brackets can let go at once.",
      },
      { do: "caller", text: "ok staying clear", afterSec: 20 },
      {
        do: "offer_slots",
        text: "I can get a crew up to you at {slotA} or {slotB}, which works?",
        pick: 0,
        reply: "{timeA} would be great",
        afterSec: 14,
      },
      { do: "book", text: "Booked. {tech} will be there at {slot}, job {job}." },
    ],
    jobNote:
      "Back gutter hanging by two brackets over the deck. Two storeys, bring the long ladders.",
  },

  {
    id: "branch-through-roof",
    shopId: "redcedar",
    kind: "insurance",
    title: "Branch through the garage roof",
    setup: "The insurer wants it covered today and every receipt kept.",
    hook: {
      headline:
        "It’s {time}. A branch just went through a garage roof and the crew can’t hear the phone.",
      sub: "The insurer is paying {value} to whoever covers it first. RingBack books it and knows what the adjuster needs.",
    },
    caller: {
      firstName: "Kenji",
      maskedNumber: "604-•••-••70",
      area: "West Vancouver",
      address: "1180 Stormhaven Dr",
    },
    issueId: "emergency_tarp",
    missedAt: "12:20:15",
    ringSec: 29,
    textBackSec: 9,
    expectedUrgency: "emergency",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "big branch went thru the roof over the garage. insurance says get it tarped and keep the receipts",
        afterSec: 24,
      },
      { do: "classify", fallback: "same_day", because: "Open hole, claim already started" },
      {
        do: "say",
        text: "We can cover it and photograph everything before we touch it. That’s what the adjuster will ask for.",
      },
      {
        do: "intake",
        answers: {
          inside: {
            reply: "just the garage, house is dry",
            record: "Garage only, house is dry",
            afterSec: 19,
            ack: "Good.",
          },
          address: {
            reply: "1180 stormhaven dr west van",
            record: "1180 Stormhaven Dr",
            afterSec: 17,
            ack: "Got it.",
          },
          ladder: {
            reply: "yes, lots of room on the left",
            record: "Plenty of room on the left",
            afterSec: 16,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "West Vancouver is outside the area we cover right now, so please call another roofer. Take photos of everything before anyone covers it.",
        callerReply: "will do, thanks",
      },
      {
        do: "offer_slots",
        text: "A crew can be there at {slotA} or {slotB}, which works?",
        pick: 0,
        reply: "{timeA}, ill be out front",
        afterSec: 12,
      },
      { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
    ],
    jobNote: "Branch through the garage roof, claim is open. Photos first, then the tarp.",
  },

  {
    id: "strata-report",
    shopId: "redcedar",
    kind: "commercial",
    title: "Strata council needs a report",
    setup: "Parisa manages 24 units with a flat roof and a council meeting coming up.",
    hook: {
      headline:
        "It’s {time}. A property manager with 24 units just called {shop} and got no answer.",
      sub: "The {value} inspection is the small part. Whoever writes the report usually gets the roof.",
    },
    caller: {
      firstName: "Parisa",
      maskedNumber: "604-•••-••18",
      area: "Mount Pleasant",
      address: "355 Quarrylight St",
    },
    issueId: "roof_inspection",
    missedAt: "15:30:44",
    ringSec: 27,
    textBackSec: 8,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "Hi, I manage a 24 unit strata with a flat roof. Council wants a written report before the next meeting",
        afterSec: 50,
      },
      { do: "classify", fallback: "routine", because: "Strata council needs a written report" },
      {
        do: "intake",
        answers: {
          roof: {
            reply: "Flat, torch on I believe",
            record: "Flat, torch-on",
            afterSec: 17,
            ack: "Thanks.",
          },
          age: { reply: "Redone in 2009", record: "Redone in 2009", afterSec: 14, ack: "Got it." },
          address: {
            reply: "355 Quarrylight St, Mount Pleasant",
            record: "355 Quarrylight St",
            afterSec: 18,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Mount Pleasant is outside the area we cover right now, so I don’t want to hold up your council. Ask for a moisture scan along with the report.",
        callerReply: "Helpful, thank you",
      },
      { do: "say", text: "When does the council meet?" },
      { do: "caller", text: "3 weeks from now", afterSec: 22 },
      {
        do: "escalate",
        trigger: "asks_for_person",
        summary: "Parisa needs a call to set up a report for a 24 unit strata.",
      },
      {
        do: "callback",
        text: "That leaves enough time. Our estimator will call you within 60 minutes to set up the visit.",
        withinMin: 60,
      },
    ],
    jobNote:
      "24 unit strata, flat torch-on roof from 2009. Council needs a written report in three weeks.",
  },
];
