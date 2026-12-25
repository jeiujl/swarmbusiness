import {
  CHANGE_BOOKING,
  FRONT_DESK,
  IS_THIS_A_PERSON,
  LEGAL_THREAT,
  UPSET,
  WANTS_PERSON,
} from "@/lib/sim/understand/everyone";
import { FAR_AWAY } from "@/lib/sim/understand/places";
import { toNumber } from "@/lib/sim/understand/match";
import { type Facts, type Topic, type Trade, type Worth, say } from "@/lib/sim/understand/types";

const CLEAN =
  "(?:clean|cleaned|cleaner|cleaners|cleaning|cleanup|janitor|janitorial|custodial|custodian|housekeeping|sanitize|sanitizing|disinfect\\w*|limpieza|limpi(?:ar|an|en|a|amos))";
const HOME =
  "(?:house|home|apartment|apt|condo|townhouse|townhome|duplex|airbnb|air bnb|vrbo|bnb|casa|apartamento|departamento)";
const OFFICE_BITS = "(?:office|offices|suite|suites|building|workplace|conference room|conf room|breakroom|break room|cubicles|oficina|edificio)";
const LETS_US_DOWN =
  "(?:skip|skips|skipped|skipping|miss|misses|missed|missing|no show|never|didnt|doesnt|dont|stopped|terrible|bad|late)";
const OWNER = /owner/i;
const ESTIMATOR = /estimator|account manager|sales/i;
const NIGHTS = /night|operations/i;

/** Sewage, chemicals and people who got hurt. Nobody waits on these, and nobody talks about fault. */
const SAFETY: readonly Topic[] = [
  {
    id: "somebody-hurt",
    outcome: "handoff",
    danger: true,
    pages: true,
    kind: "customer",
    need: "Somebody was hurt in the building",
    reason: "An injury goes to the owner at once. The AI never talks about fault or insurance.",
    tag: "Safety",
    urgency: "now",
    service: /office/i,
    person: OWNER,
    when: [
      "(?:slipped|slip and fall|fell|tripped|burned|injured|injury|hurt|ambulance|hospital|911|resbalo|se cayo)",
      "incident report",
      "(?:fumes|mixed) .. (?:chemicals?|bleach|ammonia)",
      "(?:chemicals?|bleach|ammonia|cleaner) .. (?:sick|dizzy|cough\\w*|eyes|skin|burn\\w*|breathe)",
      "(?:sick|dizzy|cough\\w*) .. (?:chemicals?|fumes|smell|bleach)",
    ],
    unless: [
      "(?:doesnt|didnt|dont|wont|not|wouldnt) hurt",
      "hurt (?:to ask|our|my) ?(?:budget|floors?|wallet)?",
      "(?:medical|urgent care|hospital) .. (?:office|clinic|building|suite) .. (?:clean|cleaned|cleaning|nights?)",
      "(?:fell|slipped) (?:through|behind|off the)",
    ],
    reply: say(
      "Thank you for telling us right away. {who}, the owner, is calling you now. If anyone needs medical care, please call 911 first and keep the area blocked off.",
      "Gracias por avisar enseguida. {who}, de la dirección, le está llamando ahora. Si alguien necesita atención médica, llame primero al 911 y no deje pasar a nadie.",
    ),
  },
  {
    id: "sewage",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Sewage or flooding",
    reason: "Dirty water is a health problem, so the person on call answers now.",
    tag: "Safety",
    urgency: "now",
    service: /carpet/i,
    person: NIGHTS,
    when: [
      "(?:sewage|sewer|feces|raw waste|aguas negras)",
      "(?:toilet|toilets|bathroom|restroom|drain) .. (?:backed up|backing up|overflow\\w*|flooded|flooding|out in|all over|se tapo|desbordo)",
      "(?:flood|flooded|flooding|standing water|burst pipe|pipe burst|inundad[oa]|inundacion)",
      "(?:water|agua) .. (?:pouring|gushing|coming (?:in|through|out)|everywhere|all over|dripping|ceiling)",
    ],
    reply: say(
      "Please keep everyone out of that area and don't walk through it. {who} is on call and will ring you from {phone} about getting somebody there or to a water-damage company.",
      "Por favor no deje pasar a nadie por ahí. {who} está de guardia y le llamará desde el {phone} para mandar a alguien o pasarle con una compañía de daños por agua.",
    ),
  },
];

