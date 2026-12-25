import {
  CHANGE_BOOKING,
  FRONT_DESK,
  IS_THIS_A_PERSON,
  LEGAL_THREAT,
  NOBODY_HURT,
  UPSET,
  WANTS_PERSON,
} from "@/lib/sim/understand/everyone";
import { toNumber } from "@/lib/sim/understand/match";
import { FAR_AWAY } from "@/lib/sim/understand/places";
import { type Facts, type Topic, type Trade, say } from "@/lib/sim/understand/types";
import { MAKE_ONLY, VEHICLE_RULES, VEHICLE_WORDS, nameMake, nameVehicle } from "./vehicles";

const CAR = "(?:car|truck|suv|van|pickup|vehicle|minivan|jeep|ride|carro|coche|camioneta|troca)";
const PANEL =
  "(?:door|doors|fender|fenders|quarter ?panel|quarter|panel|panels|bed ?side|box ?side|rocker|hood|roof|tailgate|liftgate|hatch|trunk|puerta|puertas|cofre|cajuela|guardafangos)";
const BUMPER = "(?:bumper|bumpers|bumper cover|defensa|parachoques)";
const DAMAGED =
  "(?:dent|dents|dented|scratch|scratched|scratches|scrape|scraped|scuff|scuffed|crease|creased|crack|cracked|smashed|crushed|bent|pushed in|caved in|messed up|damaged|damage|busted|broken|hanging|torn|ripped|golpe|golpeado|rayado|rayon|abollado|abolladura|quebrado|roto)";
const COLLISION =
  "(?:accident|crash|crashed|wreck|wrecked|collision|fender bender|rear ?ended|rear ?end|t ?boned|side ?swiped|hit|hits|(?:backed|ran|rolled|pulled|drove|plowed|bumped) into|slid|backed|choque|choco|chocaron|pegaron|pego|chocar)";
const INSURER =
  "(?:insurance|adjuster|claim|claims|insurer|state farm|geico|progressive|allstate|usaa|nationwide|seguro|aseguranza)";
const WORK_VEHICLES = "(?:transits|vans|trucks|company cars|service vehicles|cruisers)";
/** Enough of them to be a fleet. */
const MANY = "(?:four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)";
const OWNER = /owner/i;
const ESTIMATOR = /estimator/i;

const SAFETY: readonly Topic[] = [
  {
    id: "fuel-or-smoke",
    outcome: "handoff",
    danger: true,
    pages: true,
    need: "Car is leaking fuel or smoking",
    reason: "Fuel or smoke is for the fire department first. Nobody drives that car in for an estimate.",
    tag: "Safety",
    urgency: "now",
    service: /structural|non.?drivable|collision/i,
    person: OWNER,
    when: [
      "(?:smell|smells|smelling|leak|leaks|leaking|dripping) .. (?:gas|gasoline|fuel)",
      "(?:gas|gasoline|fuel) (?:is )?(?:leak|leaks|leaking|dripping|smell)",
      "(?:smoke|smoking|on fire|caught fire|flames|sparking|sparks)",
    ],
    unless: ["(?:smoke|smoking|smoked) (?:in|smell)", "tail ?lights? .. smoked"],
    reply: say(
      "Please get away from the car and don't start it. If you see smoke or smell fuel, call 911. I'm sending this to {who} now, and we can talk about the repair once it's safe.",
      "Por favor aléjese del carro y no lo encienda. Si ve humo o huele gasolina, llame al 911. Le paso esto a {who} ahora mismo, y de la reparación hablamos cuando sea seguro.",
    ),
  },
  {
    id: "hurt",
    outcome: "handoff",
    danger: true,
    need: "Somebody was hurt in the crash",
    reason: "Somebody was hurt or the airbags went off, so the owner calls. The AI doesn't ask about injuries.",
    urgency: "now",
    service: /structural|non.?drivable|collision/i,
    person: OWNER,
    worth: { value: 11400, note: "If it can be repaired" },
    when: [
      "(?:hurt|injured|injury|injuries|hospital|ambulance|bleeding|whiplash|concussion|surgery|killed|died|unconscious|herid[oa]s?|lastimad[oa]s?|ambulancia)",
      "air ?bags? .. (?:deployed|deploy|went off|popped|blew|came out|are out|out|off|open)",
      "(?:deployed|blown|popped) air ?bags?",
      "(?:neck|back|head|chest|arm|leg|knee|wrist|shoulder|face|ribs?|cuello|espalda|cabeza) .. (?:hurts?|hurting|sore|stiff|pain|aches?|aching|duele|dolor|killing me)",
      "(?:im|i am|were|we are|shes|hes) (?:\\w+ )?(?:sore|banged up|shaken up|shook up|in pain|bruised)",
      "air ?bags? (?:hit|burned|cut)",
    ],
    unless: [
      NOBODY_HURT,
      "no (?:injuries|injury|airbags|air bags)",
      "air ?bags? (?:didnt|did not|never|not)",
      "(?:wouldnt|wont|doesnt|didnt|does not|did not|not) hurt",
      "(?:hurt|hurts|hurting) (?:to ask|my rate|my wallet)",
    ],
    reply: say(
      "I'm sorry, and I hope everybody is okay. I'm passing this to {who}, the owner, who will call you {when}. The car can wait, and we can help get it out of a tow yard if that's where it is.",
      "Lo siento, y espero que todos estén bien. Le paso esto a {who}, que le llamará {when}. El carro puede esperar, y le ayudamos a sacarlo del corralón si está ahí.",
    ),
  },
];

