import { plain } from "@/lib/engine/text";
import { isEveryday, isFiller, isTrade } from "@/lib/engine/words";

/** Tells a person's name from any other word, where it stands alone under a message. */

/** "Mortar" on the last row may be something they want, so a name is only one that many people have. */
const FIRST_NAMES = new Set(
  `aaron abby abel abraham adam adrian agnes al alan albert alberto alejandro alex alexis alfonso alfred alfredo alice alicia allen allison alvin amanda amber amy ana andre andrea andres andrew andy angel angela anita ann anna anne annette anthony antonio april ariel armando arnold art arthur arturo ashley austin
  barb barbara barry becky ben benito benjamin bernard bernie beth betty beverly bill billy blake bob bobby bonnie brad bradley brandon brandy brenda brent bret brett brian bridget brittany brooke bruce bryan bryce butch byron
  caleb calvin cameron carl carla carlos carmen carol caroline carrie casey cassie cathy cecil cedric cesar chad charlene charles charlie chase chelsea cheryl chris christian christina christine christopher chuck cindy clarence claudia clay clayton cliff clifford clint clinton clyde cody colin colleen connie connor cory corey courtney craig cristian crystal curt curtis cynthia
  dale damon dan dana daniel danielle danny darin darla darlene darrell darren daryl dave david dawn dean deb debbie deborah debra dee denise dennis derek derrick diana diane diego dolores dominic don donald donna doreen doris dorothy doug douglas drew duane dustin dwayne dwight dylan
  earl ed eddie edgar eduardo edward edwin efrain eileen elaine elena eli elias elizabeth ellen emilio emily emma enrique eric erica erik erin ernest ernesto ernie esteban ethan eugene eva evan evelyn
  felipe felix fernando florence floyd frances francisco frank franklin fred freddy frederick
  gabe gabriel gail garrett gary gavin gene george gerald gerardo gilbert gina gladys glen glenn gloria gordon greg gregory guillermo gus gustavo
  hank hannah harold harry harvey hector heather heidi helen henry herb herbert herman holly homer howard hugh hugo humberto
  ian ignacio irene isaac isabel ismael israel ivan
  jack jackie jacob jaime jake james jamie jan jane janet janice jared jason javier jay jean jeanette jeff jeffrey jen jenna jennifer jenny jeremy jerome jerry jesse jessica jesus jill jim jimmy jo joan joanne joaquin jodi jody joe joel joey johanna john johnny jon jonathan jordan jorge jose joseph josh joshua joyce juan juanita judy julia julian julie julio justin
  karen karl kate katherine kathleen kathy katie kayla keith kelly ken kendra kenneth kenny kent kerry kevin kim kimberly kirk kris kristen kristin kurt kyle
  lamar larry laura lauren laurie lawrence leah lee leo leon leonard leroy leslie lester lewis liam linda lindsay lisa liz logan lois lonnie loren lorenzo lori lorraine louis lucas lucy luis luke lupe lydia lyle lynn
  mack manny manuel marc marcia marco marcos marcus margaret maria marie mario marisol mark marlene marsha marshall martha martin marty marvin mary mateo matt matthew maureen maurice max megan melanie melissa melvin mercedes michael michele michelle miguel mike mildred miles milton mindy misty mitch mitchell moises molly monica morgan morris
  nancy natalie nate nathan nathaniel neal ned neil nelson nestor nicholas nick nicole noah noel nora norm norma norman
  olga oliver olivia omar orlando oscar owen
  pablo pam pamela pat patricia patrick patty paul paula pedro peggy pete peter phil philip phillip phyllis preston
  rachel rafael ralph ramiro ramon randall randy raul ray raymond rebecca regina reggie renee rene ricardo rich richard rick ricky riley rob robbie robert roberta roberto robin rocio rodney rodolfo roger roland ron ronald ronnie rosa rosario rose rosemary ross roy ruben ruby rudy russ russell rusty ruth ryan
  sal sally salvador sam samantha sammy samuel sandra sandy santiago santos sara sarah saul scott sean sergio seth shane shannon sharon shaun shawn sheila shelly sheri sherry shirley sid silvia simon sofia sonia spencer stacey stacy stan stanley stella stephanie stephen steve steven stewart stuart sue susan suzanne sylvia
  tammy tanner tanya tara ted teresa terrence terri terry theresa thomas tiffany tim timothy tina todd tom tomas tommy toni tony tonya tracy travis trent trevor trey tricia trisha troy tyler
  valerie vanessa vern vernon veronica vic vicki vickie victor victoria vince vincent virginia vivian
  wade wallace wally walt walter wanda warren wayne wendy wes wesley will willie wilma
  xavier yolanda yvonne zach zachary`.trim().split(/\s+/),
);

const isKnown = (word: string) => isFiller(word) || isEveryday(word) || isTrade(word);

