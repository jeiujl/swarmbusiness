import type {
  ClockTime,
  DayHours,
  DemoShopId,
  IntakeQuestion,
  Shop,
  ShopSettings,
  WeekHours,
} from "@/lib/types";
import { guestAreas } from "@/lib/guest";
import { calendarFor } from "@/lib/holidays";
import { issuesForTrade } from "./issues";
import { spokenIn } from "./local";
import { demoShopFor } from "./shops";

const open = (from: ClockTime, to: ClockTime): DayHours => ({ open: true, from, to });

/** Closed days still carry sensible times, so switching one on in Settings starts somewhere real. */
const closed = (from: ClockTime, to: ClockTime): DayHours => ({ open: false, from, to });

function week(weekday: DayHours, saturday: DayHours): WeekHours {
  const sunday = closed("10:00", "14:00");
  return [sunday, weekday, weekday, weekday, weekday, weekday, saturday];
}

/**
 * Question ids are shared with the scenarios, which look their answers up by id. "address" is the
 * one question a shop cannot switch off: without it nobody can be sent anywhere.
 */
const ask = (id: string, label: string, text: string): IntakeQuestion => ({
  id,
  label,
  text,
  enabled: true,
  custom: false,
  demoReply: "",
});

type FactorySettings = Omit<ShopSettings, "holidays" | "jobValues">;

const FACTORY: Readonly<Record<DemoShopId, FactorySettings>> = {
  northline: {
    hours: week(open("08:00", "18:00"), closed("09:00", "14:00")),
    greetings: {
      afterHours:
        "{shop} here, sorry we missed your call. The office opens at {opens}, but a plumber is on call around the clock, so what’s going on?",
      onJob:
        "{shop} here, sorry we missed your call. {owner} and the crew are out on a job right now, so what’s going on?",
    },
    intakeQuestions: [
      ask(
        "shutoff",
        "Main shutoff",
        "Find the main water shutoff, usually on the basement front wall, and turn it clockwise. Did the water stop?",
      ),
      ask("drains", "Drains affected", "Is it just the one drain, or are others backing up too?"),
      ask("tank", "Water heater", "Is the tank gas or electric?"),
      ask("fixture", "New fixture", "Do you already have the new fixture, or should we bring one?"),
      ask("photo", "Photo", "Can you text me a photo of it?"),
      ask("address", "Address", "What’s the address?"),
      ask("access", "Access", "Will someone be home to let the plumber in?"),
    ],
    emergencyKeywords: [
      "burst",
      "flood",
      "gushing",
      "spraying",
      "pouring",
      "sewage",
      "overflowing",
      "no water",
      "frozen pipe",
      "through the ceiling",
      "water main",
      "smell gas",
    ],
    escalation: {
      ownerName: "Dave",
      ownerNumber: "416-•••-••05",
      rules: {
        emergency: true,
        angry_caller: true,
        asks_for_person: true,
        high_value: true,
        no_reply: false,
      },
      highValueThreshold: 1500,
      noReplyMinutes: 10,
    },
    serviceAreas: [
      "East York",
      "Leslieville",
      "Riverdale",
      "The Beaches",
      "Danforth",
      "Leaside",
      "Scarborough",
      "Don Mills",
      "North York",
      "High Park",
      "Roncesvalles",
      "Mimico",
      "Etobicoke",
    ],
  },

  summit: {
    hours: week(open("07:30", "17:30"), open("09:00", "14:00")),
    greetings: {
      // Names both heat and AC so the same text is right in January and in July.
      afterHours:
        "{shop} here, sorry we missed you. We’re closed until {opens}, but if your heat or AC is down we can send someone sooner, so what’s it doing?",
      onJob:
        "{shop} here, sorry we missed your call. {owner} and the techs are all out on service calls, so what’s your system doing?",
    },
    intakeQuestions: [
      ask("thermostat", "Thermostat", "What’s the thermostat showing right now?"),
      ask("breaker", "Breaker", "Can you check that the breaker for the system hasn’t tripped?"),
      ask("filter", "Filter", "When was the filter last changed?"),
      ask("age", "System age", "About how old is the system?"),
      ask("photo", "Photo", "Can you text me a photo of it?"),
      ask("address", "Address", "What’s the address?"),
      ask("access", "Access", "Will someone be home to let the tech in?"),
    ],
    emergencyKeywords: [
      "no heat",
      "no cooling",
      "no AC",
      "furnace quit",
      "AC quit",
      "freezing",
      "pipes froze",
      "smell gas",
      "gas smell",
      "burning smell",
      "smoke",
      "sparks",
      "carbon monoxide",
      "CO alarm",
    ],
    escalation: {
      ownerName: "Gord",
      ownerNumber: "403-•••-••18",
      rules: {
        emergency: true,
        angry_caller: true,
        asks_for_person: true,
        high_value: true,
        no_reply: true,
      },
      highValueThreshold: 2000,
      noReplyMinutes: 15,
    },
    serviceAreas: [
      "Bowness",
      "Varsity",
      "Tuscany",
      "Kensington",
      "Bridgeland",
      "Inglewood",
      "Marda Loop",
      "Signal Hill",
      "Forest Lawn",
      "Evergreen",
      "McKenzie Towne",
      "Airdrie",
      "Chestermere",
    ],
  },

  redcedar: {
    hours: week(open("07:00", "17:00"), closed("09:00", "13:00")),
    greetings: {
      afterHours:
        "{shop} here, sorry we missed you. The office opens at {opens}, but if water’s getting in we can have a crew there sooner, so what’s happening?",
      onJob:
        "{shop} here, sorry we missed your call. {owner} and the crew are up on a roof right now, so what’s going on with yours?",
    },
    intakeQuestions: [
      ask("inside", "Water inside", "Where is the water showing up inside?"),
      ask("roof", "Roof type", "Is it shingles, cedar, metal or a flat roof?"),
      ask("storeys", "Storeys", "How many storeys is the house?"),
      ask("age", "Roof age", "About how old is the roof?"),
      ask("photo", "Photo", "Can you text me a photo from the ground? Please stay off the roof."),
      ask("address", "Address", "What’s the address?"),
      ask("ladder", "Ladder access", "Can the crew get a ladder around the side?"),
    ],
    emergencyKeywords: [
      "leak",
      "dripping",
      "pouring in",
      "water coming in",
      "through the ceiling",
      "bucket",
      "tarp",
      "tree came down",
      "hole in the roof",
      "caved in",
      "collapsed",
    ],
    escalation: {
      ownerName: "Kirsten",
      ownerNumber: "604-•••-••61",
      rules: {
        emergency: true,
        angry_caller: true,
        asks_for_person: true,
        high_value: true,
        no_reply: false,
      },
      highValueThreshold: 5000,
      noReplyMinutes: 20,
    },
    serviceAreas: [
      "Kitsilano",
      "Dunbar",
      "Kerrisdale",
      "Marpole",
      "Mount Pleasant",
      "Hastings-Sunrise",
      "Killarney",
      "Burnaby",
      "New Westminster",
      "North Vancouver",
      "West Vancouver",
      "Richmond",
    ],
  },
};