const DECLINED: readonly Topic[] = [
  {
    id: "inflate",
    outcome: "declined",
    kind: "other",
    need: "Wants the estimate written higher",
    reason: "The estimate has to match the damage. Padding it to cover a deductible is insurance fraud.",
    tag: "Turned down",
    urgency: "flexible",
    when: [
      "(?:eat|cover|covers|waive|absorb|save|bury|hide|lose|forget|take care of|work with|knock off|pay) .. deductible",
      "deductible .. (?:waived|covered|gone|free|forgiven|disappear)",
      "(?:write|bill|charge|make) .. (?:more|higher|extra|bigger|up)(?= .. (?:insurance|deductible|estimate|claim|check|covers))",
      "(?:write|pad|inflate|bump) .. (?:estimate|claim|it up)",
      "(?:add|include|throw in) .. (?:old|other|existing|extra) (?:damage|dent|dents|scratch|scratches) .. (?:claim|insurance|estimate)",
      "(?:cuenta|cubren|perdonan) .. deducible",
    ],
    unless: ["(?:insurance|they|it) .. (?:covers?|pays?) (?:it )?(?:all )?(?:after|minus|above|except) .. deductible", "(?:who|when|how|do i|where) .. pay .. deductible"],
    reply: say(
      "We can't do that. The estimate has to match the damage. If the deductible is tight, we can go over what has to be fixed now and what can wait.",
      "Eso no lo podemos hacer. El presupuesto tiene que coincidir con el daño. Si el deducible le aprieta, vemos qué hay que arreglar ya y qué puede esperar.",
    ),
  },
  {
    id: "full-repaint",
    outcome: "declined",
    need: "Full repaint",
    reason: "This shop repairs collision damage. Full repaints and peeling clear coat go to a paint shop.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /panel|door|fender/i,
    when: [
      "(?:paint|repaint|respray|pintar|pintura) .. (?:whole|entire|full|complete|all over|completo|completa|todo|toda)",
      "(?:whole|entire|full|complete) .. (?:paint|repaint|respray|paint ?job)",
      "clear ?coat",
      "(?:paint|pintura) .. (?:peeling|peels|faded|fading|oxidized|chalky|bubbling|flaking)",
      "(?:repaint|respray) (?:a|my|the|an) (?:\\d{4}|\\d\\d|car|truck|suv|van)",
      "(?:faded|fading|peeling|oxidized) (?:all over|everywhere)",
      "(?:change|changing) .. color",
      "(?:vinyl )?wrap(?:ped|ping)?",
      "(?:restoration|restore|classic car|custom paint|candy paint|flames)",
    ],
    reply: say(
      "Thanks for asking. We repair collision damage, and we don't do full repaints or peeling clear coat. A shop that specializes in paint is a better fit, and it's worth getting two prices.",
      "Gracias por preguntar. Reparamos daños de choque y no pintamos carros completos ni barniz que se pela. Le conviene un taller de pintura, y vale la pena pedir dos precios.",
    ),
  },
  {
    id: "rust",
    outcome: "declined",
    need: "Rust repair",
    reason: "Rust isn't collision damage, and this shop won't cover it up for a sale.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /panel|door|fender/i,
    when: ["(?:rust|rusts|rusted|rusting|rusty|rot|rotted|oxido|oxidado)"],
    unless: ["(?:before|so) (?:it|that) (?:starts to |doesnt |does not |can )?rusts?", "(?:dont|do not) want (?:it )?(?:to )?rust"],
    reply: say(
      "Thanks for telling me straight. We don't do rust repair, and covering it up for a sale isn't something we'd help with. A restoration shop can tell you what it needs.",
      "Gracias por decírmelo claro. No reparamos óxido, y taparlo para vender el carro no es algo que hagamos. Un taller de restauración le puede decir qué necesita.",
    ),
  },
  {
    id: "mechanical",
    outcome: "declined",
    need: "Needs a mechanic",
    reason: "Nothing here is body damage, so a mechanic is the right call.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /collision/i,
    when: [
      "(?:check engine|engine light|transmission|oil change|tune up|alternator|starter|dead battery|wont start|doesnt start|overheat\\w*|radiator|muffler|catalytic|exhaust|spark plugs?|water pump|head gasket|emissions?|smog|no prende|no arranca)",
      "(?:brakes?|brake pads?|frenos) .. (?:grinding|squeaking|squealing|noise|pads|job|soft|replace|change|out)",
      "(?:need|new|replace|change|rotate|get|do|fix|repair) (?:\\w+ )?(?:brakes?|brake pads|tires?|shocks|struts|battery|oil|fluids?|filters?)",
      "(?:ac|heater|air conditioning) .. (?:not|wont|doesnt|blowing|broken)",
      "(?:shaking|vibrates|vibrating) .. (?:highway|speed|brake)",
    ],
    unless: [COLLISION, `${DAMAGED} .. (?:${PANEL.slice(3, -1)}|bumper)`, `(?:${PANEL.slice(3, -1)}|bumper) .. ${DAMAGED}`],
    reply: say(
      "That sounds like a job for a mechanic, and we only do body and paint. If the brakes are grinding or a warning light is flashing, please don't drive it far.",
      "Eso es trabajo para un mecánico, y nosotros solo hacemos carrocería y pintura. Si los frenos rechinan o una luz parpadea, por favor no lo maneje lejos.",
    ),
  },
  {
    id: "wrong-vehicle",
    outcome: "declined",
    need: "Motorcycle, RV or heavy truck",
    reason: "This shop works on cars, vans and pickups only.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /panel|door|fender/i,
    when: [
      "(?:motorcycles?|motorbike|harley|softail|sportster|street ?glide|dirt ?bike|moped|scooter|atv|utv|side by side|golf cart|jet ?ski)",
      "(?:rvs?|motor ?home|camper|travel trailer|fifth wheel|boat|semi|18 wheeler|box truck|dump truck|school bus|tractor|horse trailer|utility trailer|moto|motocicleta)",
    ],
    unless: [`(?:hit|by|into|backed into|ran into|${COLLISION}) .. (?:a|the|my|some) .. (?:motorcycle|boat|semi|bus|tractor|trailer|camper|rv|box truck|dump truck|scooter|golf cart)`],
    reply: say(
      "Thanks for asking. We only work on cars, vans and pickups, so we'd be the wrong shop for that one. A shop that specializes in it will do a better job.",
      "Gracias por preguntar. Solo trabajamos carros, vans y pickups, así que no somos el taller indicado. Uno especializado se lo hará mejor.",
    ),
  },
  {
    id: "already-totaled",
    outcome: "declined",
    need: "Already declared a total loss",
    reason: "The insurer has already totaled the car, so there is nothing to repair.",
    urgency: "flexible",
    service: /structural|non.?drivable|collision/i,
    when: [
      `${INSURER} .. (?:totaled|totalled|a total|total loss)`,
      "(?:they|he|she|adjuster) (?:already )?(?:totaled|totalled) (?:it|my|the)",
      `(?:${CAR.slice(3, -1)}|it) (?:is|was|got|has been) (?:already )?(?:totaled|totalled|declared)`,
    ],
    unless: [
      "(?:if|is it|will|would|might|could|think|going to|gonna|hope|afraid|worried|probably) .. (?:total|totaled|totalled)",
      "(?:low|lowball|too low|disagree|dispute|fight|worth more|not enough|appeal|keep it|buy it back|buy back)",
    ],
    reply: say(
      "I'm sorry about the car. Once the insurance company has declared it a total, there's nothing for us to repair, and they'll walk you through the payout. If you have something else to fix, I can find you a time.",
      "Siento lo del carro. Si el seguro ya lo declaró pérdida total, no hay nada que reparar, y ellos le explican el pago. Si tiene otra cosa que arreglar, le busco una hora.",
    ),
  },
  {
    id: "not-offered",
    outcome: "declined",
    kind: "other",
    need: "Not body or paint work",
    reason: "This shop repairs collision damage and nothing else, so they were told straight away.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /panel|door|fender/i,
    when: [
      "(?:detail|detailing|car ?wash|wax|ceramic coat\\w*|window tint|tint|tinting|stereo|speakers|upholstery|headliner|seat covers?|lift kit|rims|key fob|inspection sticker|polarizado)",
      "(?:buy|sell|selling|need|looking for|have) .. (?:used )?(?:parts?|bumper|door|fender|hood) (?:only|for sale|off a|from a)",
      "(?:buy|sell|selling) (?:my|this|a|your) (?:car|truck|suv|van)",
      "(?:rent|rental) (?:a )?(?:car|truck|van)(?= .. (?:weekend|trip|day|week)|(?: [.?])*$)",
    ],
    unless: [COLLISION, `(?:${PANEL.slice(3, -1)}|bumper) .. ${DAMAGED}`],
    reply: say(
      "Thanks for asking. We only do collision repair, dents and paint on damaged panels, so that's not something we can help with.",
      "Gracias por preguntar. Solo hacemos reparación de choques, golpes y pintura de piezas dañadas, así que en eso no le podemos ayudar.",
    ),
  },
];