/** Whoever already has us in the building. */
const FOR_A_PERSON: readonly Topic[] = [
  {
    id: "doors-and-alarms",
    outcome: "handoff",
    pages: true,
    kind: "customer",
    need: "Door, key or alarm problem",
    reason: "Doors, keys and alarms go to a person every time, at any hour.",
    urgency: "now",
    service: /office/i,
    person: NIGHTS,
    when: [
      "(?:set|setting|arm|disarm) .. alarm",
      "(?:door|doors|gate|building) .. (?:unlocked|open|propped|left open|not locked|wasnt locked)",
      "(?:alarm|alarms) .. (?:went off|going off|off|not set|wasnt set|called|company|co|code)",
      "(?:key|keys|badge|badges|fob|fobs|access code|codes) .. (?:lost|missing|return|new|change|changed|deactivate|not working)",
      "(?:lost|missing|return|need|change) .. (?:key|keys|badge|badges|fob|access code)",
      "(?:locked out|who (?:had|has|was in) the building|who locked up)",
    ],
    reply: say(
      "Got it. I've paged {who} with this, and you'll get a call from {phone} in a minute. Is anyone at the building right now?",
      "Entendido. Ya le avisé a {who}, y le llamarán desde el {phone} en un momento. ¿Hay alguien en el edificio ahora?",
    ),
  },
  {
    id: "something-missing",
    outcome: "handoff",
    kind: "customer",
    need: "Something is missing",
    reason: "Missing property goes to the owner only, and nobody else sees the thread first.",
    tag: "Complaint",
    urgency: "now",
    service: /office/i,
    person: OWNER,
    when: [
      "(?:cash|money|laptop|purse|wallet|phone|jewelry|check|checks|tablet|computer|something|things|items?|dinero) .. (?:missing|gone|stolen|disappeared|taken|falta|robaron)",
      "(?:missing|stolen|stole|theft|took|robo|robaron) .. (?:cash|money|laptop|purse|wallet|desk|drawer|computer|dinero)",
      "(?:theft|stolen|stealing|accusing)",
    ],
    unless: ["(?:trash|garbage) .. missed"],
    reply: say(
      "Thank you for coming to us with this. I've sent it to {who}, the owner, and nobody else. You'll get a call {when}.",
      "Gracias por decírnoslo. Se lo pasé a {who}, de la dirección, y a nadie más. Le llamará {when}.",
    ),
  },
  {
    id: "bid-package",
    outcome: "handoff",
    need: "Formal bid, several buildings",
    reason: "A formal bid has dates, forms and many buildings, so the estimator answers.",
    tag: "RFP",
    urgency: "this_week",
    service: /office/i,
    person: ESTIMATOR,
    worth: { value: 0, note: "Priced from the bid documents" },
    when: [
      "(?:rfp|rfq|rfps|request for proposals?|pre ?bid|intent to bid|bid package|sealed bids?|solicitation|scope of work document)",
      "(?:[2-9]|\\d\\d+|two|three|four|five|six|seven|eight|nine|ten|several|multiple|all our|all of our) (?:\\w+ )?(?:buildings|locations|sites|branches|stores|campuses|properties)",
      "(?:taking|accepting|requesting|collecting|soliciting) (?:proposals|bids)",
      "(?:background checks?|drug (?:test|screen)\\w*|security clearance|prevailing wage)",
    ],
    reply: say(
      "Thanks, I've passed this to {who}, our estimator, who confirms bids. You'll hear back {when}. Please send the documents and the deadline to this number or by email.",
      "Gracias, se lo pasé a {who}, de presupuestos, que confirma las licitaciones. Le contestará {when}. Mande los documentos y la fecha límite a este número.",
    ),
  },
  {
    id: "insurance-certificate",
    outcome: "handoff",
    kind: "customer",
    need: "Needs an insurance certificate",
    reason: "The wording on a certificate has to be right, so the office sends it.",
    urgency: "this_week",
    service: /office/i,
    person: ESTIMATOR,
    when: [
      "(?:additional insured|additionally insured|waiver of subrogation|certificate holder)",
      "(?:send|need|email|updated|new|renew\\w*) .. (?:coi|certificate of insurance|insurance certificate|w ?9)",
    ],
    // "I'll need your COI before anybody walks it" is a building up for bid.
    unless: ["(?:bids?|quotes?|walk|walks|walk ?through|contract is up|contracts up)"],
    reply: say(
      "Of course. {who} sends those so the wording is right. Please text the exact name and address that should be on it.",
      "Claro. {who} los manda para que el texto quede bien. Por favor escriba el nombre y la dirección exactos que deben aparecer.",
    ),
  },
  {
    id: "leaving",
    outcome: "handoff",
    kind: "customer",
    need: "Giving notice",
    reason: "A client who is leaving gets a call from the owner, not a text.",
    urgency: "now",
    service: /office/i,
    person: OWNER,
    when: [
      "(?:30|60|90|thirty|sixty|ninety) days? notice",
      "(?:giving|give|our|my) (?:you |yall )?(?:our |my )?notice",
      "(?:cancel|cancelling|canceling|end|ending|terminate|terminating|stop) .. (?:service|contract|agreement|cleaning)",
      "(?:going|went|switching|switched) (?:with|to) (?:another|a different|a national|someone else|a new)",
    ],
    unless: ["(?:current|old|our|my|last) (?:company|cleaner|cleaners|service|guy|crew|vendor)"],
    reply: say(
      "Thank you for telling us, and for having us. I've let {who} know, who will call you {when} about the last night and the keys.",
      "Gracias por avisarnos y por la confianza. Ya le avisé a {who}, que le llamará {when} por la última noche y las llaves.",
    ),
  },
  {
    id: "live-proposal",
    outcome: "handoff",
    need: "Pushing back on a proposal price",
    reason: "A price on a live proposal is the estimator's to change, never the AI's.",
    urgency: "now",
    service: /office/i,
    person: ESTIMATOR,
    when: [
      "\\$?\\d{3,5} (?:a month |per month |monthly )?(?:instead of|rather than|not|vs) \\$?\\d{3,5}",
      "(?:your|the|yalls) (?:proposal|bid|quote|price|number) .. (?:high|higher|lower|too much|down|budget|board|cheaper|match)",
      "(?:come down|do better|sharpen|lower) .. (?:price|number|bid|quote|on it|on that)",
      "(?:can|could|would) (?:you|yall) do (?:it for )?\\$?\\d{3,5}",
    ],
    reply: say(
      "Thanks. {who} put that number together and is the one who can change it. I've passed this on, and you'll get a call {when}.",
      "Gracias. {who} preparó ese precio y es quien puede cambiarlo. Ya se lo pasé, y le llamará {when}.",
    ),
  },
  {
    id: "complaint",
    outcome: "handoff",
    kind: "customer",
    need: "Client unhappy with last night",
    reason: "A complaint from a building we clean goes to a person, not back into questions.",
    tag: "Complaint",
    urgency: "now",
    service: /office/i,
    person: NIGHTS,
    when: [
      "(?:(?:your|yalls|yall|the) )?(?:crew|crews|cleaner|cleaners|people|guys|girls|team|staff|lady|night crew|\\w+ crew) .. (?:didnt|did not|never|missed|forgot|skipped|left|no show|broke|wont)",
      "(?:you|yall|you guys) (?:missed|skipped|forgot|didnt|never|left)",
      "(?:trash|trashcans?|restrooms?|bathrooms?|toilets?|floors?|breakroom|kitchen|lobby) .. (?:not|wasnt|werent|didnt|never|still) .. (?:emptied|cleaned|done|taken|mopped|vacuumed|dirty|full)",
      "(?:nobody|no one|crew) .. (?:showed|came|show up) .. (?:last night|tonight|again|friday|monday)",
      "(?:again|third time|second time|every week) .. (?:missed|dirty|not clean)",
    ],
    unless: ["(?:current|old|other|our|my|last|previous) (?:company|cleaner|cleaners|service|cleaning|guy|crew|vendor|janitor)"],
    reply: say(
      "I'm sorry about that. I've sent this to {who}, who runs the crews and will call you {when}. A photo helps if you have one.",
      "Lo siento. Se lo pasé a {who}, que está a cargo de los equipos y le llamará {when}. Si tiene una foto, ayuda.",
    ),
  },
  {
    id: "on-shift",
    outcome: "handoff",
    pages: true,
    kind: "other",
    need: "Trying to reach somebody on shift",
    reason: "An employee or their family gets the supervisor, right away.",
    tag: "Staff",
    urgency: "now",
    service: /office/i,
    person: NIGHTS,
    when: [
      "(?:my|our) (?:wife|husband|mom|mother|dad|son|daughter|sister|brother|esposa|esposo|mama) .. (?:works|working|on shift|trabaja)",
      "(?:i work|im working|my shift|call(?:ing)? (?:out|in sick)|cant make (?:it to )?(?:my shift|work)|no puedo ir a trabajar)",
      "(?:my (?:paycheck|check|hours|schedule|w2|w 2))",
      "(?:have|tell|ask) (?:him|her|\\w+) (?:to )?call (?:me|home|his|her)",
    ],
    unless: ["i work (?:at|for|in) (?:a|an|the)"],
    reply: say(
      "Okay, I'm getting this to {who} now, who can reach the crew. If it's an emergency, please say so and I'll mark it.",
      "Bien, se lo paso ahora a {who}, que puede hablar con el equipo. Si es una emergencia, dígamelo y lo marco.",
    ),
  },
];