/** Whether a row holds somebody's name and nothing else: "Mike", "Mike T.", "Mike O'Brien". */
export function isNameRow(row: string): boolean {
  if (!/^[A-Z][a-z]{1,14}(?: [A-Z](?:\.|[A-Za-z'-]{1,20}\.?)?){0,2}[.,!]?$/.test(row)) return false;
  const [first, ...rest] = row.toLowerCase().replace(/[.,!]/g, "").split(" ");
  return FIRST_NAMES.has(first) && rest.every((word) => word.length === 1 || !isKnown(word));
}

/** The same for a name that few have, as long as it has a first and a last part: "Kyrylo Bondar". Phones write them small. */
export function isPerson(row: string): boolean {
  const words = row.replace(/[.,!]$/, "").split(" ");
  if (isNameRow(words.map((word) => word.slice(0, 1).toUpperCase() + word.slice(1)).join(" "))) return true;
  return words.length > 1 && words.length < 4 && words.every((word) => /^\p{Lu}[\p{L}.'-]{0,20}$/u.test(word) && !isKnown(word.toLowerCase()));
}

const THANKS = String.raw`(?:(?:many|much) )?(?:thanks|thank you|thx|tks|ty|gracias)(?: (?:again|much|a lot|a bunch|so much|very much|in advance))?|(?:(?:kind|warm|best) )?regards|best|sincerely|cheers|respectfully|saludos`;
/** "Thanks, Mike" signs. "Thanks Mike" may as well speak to him. */
const SIGNED = new RegExp(String.raw`^(?:(?:${THANKS}) ?[,.!-][,.! -]{0,3}|[-~\s]{1,4})`, "i");
const SIGN_OFF = new RegExp(String.raw`^(?:${THANKS}|sent)\b`, "i");

/** What stands beside the name in one row: "Mike Dorsey | Dorsey Mechanical", "Mike Dorsey, Foreman". */
const APART = /\s*[|\u2022\u00b7;]\s*|\s+[-\u2013\u2014/]\s+|\s{3,}|,\s*(?!(?:jr|sr|ii|iii)\b)/i;
/** And where to reach them: "Mike Dorsey 815-555-0113", "Mike c: (815) 555-0113". */
const REACHED_AT = /[\s,]+(?:(?:cell|ph|phone|tel|office|direct|mobile|[com])[:.]?\s*)?(?:\(?\d{3}\)?[ .-]{0,2}\d{3}[ .-]?\d{4}|\S+@\S+).*$/i;
/** "Mike (Red) Dorsey", "Mike "Red" Dorsey". */
const NICKNAME = /\s*(?:\([^()]{1,16}\)|["\u201c][^"\u201c\u201d]{1,16}["\u201d])/g;
const FIRM =
  /^(?:mechanical|electric|electrical|electronics|heating|cooling|air|plumbing|hvac|hvacr|refrigeration|services?|contractors?|contracting|supply|supplies|inc|llc|corp|corporation|co|company|ltd|group|builders?|construction|properties|property|management|schools?|district|church|hospital|county|city|village|township|farms?|apartments?|industries|industrial|systems|solutions|enterprises|partners|associates|sons|bros|brothers|mfg|manufacturing|homes|realty|dairy|foods|restaurant|hotel|center|university|college|clinic|dental)$/;
/** What they do, or what is on the phone they do it with. */
const OFFICE =
  /^(?:manager|foreman|superintendent|supervisor|buyer|purchasing|procurement|estimator|estimating|owner|president|vp|director|coordinator|dept|department|team|office|shop|payable|receivable|accounts|accounting|maintenance|facilities|operations|technician|tech|engineer|parts|counter|sales|service|sent|iphone|android|phone|cell|fax|attached|page|quote|order|request|po|rfq)$/;
const LINKS = /^(?:and|&|de|la|del|van|von|der|jr|sr|ii|iii)$/;

/** A name as it is written on an envelope, and whether we know the first part of it. */
function personIn(words: string): { name: string; known: boolean } | null {
  const name = words.replace(NICKNAME, " ").replace(/\s+/g, " ").replace(/^[\s"'-]+|[\s"',!-]+$/g, "").replace(/(?<=\p{Ll})\.$/u, "");
  const parts = name.split(" ");
  if (parts.length > 5 || !parts.every((part) => /^\p{L}[\p{L}.'\u2019-]{0,20}$/u.test(part) || part === "&")) return null;
  const small = parts.map((part) => plain(part).replace(/\./g, ""));
  if (small.some((part) => FIRM.test(part) || OFFICE.test(part)) || SIGN_OFF.test(name)) return null;
  const known = FIRST_NAMES.has(small[0]);
  // "mike dorsey" and "MIKE DORSEY": a phone or a habit. Any other word without a capital is no name.
  if (name === name.toLowerCase() || (name === name.toUpperCase() && name.length > 3)) {
    return known && parts.length < 5 ? { name: name.toLowerCase().split(" ").map((part) => (LINKS.test(part) ? part : part.replace(/(?<=^|[-'\u2019])\p{L}/gu, (letter) => letter.toUpperCase()))).join(" "), known } : null;
  }
  if (!parts.every((part, k) => /^\p{Lu}/u.test(part) || (k > 0 && LINKS.test(part.toLowerCase())))) return null;
  return known || !small.some((part) => part.length > 1 && !LINKS.test(part) && isKnown(part)) ? { name, known } : null;
}

/**
 * Who signed, by the first rows of a signature: "Mike Torres", "- Mike", "Thanks,
 * Mike", "Mike Dorsey, Dorsey Mechanical", or the second row of a card that starts
 * with the firm. `isFirm` knows the accounts by name, and `isUs` knows us.
 */
export function signerIn(rows: string[], isFirm: (name: string) => boolean, isUs: (name: string) => boolean): string | null {
  const found = rows.flatMap((row) =>
    row.trim().replace(SIGNED, "").replace(REACHED_AT, "").split(APART).flatMap((part) => personIn(part) ?? []),
  );
  const people = found.filter(({ name }) => !isFirm(name) && !isUs(name));
  return (people.find(({ known }) => known) ?? people[0])?.name ?? null;
}
