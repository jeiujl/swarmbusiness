import {
  CHANGE_BOOKING,
  IS_THIS_A_PERSON,
  LEGAL_THREAT,
  NOBODY_HURT,
  UPSET,
  WANTS_PERSON,
} from "@/lib/sim/understand/everyone";
import { FAR_AWAY } from "@/lib/sim/understand/places";
import { asList } from "@/lib/sim/understand/text";
import { type Topic, type Trade, say } from "@/lib/sim/understand/types";

const LAWYER = "(?:lawyer|attorney|law ?firm|abogado|abogada)";
const CRASH =
  "(?:accident|accidente|crash|crashed|wreck|wrecked|collision|fender bender|rear ?ended|rear ?end|t ?boned|side ?swiped|head on|pile ?up|totaled|choque|choco|chocaron|pegaron|pego|slammed into|ran into me|ran (?:a |the )?(?:red|light|stop sign)|cut me off|pulled (?:right )?out in front)";
const HIT = "(?:hit|struck|run over|ran over|knocked|clipped|backed into|plowed into|atropello|atropellaron)";
const BROKEN =
  "(?:broke|broken|fracture|fractured|fractures|cracked|shattered|herniated|bulging disc|torn|quebrad[oa]|fracturad[oa]|roto|rota)";
const BODY =
  "(?:neck|back|shoulder|shoulders|arm|arms|wrist|hand|hip|knee|knees|leg|legs|ankle|foot|head|ribs?|collarbone|spine|jaw|face|tooth|teeth|nose|elbow|chest|cuello|espalda|hombro|brazo|muneca|rodilla|pierna|cabeza|cadera|tobillo)";
const BROKEN_BONE = `${BROKEN} (?:\\w+ )?(?:${BODY.slice(3, -1)}|bones?|discs?|disk)|${BODY} (?:is |was )?${BROKEN}`;
const PARTNER = /^partner/i;
const MANAGING = /managing/i;
const INTAKE = /intake/i;

/** A death, a hospital stay, a truck, a government vehicle: a person calls within minutes. */
const SERIOUS: readonly Topic[] = [
  {
    id: "death",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Somebody died",
    reason: "A death goes straight to the managing partner. The AI says one kind sentence and stops.",
    urgency: "now",
    service: /death/i,
    person: MANAGING,
    worth: { value: 0, note: "Not estimated" },
    when: [
      "(?:killed|passed away|died|deceased|funeral|fatal|fatality|fallecio|fallecieron|murio|murieron|mataron)",
      "(?:didnt|did not) (?:make it|survive)",
      "(?:is|was|found|hes|shes|declared|pronounced) (?:\\w+ )?dead",
      "lost (?:my|our|his|her) (?:\\w+ )?(?:son|daughter|husband|wife|mother|father|mom|dad|brother|sister|baby|child|friend)",
    ],
    unless: ["(?:car|truck|phone|battery|engine|light|signal|lights|it) (?:just |was |is |has )?(?:died|dead|killed)", "dead (?:stop|end|battery)"],
    reply: say(
      "I'm so sorry. {whoFull}, who runs the firm, is calling you from {phone}. There is nothing you need to do before that.",
      "Lo siento mucho. {whoFull}, que dirige el bufete, le está llamando desde el {phone}. No tiene que hacer nada antes de eso.",
    ),
  },
  {
    id: "hospital",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Badly hurt, in the hospital",
    reason: "A hospital stay or surgery goes to an attorney now, not to a list of questions.",
    urgency: "now",
    service: /fracture/i,
    person: MANAGING,
    worth: { value: 0, note: "Not estimated" },
    when: [
      "(?:is|am|im|hes|shes|are|was|were|theyre|still|been|stuck|stayed|esta|estoy|sigue) .. (?:in|at|en) (?:the |el )?(?:hospital|icu|intensive care|trauma center|coma)",
      "(?:hospitalized|admitted|icu|intensive care|coma|life support|ventilator|airlifted|hospitalizad[oa])",
      "(?:surgery|surgeries|operating|operation|operate|operated|cirugia|operar\\w*)",
      "(?:paralyz\\w*|amputat\\w*|brain (?:injury|bleed|damage)|spinal cord|cant (?:walk|talk|move|feel)|no puede (?:hablar|caminar|moverse))",
      "(?:my|our) (?:\\w+ )?(?:son|daughter|baby|toddler|kid|child|grandson|granddaughter) .. (?:unconscious|broke\\w*|fractur\\w*|stitches|burned)",
    ],
    unless: [
      "(?:no|without|dont need|didnt need|not need) surgery",
      "(?:work|works|working|job) (?:at|in) (?:the |a )?hospital",
    ],
    reply: say(
      "I'm sorry. {whoFull} is calling you from {phone} now. You don't have to figure anything out before then, and please don't sign anything until you've talked.",
      "Lo siento mucho. {whoFull} le está llamando ahora desde el {phone}. No tiene que resolver nada antes, y por favor no firme nada hasta que hablen.",
    ),
  },
  {
    id: "government",
    outcome: "handoff",
    danger: true,
    need: "Hit by a government vehicle",
    reason: "A claim against a city, county or state has its own notice rules, so an attorney takes it from the start.",
    tag: "Government vehicle",
    urgency: "now",
    service: /soft tissue/i,
    person: MANAGING,
    worth: { value: 7000, note: "Government vehicle, capped" },
    when: [
      "(?:city|county|state|school|police|sheriffs?|fire|mail|postal|usps|garbage|municipal|government|army|public|hart|transit) (?:\\w+ )?(?:truck|bus|van|car|cruiser|vehicle|driver|worker|trolley)",
      "(?:cop|police officer|deputy|mailman|bus driver) .. (?:hit|ran|backed|crashed|rear ?ended)",
      `(?:hit|fell|tripped|slipped|${HIT}) .. (?:city|county|public|school|state) (?:bus|sidewalk|park|building|property|library|pool|school)`,
    ],
    unless: ["(?:state farm|(?:called|calling|call) the (?:cops|police))"],
    reply: say(
      "I'm sorry that happened. Claims that involve a public agency follow their own rules, so {whoFull} will call you from {phone} {when}. Please keep any photos and the crash report.",
      "Siento lo que pasó. Los reclamos contra una agencia pública tienen sus propias reglas, así que {whoFull} le llamará desde el {phone} {when}. Guarde las fotos y el reporte.",
    ),
  },
  {
    id: "truck",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Hit by a commercial truck",
    reason: "Driver logs and truck data can be lost within days, so an attorney calls now.",
    urgency: "now",
    service: /truck/i,
    person: MANAGING,
    worth: { value: 80000, note: "Commercial truck" },
    when: [
      "(?:semi|semis|18 wheeler|eighteen wheeler|18 wheelers|tractor trailer|big rig|box truck|dump truck|delivery (?:truck|van)|moving truck|tow truck|cement (?:truck|mixer)|flatbed|company (?:truck|van|car)|work (?:truck|van)|commercial (?:truck|vehicle|van)|freight|trucker|truck driver)",
      `${HIT} .. (?:by )?(?:a|the|this|some) (?:\\w+ )?truck`,
      "(?:a|the) truck .. (?:hit|ran|side ?swiped|rear ?ended|backed|merged|crossed|jack ?knifed)",
      "(?:un|el) (?:trailer|camion|troquero|trailero)",
    ],
    unless: ["pick ?up", "(?:my|his|her|our) (?:\\w+ )?truck"],
    reply: say(
      "I'm sorry. When a commercial truck is involved, an attorney calls right away, so {whoFull} is calling you from {phone}. Please don't sign or record anything for anyone until you've talked.",
      "Lo siento. Cuando hay un camión comercial, un abogado llama de inmediato: {whoFull} le está llamando desde el {phone}. Por favor no firme ni grabe nada para nadie hasta que hablen.",
    ),
  },
];