const DECLINED: readonly Topic[] = [
  {
    id: "home",
    outcome: "declined",
    need: "House cleaning",
    reason: "Commercial buildings only, so they were pointed to a house cleaner.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /office/i,
    when: [
      `(?:my|our|a|the|this|mi|1|2|3|4|5|two|three|one) (?:\\w+ )?${HOME}`,
      "(?:[1-6]|one|two|three|four|five) (?:bed|bedroom|bedrooms|br|recamaras?|cuartos)",
      `${CLEAN} .. ${HOME}`,
      `${HOME} .. ${CLEAN}`,
      "(?:maid|maids|house ?cleaning|house ?cleaner|house ?keeper|residential|move out clean .. apartment)",
      "(?:laundry|dishes|baby ?sit\\w*)",
    ],
    unless: [
      "(?:home office|home health|nursing home|funeral home|retirement home|model homes?|open house|warehouse|fellowship|club ?house|apartment (?:complex|building|community|lobby)|condo (?:building|association|lobby)|builder)",
      `(?:${OFFICE_BITS.slice(3, -1)}|church|school|gym|store|clinic|restaurant|shop) .. ${CLEAN}`,
    ],
    reply: say(
      "Thanks for asking. We only clean commercial buildings, so a house cleaner is a better fit. Local neighborhood groups are a good place to find one people trust.",
      "Gracias por preguntar. Solo limpiamos edificios comerciales, así que le conviene alguien que limpie casas. En los grupos de vecinos suelen recomendar buenas personas.",
    ),
  },
  {
    id: "kitchen-hood",
    outcome: "declined",
    need: "Kitchen hood or duct cleaning",
    reason: "Hoods and ducts need a certified specialist. They were told fast, because the fire marshal won't wait.",
    tag: "Not work we do",
    urgency: "this_week",
    service: /office/i,
    when: ["(?:hood|hoods|vent hood|exhaust hood|fryer|fryers|grease trap|ducts?|duct ?work|air ducts?|hvac cleaning|dryer vents?|chimney|campana|ductos)"],
    // A bakery that wants its floors done three nights a week and also asks about the hood is a client.
    unless: ["(?:nights?|noches|times|veces) .. (?:week|semana)", "(?:floors?|restrooms?|pisos?|banos?)"],
    reply: say(
      "We don't do hoods or ducts, and with a deadline I don't want to hold you up. Look for a certified kitchen exhaust cleaner today and ask for the report the fire marshal needs.",
      "No limpiamos campanas ni ductos, y con esa fecha no quiero hacerle perder tiempo. Busque hoy una compañía certificada en campanas y pida el reporte que exige el inspector.",
    ),
  },
  {
    id: "mold",
    outcome: "declined",
    need: "Mold or hazardous cleanup",
    reason: "Mold and hazardous cleanup need a licensed remediation company.",
    tag: "Not work we do",
    urgency: "this_week",
    service: /office/i,
    when: [
      "(?:suicide|mold|moldy|mildew|black stuff|moho|asbestos|lead paint|biohazard|blood|crime scene|trauma|body|hoard\\w*|needles?|meth)",
      "death .. (?:scene|cleanup|clean|cleaned)",
      "(?:rats?|mice|roaches|bed ?bugs|pest|exterminat\\w*)",
    ],
    unless: ["(?:body shop|auto body|student body|blood (?:lab|bank|draw))"],
    reply: say(
      "That needs a licensed remediation company, and we don't test for it or remove it. Please keep people away from it for now. Once it's cleared, we're glad to do the cleaning after.",
      "Eso necesita una compañía de remediación con licencia; nosotros no hacemos pruebas ni lo quitamos. No deje que se acerquen por ahora. Cuando esté resuelto, con gusto hacemos la limpieza.",
    ),
  },
  {
    id: "high-glass",
    outcome: "declined",
    need: "High-rise window work",
    reason: "Rope access and swing stages need a high-rise crew.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /window/i,
    when: [
      "(?:rope access|swing stage|bosun\\w*|high ?rise|scaffold\\w*|boom lift)",
      "(?:[6-9]|\\d\\d|six|seven|eight|nine|ten|twelve|fifteen|twenty) (?:story|stories|floors) .. (?:glass|windows?|exterior)",
      "(?:exterior|outside) (?:glass|windows) .. (?:[6-9]|\\d\\d) (?:story|stories|floors)",
    ],
    reply: say(
      "Thanks for asking. We do storefront and low windows, but not rope access or swing stage work. A high-rise window company is the right call, and ask to see their insurance first.",
      "Gracias por preguntar. Hacemos vitrinas y ventanas bajas, pero no trabajo con cuerdas ni andamios. Le conviene una compañía de ventanas de altura; pida ver su seguro primero.",
    ),
  },
  {
    id: "not-offered",
    outcome: "declined",
    kind: "other",
    need: "Not building cleaning",
    reason: "This company cleans commercial buildings and nothing else, so they were told straight away.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /office/i,
    when: [
      "(?:clean|detail|wash) .. (?:car|cars|truck|trucks|van|fleet|boat|rv)",
      "(?:(?:pressure|power|soft) wash\\w*|car wash|auto detail\\w*|lawn|landscap\\w*|mowing|snow removal|painting|handyman|plumb\\w*|roof (?:cleaning|wash)|pool|catering|security guards?|dry cleaning)",
    ],
    unless: ["(?:office|offices|building|suite|warehouse|dealership|showroom|lobby|church) .. (?:clean|cleaned|cleaning|nights?|sq)"],
    reply: say(
      "Thanks for asking. We clean commercial buildings, floors and low windows, so that one isn't for us.",
      "Gracias por preguntar. Limpiamos edificios comerciales, pisos y ventanas bajas, así que eso no lo hacemos.",
    ),
  },
  {
    id: "cash-cleaner",
    outcome: "declined",
    kind: "other",
    need: "Wants one person paid in cash",
    reason: "This is a company with insured crews, not a person for hire.",
    urgency: "flexible",
    service: /office/i,
    when: [
      "(?:pay|paid|paying) .. (?:cash|under the table|off the books)",
      "(?:just|only) (?:one|a) (?:person|lady|girl|woman|guy) .. (?:cash|cheap|\\$?\\d+ an hour)",
      "(?:cash|off the books) .. (?:cleaner|lady|girl|person)",
    ],
    reply: say(
      "Thanks for asking. We're a company with insured, employed crews, so we can't send one person for cash. If you'd like a price for regular service, we walk the building for free.",
      "Gracias por preguntar. Somos una compañía con personal asegurado, así que no mandamos a una persona por efectivo. Si quiere precio por servicio fijo, vemos el edificio gratis.",
    ),
  },
];

