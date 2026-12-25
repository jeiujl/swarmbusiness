/**
 * Who calls and what they write when nobody types anything. In each list the first one
 * is the strongest booking, then somebody a person has to call, then somebody to turn
 * down. After that it is more everyday work.
 *
 * None of them names a town, so they still read right after the demo business has been
 * given the prospect's name and city.
 */

import { months } from "@/lib/data/author";
import type { VerticalId } from "@/lib/types";
import type { SimKind } from "./types";
import type { Language } from "./understand/language";

export interface Scenario {
  /** {name} is replaced by whoever this turns out to be. */
  text: string;
  /** Only in these months. Left out: all year. */
  months?: readonly number[];
}

const HEATING = months(11, 3);
const COOLING = months(4, 10);

export const SCENARIOS: Record<VerticalId, Record<SimKind, readonly Scenario[]>> = {
  roofing: {
    missed_call: [
      {
        text: "Water is dripping through our dining room ceiling since the storm last night. The spot keeps getting bigger. Can somebody come take a look?",
      },
      {
        text: "this is {name}. we just turned the heat up and now the whole hallway smells like gas",
        months: HEATING,
      },
      {
        text: "This is {name}. The AC is out and my mother is 84 and on oxygen. It's 88 in here.",
        months: COOLING,
      },
      {
        text: "do yall sell just the igniter for a goodman furnace? i can put it in myself",
        months: HEATING,
      },
      { text: "do yall sell just the capacitor? 45/5. i can put it in myself", months: COOLING },
      {
        text: "heater runs but it just blows cold air, its 61 in here. can somebody come today",
        months: HEATING,
      },
      {
        text: "ac quit cooling around lunch. fan still runs but the air is warm, its 83 in here",
        months: COOLING,
      },
      { text: "Hola, hay una gotera en el cuarto de mi hija desde la lluvia de anoche. ¿Pueden venir?" },
      { text: "got hail last night, cars are dinged up. roof is from 2011. do yall do free inspections" },
    ],
    web_lead: [
      {
        text: "Our roof is 22 years old and we pick up shingles in the yard whenever it's windy. We'd like a price on replacing it.",
      },
      {
        text: "You put our roof on two years ago and now there's a wet spot by the chimney. I'd like to hear from the owner, please.",
      },
      { text: "Looking for a price on the flat roof over our restaurant. About 6,000 sq ft." },
      {
        text: "Our heat pump is 18 years old and the repair guy says the compressor is going. We'd like a quote on a new system.",
      },
      { text: "Looking for new gutters on the back of the house, around 90 ft. The old ones pulled loose." },
      {
        text: "We just moved in and nobody has serviced the furnace in years. Can someone check it out? Mornings work best.",
        months: months(9, 2),
      },
      {
        text: "We just moved in and nobody has serviced the AC in years. Can someone check it out? Mornings work best.",
        months: months(3, 8),
      },
    ],
  },

  medspa: {
    missed_call: [
      {
        text: "Hi, I just tried to call. I'd like Botox for my forehead and crow's feet. I've had it once, at another place. Is anything open this week?",
      },
      {
        text: "This is {name}. I had filler in my cheeks on Tuesday and there's a blotchy purple patch today that hurts more and more",
      },
      { text: "do you guys do tattoo removal? its a small one on my wrist" },
      { text: "how much is a lip flip and could i come in tmrw after 2" },
      { text: "Hola, ¿cuánto cuesta el bótox para la frente? Sería mi primera vez." },
      { text: "hi, i need a facial before my sisters party this saturday. nothing that leaves me red" },
    ],
    web_lead: [
      {
        text: "I'm thinking about lip filler. It would be my first time and I want it to look natural. We're taking engagement photos in two months.",
      },
      {
        text: "I want to start Morpheus8 but I was on Accutane until last month. Is that a problem?",
      },
      { text: "Do you do tummy tucks or lipo? I had twins last year." },
      {
        text: "I've never done this. The frown lines between my eyebrows make me look angry in meetings. How long is the visit?",
      },
      { text: "Is there a package price for laser hair removal? Underarms and bikini line. I'm off on Thursdays." },
    ],
  },

  "injury-law": {
    missed_call: [
      {
        text: "A pickup hit me from behind on my way to work this morning. My neck and shoulder hurt and the car got towed. Do I even need a lawyer?",
      },
      {
        text: "this is {name}. the insurance adjuster wants to record me on the phone about my wreck. do i have to do that",
      },
      { text: "do you guys do evictions? my landlord gave me a notice" },
      { text: "hola, me chocaron ayer en la mañana y me duele mucho el cuello. ¿la consulta cuesta algo?" },
      {
        text: "tripped on a broken curb outside the pharmacy last week and my wrist is still swollen. can you help with something like that",
      },
      {
        text: "This is {name}. I signed with a law firm in the spring and can't get anybody there to answer me. Can I change lawyers?",
      },
    ],
    web_lead: [
      {
        text: "Another driver turned left right in front of me and got the ticket. I have a broken collarbone and I've missed two weeks of work.",
      },
      {
        text: "I was hurt in a crash four years ago and never talked to a lawyer. Can I still file something?",
      },
      {
        text: "Someone backed into my car at the grocery store and drove away. Nobody got hurt. How do I get them to pay for the door?",
      },
      {
        text: "I fell on a loose stair at a hotel last month. There's no railing on that side. My ankle is broken and I'm in a boot for six weeks. I have photos of the stair.",
      },
      { text: "The neighbor's dog got out and bit me on the leg. I went to urgent care and got 9 stitches." },
    ],
  },

  "auto-body": {
    missed_call: [
      {
        text: "Got rear ended this morning. The hatch won't close and a taillight is broken. 2020 Outback. The other driver's insurance is paying. How soon can you look at it?",
      },
      {
        text: "This is {name}. My Highlander was supposed to be done last Friday and I can't get anybody on the phone. What's going on with it?",
      },
      { text: "can you repaint a 2009 mustang? its faded all over and i want to go from red to black" },
      { text: "shopping cart got my door, one ding the size of a quarter. paint looks fine. 2021 cx5 gray" },
      {
        text: "deer ran into the side of my truck last night. mirror is gone and the door wont open. 2020 f150, already called my insurance",
        months: months(9, 1),
      },
      {
        text: "Hola, me chocaron en un estacionamiento. Es un Honda CR-V 2018 y la puerta del lado del chofer está hundida. ¿Cuándo lo puedo llevar?",
      },
    ],
    web_lead: [
      {
        text: "Someone sideswiped my 2022 Camry while it was parked. The driver's door and the mirror are damaged, and I already have a claim number. Do I have to use the shop my insurance picked?",
      },
      {
        text: "We run nine delivery vans and something gets scraped every month. Who can I talk to about regular work and one bill?",
      },
      { text: "My transmission is slipping and the car shakes when I brake. 2014 Malibu. Do you work on that?" },
      {
        text: "There's a long key scratch down the driver's side, front fender to the back door. 2022 Tacoma, silver. Paying myself.",
      },
      {
        text: "I clipped the frame of the garage door and the front bumper is hanging on one side. 2017 Escape. What does something like this cost?",
      },
    ],
  },

  cleaning: {
    missed_call: [
      {
        text: "Hi, I just called. We're a pediatric clinic with 8 exam rooms and we need cleaning Monday through Friday after 6. The company we have now stopped showing up.",
      },
      {
        text: "This is {name}. Your crew set off our alarm last night and the police came out. Somebody needs to call me about this right away.",
      },
      { text: "do you clean houses? its a townhouse, just need somebody twice a month" },
      {
        text: "looking for a porter weekdays 9 to 1 to keep the lobby and restrooms up. ours left on friday so asap please",
      },
      { text: "Buenas, necesitamos limpieza para una oficina de 3,000 pies, tres noches por semana." },
      {
        text: "the carpet in our waiting room is pretty bad, maybe 1200 sq ft. can someone come look at it this week",
      },
    ],
    web_lead: [
      {
        text: "We have a 7,500 sq ft engineering office with 4 restrooms and want it cleaned 3 nights a week. The crew we have now keeps skipping the kitchen. When could somebody come see it?",
      },
      {
        text: "We're taking proposals for nightly cleaning at six library branches. They are due on the 20th. Can you confirm that you'll bid?",
      },
      { text: "Exterior glass on a 14-story building. It needs rope access. Twice a year." },
      {
        text: "The VCT in our front hall has gone dull and scuffed. It's about 3,000 sq ft in a small private school. Can you strip and wax it while the kids are out?",
      },
      {
        text: "We run a print shop with about 2,000 sq ft of office up front, two restrooms and a break room. Twice a week would be enough.",
      },
    ],
  },
};