const FOR_A_PERSON: readonly Topic[] = [
  {
    id: "insurer-calling",
    outcome: "handoff",
    kind: "other",
    need: "Insurance company calling about a repair",
    reason: "A supplement holds up a car in the shop, so the estimator takes it.",
    tag: "Insurer",
    urgency: "now",
    service: /collision/i,
    person: ESTIMATOR,
    when: [
      "(?:supplement|supplements|reinspect\\w*|re ?inspection|repair order|ro (?:ending|number|\\d+)|total loss department|desk review)",
      "(?:this is|im|i am) .. (?:in|with|from) (?:the )?(?:claims|claims department|\\w+ claims)",
      "(?:im|i am) (?:the|an|your) (?:\\w+ )?(?:adjuster|appraiser)",
      "(?:our|the) (?:insured|policyholder)",
    ],
    reply: say(
      "Thanks for calling. {who}, our estimator, handles supplements and will get back to you {when}. If you text the claim number here, it goes straight to that file.",
      "Gracias por llamar. {who}, de presupuestos, ve los suplementos y le contestará {when}. Si manda aquí el número de reclamo, va directo al expediente.",
    ),
  },
  {
    id: "car-is-here",
    outcome: "handoff",
    kind: "customer",
    need: "Asking about a car already in the shop",
    reason: "Dates depend on parts and the crew, so a person who can see the car answers.",
    tag: "In the shop",
    urgency: "now",
    service: /collision/i,
    person: /production|front|customer service/i,
    when: [
      "(?:is|are|will|when|wheres?) .. (?:my|the) .. (?:ready|done|finished|be ready|coming along)",
      "(?:is|will|when will) (?:it|she|he|that) (?:be )?(?:ready|done|finished)",
      "(?:my|the) .. (?:ready|done|finished) (?:yet|today|tomorrow|this week)",
      "(?:status|update|progress|news) .. (?:my|on the|repair|car|truck)",
      "(?:its been|it has been|been|going on|waiting) .. (?:days|weeks|months|month) .. (?:nobody|no one|havent|still|haven|told|called)",
      "(?:nobody|no one) (?:has )?(?:called|calls|told|answers|answered) (?:me )?(?:about|back about)",
      "(?:you|yall|you guys|your shop) (?:\\w+ )?(?:have|had|fixed|repaired|painted|did|worked on) (?:my|the)",
      "(?:paint|repair|work|door|bumper|color) .. (?:you|yall|you guys) (?:did|fixed|painted|replaced)",
      "(?:i was told|you said|you told me|they told me|was supposed to be)",
      "(?:drop|dropping) (?:it |her |him |my car )?off .. (?:instead|rather than|early|earlier|late|later|different day)",
      "(?:pick|picking) (?:it |my car |my truck |her )?up .. (?:today|tomorrow|after|before|this|what time)",
      "ya (?:esta|quedo) (?:listo|lista)",
    ],
    unless: ["(?:insurance|adjuster|they|other shop) (?:told me|said) .. (?:estimate|take it|get)"],
    reply: say(
      "Thanks. I can't see the repair from here, so I've sent this to {who}, who will text or call you {when} with a real answer.",
      "Gracias. Yo no puedo ver la reparación desde aquí, así que se lo pasé a {who}, que le escribirá o llamará {when} con una respuesta clara.",
    ),
  },
  {
    id: "compare-estimates",
    outcome: "handoff",
    need: "Comparing our estimate with another shop's",
    reason: "Why two estimates differ is a conversation with the estimator, line by line.",
    urgency: "this_week",
    service: /collision/i,
    person: ESTIMATOR,
    when: [
      "(?:other|another|different) (?:shop|place|body shop|guy) .. (?:was|quoted|said|wants|charges|estimate|cheaper|less|\\$?\\d{3,})",
      "(?:you|yall|you guys|your estimate|yours) (?:were|was|quoted|are|is|came in) .. \\$?\\d{3,}",
      "why .. (?:difference|different|higher|so much more|more expensive)",
      "(?:beat|match|price match) (?:their|this|that|the|a|my|it) ?(?:\\w+ )?(?:price|quote|estimate|bid)?",
    ],
    reply: say(
      "Fair question. {who} wrote it and can go through both line by line. A photo of the other estimate helps, and you'll get a call {when}.",
      "Buena pregunta. {who} lo hizo y puede revisar los dos renglón por renglón. Mande una foto del otro presupuesto y le llamamos {when}.",
    ),
  },
  {
    id: "total-loss-dispute",
    outcome: "handoff",
    need: "Total loss or lost value dispute",
    reason: "A dispute with the insurer goes to the owner, never to the AI.",
    urgency: "this_week",
    service: /structural|non.?drivable|collision/i,
    person: OWNER,
    when: [
      "(?:totaled|totalled|total loss|a total)(?= .. (?:low|lowball|disagree|dispute|fight|worth|enough|appeal|keep|buy))",
      "(?:diminished value|lost value|loss of value|appraisal clause)",
      "(?:my|an|his|her|their) (?:attorney|lawyer|abogado)",
      "(?:lawsuit|legal action|deposition)",
    ],
    reply: say(
      "I don't want to guess on that one. {who}, who owns the shop, will call you {when}. Keep the paperwork handy.",
      "En eso no quiero adivinar. {who}, de la dirección del taller, le llamará {when}. Tenga los papeles a la mano.",
    ),
  },
  {
    id: "fleet",
    outcome: "handoff",
    need: "Fleet account",
    reason: "A fleet account means its own terms and turnaround, so the owner calls.",
    tag: "Fleet",
    urgency: "this_week",
    service: /panel|door|fender/i,
    person: OWNER,
    worth: (facts) => {
      const vans = Number(facts.get("fleetSize")?.value.replace(/\D/g, "")) || 0;
      return { value: 1150, note: vans ? `Per repair, ${vans} vehicles` : "Per repair" };
    },
    when: [
      "(?:fleet|dealership|dealer|used car lot|car lot|rental company|flotilla)",
      `(?:\\d+|${MANY}|several|our) (?:\\w+ )?${WORK_VEHICLES}`,
      "(?:bill|invoice) (?:us|me) monthly",
      "net (?:30|15|60)",
      "(?:run|manage|handle) the (?:vans|trucks|vehicles|cars)",
    ],
    reply: say(
      "Good to hear from you. {who} owns the shop and sets up fleet accounts personally, and will call you {when}. How many vehicles, and what usually happens to them?",
      "Gracias por escribir. {who} es de la dirección del taller y ve las cuentas de flotilla; le llamará {when}. ¿Cuántos vehículos son y qué les pasa normalmente?",
    ),
  },
  {
    id: "roadside",
    outcome: "handoff",
    pages: true,
    need: "On the road with a tow truck",
    reason: "The driver needs an address now, so somebody picks up instead of asking questions.",
    urgency: "now",
    service: /structural|non.?drivable|collision/i,
    person: /production|front|customer service/i,
    worth: { value: 11400, note: "If it can be repaired" },
    when: [
      "(?:side of|stuck on|broke down|stranded) .. (?:tow|tow truck|wrecker|highway|road)",
      "(?:tow truck|tow driver|tow guy|wrecker|flatbed) .. (?:address|where|here|with me|waiting|on the way)",
    ],
    reply: say(
      "Glad you reached us. I'm getting {who} to send you the address for the driver right now. Stay clear of traffic, and if anyone is hurt, call 911 first.",
      "Qué bueno que escribió. Le aviso a {who} para que le mande la dirección para el chofer ahora mismo. Aléjese del tráfico, y si hay algún herido llame primero al 911.",
    ),
  },
  {
    id: "parts-supplier",
    outcome: "handoff",
    kind: "other",
    need: "Parts supplier calling",
    reason: "A late part changes somebody's pickup date, so the production manager needs to know.",
    tag: "Parts",
    urgency: "now",
    service: /collision/i,
    person: /production/i,
    when: ["back ?order(?:ed)?", "(?:its|this is|im with|calling from) (?:\\w+ )?parts", "(?:your|the) parts? .. (?:shipped|arrived|delayed|out for delivery|came in)"],
    reply: say(
      "Thanks for letting us know. I've passed it to {who}, who will call if the date is a problem.",
      "Gracias por avisar. Se lo pasé a {who}, que le llamará si la fecha es un problema.",
    ),
  },
  {
    id: "tow-driver",
    outcome: "handoff",
    pages: true,
    kind: "other",
    need: "Tow truck with a car on the hook",
    reason: "A driver is waiting outside, so somebody picks up now.",
    urgency: "now",
    service: /structural|non.?drivable|collision/i,
    person: /production|front|customer service/i,
    when: [
      "(?:on|off) (?:the|my) (?:hook|flatbed|truck|rollback)",
      "(?:im|i am|this is) .. (?:tow|towing|wrecker|flatbed)",
      "(?:where|which bay|which lot) .. (?:want|drop|leave) (?:it|this|her|him|the car)",
    ],
    unless: ["fell off (?:the|my) truck", "off the (?:hook|truck) at"],
    reply: say(
      "Thanks, hang on. I'm calling {who} right now so somebody can meet you. Which car is it, and whose name is on it?",
      "Gracias, un momento. Le llamo a {who} ahora mismo para que alguien lo reciba. ¿Qué carro es y a nombre de quién?",
    ),
  },
  {
    id: "windshield",
    outcome: "handoff",
    need: "Windshield",
    reason: "Glass isn't on your service list, so the front desk answers.",
    urgency: "this_week",
    service: /calibration|collision/i,
    person: FRONT_DESK,
    when: ["(?:windshield|windscreen|back glass|side window|window) .. (?:crack|cracked|chip|chipped|rock|shattered|replace|broken|busted|smashed)", "(?:crack|cracked|chip|chipped|rock|shattered|broken|smashed|broke) .. (?:windshield|windscreen|window|glass)"],
    unless: [COLLISION, `(?:${PANEL.slice(3, -1)}|bumper) .. ${DAMAGED}`],
    reply: say(
      "Glass on its own depends on the car and the camera behind it, so {who} will tell you {when} whether we can do it or who can.",
      "El vidrio solo depende del carro y de la cámara que lleva, así que {who} le dirá {when} si lo hacemos nosotros o quién puede.",
    ),
  },
];

