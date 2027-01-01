import type { TextRow } from "@/lib/engine/rows";
import type { Span } from "@/lib/types";

/**
 * What they call their own things: "Panel 2", "Ckt 12", "Unit 201-A". Such a
 * number counts nothing, and their panel is no load center they want from us.
 */

/** How goods open behind a position: with how many, or with what they are called. */
export type Opens = (at: number, end: number) => "counted" | "named" | null;

/** Where something new may start in a row. */
const STARTS = /(?:^|[;,|(\t]|\s{3,}|[.:!?]\s|\b(?:and|then|plus|also)\s|^\s*[-*•]\s)\s*/g;
const WHOSE = "(?:(?:for|in|at|on|to|the|our|electrical|electric|elec|main|sub|new|old|existing|kitchen|shop|office|garage) )*";
const NUMBER = String.raw`(?:(?:#|no\.? ?|nos\.? ?|number ) ?)?`;
const PANEL = new RegExp(String.raw`${WHOSE}(?:sub-?)?(?:panel(?:board)?|pnl|swbd|switchboard|swgr|mcc|load ?cent(?:er|re))\.? ?${NUMBER}(\d{1,3}[a-z]?|[a-z]{1,4}\d{0,3}[a-z]?(?:-\d{0,3}[a-z]{0,2}\d?)?)(?![a-z\d])`, "y");
const CIRCUIT = new RegExp(String.raw`${WHOSE}(?:ckts?|circuits?|ccts?|cir)\.? ?${NUMBER}(\d{1,3}(?: ?(?:-|–|&|and|thru|through|to|\/) ?\d{1,3})*)(?![a-z\d])`, "y");
/** "Panel 200 amp", "panel 40 space": what a panel is, and not which one. */
const RATED = /^ ?(?:a|amps?|space|spaces|sp|ckts?|circuits?|cir|way|poles?|p|slots?|main|mlo|mcb|volts?|v|x|by|in|inch|ft|feet|w|watts?|k|kva|phase|ph)\b|^["'%]|^[./]\d|^,\d{3}/;
const PANEL_AMPS = new Set(["60", "70", "100", "125", "150", "200", "225", "300", "320", "400", "600", "800"]);
/** Letters alone that name a panel, whatever the case: "LP", "MDP". */
const PANEL_LETTERS = /^(?:mdp|msb|[lhprmdeg]p[a-z]?)$/;
/** Between the name and the goods: "Panel 2 (kitchen) - 4 QO120", "Panel 2 needs 4 QO120". */
const LINK = /^\s*(?:\([^()\n]{1,40}\)\s*)?(?:[-–—:;,=|]+\s*|(?:needs?|gets?|takes?|wants?|has|have|will need|is getting)\s+)?/;

const ROOM = /\b(?:unit|apt|apartment|suite|ste|room|rm|bldg|building|lot|house|bay|store|shop|van|truck|rtu|ahu)s? ?#? ?(\d{1,4}(?:-[a-z]|[b-hjln-u]))(?![a-z\d])/g;
const ROOM_ALONE = /(\d{1,4})-([a-z])(?![a-z\d-])/y;
const NEEDS = /^ (?:needs?|gets?|takes?|wants?|has|have|will need|is getting|is)\b/;
/** "20-A QO120" says how many amps. "201-A" does not. */
const AMPS = new Set(["10", "15", "20", "25", "30", "35", "40", "45", "50", "60", "70", "80", "90", "100", "110", "125", "150", "175", "200", "225", "250", "300", "400", "600", "800"]);

/** Whether the letters of a name are written as a name: "Panel A", and not "panel a 200 amp". */
function isName(id: string, written: string): boolean {
  if (/^\d/.test(id)) return true;
  return /\d/.test(id) || PANEL_LETTERS.test(id) || (id.length === 1 && written !== id);
}

/** Names of places and things of theirs in some rows. Goods are read as if these were not there. */
export function ownNamesIn(raw: string, rows: TextRow[], opens: Opens): Span[] {
  const found: Span[] = [];
  rows.forEach((row, i) => {
    const { text, start, end } = row;
    for (const match of text.matchAll(ROOM)) {
      const to = match.index + match[0].length;
      found.push({ start: start + to - match[1].length, end: start + to });
    }
    for (const { index, 0: mark } of text.matchAll(STARTS)) {
      const at = index + mark.length;
      const place = named(PANEL, text, at) ?? named(CIRCUIT, text, at);
      if (place) {
        const { id, to } = place;
        const written = raw.slice(start + to - id.length, start + to);
        const rest = text.slice(to);
        const plain = /^\d+$/.test(id);
        if (!isName(id, written) || RATED.test(rest) || (plain && PANEL_AMPS.has(id) && place.of === PANEL && !text.slice(at, to).includes("#"))) continue;
        const link = LINK.exec(rest)![0];
        const behind = opens(start + to + link.length, end);
        // "Panel 2" on a row of its own heads what stands below it.
        const heads = rest.trim() === "" && rows[i + 1] !== undefined && !rows[i + 1].opens && opens(rows[i + 1].start, rows[i + 1].end) === "counted";
        if (behind !== null || heads || /^\s*:/.test(rest)) found.push({ start: start + at, end: start + to });
        continue;
      }
      ROOM_ALONE.lastIndex = at;
      const room = ROOM_ALONE.exec(text);
      if (!room || raw[start + at + room[0].length - 1] === room[2]) continue;
      const to = at + room[0].length;
      const rest = text.slice(to);
      const behind = opens(start + to + LINK.exec(rest)![0].length, end);
      const isAmps = AMPS.has(room[1]) && room[2] === "a";
      if (behind === "counted" || (behind === "named" && (!isAmps || NEEDS.test(rest)))) found.push({ start: start + at, end: start + to });
    }
  });
  return found;
}

function named(of: RegExp, text: string, at: number): { of: RegExp; id: string; to: number } | null {
  of.lastIndex = at;
  const found = of.exec(text);
  return found && { of, id: found[1], to: at + found[0].length };
}