/** Short ones to click: something to book, something for a person, something to turn down, and Spanish. */
export const EXAMPLES: Record<VerticalId, readonly string[]> = {
  roofing: [
    "roof is leaking over the garage, how soon can someone come",
    "i smell gas by the furnace",
    "need a bid on a flat roof for my store",
    "se metió agua por el techo anoche",
  ],
  medspa: [
    "how much is botox for forehead lines",
    "had lip filler yesterday and its turning white",
    "do you remove tattoos",
    "hola, quiero una cita para rellenarme los labios",
  ],
  "injury-law": [
    "rear ended last night, my neck hurts",
    "their insurance made me an offer, should i sign",
    "i need a divorce lawyer",
    "me chocaron ayer y me duele la espalda",
  ],
  "auto-body": [
    "scraped a pole, 2018 civic, how much",
    "airbags went off and my husband is at the hospital",
    "can you fix my brakes",
    "me pegaron atrás y la cajuela no cierra",
  ],
  cleaning: [
    "6,000 sq ft office, 3 nights a week, can we get a price",
    "your crew left our back door unlocked last night",
    "how much to clean my house",
    "necesito limpieza para una oficina",
  ],
};

/** Invented people. First and last names are also mixed once every pair has been used. */
export const NAMES: Record<VerticalId, Record<Language, readonly string[]>> = {
  roofing: {
    en: [
      "Tammy Hargrove",
      "Russell Beckham",
      "Monica Delacroix",
      "Curtis Amadi",
      "Leah Sandifer",
      "Wade Pettigrew",
      "Renita Coles",
      "Doug Fairley",
    ],
    es: ["Elvira Montoya", "Raúl Cisneros", "Lupita Arredondo", "Ernesto Salas"],
  },
  medspa: {
    en: [
      "Whitney Calder",
      "Jenna Ostroff",
      "Alyssa Moreau",
      "Robin Stavros",
      "Claire Dunning",
      "Monique Ferrell",
      "Tessa Lindahl",
      "Paula Renner",
    ],
    es: ["Daniela Ochoa", "Mariana Robles", "Lucía Barrera", "Carmen Valdivia"],
  },
  "injury-law": {
    en: [
      "Keisha Rowland",
      "Denny Hollister",
      "Marlene Voss",
      "Patrick Nunley",
      "Jerome Bascom",
      "Naomi Garrity",
      "Craig Lindell",
      "Wanda Truitt",
    ],
    es: ["Rosa Benítez", "Julio Carrasco", "Mercedes Ayala", "Fermín Duarte"],
  },
  "auto-body": {
    en: [
      "Heather Stromberg",
      "Derek Mullins",
      "Amara Nwosu",
      "Todd Vernier",
      "Kristy Baughman",
      "Reuben Tibbs",
      "Harsha Pillai",
      "Lena Hoffmeister",
    ],
    es: ["Adriana Quiroz", "Óscar Villegas", "Beatriz Luna", "Martín Escobedo"],
  },
  cleaning: {
    en: [
      "Angela Whitlock",
      "Marcus Dellinger",
      "Sheri Poteat",
      "Kunal Bhatt",
      "Valerie Eudy",
      "Reid Carswell",
      "Tonya McIlwain",
      "Preston Lowder",
    ],
    es: ["Norma Galindo", "Iván Mercado", "Patricia Rentería", "Saúl Bautista"],
  },
};

/** Cross streets that could be in any town, for the trades that go to the customer. */
export const STREETS: Record<Language, readonly string[]> = {
  en: [
    "Near Maple and 5th",
    "Off Mill Rd by the school",
    "Near Oak and Church St",
    "Near Walnut and 9th",
    "Corner of Cedar and 3rd",
  ],
  es: ["Cerca de Maple y la 5", "Por Mill Rd, junto a la escuela", "Esquina de Cedar y la 3"],
};

/** The scenario for the nth run of this kind this month, starting over after the last one. */
export function scenarioFor(id: VerticalId, kind: SimKind, turn: number, now: number): Scenario {
  const month = new Date(now).getMonth() + 1;
  const inSeason = SCENARIOS[id][kind].filter((scenario) => scenario.months?.includes(month) ?? true);
  return inSeason[turn % inSeason.length];
}