const NOT_FOR_US = say(
  "Thanks for telling us. This isn't something our firm handles, so we can't represent you on it. Another lawyer may see it differently, and time limits can apply, so please ask one soon.",
  "Gracias por contarnos. Nuestro bufete no lleva ese tipo de casos, así que no podemos representarle. Otro abogado puede verlo distinto y puede haber plazos, así que pregunte pronto.",
);

const DEFENSE: Topic = {
  id: "defense",
  outcome: "declined",
  kind: "other",
  need: "Wants to be defended",
  reason: "The firm speaks for people who were hurt. The other side could be a client, so the AI asks which firm wrote and stops.",
  tag: "Conflict check",
  urgency: "this_week",
  when: [
    "(?:defend me|defend us|defense (?:lawyer|attorney))",
    "i (?:rear ?ended|hit|ran into|ran over|side ?swiped|t ?boned|crashed into) (?:somebody|someone|some|a (?:guy|lady|woman|man|person|kid|pedestrian|cyclist|parked car|car)|another car|the (?:car|guy|lady) in front)",
    "(?:im|i am|were|i was|got) (?:being |getting )?(?:sued|served)",
    "(?:letter|papers) from .. (?:their|his|her|the other) .. (?:lawyer|attorney|firm)",
    "(?:it was|it is|im|i was) (?:totally |all )?(?:my fault|at fault)",
  ],
  unless: ["(?:not|wasnt|isnt|never) (?:my fault|at fault)", "hit (?:a|my) (?:pothole|head)"],
  reply: say(
    "Thanks for telling us. We speak for people who were hurt, so we can't defend you on this. Your insurance company should see that letter today. Which firm sent it?",
    "Gracias por contarnos. Representamos a personas lesionadas, así que no podemos defenderle en esto. Su aseguradora debe ver esa carta hoy. ¿Qué bufete la mandó?",
  ),
};