const VISITS_A_MONTH = [0, 4.33, 8.67, 13, 17.33, 21.67, 26, 30.33];
const number = (facts: Facts, key: string) =>
  Number(facts.get(key)?.value.replace(/[^\d.]/g, "")) || undefined;

/** The value on the board is the first year, the way every cleaning contract is counted here. */
function firstYear(monthlyPrice: number, isMeasured: boolean): Worth {
  const rounded = Math.round(monthlyPrice / 5) * 5;
  const said = `$${rounded.toLocaleString("en-US")} a month`;
  return { value: rounded * 12, note: isMeasured ? `About ${said}` : `A guess at ${said}` };
}

/** Hours a night, times nights, times the hourly bill rate: how this trade really prices a building. */
function monthly(
  facts: Facts,
  { usualFeet, feetAnHour, rate, usualNights = 3 }: { usualFeet: number; feetAnHour: number; rate: number; usualNights?: number },
): Worth {
  const feet = number(facts, "size") ?? usualFeet;
  const nights = Math.min(7, number(facts, "nights") ?? usualNights);
  const price = (feet / feetAnHour) * VISITS_A_MONTH[nights] * rate;
  return firstYear(Math.max(400, price), facts.has("size") && facts.has("nights"));
}

const byTheFoot = (usualFeet: number, rate: number, minimum: number) => (facts: Facts) => ({
  value: Math.max(minimum, Math.round((number(facts, "size") ?? usualFeet) * rate)),
  note: facts.has("size") ? "One-time" : "One-time, a guess until it's seen",
});

const BUILDING_FIRST = ["space", "size", "nights", "current", "start"] as const;