const isDemoShop = (id: string): id is DemoShopId => Object.hasOwn(FACTORY, id);

/** Where a demo shop drives to, as it comes. */
export function factoryAreas(shopId: DemoShopId): readonly string[] {
  return FACTORY[shopId].serviceAreas;
}

/**
 * Factory settings for a shop. Every call returns its own copy, so nobody can edit the factory. A shop
 * this file does not know starts from the demo shop in the same trade.
 */
export function defaultSettings(shop: Shop): ShopSettings {
  const { guest } = shop;
  const factory = structuredClone(FACTORY[isDemoShop(shop.id) ? shop.id : demoShopFor(shop.trade)]);
  if (guest) {
    factory.serviceAreas = guestAreas(guest);
    factory.escalation.ownerName = guest.ownerName || factory.escalation.ownerName;
    factory.escalation.ownerNumber = `${guest.areaCode}${factory.escalation.ownerNumber.slice(3)}`;
    const spoken = spokenIn(guest.region);
    factory.intakeQuestions = factory.intakeQuestions.map((question) => ({
      ...question,
      label: spoken(question.label),
      text: spoken(question.text),
    }));
  }
  return {
    ...factory,
    holidays: calendarFor(shop.region),
    jobValues: Object.fromEntries(
      issuesForTrade(shop.trade).map((issue) => [issue.id, issue.defaultValue]),
    ),
  };
}