/** Questions only a lawyer may answer, and people who already have one. */
const FOR_A_LAWYER: readonly Topic[] = [
  {
    id: "has-a-lawyer",
    outcome: "handoff",
    need: "Already has a lawyer",
    reason: "They already have a lawyer, so the AI asks nothing more. Only an attorney can take this conversation.",
    urgency: "this_week",
    service: /soft tissue/i,
    person: MANAGING,
    worth: { value: 0, note: "Has a lawyer" },
    when: [
      `(?:have|has|had|got|hired|with|using|retained|signed with|represented by|tengo|tenemos|contrate) (?:an?|my|another|the|un|una|otro)? ?(?:\\w+ )?${LAWYER}`,
      `my (?:\\w+ )?${LAWYER}`,
      `mi ${LAWYER}`,
      `(?:switch|switching|change|changing|fire|drop|leave|cambiar) .. (?:${LAWYER}|firms|lawyers|attorneys|abogados?|to you|to yall)`,
      `(?:another|different|other|current|otro) (?:lawyers?|attorneys?|law ?firm|firm|abogado)`,
      "already (?:signed|represented|hired|signed up)",
      "second opinion",
    ],
    unless: [
      `(?:dont|do not|never|not|didnt|no|without|need|want|get|find|havent|looking for) (?:yet )?(?:have |had |got |tengo |hired |talked to |to (?:get|find|have|hire) )?(?:an?|any|un|una)? ?(?:good )?${LAWYER}`,
      "(?:never called|nobody called|didnt call|never answered|wont call)(?! .. my (?:lawyer|attorney))",
      `(?:his|her|their|the other) .. ${LAWYER}`,
    ],
    reply: say(
      "Thanks for telling me. Because you already have a lawyer, I'll stop asking questions here. {whoFull} will call you from {phone} {when}.",
      "Gracias por decirme. Como ya tiene abogado, no le voy a preguntar nada más. {whoFull} le llamará desde el {phone} {when}.",
    ),
  },
  {
    id: "sign-or-settle",
    outcome: "handoff",
    need: "Asked whether to sign or settle",
    reason: "Whether to sign, settle or give a statement is legal advice. An attorney calls before anything is signed.",
    urgency: "now",
    service: /soft tissue/i,
    person: PARTNER,
    worth: { value: 4500, note: "Soft tissue" },
    when: [
      "(?:should|do|can|must|shall) i .. (?:take|accept|sign|settle|agree|cash|give|talk to|record|answer)",
      "(?:if|when) i sign",
      "(?:offer|offered|offering|settle|settlement|sign|release|recorded statement|statement) .. (?:today|now|insurance|adjuster|check|\\$?\\d{3,})",
      "(?:insurance|adjuster|aseguranza|seguro) .. (?:offered|offer|offering|wants me to|give me|statement|settle|sign|firme|ofrece|ofrecen)",
      "(?:record|recording) (?:me|my|the call|our call|a statement)",
      "(?:debo|deberia|puedo) .. (?:firmar|aceptar)",
    ],
    reply: say(
      "I can't tell you whether to sign, because that is a question for an attorney. {whoFull} will call you from {phone} {when}. You can ask them to wait until you've talked.",
      "No le puedo decir si debe firmar, porque eso lo contesta un abogado. {whoFull} le llamará desde el {phone} {when}. Puede pedirles que esperen hasta que hablen.",
    ),
  },
  {
    id: "deadline",
    outcome: "handoff",
    need: "Asked if it is too late",
    reason: "The exact date decides it. The AI never says a deadline has passed, or when one is.",
    urgency: "now",
    service: /soft tissue/i,
    person: PARTNER,
    worth: { value: 0, note: "Not known yet" },
    when: [
      "(?:too late|too long ago|been too long|still (?:sue|file|make a claim|do (?:anything|something))|still time)",
      "(?:how long|how much time) .. (?:have|got|file|sue)",
      "(?:statute|deadline|time limit|limitations|expired?|run out)",
      "(?:in|since|back in|from) (?:\\w+ )?(?:20[01]\\d|202[0-4])",
      "(?:[2-9]|two|three|four|five|six|several|couple|few) (?:\\w+ )?(?:years|yrs) ago",
      "(?:muy tarde|cuanto tiempo tengo|plazo)",
    ],
    reply: say(
      "I can't answer that one. The exact date matters, and only an attorney should say. {whoFull} will call you from {phone} {when}. If you have the crash report, keep it close.",
      "Eso no lo puedo contestar yo: la fecha exacta importa y solo un abogado debe decirlo. {whoFull} le llamará desde el {phone} {when}. Si tiene el reporte del choque, téngalo a la mano.",
    ),
  },
  {
    id: "value",
    outcome: "handoff",
    need: "Asked what the case is worth",
    reason: "Nobody honest can value a case by text, so an attorney answers.",
    urgency: "now",
    service: /soft tissue/i,
    person: PARTNER,
    worth: { value: 4500, note: "Soft tissue" },
    when: [
      "(?:how much|what) .. (?:worth|get for|get from|settle for|settlement|compensation|payout|money (?:can|could|will) i)",
      "(?:how much|what) (?:can|could|would|will|do) i (?:get|win|make|receive)",
      "(?:average|typical) (?:settlement|payout)",
      "(?:cuanto) .. (?:vale|recibo|me dan|puedo (?:recibir|ganar|sacar))",
    ],
    reply: say(
      "I can't put a number on it, and nobody should by text. {whoFull} will call you from {phone} {when} and can talk it through. That call is free.",
      "No le puedo dar una cifra, y nadie debería por texto. {whoFull} le llamará desde el {phone} {when} para explicarle. Esa llamada es gratis.",
    ),
  },
  {
    id: "fault",
    outcome: "handoff",
    need: "Asked who is at fault",
    reason: "Fault is a legal question, so an attorney answers it.",
    urgency: "this_week",
    service: /soft tissue/i,
    person: PARTNER,
    worth: { value: 4500, note: "Soft tissue" },
    when: [
      "(?:whose|who is|whos|was it|is it|am i|partly|partially) .. (?:fault|liable|responsible)",
      "(?:they|he|she|police|cop|insurance|report) .. (?:say|says|said|saying|blaming|blame) .. (?:my fault|at fault|me)",
      "\\d+ percent (?:at )?fault",
      "de quien (?:es|fue) la culpa",
    ],
    reply: say(
      "Who was at fault is a question for an attorney, not for me. {whoFull} will call you from {phone} {when}. Photos and the crash report will help.",
      "Quién tuvo la culpa lo tiene que ver un abogado, no yo. {whoFull} le llamará desde el {phone} {when}. Las fotos y el reporte ayudan.",
    ),
  },
  {
    id: "medical-care",
    outcome: "handoff",
    need: "Care that may have gone wrong",
    reason: "Nursing home and medical cases need an attorney to look first.",
    urgency: "this_week",
    service: /soft tissue/i,
    person: MANAGING,
    worth: { value: 0, note: "Not known yet" },
    when: [
      "(?:malpractice|misdiagnos\\w*|wrong (?:medication|surgery|diagnosis)|nursing home|assisted living|bed ?sores?)",
      "(?:doctor|surgeon|hospital|nurse|dentist) .. (?:messed up|botched|mistake|left .. inside|error)",
      "(?:defective|recalled) (?:product|device|drug)",
    ],
    reply: say(
      "I'm sorry you're dealing with this. An attorney has to look at it first, so {whoFull} will call you from {phone} {when}.",
      "Siento lo que está pasando. Un abogado lo tiene que ver primero, así que {whoFull} le llamará desde el {phone} {when}.",
    ),
  },
  {
    id: "our-client",
    outcome: "handoff",
    kind: "customer",
    need: "Client asking about their case",
    reason: "A signed client goes to the case manager. The AI never discusses a case by text.",
    tag: "Client",
    urgency: "this_week",
    service: /soft tissue/i,
    person: /case manager/i,
    when: [
      "(?:my|our) (?:case|claim|settlement|check|file)(?= .. (?:manager|status|update|going|happening|number|ready|progress|done|doing|news)|(?: [.?])*$)",
      "(?:update|status|news|going on|happening) .. (?:my|our|the) (?:case|claim|settlement)",
      "(?:case manager|case number)",
      "(?:need|needs|send|waiting on) .. letter .. (?:from|by) (?:you|yall|your office|my lawyer)",
      "(?:when|where|wheres) .. my (?:money|check|settlement)",
      "(?:havent|have not|didnt|nobody|no one) .. (?:heard|called|hear) .. (?:weeks|months)",
      "mi caso(?= .. (?:va|avanza|estado|listo))",
    ],
    reply: say(
      "I'm sorry you've been waiting. I can't discuss a case by text, so {who} will call you from {phone} {when}.",
      "Siento la espera. No puedo hablar de un caso por texto, así que {who} le llamará desde el {phone} {when}.",
    ),
  },
  {
    id: "other-side",
    outcome: "handoff",
    kind: "other",
    need: "Adjuster, clinic or another law office",
    reason: "The AI never confirms who is a client. A person deals with adjusters, clinics and other firms.",
    urgency: "this_week",
    service: /soft tissue/i,
    person: /case manager/i,
    when: [
      "(?:letter of representation|lien|medical records|records request|your client|demand letter|bodily injury limits)",
      `(?:this is|im|i am|calling|\\w+) (?:\\w+ )?(?:in|with|from|at) (?:the )?(?:\\w+ )?(?:claims|claims department|adjuster|chiropractic|clinic|billing|insurance|law office|law offices|records department)`,
      "(?:im|i am|this is) .. adjuster",
    ],
    unless: ["(?:his|her|their|other|my) (?:\\w+ )?(?:insurance|adjuster)", CRASH],
    reply: say(
      "I can't discuss clients by text. I've passed your message to the right person here, and {who} will be in touch {when}.",
      "No puedo hablar de clientes por texto. Ya pasé su mensaje y {who} se comunicará {when}.",
    ),
  },
];