/** Not safe to drive means a tow and a look, not a drive across town. */
const estimateOrTow = (facts: Facts) =>
  facts.get("drivable")?.ok === false ? "tow-in" : "estimate";
const DRIVE_FIRST = ["drivable", "paying"] as const;
const PAY_FIRST = ["paying", "vehicle"] as const;

const BOOKED: readonly Topic[] = [
  {
    id: "deer",
    outcome: "booked",
    need: "Hit a deer",
    about: say("the deer damage", "el daño del venado"),
    urgency: "now",
    service: /deer|animal/i,
    visit: estimateOrTow,
    asks: DRIVE_FIRST,
    worth: { value: 5600, note: "Typical deer repair" },
    when: ["(?:deer|venado|raccoon|coyote|turkey|animal)"],
  },
  {
    id: "hail",
    outcome: "booked",
    need: "Hail damage",
    about: say("the hail damage", "el daño del granizo"),
    urgency: "flexible",
    service: /hail/i,
    visit: "estimate",
    asks: PAY_FIRST,
    worth: { value: 2900, note: "Typical hail repair" },
    price: say(
      "Paintless works when the paint isn't broken, and {expert} can tell you which panels qualify.",
      "Sin pintura se puede cuando la pintura no está rota, y {expert} le dice en qué piezas aplica.",
    ),
    when: ["(?:hail|granizo)"],
  },
  {
    id: "wheel",
    outcome: "booked",
    need: "Bent wheel or suspension",
    about: say("the wheel", "la rueda"),
    urgency: "now",
    service: /structural|non.?drivable/i,
    visit: "tow-in",
    asks: ["paying", "whereIsIt"],
    worth: { value: 4800, note: "Until it's measured" },
    when: [
      "(?:wheel|wheels|tire|axle|suspension|llanta|rueda) .. (?:bent|crooked|sideways|turned in|folded|broken|came off|fell off|chueca)",
      "(?:curb|pothole|ditch|guard ?rail|median) .. (?:wheel|tire|pulls|bent|axle|suspension)",
      "pulls (?:hard |really |badly )?(?:right|left|to the)",
    ],
  },
  {
    id: "door-ding",
    outcome: "booked",
    need: "Door dings",
    about: say("the door dings", "los golpes de la puerta"),
    urgency: "flexible",
    service: /paintless|ding|pdr/i,
    visit: "estimate",
    asks: ["vehicle", "paintBroken"],
    worth: (facts) => {
      const dings = Number(facts.get("howMany")?.value) || 1;
      return dings > 1 ? { value: 135 + (dings - 1) * 65, note: `${dings} dings` } : { value: 135, note: "One ding" };
    },
    price: say(
      "Small dings with good paint usually run $95 to $250 for the first one and less for the next.",
      "Los golpes chicos con la pintura buena normalmente cuestan de $95 a $250 el primero y menos los demás.",
    ),
    when: ["(?:door )?dings?", "(?:small|little|tiny|minor|chiquito) .. (?:dent|dents|golpe|golpes)", "(?:paintless|pdr)"],
  },
  {
    id: "keyed",
    outcome: "booked",
    need: "Keyed or scratched paint",
    about: say("the scratches", "los rayones"),
    urgency: "flexible",
    service: /panel|door|fender/i,
    visit: "estimate",
    asks: PAY_FIRST,
    worth: (facts) => {
      const panels = facts.get("damage")?.value.split(", ").length ?? 1;
      return { value: 1150 * Math.max(1, panels), note: panels > 1 ? `${panels} panels` : "One panel" };
    },
    when: [
      "(?:keyed|key ?scratch\\w*|vandaliz\\w*|scratched up)",
      "(?:scratch|scratches|scratched|scrape|scraped|scuff|scuffed|rayon|rayones|rayaron)",
    ],
    unless: [BUMPER, COLLISION, "(?:pole|wall|garage|curb|guard ?rail|mailbox|tree|fence)"],
  },
  {
    id: "bumper",
    outcome: "booked",
    need: "Bumper damage",
    about: say("the bumper", "la defensa"),
    service: /bumper/i,
    visit: estimateOrTow,
    asks: ["drivable", "vehicle"],
    worth: { value: 1650, note: "If the bumper is replaced" },
    when: [`${BUMPER} .. ${DAMAGED}`, `${DAMAGED} .. ${BUMPER}`, `${BUMPER}`],
    unless: [`(?:${PANEL.slice(3, -1)}) .. ${DAMAGED}`],
  },
  {
    id: "crash",
    outcome: "booked",
    need: "Collision damage",
    about: say("the crash damage", "el choque"),
    service: /collision/i,
    visit: estimateOrTow,
    asks: DRIVE_FIRST,
    worth: { value: 4800, note: "Typical insurance repair" },
    when: [
      COLLISION,
      "(?:somebody|someone|lady|guy|kid|truck|they) (?:hit|backed|ran|bumped|clipped|scraped)",
      `(?:${PANEL.slice(3, -1)}) .. (?:pushed in|caved|smashed|crushed|wont (?:open|close|latch|shut)|no cierra|no abre)`,
      "(?:head ?light|tail ?light|mirror|grille|trim|radiator support) .. (?:out|off|broken|busted|smashed|cracked|knocked|ripped|gone|missing|hanging)",
      "(?:broke|broken|busted|smashed|cracked|knocked|ripped|lost) .. (?:head ?light|tail ?light|mirror|grille|trim)",
      "(?:pole|tree|mailbox|garage door|parking lot|guard ?rail|curb|ditch|poste)",
    ],
  },
  {
    id: "panel",
    outcome: "booked",
    need: "Dent or damaged panel",
    about: say("the damage", "el daño"),
    urgency: "flexible",
    service: /panel|door|fender/i,
    visit: "estimate",
    asks: PAY_FIRST,
    worth: { value: 1150, note: "One panel" },
    when: [
      `(?:${PANEL.slice(3, -1)}) .. ${DAMAGED}`,
      `${DAMAGED} .. (?:${PANEL.slice(3, -1)})`,
      PANEL,
      DAMAGED,
      "(?:paint|repaint|touch ?up|blend|color match|pintar|pintura)",
    ],
  },
  {
    id: "estimate",
    outcome: "booked",
    need: "Wants an estimate",
    about: say("the estimate", "el presupuesto"),
    service: /collision/i,
    visit: "estimate",
    asks: ["damage", "vehicle"],
    worth: { value: 1150, note: "Until it's seen" },
    when: [
      "(?:estimate|estimates|quote|quotes|presupuesto|cotizacion|appraisal)",
      `(?:work|works|working|deal|take|accept) .. ${INSURER}`,
      `(?:fix|repair|look at|work on|arreglar|reparar|get) .. ${CAR}`,
      `${CAR} .. (?:fixed|repaired|looked at|arreglar)`,
      "(?:insurance|adjuster|claim|deductible|my rates?|seguro|aseguranza|deducible)",
      "(?:body ?work|body shop|collision repair|frame damage)",
    ],
  },
];

