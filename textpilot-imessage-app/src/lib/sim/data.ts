import { addDays, at, HOUR, isWeekend, nextWeekday, weekday } from "./clock";
import type { CalendarEvent, Eater, Memory, Nudge, ScenarioId, SimTime, Task } from "./types";

/*
 * The demo person's life. Every restaurant, airline, carrier, company and
 * person here is made up, so nothing on the page implies a partnership.
 */

/* ------------------------------------------------------------- scenarios */

export const SCENARIOS: Record<ScenarioId, { text: string; short: string; says: string }> = {
  dinner: { text: "Book dinner for 4 Friday", short: "Book dinner", says: "Finds a table, holds it, waits for your yes" },
  flight: { text: "Remind me when my flight drops", short: "Watch a fare", says: "Checks the price and texts when it falls" },
  receipt: { text: "Split this receipt & text Jake", short: "Split a receipt", says: "Reads the photo and does the maths" },
  briefing: { text: "Morning briefing", short: "Morning briefing", says: "Weather, calendar and the one thing that matters" },
  package: { text: "Track my package", short: "Track a package", says: "Where it is and when it lands" },
  call: { text: "Prep me for my 3pm call", short: "Prep for a call", says: "Who’s on it, what they want, what you owe them" },
};
export const SCENARIO_ORDER: ScenarioId[] = ["dinner", "flight", "receipt", "briefing", "package", "call"];

/* -------------------------------------------------------------- contacts */

export type Contact = {
  name: string;
  /** Other ways people refer to them. */
  aliases: string[];
  relation: string;
  via: "text" | "email";
  /** What they text back. Has to make sense after almost any message. */
  replies: string[];
};

export const CONTACTS: Contact[] = [
  { name: "Jake", aliases: ["jake"], relation: "Friend", via: "text", replies: ["got it 👍", "haha ok, noted", "all good"] },
  { name: "Sam", aliases: ["sam"], relation: "Running partner", via: "text", replies: ["sounds good!", "perfect, thanks for the heads up"] },
  { name: "Ana", aliases: ["ana"], relation: "Friend, getting married", via: "text", replies: ["you’re the best", "perfect 🤍"] },
  { name: "Mom", aliases: ["mom", "my mom", "mum", "mother", "my mother"], relation: "Mom", via: "text", replies: ["OK honey. Love you", "Thank you sweetheart ❤️"] },
  { name: "Dad", aliases: ["dad", "my dad", "father", "my father"], relation: "Dad", via: "text", replies: ["Ok. Dad", "👍 Dad"] },
  { name: "Priya Shah", aliases: ["priya", "priya shah"], relation: "Marlow Goods, operations", via: "email", replies: ["Thanks for letting me know.", "Got it, thank you."] },
  { name: "Tom Ellis", aliases: ["tom", "tom ellis"], relation: "Marlow Goods, finance", via: "email", replies: ["Noted, thanks."] },
];

export function findContact(name: string): Contact | undefined {
  const n = name.toLowerCase().trim();
  return CONTACTS.find((c) => c.name.toLowerCase() === n || c.aliases.includes(n));
}

/* ----------------------------------------------------------- restaurants */

export type Cuisine =
  | "italian" | "seafood" | "chinese" | "vegetarian" | "mexican" | "japanese" | "indian" | "steak" | "pizza" | "brunch" | "thai" | "bar";

export type Restaurant = {
  name: string;
  cuisine: Cuisine;
  detail: string;
  miles: number;
  price: number;
  shellfish: boolean;
  vegetarian: boolean;
  meals: ("breakfast" | "brunch" | "lunch" | "dinner" | "drinks")[];
};