const DECLINED: readonly Topic[] = [
  {
    id: "faked",
    outcome: "declined",
    kind: "other",
    need: "Wants to make the injury look worse",
    reason: "Nobody here helps make up or stretch an injury.",
    tag: "Turned down",
    urgency: "flexible",
    when: [
      "(?:fake|faking|pretend|exaggerate|make up|say) .. (?:hurt|injury|injuries|injured|pain|worse|whiplash)(?= .. (?:more money|get more|money|payout|than)|(?: [.?])*$)",
      "(?:not really|not actually) hurt",
    ],
    unless: ["(?:doctor|er|they|he|she|police|insurance) (?:say|says|said|saying)"],
    reply: say(
      "We can't help with that. If you were hurt in a crash, tell me what happened in your own words and an attorney will talk with you.",
      "Con eso no podemos ayudarle. Si se lastimó en un choque, cuénteme qué pasó con sus palabras y un abogado hablará con usted.",
    ),
  },
  {
    id: "nobody-hurt",
    outcome: "declined",
    need: "Nobody was hurt",
    reason: "The firm only takes injury cases. They were pointed to their own insurer and a police report.",
    tag: "Turned down",
    urgency: "flexible",
    service: /soft tissue/i,
    when: [
      NOBODY_HURT,
      "(?:no injuries|zero injuries|without injuries|sin heridos|sin lesiones)",
      "(?:only|just) .. (?:property|car|vehicle|bumper|truck) (?:damage|damaged)",
      "(?:just|only) (?:want|need) .. (?:bumper|car|door|fender|truck|damage|repairs?) .. (?:paid|fixed|covered|repaired)",
      "(?:hit|scratched|dented|keyed) my parked (?:car|truck|suv|van)",
    ],
    unless: [
      "(?:not|wasnt|isnt) (?:too |that |very |really |badly )?(?:hurt|injured) (?:at first|then|right away|but)",
      `(?:now|today|but) .. ${BODY} .. (?:hurts?|hurting|sore|stiff|killing|pain)`,
    ],
    reply: say(
      "Thanks for telling us, and I'm glad nobody was hurt. We only handle injuries, so we can't represent you on this. A police report and your own insurance company are the place to start.",
      "Gracias por contarnos, y qué bueno que nadie salió lastimado. Solo llevamos casos de lesiones, así que no podemos representarle. Empiece por el reporte de la policía y su propia aseguradora.",
    ),
  },
  {
    id: "other-law",
    outcome: "declined",
    kind: "other",
    need: "Another kind of law",
    reason: "Not an injury case, so they were pointed to a referral service.",
    tag: "Wrong area of law",
    urgency: "flexible",
    when: [
      "(?:divorce|divorces|divorcio|custody|custodia|child support|alimony|adoption|prenup|paternity)",
      "(?:landlord|evict\\w*|lease|tenant|deposit back|rent|arrendador|desalojo)",
      "(?:dui|dwi|arrest|arrested|bail|bond|criminal|felony|misdemeanor|probation|warrant|expunge\\w*|speeding ticket|traffic ticket)",
      "(?:immigration|visa|green card|asylum|deport\\w*|citizenship|inmigracion|asilo|papeles)",
      "(?:bankruptcy|foreclosure|probate|living will|estate planning|power of attorney|trademark|patent|copyright|tax(?:es)?|irs|contract dispute|real estate)",
      "(?:write|make|need|draft) (?:a|my) will",
      "(?:wrongful(?:ly)? (?:termination|terminated|fired)|fired me|got fired|unpaid wages|overtime pay|harass\\w*|discriminat\\w*|unemployment|social security disability|ssdi|restraining order)",
    ],
    unless: [`(?:apartment|complex|landlord|property) .. (?:fell|slip|slipped|tripped|broken (?:step|stair|wrist|ankle|hip))`, "(?:slipped|fell|tripped|dog bit)"],
    reply: say(
      "Thanks for asking. We only handle injuries, so we can't help with that one. The state bar's lawyer referral service or your local legal aid office can point you to somebody.",
      "Gracias por preguntar. Solo llevamos casos de lesiones, así que con eso no podemos ayudarle. El servicio de referidos del colegio de abogados o la oficina de ayuda legal le pueden orientar.",
    ),
  },
  {
    id: "work-injury",
    outcome: "declined",
    need: "Hurt at work, nobody else involved",
    reason: "A workers' comp case is for a workers' comp lawyer. The AI still asks if anybody besides the employer was involved.",
    tag: "Referred out",
    urgency: "this_week",
    service: /soft tissue/i,
    when: [
      "(?:workers?|workmans) comp\\w*",
      `(?:hurt|injured|injury|fell|burned|cut|threw|pulled|${BROKEN.slice(3, -1)}) .. (?:at work|on the job|at my job|on the clock|at the (?:warehouse|plant|factory|site|jobsite|kitchen|restaurant i work)|lifting|trabajando|en el trabajo)`,
      "(?:boss|supervisor|manager|employer|patron|jefe) .. (?:sick days?|wont pay|says|said|fired|report|claim|dice)",
      "(?:at work|on the job|en el trabajo) .. (?:hurt|injured|fell|lastim\\w*|cai)",
    ],
    unless: [CRASH, "(?:dog|driver|customer|another company|other company|forklift from|subcontractor)", `im at work`],
    reply: say(
      "I'm sorry you got hurt. Was anyone besides your employer involved, like a driver? If not, it's usually workers' comp, which we don't handle. Time limits can apply, so ask a workers' comp lawyer soon.",
      "Siento que se haya lastimado. ¿Tuvo culpa alguien aparte de su patrón? Si no, es compensación laboral, que no llevamos. Puede haber plazos, así que hable pronto con un abogado de esa área.",
    ),
  },
];

