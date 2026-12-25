import type { SegmentId } from "../../../src/lib/types";
import type { PooledAddress } from "../inputs";
import { random, type Random } from "../random";
import { AREA_NAMING, COMMUNITIES, type CommunityId } from "./areas";
import { GENERAL, LOCAL_GROUPS } from "./general";
import { businessAreaOnSign, crossing, numberInWords, streetInFull, streetOnSign } from "./places";
import { STYLES } from "./styles";
import type { NameBank } from "./types";

/** Where a name comes from. */
type Source = "bank" | "owner" | "place" | "number" | "group";

export interface NameRequest {
  segment: SegmentId;
  areaId: string;
  address: PooledAddress;
}

/** A place name may lead this many shops across the city, and this many on one neighborhood's list. */
const PLACE_LIMIT = { city: 9, area: 3 };
const OWNER_LIMIT = 2;
const ATTEMPTS = 80;

const COMMUNITY_IDS = Object.keys(COMMUNITIES) as CommunityId[];

/**
 * Hands out shop names, each at most once. Requests should arrive in random order: the hand-written
 * names run out for some trades, and the order decides which neighborhoods go without.
 */
export function createNamer(): (request: NameRequest, rng: Random) => string {
  const used = new Set<string>();
  const uses = new Map<string, number>();
  const decks = new Map<string, string[]>();

  const count = (key: string) => uses.get(key) ?? 0;
  const deck = (key: string, bank: NameBank | undefined, segment: SegmentId) => {
    const id = `${key}:${segment}`;
    let cards = decks.get(id);
    if (!cards) decks.set(id, (cards = random(`names:${id}`).shuffle(bank?.[segment] ?? [])));
    return cards;
  };

  return ({ segment, areaId, address }, rng) => {
    const area = AREA_NAMING[areaId];
    const style = STYLES[segment];
    const claim = (name: string, leads: string[] = []) => {
      used.add(name);
      for (const lead of leads) uses.set(lead, count(lead) + 1);
      return name;
    };

    const local = deck(`area:${areaId}`, area.names, segment).pop();
    if (local) return claim(local);

    const pickCommunity = (): CommunityId | null => {
      let roll = rng.next();
      for (const [id, share] of Object.entries(area.mix)) {
        roll -= share;
        if (roll < 0) return id as CommunityId;
      }
      return null;
    };

    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const community = pickCommunity();
      const source = rng.weighted<Source>([
        ["bank", style.bank],
        ["owner", style.owner],
        ["place", style.place],
        ["number", style.number ?? 0],
        ["group", LOCAL_GROUPS[segment] ? 0.05 : 0],
      ]);

      if (source === "bank") {
        const cards = community
          ? deck(community, COMMUNITIES[community].names, segment)
          : deck("general", GENERAL, segment);
        const name = cards.pop();
        if (name && !used.has(name)) return claim(name);
        continue;
      }

      if (source === "owner") {
        const { surnames, given } = COMMUNITIES[community ?? rng.pick(COMMUNITY_IDS)];
        const pattern = rng.pick(style.ownerPatterns);
        const family = rng.pick(surnames);
        const partner = rng.pick(COMMUNITIES[rng.pick(COMMUNITY_IDS)].surnames);
        const first = rng.pick(given);
        const lead = pattern.includes("{given}") ? `given:${first}` : `family:${family}`;
        const name = pattern
          .replaceAll("{family}", family)
          .replaceAll("{partner}", partner)
          .replaceAll("{given}", first);
        if (used.has(name) || family === partner || count(lead) >= OWNER_LIMIT) continue;
        return claim(name, [lead]);
      }

      if (source === "number") {
        const words = numberInWords(address.number);
        const name = rng.pick(style.numberPatterns ?? [])
          ?.replace("{words}", words ?? "")
          .replace("{digits}", String(address.number));
        if (!name || !words || used.has(name) || words.length > 16) continue;
        return claim(name);
      }

      if (source === "group") {
        const group = rng.pick(LOCAL_GROUPS[segment]!);
        const name = `${group} ${rng.pick([streetOnSign(address.street), area.local[0]])}`;
        if (used.has(name) || count(group) >= 9) continue;
        return claim(name, [group]);
      }

      const corner = crossing(address);
      const businessArea = businessAreaOnSign(address.district);
      const place = rng.weighted<string | null>([
        [streetOnSign(address.street), 0.34],
        [streetInFull(address.street), 0.1],
        [rng.pick(area.local), 0.34],
        [corner, corner ? 0.18 : 0],
        [businessArea, businessArea ? 0.1 : 0],
      ]);
      if (!place || place.length > 26) continue;
      const nearby = `${areaId}:${place}`;
      if (count(place) >= PLACE_LIMIT.city || count(nearby) >= PLACE_LIMIT.area) continue;
      const name = `${place} ${rng.pick(style.placeSuffixes)}`;
      if (used.has(name)) continue;
      return claim(name, [place, nearby]);
    }
    throw new Error(`No name left for a ${segment} in ${areaId}`);
  };
}