const BOOKED: readonly Topic[] = [
  {
    id: "day-porter",
    outcome: "booked",
    need: "Day porter",
    about: say("a day porter", "una persona de limpieza durante el día"),
    urgency: "now",
    service: /porter/i,
    visit: "walkthrough",
    asks: ["start", "current"],
    worth: firstYear(2600, true),
    when: ["(?:day ?porter|porter|matron|attendant)"],
  },
  {
    id: "after-construction",
    outcome: "booked",
    need: "Clean after construction",
    about: say("the final clean", "la limpieza final"),
    urgency: "now",
    service: /construction/i,
    visit: "site-visit",
    asks: ["size", "restrooms"],
    worth: byTheFoot(9000, 0.38, 600),
    when: [
      "(?:final clean|rough clean|post construction|after construction|construction (?:clean|cleaning|cleanup)|upfit|up fit|build ?out|punch list|drywall dust|superintendent)",
      "(?:remodel|renovation|construction|obra) .. (?:clean|cleaned|cleaning|cleanup|dust|limpieza)",
    ],
  },
  {
    id: "floors",
    outcome: "booked",
    need: "Strip and wax floors",
    about: say("the floors", "los pisos"),
    service: /strip|vct|floor/i,
    visit: "floor-look",
    asks: ["size", "due"],
    worth: byTheFoot(2400, 0.52, 500),
    when: [
      "(?:vct|strip and wax|strip and refinish|stripped and waxed|strip .. wax|scrub and recoat|recoat|buff|burnish|wax|waxed|waxing|encerar|pulir)",
      "(?:tile|floor|floors) .. (?:yellow|yellowed|dull|scuffed|shine|refinish\\w*)",
    ],
  },
  {
    id: "carpet",
    outcome: "booked",
    need: "Carpet cleaning",
    about: say("the carpet", "la alfombra"),
    service: /carpet/i,
    visit: "floor-look",
    asks: ["size", "due"],
    worth: byTheFoot(3100, 0.16, 250),
    when: [
      "(?:carpet|carpets|rug|rugs|alfombra) .. (?:clean|cleaned|cleaning|shampoo\\w*|extract\\w*|stain|stains|stained|coffee|spill|spilled|dirty|gross|bad|nasty|filthy|rough|smells|limpiar)",
      "(?:clean|shampoo|extract|look at|stain|stains|spill|spilled) .. (?:carpet|carpets|rug|rugs|alfombra)",
    ],
    unless: ["(?:mostly|all|some|part|half) carpet", "(?:nights?|times|x|days) a week", "\\d x"],
  },
  {
    id: "windows",
    outcome: "booked",
    need: "Windows on a schedule",
    about: say("the windows", "las ventanas"),
    urgency: "flexible",
    service: /window/i,
    visit: "first-service",
    asks: ["panes", "due"],
    worth: { value: 1690, note: "$65 a visit, every 2 weeks" },
    when: ["(?:storefront|store front|windows?|glass|panes?|vitrinas?|ventanas?)"],
    unless: [`${CLEAN} .. (?:office|offices|building|suite|church|clinic)`],
  },
  {
    id: "common-areas",
    outcome: "booked",
    need: "Common areas of a building",
    about: say("the common areas", "las áreas comunes"),
    service: /office/i,
    visit: "walkthrough",
    asks: ["nights", "restrooms", "due"],
    // Lobbies, halls and shared restrooms are about 30% of a building.
    worth: (facts) => {
      const feet = (number(facts, "size") ?? 32000) * 0.3;
      const nights = Math.min(7, number(facts, "nights") ?? 5);
      const price = (feet / 2923) * VISITS_A_MONTH[nights] * 32;
      return firstYear(price, facts.has("size") && facts.has("nights"));
    },
    when: [
      "(?:common areas?|property manager|multi ?tenant|clubhouse|areas comunes)",
      "apartment (?:complex|building|community|lobby)",
      "i manage .. (?:building|buildings|property|properties|complex)",
    ],
  },
  {
    id: "medical",
    outcome: "booked",
    need: "Medical or dental office cleaning",
    about: say("cleaning your practice", "la limpieza de su consultorio"),
    service: /medical|dental/i,
    visit: "walkthrough",
    asks: BUILDING_FIRST,
    worth: (facts) => {
      const rooms = number(facts, "rooms");
      return monthly(facts, { usualFeet: (rooms ?? 5) * 520, feetAnHour: 2080, rate: 36, usualNights: 4 });
    },
    when: ["(?:dental|dentist|orthodont\\w*|medical|doctors? office|clinic|urgent care|surgery center|pediatric\\w*|optometr\\w*|vet|veterinary|patient|exam rooms?|ops|operatories|clinicas?|consultorios?)"],
  },
  {
    id: "childcare",
    outcome: "booked",
    need: "Childcare center cleaning",
    about: say("cleaning the center", "la limpieza del centro"),
    urgency: "now",
    service: /child|school|church/i,
    visit: "walkthrough",
    asks: BUILDING_FIRST,
    worth: (facts) => {
      const rooms = number(facts, "rooms");
      return monthly(facts, { usualFeet: (rooms ?? 10) * 840, feetAnHour: 2400, rate: 32, usualNights: 5 });
    },
    when: ["(?:child ?care|day ?care|preschool|pre school|montessori|school|classrooms?|guarderia|escuela)"],
  },
  {
    id: "church",
    outcome: "booked",
    need: "Church cleaning",
    about: say("cleaning the church", "la limpieza de la iglesia"),
    urgency: "flexible",
    service: /child|school|church/i,
    visit: "walkthrough",
    asks: BUILDING_FIRST,
    worth: (facts) => monthly(facts, { usualFeet: 14000, feetAnHour: 4667, rate: 34, usualNights: 2 }),
    when: ["(?:church|chapel|temple|sanctuary|fellowship hall|synagogue|mosque|iglesia|templo)"],
  },
  {
    id: "warehouse",
    outcome: "booked",
    need: "Warehouse cleaning",
    about: say("cleaning the warehouse", "la limpieza de la bodega"),
    service: /warehouse|industrial/i,
    visit: "walkthrough",
    asks: BUILDING_FIRST,
    // Restrooms and breakrooms take most of the time in a warehouse, not the open floor.
    worth: (facts) => {
      const feet = Math.min(number(facts, "size") ?? 1500, 6000) + (number(facts, "restrooms") ?? 2) * 425;
      const nights = Math.min(7, number(facts, "nights") ?? 5);
      const price = (feet / 1280) * VISITS_A_MONTH[nights] * 32;
      return firstYear(price, facts.has("size") && facts.has("nights"));
    },
    when: ["(?:warehouse|distribution|manufactur\\w*|plant|factory|industrial|shop floor|bodega|fabrica)"],
  },
  {
    id: "gym-or-shop",
    outcome: "booked",
    need: "Regular cleaning for a business",
    about: say("the cleaning", "la limpieza"),
    service: /office/i,
    visit: "walkthrough",
    asks: BUILDING_FIRST,
    worth: (facts) => monthly(facts, { usualFeet: 5000, feetAnHour: 3100, rate: 34, usualNights: 5 }),
    when: ["(?:gym|fitness|studio|salon|barber ?shop|spa|restaurant|cafe|bar|brewery|store|shop|boutique|showroom|dealership|bank|funeral home|nursing home|home health|gimnasio|tienda|restaurante)"],
  },
  {
    id: "office",
    outcome: "booked",
    need: "Office cleaning",
    about: say("cleaning your office", "la limpieza de su oficina"),
    service: /office/i,
    visit: "walkthrough",
    asks: BUILDING_FIRST,
    worth: (facts) => monthly(facts, { usualFeet: 6000, feetAnHour: 3100, rate: 34 }),
    when: [
      OFFICE_BITS,
      CLEAN,
      "(?:coworking|co working|facility|community center|space)",
      "(?:sq|sf|sqft|square feet|square foot)",
      "(?:nights?|times|x|days) a week",
      "\\d x (?:a |per )?week",
      "(?:walk ?through|walk thru|bid|bids|quote|estimate|cotizacion)",
      "(?:vacuum\\w*|mop\\w*|trash|dusting|restrooms?|bathrooms?)",
    ],
  },
];

