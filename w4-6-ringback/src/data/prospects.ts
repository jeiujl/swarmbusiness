import { addDays, at } from "@/lib/time";
import type { DayKey, Prospect, TestCallResult } from "@/lib/types";

/** Days before the demo, clock, result, rings, what the tester heard. */
type Test = [daysAgo: number, clock: string, result: TestCallResult, rings: number, note: string];

type Shop = Pick<Prospect, "name" | "trade" | "area" | "reviewCount" | "rating"> &
  Partial<Pick<Prospect, "claims247" | "onlineBooking">> & {
    /** Without ".example". Left out when the shop has no site. */
    site?: string;
    /** Newest first. */
    tests: [Test, ...Test[]];
  };

/*
 * Every business here is invented. Each name was searched for in and around Hamilton and none matched
 * a real shop. Search again before adding one: a rep will read these aloud to people who know the
 * local trade.
 */
// prettier-ignore
const SHOPS: readonly Shop[] = [
  { name: "Pardoe & Daughters Plumbing", trade: "plumbing", area: "Stoney Creek", site: "pardoeanddaughters", reviewCount: 212, rating: 4.8, claims247: true, tests: [
    [0, "19:14:00", "voicemail", 5, "Greeting says 24 hour service, then asks for a message."],
    [6, "18:32:00", "voicemail", 5, "Same greeting, word for word. No call back by morning."] ] },
  { name: "Quillan Drain & Plumbing", trade: "plumbing", area: "East Mountain", site: "quillandrain", reviewCount: 96, rating: 4.6, claims247: true, tests: [
    [2, "20:41:00", "no_answer", 12, "Rang out. No voicemail, no menu, nothing."],
    [8, "19:02:00", "no_answer", 10, "Ten rings, then the line went quiet."] ] },
  { name: "Tibbet Plumbing", trade: "plumbing", area: "Dundas", reviewCount: 41, rating: 4.9, tests: [
    [1, "18:22:00", "voicemail", 4, "Personal cell greeting, first name only. Never says it’s a plumber."] ] },
  { name: "Brass Kettle Plumbing", trade: "plumbing", area: "Westdale", site: "brasskettle", reviewCount: 158, rating: 4.7, onlineBooking: true, tests: [
    [3, "19:05:00", "answered", 2, "Owner picked up at home, gave a price range and offered 8 AM."] ] },
  { name: "Otterbrook Plumbing", trade: "plumbing", area: "Waterdown", site: "otterbrook", reviewCount: 67, rating: 4.4, tests: [
    [2, "21:10:00", "no_answer", 9, "Nine rings, a click, then dead air."] ] },
  { name: "Harrowgate Plumbing & Gas", trade: "plumbing", area: "Ancaster", site: "harrowgate", reviewCount: 284, rating: 4.8, claims247: true, onlineBooking: true, tests: [
    [1, "20:03:00", "answered", 1, "Answering service took a number, couldn’t say when a plumber would call."],
    [5, "18:44:00", "voicemail", 4, "Answering service was busy, so it dropped to voicemail."] ] },
  { name: "Vasko & Lund Plumbing", trade: "plumbing", area: "Barton Village", reviewCount: 19, rating: 4.2, tests: [
    [0, "18:36:00", "no_answer", 8, "Eight rings, then a fast busy signal."] ] },
  { name: "Ferncastle Plumbing", trade: "plumbing", area: "Crown Point", site: "ferncastle", reviewCount: 133, rating: 4.5, tests: [
    [1, "18:51:00", "voicemail", 6, "Mailbox is full. No way to leave a message."],
    [9, "19:33:00", "voicemail", 6, "Mailbox was full that night too."] ] },

  { name: "Wexcombe Heating & Cooling", trade: "hvac", area: "West Mountain", site: "wexcombe", reviewCount: 341, rating: 4.7, claims247: true, onlineBooking: true, tests: [
    [2, "19:26:00", "answered", 3, "Live dispatcher asked for the model number and offered a visit tonight."],
    [7, "20:12:00", "answered", 2, "Same dispatcher, two rings. Gave a one hour window."] ] },
  { name: "Tamblyn & Rook Heating", trade: "hvac", area: "Crown Point", site: "tamblynrook", reviewCount: 74, rating: 4.3, tests: [
    [4, "18:12:00", "voicemail", 5, "Greeting still lists last season’s hours."] ] },
  { name: "Halloway Mechanical", trade: "hvac", area: "Red Hill", site: "halloway", reviewCount: 52, rating: 4.1, claims247: true, tests: [
    [1, "20:18:00", "no_answer", 14, "Emergency number from their website. Fourteen rings, nobody."],
    [4, "18:09:00", "answered", 3, "Caught them locking up. Said to call back in the morning."] ] },
  { name: "Kestrel Row Heating & Air", trade: "hvac", area: "Binbrook", reviewCount: 28, rating: 4.9, tests: [
    [3, "18:40:00", "voicemail", 4, "Greeting promises a call within two business days."] ] },
  { name: "Snowdrift Furnace & AC", trade: "hvac", area: "Stoney Creek", site: "snowdrift", reviewCount: 189, rating: 4.6, claims247: true, tests: [
    [2, "21:34:00", "voicemail", 3, "Press 1 for emergencies. Pressing 1 goes to the same voicemail."],
    [7, "18:28:00", "voicemail", 3, "Left it on the emergency option for a minute. Voicemail again."] ] },
  { name: "Ashbolt HVAC", trade: "hvac", area: "Strathcona", site: "ashbolt", reviewCount: 87, rating: 3.9, tests: [
    [5, "19:48:00", "no_answer", 7, "Seven rings, then cut off."] ] },
  { name: "Dhanoa Home Heating", trade: "hvac", area: "East Mountain", site: "dhanoahomeheating", reviewCount: 117, rating: 4.8, onlineBooking: true, tests: [
    [0, "18:58:00", "answered", 2, "Picked up in the truck. Polite, quick, had a time for the morning."] ] },

  { name: "Tallgable Roofing", trade: "roofing", area: "Ancaster", site: "tallgable", reviewCount: 63, rating: 4.7, tests: [
    [3, "18:25:00", "voicemail", 4, "Greeting asks for an address and photos by email."] ] },
  { name: "Slatebrook Roofing", trade: "roofing", area: "Flamborough", reviewCount: 11, rating: 4.5, tests: [
    [6, "18:19:00", "no_answer", 10, "Ten rings. Voicemail was never set up."] ] },
  { name: "Weatherby & Cole Roofing", trade: "roofing", area: "Dundas", site: "weatherbycole", reviewCount: 145, rating: 4.9, claims247: true, tests: [
    [1, "19:37:00", "no_answer", 11, "Tried the storm line on their website. Rang out."],
    [8, "18:50:00", "voicemail", 5, "Office voicemail, which sends you to the storm line."] ] },
  { name: "Cinder Hill Roofing", trade: "roofing", area: "Crown Point", site: "cinderhill", reviewCount: 38, rating: 3.8, tests: [
    [4, "18:33:00", "voicemail", 6, "Phone company greeting. No business name, no hours."] ] },
  { name: "Sequeira Bros. Roofing", trade: "roofing", area: "Stoney Creek", site: "sequeirabros", reviewCount: 92, rating: 4.6, tests: [
    [2, "18:08:00", "answered", 4, "One of the brothers answered over a nail gun and offered Saturday."] ] },
  { name: "Dovetail Ridge Roofing", trade: "roofing", area: "Mount Hope", reviewCount: 7, rating: 5, tests: [
    [5, "19:11:00", "no_answer", 9, "Recording says the customer is unavailable."] ] },

  { name: "Brightwick Electric", trade: "electrical", area: "Kirkendall", site: "brightwick", reviewCount: 104, rating: 4.8, onlineBooking: true, tests: [
    [3, "19:52:00", "voicemail", 4, "Clear greeting with an email for quotes. Nothing for emergencies."] ] },
  { name: "Szymko Electric", trade: "electrical", area: "Barton Village", reviewCount: 23, rating: 4.7, tests: [
    [1, "20:47:00", "no_answer", 8, "Second try, two hours later. Rang out again."],
    [1, "18:45:00", "no_answer", 8, "Eight rings and no voicemail."] ] },
  { name: "Larkfield Electrical", trade: "electrical", area: "Ancaster", site: "larkfield", reviewCount: 176, rating: 4.6, claims247: true, tests: [
    [2, "20:26:00", "voicemail", 5, "Website says always open. Greeting says Monday to Friday, 8 to 4."],
    [6, "18:14:00", "voicemail", 5, "Greeting read out office hours and hung up."] ] },
  { name: "Perovic & Sons Electric", trade: "electrical", area: "Stoney Creek", site: "perovicandsons", reviewCount: 58, rating: 4.4, tests: [
    [6, "18:55:00", "answered", 3, "A kid picked up, then passed the phone over. Offered a visit two days out."] ] },
  { name: "Copperjay Electric", trade: "electrical", area: "Westdale", site: "copperjay", reviewCount: 31, rating: 4, tests: [
    [4, "20:09:00", "no_answer", 6, "Six rings, then a tone and nothing after it."] ] },

  { name: "Highwater Restoration", trade: "restoration", area: "Red Hill", site: "highwater", reviewCount: 229, rating: 4.5, claims247: true, tests: [
    [1, "21:22:00", "voicemail", 2, "Hold music for four minutes, then voicemail."],
    [5, "19:41:00", "no_answer", 10, "Never got as far as the hold music."] ] },
  { name: "Fennick Restoration", trade: "restoration", area: "Rosedale", site: "fennick", reviewCount: 81, rating: 4.2, claims247: true, tests: [
    [2, "18:17:00", "voicemail", 3, "Says a manager will call within the hour. Phone rang the next day at noon."] ] },
  { name: "Drybarn Restoration", trade: "restoration", area: "Winona", site: "drybarn", reviewCount: 46, rating: 4.3, claims247: true, tests: [
    [3, "20:55:00", "no_answer", 13, "Listing says open 24 hours. Thirteen rings, no one."] ] },
  { name: "Marrowstone Restoration", trade: "restoration", area: "Flamborough", site: "marrowstone", reviewCount: 160, rating: 4.9, claims247: true, onlineBooking: true, tests: [
    [1, "19:19:00", "answered", 2, "Second ring. First question was whether the water was off yet."] ] },
];

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");

/** Thirty fictional shops in Hamilton, Ontario, each called after 6 PM in the days before the demo. */
export function buildProspects(demoDay: DayKey): Prospect[] {
  return SHOPS.map(({ site, tests, claims247 = false, onlineBooking = false, ...shop }) => ({
    ...shop,
    id: slug(shop.name),
    city: "Hamilton",
    website: site ? `${site}.example` : null,
    claims247,
    onlineBooking,
    testCalls: tests.map(([daysAgo, clock, result, rings, note]) => ({
      at: at(addDays(demoDay, -daysAgo), clock),
      result,
      rings,
      note,
    })),
  }));
}
