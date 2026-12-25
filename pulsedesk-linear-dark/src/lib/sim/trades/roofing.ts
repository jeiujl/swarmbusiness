import {
  CHANGE_BOOKING,
  IS_THIS_A_PERSON,
  LEGAL_THREAT,
  UPSET,
  WANTS_PERSON,
} from "@/lib/sim/understand/everyone";
import { FAR_AWAY } from "@/lib/sim/understand/places";
import { type Topic, type Trade, say } from "@/lib/sim/understand/types";

const HEAT = "(?:heat|heater|heating|furnace|heat pump|boiler|calefaccion|calenton|calentador)";
const COOL =
  "(?:ac|acs|air con|air ?conditioner|air conditioning|central air|cool air|cooling|condenser|aire|aire acondicionado|clima)";
const DOWN =
  "(?:out|off|broke|broken|busted|dead|died|dies|quit|quits|stopped|stops|stop|down|wont|not|isnt|doesnt|didnt|cant|gone|messed up|acting up|no funciona|no sirve|no prende|se descompuso|descompuesto|no calienta|no enfria)";
/** In hours. Longer than this without heat or air and somebody goes out after hours. */
const A_DAY_AND_A_HALF = 36;

/** "roof is 22 years old", or "roof from 2011". */
const howOld = (what: string) => (age: string) =>
  age.startsWith("From") ? `${what} ${age.toLowerCase()}` : `${what} is ${age.toLowerCase()} old`;

const ROOF = "(?:roof|roofs|roofer|roofers|roofing|shingle|shingles|techo|tejado|tejas)";

/** Water, wires and ceilings: the things nobody should wait on. */
const SAFETY: readonly Topic[] = [
  {
    id: "gas",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Smells gas",
    reason: "A gas smell never waits for a text conversation.",
    tag: "Safety",
    urgency: "now",
    service: /^service-call /,
    person: /hvac|heating|air/i,
    when: [
      "(?:smell|smells|smelling|smelled|odor|whiff|huele|olor|oliendo) .. (?:gas|rotten eggs?|sulfur|propane)",
      "(?:gas|propane) (?:leak|leaking|smell|odor|fumes)",
      "gas .. (?:smell|smells|leaking|hissing)",
      "rotten eggs?",
      "fuga de gas",
    ],
    unless: ["(?:no|not|dont|do not|never) (?:smell |have |any |a )*(?:gas|rotten eggs?)(?: smell| leak)?"],
    reply: say(
      "Please get everyone out of the house now and don't touch any switches. From outside, call 911 and your gas company. I've paged {who} at {business}, who is calling you next.",
      "Por favor saque a todos de la casa ahora y no toque ningún interruptor. Desde afuera, llame al 911 y a su compañía de gas. Ya le avisé a {who} de {business}, que le va a llamar.",
    ),
  },
  {
    id: "carbon-monoxide",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Carbon monoxide alarm",
    reason: "A carbon monoxide alarm means get out first and talk later.",
    tag: "Safety",
    urgency: "now",
    service: /^service-call /,
    person: /hvac|heating|air/i,
    when: [
      "carbon monoxide",
      "monoxide",
      "monoxido",
      "(?:co|co2|gas) (?:alarm|detector|monitor)",
      "(?:alarm|detector) .. (?:furnace|heater)",
      "(?:furnace|heater|heat) .. (?:dizzy|headaches?|nausea|nauseous|sick)",
      "(?:dizzy|headaches?|nausea|nauseous|sick(?! of)) .. (?:furnace|heater|heat)",
    ],
    reply: say(
      "Please get everyone outside into fresh air now, then call 911. Don't go back in to look. I've paged {who} at {business}, who is calling you next.",
      "Por favor salgan todos al aire libre ahora y llame al 911. No regrese a revisar. Ya le avisé a {who} de {business}, que le va a llamar.",
    ),
  },
  {
    id: "burning",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Smoke or a burning smell",
    reason: "Smoke or sparks go to a person right away.",
    tag: "Safety",
    urgency: "now",
    service: /^service-call /,
    person: /hvac|heating|air/i,
    when: [
      "(?:on fire|caught fire|in flames|sparks?|sparking|arcing|humo|chispas)",
      "(?:smoke|smoking) .. (?:furnace|heater|unit|vent|vents|ac|attic|outlet|breaker)",
      "(?:furnace|heater|unit|vent|vents|ac|attic|outlet|breaker) .. (?:smoke|smoking)",
      "burning (?:smell|odor|plastic|rubber)",
      "(?:smell|smells|smelling|huele) .. (?:burning|burnt|smoke|quemado|electrical)",
    ],
    reply: say(
      "Please switch it off at the breaker if you can reach it safely. If you see smoke or flames, get out and call 911. {who} is calling you now.",
      "Por favor apáguelo desde el interruptor principal si puede hacerlo sin peligro. Si ve humo o fuego, salga y llame al 911. {who} le está llamando ahora.",
    ),
  },
  {
    id: "water-near-power",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Water near the lights",
    reason: "Water next to wiring is dangerous, so the on-call person rings back right away.",
    tag: "Safety",
    urgency: "now",
    service: /^tarp /,
    person: /roof/i,
    worth: { value: 650, note: "Tarp visit only" },
    when: [
      "(?:water|leak|leaks|leaking|drip|drips|dripping|raining|pouring|wet|agua|gotea|goteando) .. (?:light|lights|light ?fixture|fixture|outlet|outlets|breaker|breaker box|panel|ceiling fan|wiring|chandelier|foco|lampara|enchufe|abanico)",
      "(?:light|lights|light ?fixture|fixture|outlet|outlets|breaker box|panel|ceiling fan|wiring|chandelier|foco|lampara|enchufe) .. (?:water|leak|leaks|leaking|drip|drips|dripping|wet|agua|gotea|goteando)",
    ],
    unless: ["(?:leak|spot|stain) light", "light (?:leak|rain|stain|brown)"],
    reply: say(
      "Please keep everyone out from under it. If you can do it safely, switch off that light and its breaker. {who} is calling you now.",
      "Por favor no deje que nadie pase por debajo. Si puede hacerlo sin peligro, apague esa luz y su interruptor. {who} le está llamando ahora.",
    ),
  },
  {
    id: "ceiling",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Ceiling coming down",
    reason: "A sagging ceiling can fall, so a person calls right away.",
    tag: "Safety",
    urgency: "now",
    service: /^tarp /,
    person: /roof/i,
    worth: { value: 650, note: "Tarp visit only" },
    when: [
      "(?:ceiling|sheetrock|drywall|roof|techo|cielo raso) .. (?:sag|sags|sagging|bulging|bubbling|buckling|bowing|caving|caved|collapsed|collapsing|collapse|falling|fell|came down|coming down|cayendo|cayo|se cae)",
      "(?:sagging|bulging|caving|collapsed) .. (?:ceiling|roof)",
      "hole in (?:my|the|our) (?:roof|ceiling)",
    ],
    unless: ["(?:shingle|shingles|granules|tree|limb|branch) .. (?:falling|fell)"],
    reply: say(
      "Please keep everyone out of that room. {who} is calling you now, and we'll talk through getting it covered.",
      "Por favor no deje que nadie entre a ese cuarto. {who} le está llamando ahora para ver cómo taparlo.",
    ),
  },
  {
    id: "vulnerable",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "No heat or air, and somebody can't go without it",
    reason: "The person on call rings them now, whatever the hour.",
    tag: "Medical",
    urgency: "now",
    service: /^service-call /,
    person: /hvac|heating|air/i,
    worth: { value: 289, note: "One repair" },
    when: [
      "(?:baby|babies|infant|newborn|preemie|toddler|month old|months old|week old|weeks old|bebe|recien nacido)",
      "(?:oxygen|dialysis|ventilator|chemo|wheelchair|bedridden|hospice|asthma|copd|disabled|pregnant|oxigeno|embarazada|discapacitad[oa])",
      "(?:elderly|anciano|anciana)",
      "(?:im|i am|shes|hes|she is|he is|wife is|husband is|mom is|mother is|dad is|father is|grandma is|grandpa is|who is|whos) (?:6[5-9]|[789]\\d)(?! degrees)",
      "(?:6[5-9]|[789]\\d) (?:years? old|yr old|year olds?|yo)(?: (?:mother|mom|father|dad|wife|husband|grandma|grandmother|grandpa|grandfather|lady|woman|man))",
    ],
    and: [HEAT, COOL, "(?:hot|cold|freezing|degrees|frio|calor)"],
    unless: [`(?:new|replace|quote|estimate|tune ?up) .. ${HEAT}`],
    reply: say(
      "Thank you for telling me. {who} is on call and is ringing you now from {phone}. If anyone feels unwell before then, call 911.",
      "Gracias por decirme. {who} está de guardia y le llama ahora desde el {phone}. Si alguien se siente mal antes, llame al 911.",
    ),
  },
];

