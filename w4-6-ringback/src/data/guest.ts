import { codeFor, guestAreas, shortNameOf } from "@/lib/guest";
import {
  GUEST_SHOP_ID,
  type DemoShopId,
  type GuestProfile,
  type Scenario,
  type Shop,
} from "@/lib/types";
import type { ShopHistory } from "./history/plan";
import { factoryAreas } from "./settings";
import { demoShopFor, SHOPS } from "./shops";

/** A prospect's shop, with the crew of the demo shop in its trade. */
export function guestShop(guest: GuestProfile): Shop {
  const source = SHOPS.find(({ id }) => id === demoShopFor(guest.trade));
  return {
    id: GUEST_SHOP_ID,
    name: guest.name,
    shortName: shortNameOf(guest.name),
    trade: guest.trade,
    city: guest.city,
    region: guest.region,
    code: codeFor(
      guest.name,
      SHOPS.map(({ code }) => code),
    ),
    techs: source?.techs ?? [],
    guest,
  };
}

/* ------------------------------------------------------------------ */
/* Moving a demo shop's calls to another town                          */
/* ------------------------------------------------------------------ */

/** Towns in the history and the scripts that the demo shop does not drive to. */
const OUTSIDE: Readonly<Record<DemoShopId, readonly string[]>> = {
  northline: ["Ajax", "Pickering"],
  summit: ["Okotoks", "Cochrane"],
  redcedar: ["Squamish", "Abbotsford"],
};

/** Names things in the code, so a place in it is not a place. */
const IDS = new Set(["id", "shopId", "issue", "issueId", "tech"]);

type Move = (text: string, field: string) => string;

const moves = new WeakMap<GuestProfile, Move>();

function moveTo(guest: GuestProfile): Move {
  const known = moves.get(guest);
  if (known) return known;

  const source = demoShopFor(guest.trade);
  const there = guestAreas(guest);
  const places = new Map<string, string>(
    OUTSIDE[source].map((town) => [town.toLowerCase(), guest.outside]),
  );
  for (const [index, area] of factoryAreas(source).entries()) {
    places.set(area.toLowerCase(), there[index % there.length] ?? guest.city);
  }
  // Longest first, or "Vancouver" would be found inside "North Vancouver". People say "on the
  // Danforth", which no other neighbourhood would survive, so those words go with it.
  const names = [...places.keys()].sort((a, b) => b.length - a.length).join("|");
  const mention = new RegExp(`(?<!\\p{L})(on the |the )?(${names})(?!\\p{L})`, "giu");

  const move: Move = (text, field) => {
    if (IDS.has(field)) return text;
    if (field === "tel" || field === "maskedNumber") return `${guest.areaCode}${text.slice(3)}`;
    return text.replace(mention, (said, before: string | undefined, name: string) => {
      const place = places.get(name.toLowerCase()) ?? said;
      const moved = before?.toLowerCase() === "on the " ? `in ${place}` : place;
      return said === said.toLowerCase() ? moved.toLowerCase() : moved;
    });
  };
  moves.set(guest, move);
  return move;
}

function moveAll<Value>(value: Value, move: Move, field = ""): Value {
  if (typeof value === "string") return move(value, field) as Value;
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) return value.map((entry) => moveAll(entry, move, field)) as Value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, moveAll(child, move, key)]),
  ) as Value;
}

const histories = new WeakMap<GuestProfile, ShopHistory>();

/** The same calls to a shop in another town. The same guest always gets the same object back. */
export function movedHistory(guest: GuestProfile, history: ShopHistory): ShopHistory {
  const known = histories.get(guest) ?? moveAll(history, moveTo(guest));
  histories.set(guest, known);
  return known;
}

const scripts = new WeakMap<GuestProfile, Map<Scenario, Scenario>>();

/** The same script for a shop in another town, and one object for each, as `scenariosFor` promises. */
export function movedScenario(guest: GuestProfile, scenario: Scenario): Scenario {
  const known = scripts.get(guest) ?? new Map<Scenario, Scenario>();
  scripts.set(guest, known);
  const moved = known.get(scenario) ?? {
    ...moveAll(scenario, moveTo(guest)),
    shopId: GUEST_SHOP_ID,
  };
  known.set(scenario, moved);
  return moved;
}