/** In the order a good friend would suggest them. */
export const RESTAURANTS: Restaurant[] = [
  { name: "The Tide Room", cuisine: "seafood", detail: "Oysters and small plates", miles: 0.6, price: 46, shellfish: true, vegetarian: false, meals: ["dinner", "drinks"] },
  { name: "Osteria Lena", cuisine: "italian", detail: "Handmade pasta", miles: 0.4, price: 38, shellfish: false, vegetarian: true, meals: ["lunch", "dinner"] },
  { name: "Fig & Ember", cuisine: "vegetarian", detail: "Wood-fired vegetables", miles: 0.7, price: 34, shellfish: false, vegetarian: true, meals: ["dinner", "brunch"] },
  { name: "Saffron Lane", cuisine: "indian", detail: "Curries and fresh naan", miles: 0.5, price: 24, shellfish: false, vegetarian: true, meals: ["lunch", "dinner"] },
  { name: "Min’s Noodle House", cuisine: "chinese", detail: "Hand-pulled noodles", miles: 0.3, price: 19, shellfish: false, vegetarian: true, meals: ["lunch", "dinner"] },
  { name: "Taqueria Sol", cuisine: "mexican", detail: "Al pastor off the spit", miles: 0.2, price: 16, shellfish: false, vegetarian: true, meals: ["lunch", "dinner"] },
  { name: "Kiku Counter", cuisine: "japanese", detail: "Twelve-seat sushi counter", miles: 0.9, price: 52, shellfish: true, vegetarian: false, meals: ["dinner"] },
  { name: "Basil Street", cuisine: "thai", detail: "Khao soi and curries", miles: 0.6, price: 22, shellfish: false, vegetarian: true, meals: ["lunch", "dinner"] },
  { name: "Juniper Grill", cuisine: "steak", detail: "Steaks and chops", miles: 0.8, price: 58, shellfish: false, vegetarian: false, meals: ["dinner"] },
  { name: "Corner Slice", cuisine: "pizza", detail: "Square slices, long tables", miles: 0.3, price: 17, shellfish: false, vegetarian: true, meals: ["lunch", "dinner"] },
  { name: "Sunday Kitchen", cuisine: "brunch", detail: "Eggs, pancakes, patio", miles: 0.4, price: 21, shellfish: false, vegetarian: true, meals: ["breakfast", "brunch", "lunch"] },
  { name: "Low Lights", cuisine: "bar", detail: "Quiet bar, good snacks", miles: 0.5, price: 28, shellfish: false, vegetarian: true, meals: ["drinks"] },
];

export const CUISINE_WORDS: [RegExp, Cuisine][] = [
  [/\bitalian\b|\bpasta\b/, "italian"],
  [/\bseafood\b|\boysters?\b|\bfish\b/, "seafood"],
  [/\bchinese\b|\bnoodles?\b|\bdumplings?\b/, "chinese"],
  [/\bvegetarian\b|\bvegan\b|\bveggie\b|\bplant[- ]based\b/, "vegetarian"],
  [/\bmexican\b|\btacos?\b|\bburritos?\b/, "mexican"],
  [/\bjapanese\b|\bsushi\b|\bramen\b/, "japanese"],
  [/\bindian\b|\bcurry\b/, "indian"],
  [/\bsteak(?:house)?s?\b|\bburgers?\b/, "steak"],
  [/\bpizza\b/, "pizza"],
  [/\bthai\b/, "thai"],
];

/* ------------------------------------------------------------- the receipt */

/** `short` is how you'd say it, and `called` is how anyone else might. */
export type ReceiptLine = { name: string; short: string; called: RegExp; cents: number; who: Eater };

export const RECEIPT = {
  place: "Little Comal",
  address: "Lunch, table 6",
  lines: [
    { name: "Carnitas plate", short: "carnitas plate", called: /\bcarnitas(?: plate)?\b|\bpork\b/, cents: 1550, who: "you" },
    { name: "Hibiscus agua fresca", short: "agua fresca", called: /\b(?:hibiscus )?(?:agua(?: fresca)?|fresca)\b|\bhibiscus\b/, cents: 475, who: "you" },
    { name: "Double birria tacos", short: "double birria", called: /\b(?:double )?birria(?: tacos?)?\b|\btacos?\b/, cents: 1950, who: "Jake" },
    { name: "Tamarind soda", short: "tamarind soda", called: /\b(?:tamarind )?soda\b|\btamarind\b/, cents: 425, who: "Jake" },
    { name: "Extra salsa", short: "extra salsa", called: /\b(?:extra )?salsa\b/, cents: 200, who: "Jake" },
    { name: "Guacamole", short: "guac", called: /\bguac(?:amole)?\b/, cents: 950, who: "both" },
    { name: "Churros", short: "churros", called: /\bchurros?\b/, cents: 800, who: "both" },
  ] satisfies ReceiptLine[] as ReceiptLine[],
  taxRate: 0.08625,
  tipRate: 0.2,
};

export type ReceiptTotals = { subtotal: number; tax: number; tip: number; total: number; you: number; jake: number };

/** `who` moves lines from one person to the other, by their place on the receipt. */
export function receiptTotals(who: Record<number, Eater> = {}, r: typeof RECEIPT = RECEIPT): ReceiptTotals {
  const subtotal = r.lines.reduce((s, l) => s + l.cents, 0);
  const tax = Math.round(subtotal * r.taxRate);
  const tip = Math.round(subtotal * r.tipRate);
  const total = subtotal + tax + tip;
  const mine = r.lines.reduce((s, l, i) => s + l.cents * { you: 1, both: 0.5, Jake: 0 }[who[i] ?? l.who], 0);
  // Tax and tip follow what each person ordered. Jake gets the remainder, so the cents always add up.
  const you = Math.round((mine / subtotal) * total);
  return { subtotal, tax, tip, total, you, jake: total - you };
}

/* ----------------------------------------------------------------- others */