const FOR_A_PERSON: readonly Topic[] = [
  {
    id: "our-work",
    outcome: "handoff",
    kind: "customer",
    need: "Problem with work we did",
    reason: "Something about work already done here, so a person calls them.",
    tag: "Complaint",
    urgency: "now",
    service: /^inspection /,
    person: /manager/i,
    when: [
      "(?:your|yalls) (?:crew|crews|guys|guy|tech|techs|technician|workers?|roofers?|men|people|installers?|estimator)",
      "(?:yall|you guys|you|they) (?:were here|came out|put on|put in|installed|replaced|just did|did our|did my|did the|worked on)",
      "(?<!(?:can|could|do|did|will|would|should|if|when|have) )(?:yall|you guys|you) (?:put|installed|replaced|fixed|repaired|did|built) (?:in |on )?(?:my|our|the|this|a)",
      "(?:nails?|trash|mess|debris) .. (?:driveway|yard|lawn|flower ?beds?|grass|street)",
      "still (?:leaking|leaks|not working|not cooling|not heating|broken|not fixed)",
      "(?:under|my|our|your) warranty",
      "su (?:gente|equipo|cuadrilla)",
    ],
    // "You did my neighbor's last year and ours is due" is the best lead there is.
    unless: ["(?:did|put on|installed|replaced|worked on) .. (?:neighbors?|friends?|brothers?|sisters?|parents|moms?|dads?|coworkers?|bosss?)"],
    reply: say(
      "I'm sorry about that. {who} will call you {when} and already has what you wrote.",
      "Lo siento mucho. {who} le llamará {when} y ya tiene lo que escribió.",
    ),
  },
  {
    id: "adjuster",
    outcome: "handoff",
    kind: "customer",
    need: "Insurance or a lawyer calling about a job",
    reason: "Adjusters and lawyers talk to the office, not to the AI.",
    tag: "Adjuster",
    urgency: "this_week",
    service: /^inspection /,
    person: /manager/i,
    when: [
      "(?:im|i am|this is) .. (?:adjuster|attorney|lawyer|paralegal|claims)",
      "(?:calling|writing) .. (?:claim|policy) number",
      "law (?:office|offices|firm) of",
    ],
    reply: say(
      "Thanks. {who} handles those and will call you {when}. If there is a claim or job number, send it here and I'll attach it.",
      "Gracias. {who} se encarga de eso y le llamará {when}. Si hay un número de reclamo o de trabajo, mándelo aquí.",
    ),
  },
];