const WALK_OFFER = say(
  "We don't price a building until we've seen it. It takes about 30 minutes. {expert} can walk it {offer}. {which}",
  "No damos precio hasta ver el edificio. Toma unos 30 minutos. {expert} puede ir {offer}. {which}",
);

export const cleaning: Trade = {
  vocabulary: `cleaning cleaner janitorial custodial office restroom restrooms bathroom bathrooms
    breakroom kitchenette carpet building warehouse medical dental childcare classrooms church
    fellowship storefront windows construction walkthrough proposal quote estimate insurance
    certificate contract nightly weekly monday tuesday wednesday thursday friday saturday tomorrow
    porter hallway conference lobby square limpieza oficina edificio`.split(/\s+/),
  area: {
    inside: `Charlotte|Uptown|South End|SouthPark|Ballantyne|University City|University area|Steele Creek|Arrowood|Plaza Midwood|NoDa|Dilworth|Matthews|Mint Hill|Pineville|Huntersville|Cornelius|Davidson|Mooresville|Concord|Kannapolis|Harrisburg|Monroe|Indian Trail|Waxhaw|Stallings|Weddington|Gastonia|Belmont|Mount Holly|Cramerton|Fort Mill|Rock Hill|Tega Cay|Indian Land|Lake Wylie|Lancaster|York`.split(
      "|",
    ),
    outside: [
      ...FAR_AWAY.filter((place) => !["Charlotte", "North Carolina", "South Carolina", "Columbus"].includes(place)),
      ...`Raleigh|Durham|Greensboro|Winston Salem|Asheville|Wilmington|Fayetteville|Hickory|Statesville|Salisbury|Columbia|Greenville|Spartanburg|Charleston|Myrtle Beach`.split("|"),
    ],
    zip: /^28[0-2]\d\d$|^297\d\d$/,
    roads: {
      Fairview: "fairview(?: r(?:oa)?d)?",
      Westinghouse: "westinghouse(?: blvd)?",
      Idlewild: "idlewild(?: r(?:oa)?d)?",
      "Tryon Street": "tryon(?: st)?",
      "Providence Road": "providence(?: r(?:oa)?d)?",
      "Independence Boulevard": "independence(?: blvd)?",
      "I-77": "(?:the |i |on )(?:i )?77",
      "I-485": "(?:the |i |on )?485",
    },
  },
  storyTimes: true,
  topics: [
    ...SAFETY,
    ...FOR_A_PERSON,
    ...DECLINED,
    CHANGE_BOOKING,
    LEGAL_THREAT,
    UPSET,
    WANTS_PERSON,
    ...BOOKED,
    IS_THIS_A_PERSON,
  ],
  unclear: {
    id: "unclear",
    outcome: "handoff",
    need: "Not clear yet",
    reason: "The message doesn't say what needs cleaning. The assistant asked one question and let a person know.",
    urgency: "flexible",
    service: /office/i,
    person: FRONT_DESK,
    when: [],
    reply: say(
      "Happy to help. What kind of space is it, and about how many square feet? A guess is fine. {who} can see this too.",
      "Con gusto. ¿Qué tipo de lugar es, y más o menos cuántos pies cuadrados? Un aproximado está bien. {who} también puede ver esto.",
    ),
  },
  tooFar: {
    id: "too-far",
    outcome: "declined",
    need: "Outside the area we serve",
    reason: "Too far for a crew to get to every night.",
    urgency: "flexible",
    service: /office/i,
    when: [],
    reply: say(
      "Thanks for thinking of us. We only take buildings our crews can reach every night, and {place} is too far. A local company will serve you better.",
      "Gracias por pensar en nosotros. Solo tomamos edificios a los que nuestro equipo llega cada noche, y {place} queda muy lejos. Le conviene una compañía local.",
    ),
  },
  details: {
    space: {
      label: "Kind of space",
      find: [
        { when: "(?:dental|dentist|orthodont\\w*)", value: "Dental office" },
        { when: "medical building", value: "Medical building" },
        { when: "(?:medical|clinic|urgent care|doctors? office|pediatric\\w*)", value: "Medical office" },
        { when: "(?:child ?care|day ?care|preschool)", value: "Childcare center" },
        { when: "fellowship hall", value: "Church fellowship hall" },
        { when: "church|iglesia", value: "Church" },
        { when: "warehouse|bodega", value: "Warehouse" },
        { when: "cpa (?:office|firm)?", value: "CPA office" },
        { when: "title office", value: "Title office" },
        { when: "storefront", value: "Storefront" },
        { when: "(gym|fitness studio|salon|restaurant|boutique|store|bank|school|brewery|showroom)", value: ([kind]) => capital(kind) },
        { when: "suites", value: "Office suites" },
        { when: "(?:office|offices|oficina)", value: "Office" },
      ],
      ask: say("What kind of space is it, and about how many square feet? A guess is fine.", "¿Qué tipo de lugar es, y más o menos cuántos pies cuadrados? Un aproximado está bien."),
      answer: { says: say("office, maybe 5000 sq ft", "oficina, como 5000 pies"), noted: "Office, about 5,000 sq ft" },
    },
    size: {
      label: "Size",
      inShort: (size) => size.toLowerCase(),
      find: [
        {
          when: "(\\d|two|three|four|five) suites .. (\\d{3,6}) (?:sf|sq|sqft|square|feet|ft)(?: \\w+)? each",
          value: ([count = "1", feet]) => sayFeet(toNumber(count) * Number(feet)),
        },
        { when: "(\\d{3,7}) (?:sf|sq|sqft|square|feet|ft|pies)", value: ([feet]) => sayFeet(Number(feet)) },
        {
          when: "(?:about |around )?(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|thirty two|forty|fifty) thousand (?:sq|square|feet|foot|ft)",
          value: ([count = ""]) => sayFeet((THOUSANDS[count] ?? toNumber(count)) * 1000),
        },
      ],
      ask: say("About how many square feet is it? A guess is fine.", "¿Más o menos cuántos pies cuadrados son? Un aproximado está bien."),
      answer: { says: say("around 5000", "como 5000"), noted: "About 5,000 sq ft" },
    },
    nights: {
      label: "Nights a week",
      inShort: (nights) => `${nights} ${nights === "1" ? "night" : "nights"} a week`,
      find: [
        { when: "(\\d|one|two|three|four|five|six|seven) (?:x|nights?|times|days) (?:a|per|each|every)? ?(?:week|wk)", value: ([count = ""]) => String(toNumber(count)) },
        { when: "(\\d|una|dos|tres|cuatro|cinco|seis|siete) (?:noches?|veces|vez|dias) (?:por|a la) semana", value: ([count = ""]) => String(toNumber(count)) },
        { when: "(\\d) x (?:weekly|week|wk)", value: ([count = ""]) => count },
        { when: "(?:monday|mon|m) (?:through |thru |to )?(?:friday|fri|f)", value: "5" },
        { when: "(?:monday|mon|m) (?:through |thru |to )?(?:thursday|thurs|th)", value: "4" },
        { when: "(?:daily|every (?:day|night|weeknight)|nightly|each night|todos los dias)", value: "5" },
        { when: "(?:weekly|once a week|every week)", value: "1" },
        { when: "twice a week", value: "2" },
      ],
      ask: say(
        "How many nights a week are you thinking, and is there a time we have to wait until?",
        "¿Cuántas noches por semana, y desde qué hora se puede entrar?",
      ),
      answer: { says: say("3 nights, after 6", "3 noches, después de las 6"), noted: "3" },
    },
    after: {
      label: "Crew can start",
      find: [
        {
          when: "after (1[0-2]|[4-9])(:[0-5]\\d)?(?: ?pm)?(?! (?:years|days|weeks|months|hours|employees|people|workers|kids|staff|rooms))",
          value: ([hour, minutes = ""]) => `After ${hour}${minutes} PM`,
        },
        { when: "after (six thirty|five thirty|six|seven|five|eight)", value: ([hour = ""]) => `After ${HOURS[hour] ?? hour}` },
      ],
    },
    restrooms: {
      label: "Restrooms",
      find: [{ when: "(\\d+|one|two|three|four|five|six|eight|ten) (?:restrooms?|bathrooms?|banos)", value: ([count = ""]) => String(toNumber(count)) }],
      ask: say("How many restrooms, and is it mostly carpet or hard floor?", "¿Cuántos baños tiene, y es más alfombra o piso duro?"),
      answer: { says: say("2 restrooms, mostly carpet", "2 baños, casi todo alfombra"), noted: "2" },
    },
    floor: {
      label: "Floor",
      find: [
        { when: "vct", value: "VCT" },
        { when: "(?:mostly|all) (carpet|tile|hard ?floor|lvt|hardwood)", value: ([kind]) => `Mostly ${kind}` },
      ],
    },
    rooms: {
      label: "Rooms",
      inShort: (rooms) => rooms,
      find: [
        { when: "(\\d+|three|four|five|six|eight|ten|twelve) (?:ops|operatories|chairs)", value: ([count = ""]) => `${toNumber(count)} operatories` },
        { when: "(\\d+|three|four|five|six|eight|ten|twelve) exam rooms", value: ([count = ""]) => `${toNumber(count)} exam rooms` },
        { when: "(\\d+|three|four|five|six|eight|ten|twelve) classrooms", value: ([count = ""]) => `${toNumber(count)} classrooms` },
      ],
    },
    current: {
      label: "Cleaned now?",
      find: [
        { when: "(?:guy|lady|cleaner|cleaners|janitor|company|ours) .. (?:quit|left)", value: "No, the last one quit" },
        { when: `(?:current|our|old|last) (?:company|cleaner|cleaners|service|crew|guy|janitor) .. ${LETS_US_DOWN}`, value: "Yes, and unhappy with them" },
        { when: `(?:company|cleaner|cleaners|service|crew|guy|people) we (?:have|use|got) .. ${LETS_US_DOWN}`, value: "Yes, and unhappy with them" },
        { when: "(?:contract|contracts|agreement) .. (?:up|expires|ends|ending)", value: "Yes, contract is ending" },
      ],
      ask: say("Is somebody cleaning it now, and what's not getting done?", "¿Alguien lo limpia ahora, y qué no está quedando bien?"),
      answer: { says: say("yes, restrooms are never right", "sí, los baños nunca quedan bien"), noted: "Yes, restrooms are the problem" },
    },
    panes: {
      label: "Glass",
      find: [{ when: "(\\d+) panes?", value: ([count]) => `${count} panes` }],
      ask: say("About how many panes, and inside too?", "¿Más o menos cuántos vidrios, y también por dentro?"),
      answer: { says: say("12, both sides", "12, los dos lados"), noted: "12 panes, both sides" },
    },
    start: {
      label: "Start",
      find: [
        { when: "(?:start|starting|begin) .. (?:the |by )?(1st|first|15th|next week|next month|monday)", value: ([when]) => `By ${when === "first" ? "the 1st" : /^\d/.test(when ?? "") ? `the ${when}` : when}` },
        { when: "(?<!call [^.?]*)(?:asap|right away|immediately)", value: "As soon as possible" },
      ],
      ask: say("Who will walk it with us, and when would you want us to start?", "¿Quién nos recibe, y cuándo quiere que empecemos?"),
      answer: { says: say("me, and as soon as you can", "yo, y lo antes posible"), noted: "As soon as possible" },
    },
    due: {
      label: "Has to be done by",
      find: [
        { when: "before (easter|christmas|thanksgiving|labor day|the holidays|school starts)", value: ([day]) => capital(day) },
        { when: "(?:board meeting|event|inspection|opening|grand opening|meeting) (?:is |on )?(?:the |on )?(\\d{1,2}(?:st|nd|rd|th))", value: ([day]) => `The ${day}` },
        { when: "(?:walks it|opens|opening|inspection|due) (?:is |on )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)", value: ([day]) => capital(day) },
        { when: "end of (january|february|march|april|may|june|july|august|september|october|november|december)", value: ([month]) => `End of ${capital(month)}` },
        { when: "inspection any day", value: "Inspection any day" },
      ],
      ask: say("Is there a date it has to be done by?", "¿Hay alguna fecha para la que tiene que estar listo?"),
      answer: { says: say("end of next week", "a finales de la otra semana"), noted: "End of next week" },
    },
    insurance: {
      label: "Paperwork",
      find: [{ when: "(?:coi|certificate of insurance)", value: "Needs our insurance certificate first" }],
    },
    bids: {
      label: "Other bids",
      find: [{ when: "(?:getting|need|want|have) (\\w+) (?:bids|quotes)", value: ([count]) => `${capital(count)} bids` }],
    },
  },
  visits: {
    walkthrough: { title: "Walkthrough", who: ESTIMATOR, minutes: 30, offer: WALK_OFFER },
    "site-visit": {
      title: "Site visit, final clean",
      who: ESTIMATOR,
      minutes: 30,
      offer: say(
        "We need eyes on it before we give a price, and it's quick. {expert} can meet you there {offer}. {which}",
        "Hay que verlo antes de dar precio, y es rápido. {expert} le puede ver ahí {offer}. {which}",
      ),
    },
    "floor-look": {
      title: "Floor walkthrough",
      who: ESTIMATOR,
      minutes: 30,
      offer: say(
        "{expert} needs to see the floor before giving a price. It takes about 30 minutes. I have {offer}. {which}",
        "{expert} tiene que ver el piso antes de dar precio. Toma unos 30 minutos. Tengo {offer}. {which}",
      ),
    },
    "first-service": {
      title: "Window route, first look",
      who: ESTIMATOR,
      minutes: 30,
      offer: say(
        "{expert} can stop by, count the glass and give you a price on the spot. I have {offer}. {which}",
        "{expert} puede pasar, contar los vidrios y darle el precio ahí mismo. Tengo {offer}. {which}",
      ),
    },
  },
  thanks: say("Thanks, that's work we do.", "Gracias, es un trabajo que hacemos."),
  confirmationInSpanish:
    "Listo, la visita es el {slot}. Marisol Fuentes le espera ahí y toma unos 30 minutos. Si necesita cambiarla, responda aquí.",
  price: say(
    "Every building is different, so I won't guess at a price.",
    "Cada edificio es distinto, así que no le quiero adivinar el precio.",
  ),
};

const HOURS: Readonly<Record<string, string>> = {
  ...{ "six thirty": "6:30 PM", "five thirty": "5:30 PM", five: "5 PM", six: "6 PM", seven: "7 PM", eight: "8 PM" },
};
const THOUSANDS: Readonly<Record<string, number>> = { "thirty two": 32, thirty: 30, forty: 40, fifty: 50 };

function sayFeet(feet: number): string {
  return `${feet.toLocaleString("en-US")} sq ft`;
}

function capital(words = ""): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