const FIRST_QUESTIONS = ["seen", "lawyer", "ticket"] as const;
const FALL_QUESTIONS = ["seen", "lawyer", "photos"] as const;

const BOOKED: readonly Topic[] = [
  {
    id: "dog-bite",
    outcome: "booked",
    need: "Dog bite",
    about: say("the dog bite", "la mordida"),
    urgency: "this_week",
    service: /dog/i,
    visit: "review",
    asks: FALL_QUESTIONS,
    worth: { value: 15000, note: "Dog bite" },
    when: [
      "(?:dog|dogs|pit ?bull|perro|perros) .. (?:bit|bite|bites|attacked|got me|got my|mauled|lunged|jumped|mordio|ataco)",
      "(?:bit|bitten|attacked|mauled|mordio) .. (?:dog|dogs|pit ?bull|perro)",
      "dog ?bites?",
    ],
  },
  {
    id: "rideshare",
    outcome: "booked",
    need: "Hurt as a rideshare passenger",
    about: say("the ride you were in", "el viaje en que iba"),
    urgency: "this_week",
    service: /rideshare/i,
    visit: "review",
    asks: ["seen", "lawyer", "receipt"],
    worth: { value: 18000, note: "Rideshare" },
    when: ["(?:uber|lyft|ride ?share|taxi|cab)"],
  },
  {
    id: "motorcycle",
    outcome: "booked",
    need: "Motorcycle crash",
    about: say("the motorcycle crash", "el accidente en moto"),
    urgency: "now",
    service: /motorcycle/i,
    visit: "review",
    asks: FIRST_QUESTIONS,
    worth: { value: 25000, note: "Motorcycle" },
    when: ["(?:motorcycle|motorbike|harley|moped|scooter|motocicleta|moto)", "(?:laid|lay) (?:it|the bike|my bike) down"],
  },
  {
    id: "on-foot-or-bike",
    outcome: "booked",
    need: "Hit while walking or on a bicycle",
    about: say("being hit", "el atropello"),
    urgency: "now",
    service: /pedestrian|cyclist/i,
    visit: "review",
    asks: FIRST_QUESTIONS,
    worth: { value: 27500, note: "Cyclist or pedestrian" },
    when: [
      "(?:on|riding) (?:my|a|his|her|the) (?:bike|bicycle|e ?bike)",
      "(?:bicycle|cyclist|bicicleta|pedestrian|peaton)",
      `${HIT} .. (?:walking|crossing|crosswalk|jogging|running|sidewalk|caminando|cruzando)`,
      `(?:walking|crossing|crosswalk|jogging|caminando|cruzando) .. (?:${HIT.slice(3, -1)}|car)`,
    ],
  },
  {
    id: "fall",
    outcome: "booked",
    need: "Hurt in a fall",
    about: say("your fall", "su caída"),
    service: /fall/i,
    visit: "review",
    asks: FALL_QUESTIONS,
    worth: { value: 9000, note: "Slip, trip and fall" },
    when: [
      "(?:slip|slipped|slipping|tripped|trip and fall|slip and fall|fell|fall|resbale|resbalo|cai|caida|tropece)",
      "(?:wet floor|rotted (?:step|stair)|broken (?:step|stairs?|railing)|loose (?:tile|carpet|board)|pothole|piso mojado)",
    ],
    unless: ["fell asleep", "in the fall", "last fall", "(?:car|truck|crash|wreck) .. fell"],
  },
  {
    id: "hit-and-run",
    outcome: "booked",
    need: "Hit and run, or no insurance",
    about: say("the hit and run", "el choque y fuga"),
    urgency: "now",
    service: /uninsured/i,
    visit: "review",
    asks: FIRST_QUESTIONS,
    worth: { value: 5500, note: "Uninsured motorist" },
    when: [
      "hit and run",
      "(?:took off|drove off|sped off|fled|left the scene|didnt stop|never stopped and|se dio a la fuga|se fue)",
      "(?:no insurance|uninsured|doesnt have insurance|didnt have insurance|sin seguro)",
    ],
  },
  {
    id: "crash-broken-bone",
    outcome: "booked",
    need: "Broken bone in a car crash",
    about: say("the crash", "el choque"),
    urgency: "now",
    service: /fracture/i,
    visit: "review",
    asks: FIRST_QUESTIONS,
    worth: { value: 15000, note: "Fracture" },
    when: [
      BROKEN_BONE,
      "(?:herniated|bulging|fractur\\w*|concussion)",
    ],
  },
  {
    id: "crash",
    outcome: "booked",
    need: "Hurt in a car crash",
    about: say("the crash", "el choque"),
    urgency: "now",
    service: /soft tissue/i,
    visit: "review",
    asks: FIRST_QUESTIONS,
    worth: { value: 4500, note: "Soft tissue" },
    when: [
      CRASH,
      `(?:got|was|were|been) ${HIT}`,
      `${HIT} (?:me|us|my (?:car|truck|van|suv|wife|husband|daughter|son|mom|mother|dad|father))`,
      `(?:car|driver|drunk driver) .. (?:${HIT.slice(3, -1)})`,
      "drunk driver",
      "whiplash",
    ],
  },
  {
    id: "hurt",
    outcome: "booked",
    need: "Was hurt, no details yet",
    about: say("what happened", "lo que pasó"),
    service: /soft tissue/i,
    visit: "review",
    asks: ["what", "lawyer"],
    worth: { value: 0, note: "Not known yet" },
    when: [
      "(?:hurt|injured|injury|injuries|burned|burnt|lesion|lesiones|lastimad[oa]|lastime|herid[oa])",
      `${BODY} .. (?:hurts?|killing|pain|sore|stiff|duele)`,
      "(?:duele|dolor) .. (?:espalda|cuello|cabeza|hombro|rodilla)",
      "(?:personal injury|injury case)",
    ],
  },
  {
    id: "needs-a-lawyer",
    outcome: "booked",
    need: "Wants to talk to a lawyer",
    about: say("talking with an attorney", "hablar con un abogado"),
    service: /soft tissue/i,
    visit: "review",
    asks: ["what", "lawyer"],
    worth: { value: 0, note: "Not known yet" },
    when: [
      `(?:need|want|looking for|get|find|talk to|speak to|speak with|necesito|busco) (?:to talk to |to speak to )?(?:an?|un|una) (?:\\w+ )?${LAWYER}`,
      "(?:do i have a|i have a|is this a) (?:case|claim)",
      "(?:free )?(?:consult|consultation|case review|consulta)",
      "(?:tengo un caso)",
    ],
  },
];

