import type { Scenario } from "@/lib/types";

/** The emergency while furnaces run. */
const NO_HEAT: Scenario = {
  id: "no-heat",
  shopId: "summit",
  kind: "emergency",
  title: "No heat with a baby at home",
  setup: "The furnace quit after supper and the house is down to {14C} degrees.",
  hook: {
    headline: "It’s {time}. A house with a new baby just lost its heat and nobody picked up.",
    sub: "That’s a {value} emergency call on its way to the next HVAC company on Google. Watch RingBack keep it.",
  },
  caller: {
    firstName: "Shauna",
    maskedNumber: "403-•••-••36",
    area: "Bowness",
    address: "27 Prairiehawk Pl NW",
  },
  issueId: "no_heat",
  missedAt: "20:12:35",
  ringSec: 27,
  textBackSec: 7,
  expectedUrgency: "emergency",
  steps: [
    { do: "greet" },
    {
      do: "caller",
      text: "furnace quit an hour ago and its {14C} in here. we have a 3 month old",
      afterSec: 21,
    },
    { do: "classify", fallback: "same_day", because: "Furnace down with an infant in the house" },
    {
      do: "say",
      text: "We’ll get your heat back. Keep everyone in one room with the door shut, and please don’t use the oven to warm up.",
    },
    {
      do: "intake",
      answers: {
        thermostat: {
          reply: "says {14C}, its set to {21C}",
          record: "Reads {14C}, set to {21C}",
          afterSec: 16,
          ack: "Got it.",
        },
        breaker: {
          reply: "its on, checked that first",
          record: "On, not tripped",
          afterSec: 38,
          ack: "Good thinking.",
        },
        address: {
          reply: "27 prairiehawk pl nw, bowness",
          record: "27 Prairiehawk Pl NW",
          afterSec: 15,
        },
      },
    },
    {
      do: "check_area",
      declineText:
        "Bowness is outside the area we cover right now, so please call another shop straight away. If it drops much further, take the baby somewhere warm.",
      callerReply: "ok calling someone else now",
    },
    {
      do: "offer_slots",
      text: "I can have a tech at your door at {slotA} or {slotB}, which works?",
      pick: 0,
      reply: "{timeA}!! thank you",
      afterSec: 8,
    },
    { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
  ],
  jobNote:
    "Furnace quit after supper, breaker is on. Three month old in the house, go straight there.",
};

/** The emergency from May to September. */
const NO_COOLING: Scenario = {
  id: "no-cooling",
  shopId: "summit",
  kind: "emergency",
  title: "AC down in a heat wave",
  setup: "It’s {32C} degrees inside and there’s an 84 year old in the house.",
  hook: {
    headline: "It’s {time}. An 84 year old is sitting in a 32 degree house and nobody picked up.",
    sub: "That’s a {value} emergency call on its way to the next HVAC company on Google. Watch RingBack keep it.",
  },
  caller: {
    firstName: "Murray",
    maskedNumber: "587-•••-••74",
    area: "Bowness",
    address: "113 Grousewing Cres NW",
  },
  issueId: "no_cooling",
  missedAt: "20:12:35",
  ringSec: 27,
  textBackSec: 7,
  expectedUrgency: "emergency",
  steps: [
    { do: "greet" },
    {
      do: "caller",
      text: "ac quit this afternoon and its {32C} in here. my mom is 84 and lives with us",
      afterSec: 21,
    },
    { do: "classify", fallback: "same_day", because: "AC down with an 84 year old in the house" },
    {
      do: "say",
      text: "We’ll get you cooled down. Close the blinds, and keep your mom near a fan with plenty of water.",
    },
    {
      do: "intake",
      answers: {
        thermostat: {
          reply: "says {32C}, set to {22C}",
          record: "Reads {32C}, set to {22C}",
          afterSec: 16,
          ack: "Got it.",
        },
        breaker: {
          reply: "flipped it twice, nothing",
          record: "Reset twice, no change",
          afterSec: 44,
          ack: "Leave it off for now.",
        },
        address: {
          reply: "113 grousewing cres nw, bowness",
          record: "113 Grousewing Cres NW",
          afterSec: 15,
        },
      },
    },
    {
      do: "check_area",
      declineText:
        "Bowness is outside the area we cover right now, so please call another shop straight away. If it gets any hotter, take your mom somewhere with AC.",
      callerReply: "ok calling someone else now",
    },
    {
      do: "offer_slots",
      text: "I can have a tech at your door at {slotA} or {slotB}, which works?",
      pick: 0,
      reply: "{timeA}!! thank you",
      afterSec: 8,
    },
    { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
  ],
  jobNote:
    "Condenser won’t start, breaker reset twice. 84 year old in the house, go straight there.",
};

/** The stories below hold in any month. */
const YEAR_ROUND: readonly Scenario[] = [
  {
    id: "furnace-puddle",
    shopId: "summit",
    kind: "same_day",
    title: "Water around the furnace",
    setup: "A basement floor that needs mopping every hour, and every tech is on a call.",
    hook: {
      headline:
        "It’s {time}. Water is creeping across a basement floor and every tech is on a call.",
      sub: "It’s worth {value} to the first shop that answers. RingBack does, and nobody has to put down their tools.",
    },
    caller: {
      firstName: "Tuan",
      maskedNumber: "587-•••-••12",
      area: "Forest Lawn",
      address: "1630 Copperleaf Dr SE",
    },
    issueId: "unit_leak",
    missedAt: "09:40:19",
    ringSec: 25,
    textBackSec: 8,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "theres water all around our furnace. i mop it up and its back in an hour",
        afterSec: 34,
      },
      { do: "classify", fallback: "same_day", because: "Water coming back every hour" },
      {
        do: "say",
        text: "That’s usually a plugged condensate line. Switch the system off at the thermostat for now and keep the mop handy.",
      },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "heres the puddle",
            record: "Puddle at the base of the furnace",
            afterSec: 42,
            ack: "Yes, that looks like the drain.",
            photo: "Puddle spreading from the base of a furnace",
          },
          address: {
            reply: "1630 copperleaf dr se, forest lawn",
            record: "1630 Copperleaf Dr SE",
            afterSec: 15,
            ack: "Got it.",
          },
          access: {
            reply: "somebody is here til 4",
            record: "Home until 4:00 PM",
            afterSec: 18,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Forest Lawn is outside the area we cover right now, so I can’t send anyone. Leave the system off and any HVAC shop can clear that line.",
        callerReply: "ok will do, thanks",
      },
      {
        do: "offer_slots",
        text: "There’s room at {slotA} or {slotB}, which works better?",
        pick: 0,
        reply: "{timeA} is good",
        afterSec: 13,
      },
      { do: "book", text: "Booked. {tech} will be there at {slot}, job {job}." },
    ],
    jobNote: "Condensate line likely plugged, system is off. Bring the wet vac and a new trap.",
  },

  {
    id: "system-quote",
    shopId: "summit",
    kind: "quote_request",
    title: "New furnace and AC quote",
    setup: "Both units are as old as the house, and Colleen wants one price for the lot.",
    hook: {
      headline: "It’s {time}. A {value} system replacement just called {shop} and got no answer.",
      sub: "Nobody leaves three voicemails to get a price. The first shop that replies gets to measure the house.",
    },
    caller: {
      firstName: "Colleen",
      maskedNumber: "403-•••-••75",
      area: "Varsity",
      address: "88 Foxtail Bay NW",
    },
    issueId: "system_replacement",
    missedAt: "12:50:08",
    ringSec: 28,
    textBackSec: 10,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "furnace and ac are both original to the house, 22 yrs. what does it cost to replace the lot",
        afterSec: 48,
      },
      { do: "classify", fallback: "routine", because: "Both units still run, planning ahead" },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "this is the furnace sticker",
            record: "Furnace is 80,000 BTU",
            afterSec: 71,
            ack: "Perfect, that gives me the size.",
            photo: "Rating plate inside the furnace door, 80,000 BTU",
          },
          address: {
            reply: "88 foxtail bay nw in varsity",
            record: "88 Foxtail Bay NW",
            afterSec: 17,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Varsity is outside the area we cover right now, so I won’t price a job we can’t do. Ask whoever you call to measure the house before they quote.",
        callerReply: "good tip, thanks",
      },
      { do: "say", text: "Any rooms that never get comfortable?" },
      { do: "caller", text: "the bonus room over the garage. always has been", afterSec: 36 },
      {
        do: "quote",
        text: "Replacing both in a house that size runs {low} to {high}, permits included. {owner} will measure before the price is final, bonus room and all.",
      },
    ],
    jobNote:
      "Furnace and AC both 22 years old and running. Bonus room over the garage never keeps up.",
  },

  {
    id: "move-tune-up",
    shopId: "summit",
    kind: "reschedule",
    title: "Tune-up needs a new time",
    setup: "Both kids are sick and a tech is due at the door in Airdrie.",
    hook: {
      headline:
        "It’s {time}. A booked tune-up is about to fall through and the office isn’t open yet.",
      sub: "Caught now, the slot goes to somebody else. Missed, a tech drives to Airdrie for nothing.",
    },
    caller: {
      firstName: "Kelsey",
      maskedNumber: "825-•••-••49",
      area: "Airdrie",
      address: "36 Windrow Cres",
    },
    issueId: "tune_up",
    missedAt: "07:10:22",
    ringSec: 23,
    textBackSec: 6,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "morning, kelsey here. youre booked for our tune up today but both kids are throwing up. can we push it",
        afterSec: 29,
      },
      { do: "classify", fallback: "routine", because: "Existing visit, sick household" },
      {
        do: "say",
        text: "Of course, I hope they feel better soon. Are you still at 36 Windrow Cres?",
      },
      { do: "caller", text: "yes", afterSec: 11 },
      {
        do: "check_area",
        declineText:
          "Airdrie has come off our map since you booked, so I can’t set a new time by text. I’m sorry, {name}, especially today.",
        callerReply: "ok. thanks for telling me",
      },
      {
        do: "intake",
        answers: {
          filter: {
            reply: "umm never? not since we moved in",
            record: "Not since they moved in",
            afterSec: 27,
            ack: "No judgement, we’ll bring one.",
          },
        },
      },
      {
        do: "offer_slots",
        text: "I can move you to {slotA} or {slotB}, which is better?",
        pick: 1,
        reply: "{timeB} pls, gives us time to recover lol",
        afterSec: 16,
      },
      { do: "book", text: "Moved. {tech} will see you at {slot}.", rescheduled: true },
    ],
    jobNote:
      "Tune-up moved, kids were sick. Filter not changed since they moved in, bring a 16x25x1.",
  },

  {
    id: "thermostat-price",
    shopId: "summit",
    kind: "price_shopper",
    title: "Price to swap a thermostat",
    setup: "Abdi bought a smart thermostat and wants to know what the install costs.",
    hook: {
      headline: "It’s {time}. Somebody just wants a price on a thermostat and every tech is out.",
      sub: "It’s a small job and easy to brush off. RingBack gives a straight range and keeps {shop} first in line.",
    },
    caller: {
      firstName: "Abdi",
      maskedNumber: "587-•••-••90",
      area: "Evergreen",
      address: "552 Sagebrush Rise SW",
    },
    issueId: "thermostat",
    missedAt: "13:25:57",
    ringSec: 20,
    textBackSec: 12,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "how much to put in a smart thermostat, i already bought it",
        afterSec: 24,
      },
      { do: "classify", fallback: "routine", because: "Thermostat on hand, wants a price" },
      {
        do: "say",
        text: "With your own thermostat it’s {low} to {high}. The high end is when there’s no common wire behind the old one and we have to run it.",
      },
      { do: "caller", text: "how do i know if i have that", afterSec: 38 },
      {
        do: "say",
        text: "Pop the old one off its plate and look for a wire on the terminal marked C.",
      },
      {
        do: "intake",
        answers: {
          photo: {
            reply: "this?",
            record: "Common wire is there",
            afterSec: 95,
            photo: "Thermostat plate off the wall, five wires, one on C",
          },
        },
      },
      {
        do: "quote",
        text: "That’s the one, so you’re at the low end, about {low}. Text back when you’re ready and I’ll book you in.",
      },
    ],
    jobNote: "Supplying their own smart thermostat. Common wire is there, quoted the low end.",
  },

  {
    id: "climbing-gym",
    shopId: "summit",
    kind: "wrong_number",
    title: "Wrong number, wants a climbing gym",
    setup: "Brett wants to rent harnesses. There is no job here and nobody needs to call back.",
    hook: {
      headline: "It’s {time}. Somebody thinks {shop} rents climbing harnesses.",
      sub: "RingBack clears it up in a minute, and the on-call tech’s phone never rings.",
    },
    caller: {
      firstName: "Brett",
      maskedNumber: "403-•••-••23",
      area: "Kensington",
      address: "310 Bluestem Rd NW",
    },
    issueId: null,
    missedAt: "19:20:14",
    ringSec: 19,
    textBackSec: 9,
    expectedUrgency: "none",
    steps: [
      { do: "greet" },
      { do: "caller", text: "hey do you rent harnesses", afterSec: 18 },
      { do: "caller", text: "2 adults 1 kid", afterSec: 9 },
      {
        do: "say",
        text: "This is {shop}, so we could heat a climbing gym but we don’t run one. I think you’re one summit over.",
      },
      { do: "caller", text: "lol my bad, googled it too fast", afterSec: 22 },
      { do: "say", text: "Easy mix-up. Want me to keep your number off our texts?" },
      { do: "caller", text: "sure thx", afterSec: 10 },
      {
        do: "close",
        result: "wrong_number",
        text: "Done. Have a good climb.",
        note: "Looking for a climbing gym. Number kept off future texts, no job created.",
      },
    ],
    jobNote: "No job. Caller wanted a climbing gym.",
  },

  {
    id: "blower-again",
    shopId: "summit",
    kind: "angry_customer",
    title: "Third call about the same noise",
    setup: "A new blower motor is screaming again and the whole house can hear it.",
    hook: {
      headline: "It’s {time}. A customer is calling about the same noise for the third time.",
      sub: "This one can’t sit until morning. RingBack keeps it civil and gets the owner on the phone.",
    },
    caller: {
      firstName: "Darryl",
      maskedNumber: "403-•••-••58",
      area: "McKenzie Towne",
      address: "19 Harvestmoon Way SE",
    },
    issueId: "blower_motor",
    missedAt: "17:55:40",
    ringSec: 34,
    textBackSec: 7,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "third time calling about this blower. you replaced the motor and its screaming AGAIN",
        afterSec: 27,
      },
      { do: "classify", fallback: "same_day", because: "Same blower, third call" },
      {
        do: "say",
        text: "Three calls about one motor is too many, {name}, and I’m sorry. This is going to {owner} now.",
      },
      {
        do: "escalate",
        trigger: "angry_caller",
        summary:
          "Darryl’s blower is screaming again after the motor was replaced. It’s the third call about it.",
      },
      {
        do: "caller",
        text: "better be the owner and not another kid with a flashlight",
        afterSec: 35,
      },
      {
        do: "say",
        text: "It will be {owner}. Can you switch the fan off at the thermostat so it doesn’t chew up the new motor?",
      },
      { do: "caller", text: "done. quiet at least", afterSec: 44 },
      {
        do: "intake",
        answers: {
          access: {
            reply: "im here all night, not going anywhere",
            record: "Home all evening",
            afterSec: 21,
          },
        },
      },
      {
        do: "callback",
        text: "{owner} will call you within 30 minutes with both work orders open. Please leave the fan off until then.",
        withinMin: 30,
      },
    ],
    jobNote: "New blower motor screaming, third call. Fan is off, pull both earlier work orders.",
  },

  {
    id: "okotoks",
    shopId: "summit",
    kind: "out_of_area",
    title: "Outside the service area",
    setup: "Jolene’s system keeps cutting out, and Okotoks is a town too far.",
    hook: {
      headline:
        "It’s {time}. A system in Okotoks keeps cutting out, further south than {shop} drives.",
      sub: "A clear no in a minute beats a callback that never comes. Add Okotoks in Settings and the same call books.",
    },
    caller: {
      firstName: "Jolene",
      maskedNumber: "403-•••-••66",
      area: "Okotoks",
      address: "7 Gravelbar Close",
    },
    issueId: "short_cycling",
    missedAt: "08:20:31",
    ringSec: 26,
    textBackSec: 8,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "system keeps kicking on and off every couple minutes. been at it since last night",
        afterSec: 32,
      },
      { do: "classify", fallback: "same_day", because: "Short cycling since last night" },
      {
        do: "intake",
        answers: {
          filter: {
            reply: "uhh last year?",
            record: "About a year ago",
            afterSec: 19,
            ack: "That could be the whole problem.",
          },
          address: {
            reply: "7 gravelbar close in okotoks",
            record: "7 Gravelbar Close",
            afterSec: 14,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Okotoks is further than we drive, so I won’t promise a visit we can’t make. Try a fresh filter first, a plugged one will do exactly this.",
        callerReply: "oh nice ill try that. thanks",
      },
      {
        do: "say",
        text: "Put a fresh filter in if you have one. If it keeps cutting out, leave it off until we’re there.",
      },
      { do: "caller", text: "no spare here, ill shut it off", afterSec: 28 },
      {
        do: "offer_slots",
        text: "I can get a tech out at {slotA} or {slotB}, which works?",
        pick: 0,
        reply: "{timeA} works",
        afterSec: 14,
      },
      { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
    ],
    jobNote: "Short cycling since last night. Filter is about a year old, start there.",
  },

  {
    id: "tenant-leak",
    shopId: "summit",
    kind: "tenant",
    title: "Tenant needs the landlord’s OK",
    setup:
      "Water is coming off the furnace in a rented suite, and the tenant can’t approve a bill.",
    hook: {
      headline: "It’s {time}. A tenant has water coming off the furnace and no say over the bill.",
      sub: "Easy to book, hard to get paid. RingBack gets the details and lines up the landlord first.",
    },
    caller: {
      firstName: "Marisol",
      maskedNumber: "587-•••-••28",
      area: "Inglewood",
      address: "1215 Millrace Ave SE",
    },
    issueId: "unit_leak",
    missedAt: "16:45:12",
    ringSec: 24,
    textBackSec: 8,
    expectedUrgency: "same_day",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "hi i rent the basement and water is dripping off the furnace onto my stuff. landlord said call you",
        afterSec: 30,
      },
      { do: "classify", fallback: "same_day", because: "Water landing on a tenant’s belongings" },
      {
        do: "say",
        text: "Let’s keep it off your things first. Switch the system off at the thermostat and slide a bin under it.",
      },
      { do: "caller", text: "ok did that, its slowing down", afterSec: 41 },
      {
        do: "intake",
        answers: {
          address: {
            reply: "1215 millrace ave se in inglewood, side door",
            record: "1215 Millrace Ave SE",
            afterSec: 18,
          },
        },
      },
      {
        do: "check_area",
        declineText:
          "Inglewood is outside the area we cover right now, so your landlord will need another shop. Leave the system off until someone clears the drain.",
        callerReply: "ok ill tell them",
      },
      {
        do: "say",
        text: "Your landlord has to approve the cost before we send a tech. What’s the best way to reach them?",
      },
      {
        do: "caller",
        text: "ill text them your number, they usually answer fast",
        afterSec: 39,
      },
      {
        do: "escalate",
        trigger: "asks_for_person",
        summary: "Marisol’s landlord has to approve the cost before anyone is sent.",
      },
      {
        do: "callback",
        text: "Good plan. {owner} will call within 45 minutes to get the OK and set a time.",
        withinMin: 45,
      },
    ],
    jobNote: "Basement suite, side door. Landlord has to approve the cost before a tech rolls.",
  },

  {
    id: "tune-up-quiet",
    shopId: "summit",
    kind: "went_quiet",
    title: "Asks about a tune-up, then goes quiet",
    setup: "Wade is thinking about it. Then supper is ready and the replies stop.",
    hook: {
      headline: "It’s {time}. Somebody asks about a tune-up, then the replies stop.",
      sub: "RingBack checks in once. {shop} gets a heads-up, so a real person can decide whether to call.",
    },
    caller: {
      firstName: "Wade",
      maskedNumber: "403-•••-••81",
      area: "Chestermere",
      address: "4 Marlinspike Cove",
    },
    issueId: "tune_up",
    missedAt: "18:25:09",
    ringSec: 22,
    textBackSec: 9,
    expectedUrgency: "routine",
    steps: [
      { do: "greet" },
      {
        do: "caller",
        text: "whats a tune up include. ours hasnt been looked at in years",
        afterSec: 62,
      },
      { do: "classify", fallback: "routine", because: "Overdue for service, nothing broken" },
      {
        do: "say",
        text: "A tech cleans it, tests the safeties and checks how hard it’s working. It takes about an hour.",
      },
      { do: "caller", text: "ok sounds good", afterSec: 33 },
      {
        do: "intake",
        answers: {
          age: {
            reply: "15ish",
            record: "About 15 years",
            afterSec: 14,
            ack: "Worth doing at that age.",
          },
        },
      },
      { do: "say", text: "Do mornings or afternoons suit you better?" },
      {
        do: "say",
        text: "No rush. Text back any time and I’ll find you a slot.",
      },
      {
        do: "escalate",
        trigger: "no_reply",
        summary: "Wade asked about a tune-up on a 15 year old system, then went quiet.",
      },
      {
        do: "close",
        result: "no_reply",
        note: "Interested in a tune-up, then went quiet. One follow-up sent, no job created.",
      },
    ],
    jobNote: "Tune-up on a 15 year old system, not serviced in years.",
  },
];

export function summitScenarios(cooling: boolean): readonly Scenario[] {
  return [cooling ? NO_COOLING : NO_HEAT, ...YEAR_ROUND];
}
