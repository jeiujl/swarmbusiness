/*
 * Words for the landing page. Anything a visitor can tap and send is checked
 * against the engine in src/lib/sim, so if you reword one, try it in the thread.
 */

/** Written the way people really text. Each one works when tapped. */
export const MESSY_TEXTS = [
  "dinner for 4 friday, jakes coming",
  "remind me to call mom at 6",
  "wheres my package",
  "tell sam im running 10 late",
  "split 84 between 3 ppl",
  "whats tmrw look like",
];

/* ---------------------------------------------------------- less typing */

/** Whose side of the thread something is on: typed by you, or already known by it. */
export type Said = { side: "you" | "it"; text: string };

/** The days on which the same Friday dinner gets booked. */
export const DINNER_DAYS = [1, 30, 90];

const you = (text: string): Said => ({ side: "you", text });
const it = (text: string): Said => ({ side: "it", text });

/** Five things that have to be said, and how each one is said on each of the days. */
export const DINNER: { id: string; on: Said[] }[] = [
  { id: "ask", on: [you("can you book dinner friday"), you("dinner friday, jake’s coming"), you("friday dinner, the usual")] },
  { id: "when", on: [you("4 of us, 7:30 if they have it"), you("4 of us at 7:30"), it("Fridays at 7:30, table for 4")] },
  { id: "jake", on: [you("jake’s coming and he can’t eat shellfish"), it("Jake can’t eat shellfish"), it("Jake can’t eat shellfish")] },
  { id: "place", on: [you("somewhere near the mission, not too loud"), it("Near the Mission, not too loud"), it("Near the Mission, not too loud")] },
  { id: "budget", on: [you("pasta would be great. like $40 each"), it("Pasta, about $40 each"), it("Pasta, about $40 each")] },
];

/* ---------------------------------------------------------------- voices */

/** PLACEHOLDER: written for the demo and labelled that way on the page. Replace with real ones, with permission. */
export const VOICES: { from: string; texts: string[] }[] = [
  { from: "Noor", texts: ["it remembered my sister in law is vegan", "i did not remember my sister in law is vegan"] },
  { from: "Theo", texts: ["ok so i texted a phone number and now i have a table for six"] },
  { from: "June", texts: ["it asked before it sent anything. my last assistant never asked before it sent anything. that’s why it was my last assistant"] },
  { from: "Caleb", texts: ["my MOM uses it", "she signs her texts to it"] },
  { from: "Ines", texts: ["told me to leave for the airport 20 min early because of traffic. i was in the shower. i have never respected a contact more"] },
  { from: "Wes", texts: ["haven’t opened my calendar in two weeks", "am i free saturday? no idea. i’ll ask"] },
];

/* ------------------------------------------------------------- questions */

/** Answers match what the assistant says itself. `ask` is the same question as a text. */
export const QUESTIONS: { q: string; a: string; ask: string }[] = [
  {
    q: "Do I have to install anything?",
    a: "No. You save TextPilot as a contact and text it. There’s no app and nothing to learn.",
    ask: "do i need an app?",
  },
  {
    q: "Does it work on Android?",
    a: "Yes. It’s iMessage on iPhone and regular texts on everything else. Same number, same memory.",
    ask: "what about android?",
  },
  {
    q: "Will it ever book or send something by itself?",
    a: "No. Nothing goes out without your yes. It drafts, you decide.",
    ask: "do you ask before you book?",
  },
  {
    q: "What does it remember about me?",
    a: "Only what you tell it, and what it picks up from things you’ve asked for. You can read all of it, and forget one thing or everything.",
    ask: "what do you remember about me?",
  },
  {
    q: "Who sees my texts?",
    a: "They aren’t sold, and they don’t train anyone’s model. The privacy page says what this demo does with yours.",
    ask: "is it private?",
  },
  {
    q: "What can it connect to?",
    a: "Your calendar, mail, contacts and to-do list. You pick which, and you can unplug any of them.",
    ask: "does it work with google calendar?",
  },
  {
    q: "What will it cost?",
    a: "Free for 50 texts a month. Plus is $12 a month, or $9 if you pay for the year. A household of five is $20. Those are planned prices, and nobody is charged today.",
    ask: "how much is it?",
  },
  {
    q: "How do I stop?",
    a: "Text STOP and it stops. No forms, no phone call. You can export or erase everything first.",
    ask: "how do i cancel?",
  },
  {
    q: "Is this page the real thing?",
    a: "It’s a working demo. The replies are real software running right here. The bookings, messages and places are pretend.",
    ask: "is this real?",
  },
];