const DECLINED: readonly Topic[] = [
  {
    id: "deductible",
    outcome: "declined",
    need: "Wants us to cover the deductible",
    reason: "Texas law says the homeowner pays the deductible, so the answer is no, with an honest estimate instead.",
    tag: "Turned down",
    service: /^re-roof /,
    when: [
      "(?:cover|covers|covering|covered|waive|waived|eat|absorb|pay|hide|bury|take care of|get rid of|knock off|work in|save|saves|discount|refund|cubrir|cubren|pagar|pagan|perdonar) .. (?:deductible|deducible)",
      "(?:deductible|deducible) .. (?:free|waived|covered|absorbed|matched?|gratis)",
      "(?:no|zero|free|without a|without the|sin) (?:deductible|deducible)",
    ],
    reply: say(
      "We can't do that. Texas law says the homeowner pays the deductible. What we can do is measure the roof and give you a straight estimate, free. Would that help?",
      "Eso no lo podemos hacer. La ley de Texas dice que el dueño paga el deducible. Lo que sí podemos es medir el techo y darle un presupuesto honesto, gratis. ¿Le sirve?",
    ),
  },
  {
    id: "renter",
    outcome: "declined",
    need: "Renter without the owner's okay",
    reason: "The owner has to approve the work, so they were asked to have the owner text us.",
    service: /^service-call /,
    when: [
      "(?:im|i am|were|we are|we|i|just|estoy|estamos) (?:just |only )?(?:renting|rent|rentando|rento|a renter|renters|a tenant|tenants)",
      "(?:my|our|the) (?:landlord|property manager|apartment|apartments)",
      "(?:bill|call|text|charge) (?:my |our |the )?landlord",
      "(?:mi|el|la) (?:casero|casera|arrendador)",
    ],
    unless: [
      "(?:im|i am) the (?:landlord|owner|property manager)",
      "(?:landlord|property manager|owner) (?:said|says|approved|okayed|told me|asked|wants|gave)",
    ],
    reply: say(
      "I'm sorry you're dealing with that. We need the owner or property manager to approve the work. Have them text this number and we'll get you on the schedule.",
      "Siento que esté pasando por eso. Necesitamos que el dueño o el administrador apruebe el trabajo. Pídale que mande un mensaje a este número y lo ponemos en la agenda.",
    ),
  },
  {
    id: "commercial",
    outcome: "declined",
    need: "Commercial flat roof",
    reason: "This business only does houses.",
    tag: "Not work we do",
    service: /^re-roof /,
    when: [
      "(?:tpo|epdm|mod ?bit|modified bitumen|membrane roof\\w*|built up roof)",
      "commercial (?:roof|roofing|building|property|hvac|unit|bid)",
      "(?:strip center|strip mall|shopping center|warehouse|office building|apartment complex|metal building|restaurant|storefront|church|school) .. (?:roof|roofing|sq ft|square feet|bid|rtu|hvac|unit)",
      "(?:roof|roofing|bid|hvac|unit) .. (?:strip center|strip mall|shopping center|warehouse|office building|apartment complex|metal building|restaurant|storefront|church|school)",
      "rooftop units?",
      "(?:roof|roofing|hvac|unit) .. (?:for|on|at) (?:my|our|the|a) (?:\\w+ )?(?:store|shop|business|building|office|warehouse|plaza)",
    ],
    reply: say(
      "Thanks for asking. We only work on houses, so we're not the right fit for this one. A commercial roofing contractor can bid it for you.",
      "Gracias por preguntar. Solo trabajamos en casas, así que no somos los indicados. Un contratista comercial le puede hacer la oferta.",
    ),
  },
  {
    id: "wrong-equipment",
    outcome: "declined",
    need: "Equipment we don't work on",
    reason: "This business works on whole-house systems only.",
    tag: "Not work we do",
    service: /^service-call /,
    when: [
      "walk ?in (?:cooler|freezer|fridge|box)",
      "(?:window|portable) (?:unit|units|ac|air)",
      "(?:refrigerator|freezer|ice machine|ice maker|fridge)",
      "(?:rv|car|truck|camper|boat|van) .. (?:ac|air|heat|heater)",
    ],
    reply: say(
      "Thanks for asking. We only work on whole-house heating and air, so we can't help with that one. An appliance or refrigeration company is the right call.",
      "Gracias por preguntar. Solo trabajamos con sistemas de toda la casa, así que no le podemos ayudar con eso. Le conviene una compañía de refrigeración.",
    ),
  },
  {
    id: "parts",
    outcome: "declined",
    need: "Wants to buy just the part",
    reason: "This business doesn't sell parts on their own. The $89 visit is offered instead.",
    service: /^service-call /,
    when: [
      "(?:sell|buy|purchase|vende|venden) .. (?:capacitor|contactor|part|parts|motor|thermostat|filters?|freon|refrigerant|compressor|coil|shingles|bundles?|flashing|piezas?)",
      "just (?:the|a|need a|need the) (?:capacitor|contactor|part|motor|coil|board)",
      "(?:put|install|do|fix|swap|replace) (?:it|one|them|that) (?:in |out )?(?:by )?myself",
    ],
    reply: say(
      "We don't sell parts on their own. If you'd like it looked at, the visit is $89, and that comes off the repair if you go ahead.",
      "No vendemos piezas sueltas. Si quiere que lo revisemos, la visita cuesta $89 y se descuenta de la reparación si decide hacerla.",
    ),
  },
];