export const FLIGHT = {
  from: "SFO",
  to: "JFK",
  toCity: "New York",
  airline: "Meridian Air",
  flight: "MA 418",
  /** Two weeks of daily lows, in dollars. */
  history: [389, 402, 431, 428, 440, 436, 419, 412],
  target: 340,
  drop: 318,
  code: "K7QX2M",
};

export const PACKAGE = { item: "Trail running shoes", short: "trail runners", carrier: "Northline", number: "NL 4471 9920" };

export const MARLOW = {
  title: "Marlow Goods renewal",
  people: [
    { name: "Priya Shah", role: "Runs operations" },
    { name: "Tom Ellis", role: "Finance, new since spring" },
  ],
  sections: [
    { label: "Where you left it", text: "Priya asked to pay quarterly. You said you’d check." },
    { label: "What they’ll ask", text: "Whether $2,400 a month holds for another year." },
    { label: "Your best move", text: "Offer quarterly billing if they sign for twelve months." },
  ],
  lastTime: [
    "Priya likes the reporting and wants Tom to see it",
    "Tom asked about paying quarterly instead of monthly",
    "You promised an answer before the renewal",
    "It ran 12 minutes over. Priya has a hard stop this time",
  ],
};

export const WEATHER = {
  today: { now: 57, high: 64, low: 51, text: "Fog until 11, then sun", icon: "fog" as const },
  tomorrow: { now: 55, high: 61, low: 50, text: "Rain from 4 PM", icon: "rain" as const },
};

/* ------------------------------------------------------------------ seeds */

const seeded = { rev: 0, seeded: true } as const;

/** Saturday, about three weeks out. */
export const weddingDay = (base: SimTime) => addDays(nextWeekday(base, 6), 21);

export function seedMemories(base: SimTime): Memory[] {
  return [
    { ...seeded, id: "mem-jake", key: "jake-shellfish", topic: "people", text: "Jake can’t eat shellfish", quote: "no shrimp places, jake will literally die", learnedAt: addDays(base, -23) + 9 * HOUR },
    { ...seeded, id: "mem-seat", key: "seat-window", topic: "preferences", text: "Window seat, always", quote: "window or i’m walking", learnedAt: addDays(base, -41) - 2 * HOUR },
    { ...seeded, id: "mem-home", key: "home", topic: "places", text: "Home is in the Mission", quote: "im near 22nd and valencia", learnedAt: addDays(base, -58) + 3 * HOUR },
  ];
}

export function seedEvents(base: SimTime): CalendarEvent[] {
  const wedding = weddingDay(base);
  const events: CalendarEvent[] = [
    isWeekend(base)
      ? { ...seeded, id: "ev-morning", key: "morning", title: "Farmers market with Sam", start: at(base, 11), end: at(base, 12), place: "Ferry Plaza", people: ["Sam"], status: "confirmed" }
      : { ...seeded, id: "ev-morning", key: "morning", title: "Design review", start: at(base, 11), end: at(base, 11, 45), place: "Studio, second floor", people: ["Mei Lin", "Luis Ortega"], status: "confirmed" },
    { ...seeded, id: "ev-marlow", key: "marlow", title: MARLOW.title, start: at(base, 15), end: at(base, 15, 30), place: "Video call", people: MARLOW.people.map((p) => p.name), status: "confirmed" },
    { ...seeded, id: "ev-run", key: "run", title: "Run with Sam", start: at(addDays(base, 1), 7, 30), end: at(addDays(base, 1), 8, 15), place: "Dolores Park", people: ["Sam"], status: "confirmed" },
    { ...seeded, id: "ev-dentist", key: "dentist", title: "Dentist, Dr. Osei", start: at(addDays(nextWeekday(base, 2, true), weekday(base) === 1 ? 7 : 0), 9), end: at(addDays(nextWeekday(base, 2, true), weekday(base) === 1 ? 7 : 0), 9, 45), place: "Church Street", status: "confirmed" },
    { ...seeded, id: "ev-wedding", key: "wedding", title: "Ana’s wedding", start: at(wedding, 16), end: at(wedding, 23), place: "New York", people: ["Ana"], status: "confirmed" },
  ];
  return events.sort((a, b) => a.start - b.start);
}

export function seedNudges(base: SimTime): Nudge[] {
  return [
    { ...seeded, id: "nud-trash", key: "trash", title: "Take the bins out", at: at(nextWeekday(base, 0), 20), repeat: "weekly", status: "scheduled" },
  ];
}

export function seedTasks(base: SimTime): Task[] {
  return [
    { ...seeded, id: "task-passport", key: "passport", title: "Renew passport", due: at(addDays(base, 9), 17), done: false },
    { ...seeded, id: "task-jacket", key: "jacket", title: "Return the blue jacket", due: at(addDays(base, 3), 17), done: false },
  ];
}

/** Kept here so scenarios and tests agree on what "a while later" means. */
export const SKIP = { fare: 131, jakePays: 4, afterReply: 2 } as const;