const LOST_AND_UPSET: Topic = {
  id: "distress",
  outcome: "handoff",
  need: "Doesn't know what to do next",
  reason: "Someone this shaken should hear a voice, not a list of questions.",
  urgency: "now",
  service: /soft tissue/i,
  person: INTAKE,
  worth: { value: 0, note: "Not known yet" },
  when: [
    "(?:dont|do not) know (?:what|who|where) .. (?:do|call|go|start|turn)",
    "(?:im|i am) (?:so |really |very )?(?:scared|lost|desperate|panicking|overwhelmed)",
    "que hago",
    "no se que hacer",
  ],
  unless: [CRASH],
  reply: say(
    "I'm sorry you're going through this. {who} is going to call you from {phone} {when}, and you can take your time.",
    "Siento mucho lo que está pasando. {who} le va a llamar desde el {phone} {when}, y puede tomarse su tiempo.",
  ),
};

const REVIEW = say(
  "{expertFull} has {offer}, by phone, and the call is free. {which}",
  "{expertFull} tiene {offer}, por teléfono, y la llamada es gratis. {which}",
);

export const injuryLaw: Trade = {
  vocabulary: `accident crash wreck collision attorney lawyer ambulance hospital emergency doctor
    whiplash fracture fractured shoulder concussion headaches insurance adjuster settlement offered
    statement passenger motorcycle bicycle pedestrian intersection apartment complex slipped tripped
    stitches injured injuries injury totaled divorce landlord custody warehouse surgery yesterday
    tonight tomorrow monday tuesday wednesday thursday friday saturday consultation accidente
    abogado choque hospital espalda cuello seguro aseguranza`.split(/\s+/),
  area: {
    inside: `Tampa|Seminole Heights|Ybor City|Ybor|Hyde Park|Westchase|Carrollwood|Town 'n' Country|New Tampa|Temple Terrace|Brandon|Valrico|Riverview|Plant City|Lutz|Wesley Chapel|Sun City Center|Ruskin|Apollo Beach|Gibsonton|Clearwater|St Petersburg|St Pete|Largo|Pinellas|Hillsborough County|Lakeland|Bradenton|Sarasota|Spring Hill|Zephyrhills|Orlando|Miami|Fort Lauderdale|Fort Myers|Jacksonville|Ocala|Gainesville|Florida`.split(
      "|",
    ),
    outside: FAR_AWAY.filter((place) => !["Florida", "Miami", "Orlando", "Tampa"].includes(place)),
    roads: {
      "Dale Mabry": "dale mabry(?: hwy| highway)?",
      Fowler: "(?:on|at|off|and) fowler(?: ave| avenue)?",
      Kennedy: "(?:on|at|off) kennedy(?: blvd)?",
      Bayshore: "(?:on|at|off) bayshore(?: blvd)?",
      "Howard Frankland": "howard frankland(?: bridge)?",
      Hillsborough: "(?:on|at|off|and) hillsborough(?: ave| avenue)?",
      Nebraska: "(?:on|at|off) nebraska(?: ave| avenue)?",
      "I-275": "(?:on|en|the|la) (?:i )?275",
      "I-75": "(?:on|en|the|la) (?:i )?75",
      "I-4": "(?:on|en|the|la) i 4",
      "US 301": "(?:on|off|the) (?:us |hwy |highway )?301",
      "State Road 60": "(?:on|off) (?:sr |state road |hwy |highway )?60",
    },
  },
  storyTimes: true,
  isAboutInjuries: true,
  topics: [
    ...SERIOUS,
    DEFENSE,
    ...FOR_A_LAWYER,
    ...DECLINED,
    LOST_AND_UPSET,
    CHANGE_BOOKING,
    LEGAL_THREAT,
    { ...WANTS_PERSON, person: INTAKE },
    ...BOOKED,
    { ...UPSET, person: INTAKE },
    IS_THIS_A_PERSON,
  ],
  unclear: {
    id: "unclear",
    outcome: "handoff",
    need: "Not clear yet",
    reason: "The message doesn't say what happened. The AI asked one question and let intake know.",
    urgency: "this_week",
    service: /soft tissue/i,
    person: INTAKE,
    worth: { value: 0, note: "Not known yet" },
    when: [],
    reply: say(
      "I want to get you to the right person. Is this about a new accident, or are we already helping you? {who} can see this too.",
      "Quiero pasarle con la persona indicada. ¿Es por un accidente nuevo, o ya le estamos ayudando? {who} también puede ver esto.",
    ),
  },
  tooFar: {
    id: "too-far",
    outcome: "declined",
    need: "Happened in another state",
    reason: "The crash was in another state, so a lawyer licensed there has to take it.",
    urgency: "flexible",
    service: /soft tissue/i,
    when: [],
    reply: NOT_FOR_US,
  },
  questions: 2,
  details: {
    hurt: {
      label: "Hurt?",
      inShort: asList,
      all: true,
      find: [
        { when: `(\\w+ )?(?:ribs?)`, value: "Ribs" },
        { when: "(?:neck|cuello|whiplash)", value: "Neck" },
        {
          // "Call me back" and "never got back to me" are not injuries.
          when: "(?<!(?:call|calls|called|text|get|gets|got|hear|heard|come|came|go|went|write|wrote|and) (?:\\w+ )?)(?:back|espalda)(?= (?:is|hurts?|still|pain|killing|and)|(?: [.?])*$)|(?:duele la espalda|hurt my back|my back|lower back)",
          value: "Back",
        },
        { when: "(?:shoulders?|hombro)", value: "Shoulder" },
        { when: "(?:wrist|muneca)", value: "Wrist" },
        { when: "(?:knees?|rodilla)", value: "Knee" },
        { when: "collarbone", value: "Collarbone" },
        { when: "(?:hip|cadera)", value: "Hip" },
        { when: "(?:ankle|tobillo)", value: "Ankle" },
        { when: "(?:forearm|arm|brazo)", value: "Arm" },
        { when: "(?:head|headaches?|concussion|cabeza)", value: "Head" },
        { when: "(?:tooth|teeth)", value: "Tooth" },
        { when: "road rash", value: "Road rash" },
        { when: "(?:leg|pierna)", value: "Leg" },
      ],
    },
    seen: {
      label: "Seen by a doctor?",
      find: [
        {
          when: "(?:havent|have not|didnt|did not|never|not) .. (?:seen|gone|went|go|been|see) .. (?:doctor|er|hospital)",
          value: "Not yet",
          ok: false,
        },
        { when: "(?:by |the )?ambulance|ambulancia", value: "ER, by ambulance" },
        { when: "(?:er|emergency room|sala de emergencias?)", value: "ER" },
        { when: "urgent care", value: "Urgent care" },
        { when: "(?:stitches|cast|staples|surgery|in a boot)", value: "Yes" },
        { when: BROKEN_BONE, value: "Yes" },
        { when: "(?:doctor|dentist|chiropractor|hospital|mri|x ?rays?|clinic)", value: "Yes" },
      ],
      ask: say(
        "I'm sorry that happened. Have you been seen by a doctor or the ER since?",
        "Siento lo que pasó. ¿Ya le revisó un doctor o fue a emergencias?",
      ),
      answer: { says: say("not yet", "todavía no"), noted: "Not yet", ok: false },
    },
    lawyer: {
      label: "Has a lawyer?",
      find: [{ when: `(?:dont|do not|never|no|not) (?:have |tengo |hired )?(?:an?|any|un)? ?${LAWYER}`, value: "No" }],
      ask: say(
        "Do you already have a lawyer on this, or signed anything with a firm?",
        "¿Ya tiene abogado para esto, o firmó algo con algún bufete?",
      ),
      answer: { says: say("no", "no"), noted: "No" },
    },
    ticket: {
      label: "Ticket?",
      find: [
        {
          when: "(?:he|she|they|driver|lady|guy) (?:[^.?]* )?(?:ticket|cited|citation|arrested)",
          value: "The other driver",
        },
        { when: "(?:no|nobody got a|didnt get a) tickets?", value: "Nobody" },
      ],
      ask: say(
        "Did police come, and did anybody get a ticket?",
        "¿Llegó la policía, y le dieron multa a alguien?",
      ),
      answer: { says: say("yes, the other driver got one", "sí, al otro chofer"), noted: "The other driver" },
    },
    photos: {
      label: "Photos?",
      find: [{ when: "(?:took|have|got|tengo|tome) (?:\\w+ )?(?:pictures|photos|pics|video|videos|fotos)", value: "Yes" }],
      ask: say("Did anybody take photos?", "¿Alguien tomó fotos?"),
      answer: { says: say("yes, I have a few", "sí, tengo unas"), noted: "Yes, a few" },
    },
    receipt: {
      label: "Ride receipt?",
      find: [],
      ask: say(
        "Can you send a screenshot of the ride receipt from the app?",
        "¿Me puede mandar una captura del recibo del viaje?",
      ),
      answer: { says: say("yep, one sec", "sí, un momento"), noted: "Sending a screenshot" },
    },
    what: {
      label: "What happened",
      find: [],
      ask: say(
        "I can set up a free call with an attorney. In a few words, what happened and when?",
        "Le puedo agendar una llamada gratis con un abogado. En pocas palabras, ¿qué pasó y cuándo?",
      ),
      answer: {
        says: say("got rear ended at a light last week, my neck still hurts", "me pegaron por atrás la semana pasada y me duele el cuello"),
        noted: "Rear-ended last week, neck still hurts",
      },
    },
    when: {
      label: "When it happened",
      find: [
        { when: "(?<!(?:sign|signed|settle|decide|call|answer|office|lawyer|appointment) (?:\\w+ )?)(yesterday|today|tonight|last night|this morning|this afternoon|last week|ayer|hoy|anoche)", value: ([day]) => capital(english(day)) },
        {
          when: "(?:on |last |el )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues|wed|thurs|fri|sat|lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: (?:night|morning|afternoon|nite))?",
          value: ([day]) => `On ${capital(english(day))}`,
        },
        { when: "(?:in |back in )?(january|february|march|april|may|june|july|august|september|october|november|december) (\\d{4})", value: ([month, year]) => `${capital(month)} ${year}` },
      ],
    },
    under18: {
      label: "Under 18?",
      find: [
        {
          when: "(?:my|our) (?:\\w+ )?(?:son|daughter|kid|child|grandson|granddaughter|hijo|hija) .. (?:is )?(?:1[0-7]|[1-9])(?! (?:days?|weeks?|months?|stitches))",
          value: "Yes, a parent is writing",
        },
      ],
    },
    forSomebody: {
      label: "Calling for",
      find: [
        { when: "(?:my|mi) (husband|wife|mother|mom|father|dad|son|daughter|brother|sister|esposo|esposa|mama|papa|hijo|hija|hermano)", value: ([who]) => `Their ${english(who)}` },
      ],
    },
    work: {
      label: "Missed work?",
      find: [{ when: "(?:cant work|cannot work|miss(?:ed|ing)? (?:\\w+ )?work|out of work|off work since|no puedo trabajar)", value: "Yes" }],
    },
    secondTry: {
      label: "Tried before?",
      find: [
        {
          when: "(?:nobody|no one|never|noone) (?:has )?(?:called|call|answered|replied|got back)",
          value: "Yes, and nobody called back",
          ok: false,
        },
      ],
    },
  },
  visits: {
    review: { title: "Free case review", who: PARTNER, minutes: 30, offer: REVIEW },
    "review-es": { title: "Free case review, in Spanish", who: /spanish/i, minutes: 30, offer: REVIEW },
  },
  thanks: say("Thank you for telling me.", "Gracias por contarme."),
  confirmationInSpanish:
    "Listo, su llamada es el {slot}, por teléfono, unos 20 minutos. Tenga a la mano su tarjeta del seguro y las fotos que tenga. Si necesita cambiarla, responda aquí.",
  price: say(
    "The first call is free. If the firm takes your case, the fee is a percentage of what's recovered. You get that and the costs in writing before you sign.",
    "La primera llamada es gratis. Si el bufete toma su caso, cobra un porcentaje de lo que se recupere, por escrito y con los gastos antes de firmar.",
  ),
  hello: say(
    "Hi {first}, this is {agent}, the AI assistant at {business}. I'm not a lawyer.",
    "Hola {first}, soy {agent}, asistente de IA de {business}. No soy abogado.",
  ),
  signature: say(
    "This is {agent}, the AI assistant at {business}. I'm not a lawyer.",
    "Soy {agent}, asistente de IA de {business}. No soy abogado.",
  ),
};

const ENGLISH: Readonly<Record<string, string>> = {
  ...{ ayer: "yesterday", hoy: "today", anoche: "last night" },
  ...{ lunes: "monday", martes: "tuesday", miercoles: "wednesday", jueves: "thursday" },
  ...{ viernes: "friday", sabado: "saturday", domingo: "sunday" },
  ...{ mon: "monday", tues: "tuesday", wed: "wednesday", thurs: "thursday", fri: "friday", sat: "saturday" },
  ...{ esposo: "husband", esposa: "wife", mama: "mother", papa: "father", mom: "mother", dad: "father" },
  ...{ hijo: "son", hija: "daughter", hermano: "brother" },
};

function english(word = ""): string {
  return ENGLISH[word] ?? word;
}

function capital(words = ""): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