const NEEDS_A_PERSON_ON_MONEY: readonly Topic[] = [
  {
    id: "claim-dispute",
    outcome: "handoff",
    need: "Disagreement with the insurance company",
    reason: "Coverage is between the homeowner and the insurer. A person explains what the estimate can and can't do.",
    service: /^re-roof /,
    person: /roof/i,
    when: [
      "(?:adjuster|insurance|insurer|claim|seguro|ajustador) .. (?:denied|denies|deny|only covering|only|short|lowball\\w*|underpaid|wont|refused|refuses|nego|rechazo)",
      "(?:denied|underpaid|lowballed|disputed) .. (?:claim|roof|insurance)",
      "(?:call|talk to|speak to|speak with|meet with|fight|argue with|negotiate with|convince|deal with|handle) .. (?:adjuster|insurance|insurer|claim|my claim|ajustador|seguro)",
      "(?:is|are|will|does|would|do) .. (?:covered|cover|pay|paid) .. (?:insurance|policy|claim)",
      "(?:is|are|will|does|would) .. (?:insurance|policy|claim) .. (?:cover|pay)",
      "(?:me|lo) cubre el seguro",
    ],
    unless: ["claim (?:got |was |is )?approved"],
    reply: say(
      "I can't speak to coverage, and we can't argue the claim for you. {who} can go over what we'd put in our own estimate and why. Expect a call from {phone}.",
      "No puedo opinar sobre la cobertura ni discutir el reclamo por usted. {who} le puede explicar qué pondríamos en nuestro presupuesto y por qué. Le llamará desde el {phone}.",
    ),
  },
  {
    id: "price-match",
    outcome: "handoff",
    need: "Wants a price matched",
    reason: "Discounts are the owner's call, not the AI's.",
    service: /^re-roof /,
    when: [
      "(?:match|beat|igualar|mejorar) .. (?:price|quote|bid|estimate|offer|number|that|this|precio|presupuesto)",
      "price match",
      "(?:come down|do better|lower) on (?:the |your )?price",
    ],
    reply: say(
      "Price is a question for {who}, who will call you from {phone}. If you have the other estimate, a photo of it helps.",
      "El precio lo ve {who}, que le llamará desde el {phone}. Si tiene el otro presupuesto, una foto ayuda.",
    ),
  },
  {
    id: "cancel-contract",
    outcome: "handoff",
    kind: "customer",
    need: "Wants out of a signed contract",
    reason: "A signed contract is for the owner to talk through.",
    urgency: "now",
    service: /^re-roof /,
    when: [
      "(?:cancel|canceling|cancelling|back out of|get out of|terminate) .. (?:contract|job|agreement|order|project|roof)",
      "(?:cancelar|terminar) .. (?:contrato|trabajo)",
    ],
    reply: say(
      "Understood. {who} will call you from {phone} to go over it. Nothing moves ahead until you've talked.",
      "Entendido. {who} le llamará desde el {phone} para verlo. No seguimos con nada hasta que hablen.",
    ),
  },
];

const HOW_MUCH =
  "(?:how much|whats it cost|what does|cost|costs|price|prices|pricing|quote|estimate|bid|run me|cuanto|precio|presupuesto|cotizacion)";