const RENTAL_CAR: Topic = {
  id: "rental-car",
  outcome: "handoff",
  need: "Asked about a rental car",
  reason: "Rental depends on the policy, so a person checks before anybody promises one.",
  urgency: "this_week",
  service: /collision/i,
  person: FRONT_DESK,
  when: ["(?:rental|rent a car|loaner|carro de renta|prestan)"],
  reply: say(
    "If there's a claim, it depends on the policy, so {who} will check with you before you count on one. Is this for new damage, or a repair already scheduled?",
    "Si hay reclamo, depende de la póliza, así que {who} lo revisa con usted antes. ¿Es por un daño nuevo o por una reparación ya agendada?",
  ),
};

const ESTIMATE_OFFER = say(
  "You can have a written or oral estimate before we start any work. It takes about 30 minutes. I have {offer}. {which}",
  "Le damos el presupuesto por escrito o de palabra antes de empezar. Toma unos 30 minutos. Tengo {offer}. {which}",
);

export const autoBody: Trade = {
  vocabulary: [
    ...`bumper fender quarter panel headlight taillight windshield insurance deductible estimate
      scratched scratches dented accident collision adjuster claim supplement paintless repaint
      parking garage passenger driver airbags drivable alignment suspension rental tomorrow monday
      tuesday wednesday thursday friday saturday vehicle door mirror cracked creased hatch tailgate
      defensa seguro cajuela choque presupuesto`.split(/\s+/),
    ...VEHICLE_WORDS,
  ],
  area: {
    inside: `Columbus|Clintonville|Northland|Hilltop|Merion Village|German Village|Short North|Worthington|Westerville|Dublin|Hilliard|Upper Arlington|Grove City|Gahanna|Reynoldsburg|Whitehall|Bexley|Pickerington|Canal Winchester|Groveport|New Albany|Powell|Lewis Center|Delaware|Marysville|Sunbury|Pataskala|Blacklick|Galloway|Grandview|Obetz|Lancaster|Newark|Circleville|Ohio`.split(
      "|",
    ),
    outside: FAR_AWAY.filter((place) => !["Ohio", "Columbus"].includes(place)),
    roads: {
      "High Street": "high st(?:reet)?",
      "Morse Road": "morse r(?:oa)?d",
      "Sawmill Road": "sawmill(?: r(?:oa)?d)?",
      "Broad Street": "broad st(?:reet)?",
      "Brice Road": "brice(?: r(?:oa)?d)?",
      "Polaris Parkway": "polaris(?: p(?:ar)?kwa?y)?",
      "I-270": "(?:the |i |on )(?:i )?270",
      "I-71": "(?:the |i |on )(?:i )?71",
      "I-70": "(?:the |i |on )(?:i )?70",
      "State Route 315": "(?:the |on |sr )?315",
    },
  },
  topics: [
    ...SAFETY,
    ...DECLINED,
    ...FOR_A_PERSON,
    CHANGE_BOOKING,
    LEGAL_THREAT,
    UPSET,
    WANTS_PERSON,
    ...BOOKED,
    RENTAL_CAR,
    IS_THIS_A_PERSON,
  ],
  unclear: {
    id: "unclear",
    outcome: "handoff",
    need: "Not clear yet",
    reason: "The message doesn't say what happened to the car. The AI asked one question and let the front desk know.",
    urgency: "this_week",
    service: /collision/i,
    person: FRONT_DESK,
    when: [],
    reply: say(
      "Happy to help. Is this about new damage, or a car that's already here with us? {who} can see this too.",
      "Con gusto le ayudo. ¿Es por un daño nuevo, o por un carro que ya está aquí? {who} también puede ver esto.",
    ),
  },
  tooFar: {
    id: "too-far",
    outcome: "declined",
    need: "Too far away",
    reason: "The car is out of state, so a shop close by makes more sense.",
    urgency: "flexible",
    service: /collision/i,
    when: [],
    reply: say(
      "Thanks for thinking of us. {place} is a long way from our shop in {city}, so a place near you will be easier for the estimate, the repair and any follow-up.",
      "Gracias por pensar en nosotros. {place} queda lejos de nuestro taller en {city}, así que uno cerca le conviene más para el presupuesto y la reparación.",
    ),
  },
  details: {
    vehicle: {
      label: "Vehicle",
      inShort: (vehicle) => vehicle,
      find: [
        ...VEHICLE_RULES.map((when) => ({ when, value: nameVehicle })),
        { when: MAKE_ONLY, value: nameMake },
      ],
      ask: say("What are we working on? Year, make, model and color.", "¿Qué carro es? Año, marca, modelo y color."),
      answer: { says: say("2020 camry, silver", "un camry 2020 plateado"), noted: "2020 Toyota Camry, silver" },
    },
    color: {
      label: "Color",
      find: [
        {
          when: "(white pearl|pearl white|black|white|silver|gray|grey|red|dark blue|blue|green|tan|gold|brown|beige|orange|yellow|maroon|negro|blanco|gris|plateado|rojo|azul)(?! (?:light|smoke|book|friday))",
          value: ([color]) => capital(COLORS[color ?? ""] ?? color),
        },
      ],
    },
    damage: {
      label: "Damage",
      all: true,
      find: [
        { when: "(?:hood|cofre)", value: "Hood" },
        { when: "head ?lights?", value: "Headlight" },
        { when: "rear bumper|back bumper", value: "Rear bumper" },
        { when: "front bumper", value: "Front bumper" },
        { when: "(?<!rear |back |front )bumper|defensa", value: "Bumper" },
        { when: "fenders?", value: "Fender" },
        { when: "both doors", value: "Both doors" },
        { when: "rear door|back door", value: "Rear door" },
        { when: "drivers?(?: side)? door", value: "Driver's door" },
        { when: "passengers?(?: side)? door", value: "Passenger door" },
        {
          when: "(?<!both |rear |back |garage |(?:drivers?|passengers?) (?:side )?)doors?(?! dings?)|puertas?",
          value: "Door",
        },
        { when: "(?:back )?(?:hatch|lift ?gate|tail ?gate)", value: "Hatch" },
        { when: "(?:trunk|cajuela)", value: "Trunk" },
        { when: "tail ?lights?", value: "Taillight" },
        { when: "(?:bed|box) ?side", value: "Bed side" },
        { when: "quarter ?panel", value: "Quarter panel" },
        { when: "(?<!above the |over the |by the |near the )(?:front |back |rear )?wheel(?! (?:well|arch))", value: "Wheel" },
        { when: "roof", value: "Roof" },
        { when: "mirror", value: "Mirror" },
      ],
      ask: say("What got damaged? A picture works too.", "¿Qué se dañó? También puede mandar una foto."),
      answer: { says: say("back bumper and the trunk", "la defensa de atrás y la cajuela"), noted: "Rear bumper, trunk" },
    },
    howMany: {
      label: "How many",
      find: [
        {
          when: "(\\d|one|two|three|four|five|a couple) (?:of )?(?:small |little |tiny )?(?:ones|dings?|dents?)",
          value: ([count = ""]) => COUNTS[count] ?? count,
        },
      ],
    },
    drivable: {
      label: "Safe to drive?",
      find: [
        { when: "(?:hood) .. (?:wont|doesnt|does not|not) .. (?:latch|close|shut|stay)", value: "No, the hood won't latch", ok: false },
        { when: "(?:wheel|tire|axle) .. (?:bent|crooked|sideways|broken|came off)", value: "No, a wheel is bent", ok: false },
        { when: "tire .. (?:rub|rubs|rubbing)", value: "No, a tire is rubbing", ok: false },
        { when: "(?:tow yard|towed|had it towed|not drivable|undrivable|cant (?:drive|be driven)|wont (?:drive|move)|stuck)", value: "No, it can't be driven", ok: false },
        { when: "(?:leaking|dragging)", value: "No, something is loose or leaking", ok: false },
        { when: "(?:can|could|still) (?:i )?drive(?:s|able)?(?: it)?(?! .. (?:to you|or no|or not))|drivable|drives (?:fine|ok|okay|good)|runs fine", value: "Yes" },
      ],
      ask: say(
        "Is it safe to drive: lights work, hood and doors latch, nothing dragging, no airbags out?",
        "¿Se puede manejar con seguridad: luces, cofre y puertas bien, nada arrastrando, sin bolsas de aire?",
      ),
      answer: { says: say("yeah, it drives fine", "sí, camina bien"), noted: "Yes" },
    },
    paying: {
      label: "Who's paying?",
      find: [
        {
          when: "(?:her|his|their|the other|other) .. (?:insurance|seguro)|(?:seguro|aseguranza) del otro|other driver'?s? insurance",
          value: "The other driver's insurance",
        },
        { when: "(?:paying|pay|pago) (?:for it |it )?(?:my ?self|out of pocket|cash|yo)", value: "Themselves" },
        { when: "(?:my|our|the) (?:insurance|adjuster)|claim (?:is )?(?:started|open|filed|already)|deductible|for my insurance|insurance app|adjuster is", value: "Their insurance" },
      ],
      ask: say(
        "Are you going through your insurance, the other driver's, or paying yourself?",
        "¿Va por su seguro, por el del otro chofer, o lo paga usted?",
      ),
      answer: { says: say("my insurance", "por mi seguro"), noted: "Their insurance" },
    },
    claim: {
      label: "Claim started?",
      find: [{ when: "claim (?:is |has been )?(?:already )?(?:started|open|opened|filed)|(?:has|have|started|opened|filed) .. claim", value: "Yes" }],
    },
    deductible: {
      label: "Deductible",
      find: [
        { when: "\\$?(\\d{3,4}) (?:dollar )?(?:deductible|deducible)", value: ([amount]) => `$${amount}` },
        { when: "(?:deductible|deducible) (?:is|of|es de) \\$?(\\d{3,4})", value: ([amount]) => `$${amount}` },
      ],
    },
    paintBroken: {
      label: "Paint broken?",
      find: [
        {
          when: "paint (?:isnt|is not|not|wasnt|didnt) .. (?:broke|broken|cracked|chipped|chip|scratched)|paint (?:is|looks|still looks|seems) (?:still )?(?:fine|good|ok|okay|intact|smooth)",
          value: "No",
        },
        { when: "paint .. (?:chipped|cracked|broken|scratched|gone)", value: "Yes", ok: false },
      ],
      ask: say("Is the paint broken where it's dented, or still smooth?", "¿La pintura está rota en el golpe, o sigue lisa?"),
      answer: { says: say("still smooth", "sigue lisa"), noted: "No" },
    },
    whereIsIt: {
      label: "Where is the car?",
      find: [],
      ask: say(
        "Please don't drive it like that. Where is the car now?",
        "Por favor no lo maneje así. ¿Dónde está el carro ahora?",
      ),
      answer: { says: say("in my driveway", "en mi casa"), noted: "At home" },
    },
    estimates: {
      label: "Has an estimate?",
      find: [
        { when: "(?:estimate|check) .. (?:for |of )?\\$(\\d{3,5})", value: ([amount]) => `Yes, $${Number(amount).toLocaleString("en-US")}` },
      ],
    },
    fleetSize: {
      label: "Vehicles",
      inShort: (count) => count,
      find: [
        {
          when: `(\\d+|${MANY}) (?:\\w+ )?(?:${WORK_VEHICLES}|vehicles|cars)`,
          value: ([count = ""]) => `${toNumber(count)} vehicles`,
        },
      ],
    },
    needsIt: {
      label: "Needs it for",
      find: [
        { when: "(?:needs?|need) (?:it|the car|her car|my car|my truck) (?:for|to get to) (school|work|college)", value: ([what]) => capital(what) },
      ],
    },
    rental: {
      label: "Rental",
      find: [{ when: "(?:rental|loaner|rent a car)", value: "Asked about one" }],
    },
  },
  visits: {
    estimate: { title: "Estimate", who: ESTIMATOR, minutes: 30, offer: ESTIMATE_OFFER },
    "tow-in": {
      title: "Tow-in and estimate",
      who: ESTIMATOR,
      minutes: 30,
      offer: say(
        "Please don't drive it like that. I can line up a tow, and you'll know what it costs before anyone comes out. {expert} can look at it {offer}. {which}",
        "Por favor no lo maneje así. Le consigo una grúa, y sabrá el costo antes de que salga. {expert} lo puede revisar {offer}. {which}",
      ),
    },
  },
  thanks: say("Sorry about the car. We can help.", "Siento lo del carro. Le podemos ayudar."),
  confirmationInSpanish:
    "Listo, su cita es el {slot}, unos 30 minutos. Traiga el número de reclamo y el presupuesto del seguro, si lo tiene. Si necesita cambiarla, responda aquí.",
  price: say(
    "{expert}, our estimator, needs to see it in person before giving you a price.",
    "{expert}, de presupuestos, tiene que verlo en persona antes de darle un precio.",
  ),
};

const COLORS: Readonly<Record<string, string>> = {
  ...{ "pearl white": "white pearl", grey: "gray", negro: "black", blanco: "white" },
  ...{ gris: "gray", plateado: "silver", rojo: "red", azul: "blue" },
};
const COUNTS: Readonly<Record<string, string>> = { one: "1", "a couple": "2", two: "2", three: "3", four: "4", five: "5" };

function capital(words = ""): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