const BOOKED: readonly Topic[] = [
  {
    id: "gutters",
    outcome: "booked",
    need: "Gutters",
    about: say("the gutters", "las canaletas"),
    urgency: "flexible",
    service: /^gutters /,
    visit: "measure-gutters",
    asks: ["stories", "homeowner"],
    worth: (facts) => {
      const feet = Number(facts.get("length")?.value.match(/\d+/)?.[0] ?? 160);
      return { value: feet * 11, note: `About ${feet} ft` };
    },
    when: ["(?:gutter|gutters|downspouts?|canaletas?|canalones)"],
  },
  {
    id: "tune-up",
    outcome: "booked",
    need: "Yearly check on the system",
    about: say("the yearly check", "la revisión anual"),
    urgency: "flexible",
    service: /^tune-up /,
    visit: "tune-up",
    asks: ["homeowner", "systemAge"],
    worth: (facts) => {
      const systems = facts.get("systems")?.value.startsWith("Two") ? 2 : 1;
      return { value: 219 * systems, note: "$219 a system, per year" };
    },
    when: [
      "tune ?ups?",
      `(?:annual|yearly|seasonal|regular|routine) .. (?:check|checkup|service|maintenance|inspection|cleaning|plans?|membership)`,
      `${HEAT} (?:check|checkup|inspection|service|serviced|cleaning|cleaned|maintenance)`,
      `${COOL} (?:check|checkup|inspection|service|serviced|cleaning|cleaned|maintenance)`,
      "(?:maintenance|service) (?:plan|agreement|contract)",
      "(?:nobody|noone|no one|never|hasnt|havent) .. (?:serviced|maintained|cleaned)",
      "mantenimiento",
    ],
    unless: [ROOF, `(?:${HEAT}|${COOL}) (?:is |has |just |keeps )*${DOWN}`],
  },
  {
    id: "changeout",
    outcome: "booked",
    need: "New heating and air system",
    about: say("a new system", "un sistema nuevo"),
    service: /^changeout /,
    visit: "system-estimate",
    asks: ["homeowner", "systemAge"],
    worth: { value: 13400, note: "Until it's sized" },
    when: [
      "(?:\\d(?:\\.5)?|two|three|four|five) tons?(?: \\w+)?",
      "second opinion .. (?:system|unit|furnace|ac|heat pump|heater)",
      "(?:system|unit|furnace|ac|heat pump|heater) .. second opinion",
      "change ?outs?",
      `(?:new|replace|replacing|replacement|upgrade|install|installing|nuevo|nueva|cambiar) .. (?:system|systems|unit|units|hvac|condenser|${HEAT.slice(3, -1)}|${COOL.slice(3, -1)})`,
      `(?:both|two|2) (?:systems|units) .. (?:quote|replace|replaced|estimate|price|old|original)`,
      `(?:system|systems|unit|units|furnace|ac|heat pump|hvac) .. (?:replace|replaced|replacement|original|quote|quoted)`,
    ],
    unless: ["(?:replace|new) .. (?:filter|filters|capacitor|thermostat|part)", ROOF],
  },
  {
    id: "no-cool",
    outcome: "booked",
    need: "No cool air",
    about: say("the AC", "el aire"),
    urgency: "now",
    canWait: A_DAY_AND_A_HALF,
    service: /^service-call /,
    visit: "no-cool",
    asks: ["coolOut", "atRisk", "homeowner"],
    worth: { value: 289, note: "Includes the $89 visit" },
    when: [
      "blow(?:s|ing)? (?:\\w+ )?(?:warm|hot|lukewarm)",
      `(?:no|without|lost our|lost) ${COOL}`,
      "not cooling",
      `${COOL} .. ${DOWN}`,
      `(?:my|the|our|mi|el) ${COOL} .. (?:ice|iced|frozen|freezing up|noise|loud|humming|clicking|buzzing|leaking|dripping|water|weak|tripping)`,
      `(?:water|drip|dripping|leaking) .. ${COOL}`,
      "(?:hot|burning up|sweating|miserable) .. (?:in here|upstairs|inside|in the house)",
      "\\d\\d (?:degrees )?(?:upstairs|inside|in here|in the house) and (?:climbing|rising)",
    ],
    unless: ["blow(?:s|ing)? (?:\\w+ )?cold", "(?:no|without) heat", "aire (?:frio|caliente) .. calefaccion"],
  },
  {
    id: "no-heat",
    outcome: "booked",
    need: "No heat",
    about: say("the heat", "la calefacción"),
    urgency: "now",
    canWait: A_DAY_AND_A_HALF,
    service: /^service-call /,
    visit: "no-heat",
    asks: ["heatOut", "atRisk", "homeowner"],
    worth: { value: 289, note: "Includes the $89 visit" },
    when: [
      `(?:no|without|lost our|lost|sin) ${HEAT}`,
      "blow(?:s|ing)? (?:\\w+ )?cold",
      `${HEAT} .. ${DOWN}`,
      `(?:my|the|our|mi|la) ${HEAT} .. (?:noise|loud|humming|clicking|buzzing|banging|grinding|cold|weak|tripping|short cycl\\w+|runs)`,
      "(?:pilot|igniter|ignitor) .. (?:out|off|wont|broken|light|lit)",
      "(?:freezing|cold|frio) .. (?:in here|in the house|inside|en la casa|aqui)",
      `(?:fix|repair|look at|check|arreglar|reparar) .. ${HEAT}`,
    ],
    unless: ["water heater", "(?:pool|patio|space) heater", "calentador de agua"],
  },
  {
    id: "impact-roof",
    outcome: "booked",
    need: "Class 4 roof",
    about: say("a Class 4 roof", "un techo Clase 4"),
    urgency: "flexible",
    service: /^class-4 /,
    visit: "measure-roof",
    asks: ["homeowner", "roofAge"],
    worth: { value: 19880, note: "Until it's measured" },
    when: ["class (?:4|four|iv)", "impact (?:resistant|rated)", "hail (?:resistant|proof|rated)"],
  },
  {
    id: "house-sale",
    outcome: "booked",
    need: "Roof checked before a house sale",
    about: say("the roof on the house you're buying or selling", "el techo de la casa que está comprando o vendiendo"),
    urgency: "now",
    service: /^inspection /,
    visit: "inspection",
    asks: ["waterNow", "roofAge"],
    worth: { value: 690, note: "Typical repair" },
    when: [
      `(?:under contract|option period|closing|inspector|home inspection|realtor|agent|buying|selling|buyers?|sellers?) .. ${ROOF}`,
      `${ROOF} .. (?:under contract|option period|closing|inspector|realtor|buying|selling|buyers?|sellers?)`,
      "option (?:period|ends)",
    ],
  },
  {
    id: "storm",
    outcome: "booked",
    need: "Roof check after a storm",
    about: say("storm damage to the roof", "el daño de la tormenta en el techo"),
    service: /^inspection /,
    visit: "inspection",
    asks: ["homeowner", "roofAge", "waterNow"],
    worth: { value: 16800, note: "If the roof has to be replaced" },
    when: [
      "(?:hail|hailed|granizo|granizada|tornado|storm damage|wind damage)",
      `(?:storm|wind|winds|tormenta|viento) .. ${ROOF}`,
      `${ROOF} .. (?:storm|wind|winds|blew|blown|flew|flying|missing|in the yard|on the ground|came off|tormenta|viento)`,
      `(?:missing|lost|losing|blew off) .. ${ROOF}`,
      `(?:tree|limb|branch|arbol|rama) .. (?:roof|house|techo|casa)`,
    ],
    // Somebody who already wants a new one priced gets it measured, not inspected.
    unless: [
      "(?:price|quote|cost|estimate|bid) (?:on|for) (?:a |the )?(?:new|replacement|whole new)",
      "(?:price|quote|cost|estimate|bid) .. replacing",
    ],
  },
  {
    id: "ac-water",
    outcome: "booked",
    need: "AC leaking water",
    about: say("water from the AC", "el agua del aire"),
    urgency: "now",
    service: /^hvac-repair /,
    visit: "no-cool",
    asks: ["coolOut", "homeowner"],
    worth: { value: 289, note: "Includes the $89 visit" },
    when: [
      "(?:water|drip|dripping|leak|leaking) .. (?:pan|drain line|drain|indoor unit|air handler|furnace|vent|vents|register|coil)",
      "(?:pan|drain line|air handler|coil) .. (?:water|full|overflow\\w*|leak\\w*|clogged)",
    ],
  },
  {
    id: "leak",
    outcome: "booked",
    need: "Roof leak",
    about: say("the leak", "la gotera"),
    service: /^roof-repair /,
    visit: "leak",
    asks: ["waterNow", "homeowner", "roofAge"],
    worth: { value: 690, note: "Typical repair" },
    when: [
      "(?:leak|leaks|leaky|leaked|leaking|drip|drips|dripping|gotera|goteras|gotea|goteando|filtracion)",
      "(?:water|agua) .. (?:ceiling|attic|wall|walls|roof|bucket|kitchen|bedroom|bathroom|living room|hall|hallway|techo|cocina|cuarto|sala|pared)",
      "(?:ceiling|attic|techo) .. (?:water|wet|stain|stains|stained|spot|spots|brown|mold|mancha|agua|moho)",
      "(?:stain|spot|brown spot|water spot|mancha) .. (?:ceiling|wall|techo|pared)",
      "se (?:metio|mete|esta metiendo) .. agua",
    ],
    unless: ["(?:sink|toilet|faucet|dishwasher|washer|washing machine|water heater|shower|tub|pool|hose|pipe burst|burst pipe)"],
  },
  {
    id: "new-roof",
    outcome: "booked",
    need: "Price for a new roof",
    about: say("a new roof", "un techo nuevo"),
    urgency: "flexible",
    service: /^re-roof /,
    visit: "measure-roof",
    asks: ["homeowner", "roofAge", "stories"],
    worth: (facts) => {
      const squares = Number(facts.get("squares")?.value.match(/\d+/)?.[0] ?? 28);
      return { value: squares * 600, note: "Until it's measured" };
    },
    when: [
      `(?:new|whole|entire|full|replace|replacing|replacement|nuevo|cambiar) .. ${ROOF}`,
      "re ?roof\\w*",
      `${HOW_MUCH} .. ${ROOF}`,
      `${ROOF} .. (?:price|quote|cost|estimate|bid) (?:on|for) (?:a |the )?(?:new|replacement|whole new)`,
      `${ROOF} .. (?:replace|replaced|replacement|old|cost|price|quote|estimate|bid|presupuesto|precio)`,
      "(?:\\d+|ten|twenty|thirty|forty) squares",
    ],
  },
  {
    id: "roof",
    outcome: "booked",
    need: "Roof inspection",
    about: say("the roof", "el techo"),
    service: /^inspection /,
    visit: "inspection",
    asks: ["waterNow", "homeowner", "roofAge"],
    worth: { value: 690, note: "Typical repair" },
    when: [
      ROOF,
      "(?:adjuster|ajustador) .. (?:coming|come|comes|meet|meeting|visit|visiting|inspect\\w*|out here|be here)",
      "(?:chimney|skylight|flashing|soffit|fascia|attic|decking)",
    ],
  },
  {
    id: "heating-and-air",
    outcome: "booked",
    need: "Heating and air visit",
    about: say("the heating and air", "la calefacción y el aire"),
    service: /^service-call /,
    visit: "hvac",
    asks: ["runningNow", "atRisk", "homeowner"],
    worth: { value: 289, note: "Includes the $89 visit" },
    when: [HEAT, COOL, "(?:hvac|thermostat|duct|ducts|ductwork|vents?|air handler|freon)", "(?:my|the|our) (?:unit|system|air)"],
    unless: ["water heater", "calentador de agua"],
  },
];

const NOT_OUR_WORK: Topic = {
  id: "other-trade",
  outcome: "declined",
  need: "Work this business doesn't do",
  reason: "Not something a roofing and air company does, so they were pointed elsewhere.",
  tag: "Not work we do",
  urgency: "flexible",
  service: /^inspection /,
  when: [
    "(?:plumber|plumbing|water heater|toilet|sink|faucet|septic|sewer|sewage|burst pipe|pipe burst|shower|dishwasher|washer|dryer|plomero)",
    "(?:electrician|rewire|rewiring|fence|fencing|painter|painting|paint|siding|solar|pool|pest|termites?|roaches|mice|rats|landscap\\w+|lawn|concrete|foundation|garage door|remodel|cabinets|flooring|carpet|handyman|appliance|windows|window|deck|patio|driveway|electricista|pintura)",
    "tree (?:removal|trimming|service)",
  ],
  reply: say(
    "Thanks for asking. We do roofs, gutters, heating and air, so that one isn't for us. If any of those ever give you trouble, text this number.",
    "Gracias por preguntar. Hacemos techos, canaletas, calefacción y aire, así que eso no es lo nuestro. Si algún día necesita algo de eso, escríbanos aquí.",
  ),
};

export const roofing: Trade = {
  vocabulary: `leak leaking leaks dripping ceiling attic shingles shingle roof roofing gutters gutter
    downspout hail storm inspection inspector furnace heater heating thermostat condenser compressor
    capacitor conditioner conditioning cooling freezing blowing upstairs insurance adjuster deductible
    estimate quote replace replacement emergency tonight tomorrow appointment landlord renting
    warranty monoxide chimney skylight system systems smell oxygen electrical outlet breaker
    techo gotera goteras calefaccion acondicionado presupuesto granizo manana`.split(/\s+/),
  area: {
    inside: `Dallas|Fort Worth|DFW|Plano|Frisco|McKinney|Allen|Prosper|Celina|Garland|Rockwall|Rowlett|Richardson|Addison|Mesquite|Irving|Las Colinas|Coppell|Carrollton|Farmers Branch|Lewisville|Flower Mound|The Colony|Little Elm|Denton|Keller|Southlake|Grapevine|Colleyville|Arlington|Grand Prairie|Mansfield|Cedar Hill|DeSoto|Duncanville|Lancaster|Forney|Wylie|Sachse|Murphy|Lake Highlands|Lakewood|Oak Cliff|Kessler Park|Uptown|Preston Hollow|University Park|Highland Park|Bishop Arts|Deep Ellum|East Dallas|North Dallas|Heath|Fate|Royse City|Euless|Bedford|Hurst|North Richland Hills|Trophy Club|Roanoke|Haslet|Argyle|Corinth|Balch Springs|Seagoville|Red Oak|Waxahachie|Midlothian`.split(
      "|",
    ),
    outside: [
      ...`Tyler|Waco|Lubbock|Amarillo|Abilene|Midland|Odessa|Corpus Christi|Longview|Texarkana|Beaumont`.split("|"),
      ...`Galveston|Killeen|Temple|College Station|Wichita Falls|Sherman|Paris|Corsicana|Nacogdoches`.split("|"),
      ...`Lufkin|Oklahoma City|Tulsa|Shreveport|Little Rock`.split("|"),
      ...FAR_AWAY.filter((place) => !["Dallas", "Texas"].includes(place)),
    ],
    zip: /^7(?:50|51|52|53|60|61|62)\d\d$/,
  },
  topics: [
    ...SAFETY,
    ...DECLINED,
    ...FOR_A_PERSON,
    ...NEEDS_A_PERSON_ON_MONEY,
    CHANGE_BOOKING,
    LEGAL_THREAT,
    UPSET,
    WANTS_PERSON,
    ...BOOKED,
    NOT_OUR_WORK,
    IS_THIS_A_PERSON,
  ],
  unclear: {
    id: "unclear",
    outcome: "handoff",
    need: "Not clear yet",
    reason: "The message doesn't say enough to book a visit. The AI asked one question and let a person know.",
    urgency: "flexible",
    service: /^inspection /,
    when: [],
    reply: say(
      "Happy to help. Is this about a roof, or heating and air? I've let {who} know you wrote, in case it's something else.",
      "Con gusto. ¿Es sobre un techo, o calefacción y aire? Ya le avisé a {who}, por si es otra cosa.",
    ),
  },
  tooFar: {
    id: "too-far",
    outcome: "declined",
    need: "Outside the area we cover",
    reason: "Too far away to do a good job, so they were told right away instead of after a wait.",
    urgency: "flexible",
    service: /^re-roof /,
    when: [],
    reply: say(
      "Thanks for thinking of us. {place} is farther than we go, so we'd be the wrong pick. A local roofer or air company can look after you better if something comes up later.",
      "Gracias por pensar en nosotros. {place} queda más lejos de lo que cubrimos. Una compañía de su zona le puede atender mejor.",
    ),
  },
  details: {
    waterNow: {
      label: "Water coming in now?",
      inShort: (now) => (now === "Yes" ? "water coming in now" : now === "No" ? "not leaking" : now.toLowerCase()),
      find: [
        { when: "(?:not leaking|isnt leaking|no leaks?|no water|no gotea)", value: "No" },
        {
          when: "(?:when|only when|after|cuando) (?:it )?(?:rains|raining|it rained|rain|llueve)|when it rains|con la lluvia",
          value: "Only when it rains",
        },
        {
          when: "(?:coming|pouring|running|dripping|leaking|raining) (?:in|through|down)|(?:leaking|dripping|water) .. right now|put a bucket|se (?:metio|mete|esta metiendo) .. agua",
          value: "Yes",
          isUrgent: true,
        },
      ],
      ask: say(
        "Is water coming in right now, or only when it rains?",
        "¿Está entrando agua ahora mismo, o solo cuando llueve?",
      ),
      answer: { says: say("only when it rains", "solo cuando llueve"), noted: "Only when it rains" },
    },
    homeowner: {
      label: "Homeowner?",
      find: [
        { when: "under contract|buying (?:a|the|this) (?:house|home)", value: "Buyer, under contract" },
        { when: "(?:i|we) own|homeowner|my rental|my tenants?|hoa|soy el dueno|es mi casa", value: "Yes" },
      ],
      ask: say("Do you own the home?", "¿La casa es suya?"),
      answer: { says: say("yes, we own it", "sí, es nuestra"), noted: "Yes" },
    },
    roofAge: {
      label: "Roof age",
      inShort: howOld("roof"),
      find: [
        { when: "roof (?:is|was|from|put on in|installed in) (?:from |in )?((?:19|20)\\d\\d)", value: ([year]) => `From ${year}` },
        { when: "roof (?:is )?(?:about |maybe |around )?(\\d{1,2}) (?:years?)", value: ([years]) => `${years} years` },
        { when: "(\\d{1,2}) (?:years?) old roof", value: ([years]) => `${years} years` },
      ],
      ask: say("About how old is the roof, do you know?", "¿Más o menos cuántos años tiene el techo?"),
      answer: { says: say("maybe 12 or 13 years", "como 12 o 13 años"), noted: "12 or 13 years" },
    },
    stories: {
      label: "Stories",
      find: [
        { when: "(?:2|two) (?:story|stories|floors)|dos pisos", value: "Two" },
        { when: "(?:1|one|single) story|un piso", value: "One" },
      ],
      ask: say("Is it one story or two?", "¿Es de un piso o de dos?"),
      answer: { says: say("one story", "un piso"), noted: "One" },
    },
    heatOut: {
      label: "Heat out completely?",
      find: [
        { when: "blow(?:s|ing)? (?:\\w+ )?cold", value: "Runs, but blows cold" },
        { when: `${HEAT} .. (?:wont|doesnt|not|no) (?:kick on|turn on|come on|start|light|prende)`, value: "Won't start" },
        { when: `${HEAT} .. (?:runs|comes on) .. (?:off|quits|stops|dies)`, value: "Runs, then quits" },
        { when: `${HEAT} (?:\\w+ )?(?:is |went |has been )?(?:out|dead|gone)`, value: "Yes" },
      ],
      ask: say(
        "Is it not heating at all, or just not keeping up?",
        "¿No calienta nada, o solo no calienta lo suficiente?",
      ),
      answer: { says: say("not at all", "no calienta nada"), noted: "Not heating at all" },
    },
    coolOut: {
      label: "Cooling at all?",
      find: [
        { when: "blow(?:s|ing)? (?:\\w+ )?(warm|hot)", value: ([air]) => `No, blowing ${air}` },
        { when: `${COOL} .. (?:shut off|shuts off|quit|died|wont (?:turn|come|kick) on|no prende)`, value: "No, it shut off" },
        { when: "(?:iced|ice on|frozen|freezing up)", value: "No, the line is frozen" },
      ],
      ask: say(
        "Is it not cooling at all, or just not keeping up?",
        "¿No enfría nada, o solo no enfría lo suficiente?",
      ),
      answer: { says: say("not at all, just warm air", "nada, sale aire caliente"), noted: "No, warm air only" },
    },
    runningNow: {
      label: "Running now?",
      find: [{ when: "(?:not running|wont run|not working|isnt working|no funciona|no sirve)", value: "No" }],
      ask: say("Is the system running at all right now?", "¿El sistema está funcionando ahora?"),
      answer: { says: say("it runs but not right", "funciona pero no bien"), noted: "Yes, but not right" },
    },
    atRisk: {
      label: "Anybody at risk?",
      find: [],
      ask: say(
        "Is there anybody there who can't go without it, like a baby or somebody on oxygen?",
        "¿Hay alguien que no pueda estar sin eso, como un bebé o alguien con oxígeno?",
      ),
      answer: { says: say("no, just the two of us", "no, solo nosotros dos"), noted: "No, two adults" },
    },
    indoors: {
      label: "Inside right now",
      inShort: (degrees) => `${degrees} inside`,
      find: [
        { when: "(?:its|is|at|hits?|was) (?:\\w+ )?(\\d\\d) (?:degrees |f )?(?:in here|inside|upstairs|in the house)", value: ([degrees]) => `${degrees}°` },
        { when: "(\\d\\d) (?:degrees )?(?:upstairs|inside|in here|in the house)", value: ([degrees]) => `${degrees}°` },
      ],
    },
    systemAge: {
      label: "System age",
      inShort: howOld("system"),
      find: [
        { when: "(?:(?:unit|system|furnace|ac|heater|heat pump) (?:is |was )?(?:from|installed in)|original .. house) ((?:19|20)\\d\\d)", value: ([year]) => `From ${year}` },
        { when: "(?:unit|system|furnace|ac|heater|heat pump) .. (\\d{1,2}) years?", value: ([years]) => `${years} years` },
      ],
      ask: say("About how old is the system?", "¿Más o menos cuántos años tiene el sistema?"),
      answer: { says: say("15 years or so", "unos 15 años"), noted: "About 15 years" },
    },
    systems: {
      label: "Systems",
      find: [{ when: "(?:two|2|both|dos) (?:systems|units|furnaces|acs|unidades)", value: "Two" }],
    },
    size: {
      label: "Size",
      inShort: (size) => size,
      find: [{ when: "(\\d{3,5}) (?:sq ft|sqft|square feet|sq|pies)", value: ([feet]) => `${Number(feet).toLocaleString("en-US")} sq ft` }],
    },
    squares: {
      label: "Roof size",
      inShort: (size) => size,
      find: [{ when: "(\\d+) squares", value: ([squares]) => `${squares} squares` }],
    },
    length: {
      label: "Length",
      inShort: (length) => length.toLowerCase(),
      find: [{ when: "(\\d{2,3}) (?:ft|feet|foot|lf|linear feet)", value: ([feet]) => `About ${feet} ft` }],
    },
    claim: {
      label: "Insurance claim",
      find: [
        { when: "claim (?:got |was |is )?approved", value: "Approved" },
        { when: "(?:filed|opened|started|have) (?:a |the |our |my )?claim", value: "Open" },
      ],
    },
    hoa: { label: "HOA", find: [{ when: "hoa", value: "Has to approve it" }] },
    otherQuote: {
      label: "Another quote",
      find: [{ when: "(?:quoted|quote was|bid was) (?:at |for )?(\\$?\\d{3,6})", value: ([amount]) => `$${Number(amount?.replace("$", "")).toLocaleString("en-US")}` }],
    },
  },
  visits: {
    "no-heat": {
      title: "No heat",
      who: /hvac|heating|air/i,
      minutes: 90,
      offer: say(
        "{expert} can be there {offer}. The visit is $89 and it comes off the repair if you go ahead. {which}",
        "{expert} puede ir {offer}. La visita cuesta $89 y se descuenta de la reparación si decide hacerla. {which}",
      ),
    },
    "no-cool": {
      title: "No cool",
      who: /hvac|heating|air/i,
      minutes: 90,
      offer: say(
        "{expert} can be there {offer}. The visit is $89 and it comes off the repair if you go ahead. {which}",
        "{expert} puede ir {offer}. La visita cuesta $89 y se descuenta de la reparación si decide hacerla. {which}",
      ),
    },
    hvac: {
      title: "Heating and air visit",
      who: /hvac|heating|air/i,
      minutes: 90,
      offer: say(
        "{expert} can come look {offer}. The visit is $89 and it comes off the repair if you go ahead. {which}",
        "{expert} puede ir a verlo {offer}. La visita cuesta $89 y se descuenta de la reparación si decide hacerla. {which}",
      ),
    },
    "tune-up": {
      title: "Tune-up",
      who: /hvac|heating|air/i,
      minutes: 90,
      offer: say(
        "{expert} has {offer} open for the yearly check. {which}",
        "{expert} tiene libre {offer} para la revisión anual. {which}",
      ),
    },
    "system-estimate": {
      title: "New system estimate",
      who: /hvac|heating|air/i,
      minutes: 90,
      offer: say(
        "I can't judge a price by text, but {expert} can size it at the house for free, {offer}. {which}",
        "Por texto no le puedo dar un precio, pero {expert} puede medirlo en la casa gratis, {offer}. {which}",
      ),
    },
    inspection: {
      title: "Roof inspection",
      who: /roof/i,
      minutes: 60,
      offer: say(
        "{expert} can come look at the roof {offer}. It's free. {which}",
        "{expert} puede ir a revisar el techo {offer}. Es gratis. {which}",
      ),
    },
    leak: {
      title: "Roof leak",
      who: /roof/i,
      minutes: 60,
      offer: say(
        "{expert} can come find it {offer}. The look is free. {which}",
        "{expert} puede ir a buscar la gotera {offer}. La revisión es gratis. {which}",
      ),
    },
    "measure-roof": {
      title: "Measure for a new roof",
      who: /roof/i,
      minutes: 60,
      offer: say(
        "It depends on size and pitch, so we measure first. It's free. {expert} has {offer}. {which}",
        "Depende del tamaño y la inclinación, así que primero medimos. Es gratis. {expert} tiene {offer}. {which}",
      ),
    },
    "measure-gutters": {
      title: "Measure for gutters",
      who: /roof/i,
      minutes: 60,
      offer: say(
        "{expert} can come measure {offer}. It's free. {which}",
        "{expert} puede ir a medir {offer}. Es gratis. {which}",
      ),
    },
  },
  thanks: say("Thanks, we can help with that.", "Gracias, le podemos ayudar con eso."),
  confirmationInSpanish:
    "Listo, quedó para el {slot}. Le avisamos por mensaje cuando vayamos en camino. Si algo cambia, responda aquí.",
  price: say(
    "I can't give you a fair price until somebody has seen it.",
    "No le puedo dar un precio justo hasta que alguien lo vea.",
  ),
};
