import {
  CHANGE_BOOKING,
  FRONT_DESK,
  IS_THIS_A_PERSON,
  LEGAL_THREAT,
  UPSET,
  WANTS_PERSON,
} from "@/lib/sim/understand/everyone";
import { asList } from "@/lib/sim/understand/text";
import { type Topic, type Trade, say } from "@/lib/sim/understand/types";

const TOX = "(?:botox|tox|dysport|xeomin|jeuveau|daxxify|neurotoxin|toxin)";
const FILLER = "(?:filler|fillers|juvederm|restylane|voluma|volbella|relleno|rellenos)";
const INJECTED = `(?:${TOX.slice(3, -1)}|${FILLER.slice(3, -1)}|injected|injections?|injectables?|lips|lip|lip flip|under ?eyes?)`;
/** The provider in charge. Medical questions are for them, never for the AI. */
const PROVIDER = /practitioner|physician|doctor|medical/i;
const INJECTOR = /practitioner|injector/i;
const AESTHETICIAN = /aesthetician|laser/i;

const NURSE_NOW = say(
  "I'm getting a nurse for you now. Please also call us at {phone}. If you notice any change in your vision, or trouble breathing, call 911.",
  "Voy a avisar a una enfermera ahora mismo. Por favor llámenos también al {phone}. Si nota algún cambio en la vista o le cuesta respirar, llame al 911.",
);

const BODY =
  "(?:face|lips?|mouth|eyes?|eyelids?|brows?|forehead|cheeks?|chin|jaw|neck|nose|skin|legs?|shins?|arms?|underarms?|armpits?|bikini|chest|hands?|cara|labios?|ojos?|piel|piernas?)";
const SYMPTOM =
  "(?:swell\\w*|swollen|puffy|hard|cold|tight|peeling|lumpy|reaction|weird|discolored|hurts?|hurting|painful|pain|sore|tender|numb|tingling|burning|itchy|itching|bleeding|bruised|bruising|rash|hives|hot|hinchad[oa]s?|hinchando|duelen?|dolor|ardor|arde|(?:wont|cant|doesnt) (?:open|close|move|feel|go down))";
const RECENTLY =
  "(?:after|since|following|today|tonight|this morning|last night|yesterday|(?:\\w+ )?days? ago|(?:\\w+ )?hours? ago|last (?:week|visit|time)|my (?:appointment|treatment|visit|session)|you (?:did|gave|injected)|(?:had|got|did) (?:my |the |some )?(?:\\w+ )?(?:botox|tox|dysport|filler|laser|peel)|despues|desde|ayer|hoy)";

const FROM_A_NURSE = {
  outcome: "handoff",
  danger: true,
  pages: true,
  kind: "customer",
  need: "Worried about something after a treatment",
  reason: "Whether something is normal is a nurse's call, so the AI does not guess.",
  tag: "Clinical",
  urgency: "now",
  service: /botox/i,
  person: PROVIDER,
  reply: say(
    "Thank you for telling us. I'm not able to say what that is, so I'm getting a nurse. Please don't put anything on it until you've talked. If you can't wait, call {phone}.",
    "Gracias por avisarnos. Yo no puedo decirle qué es, así que voy a avisar a una enfermera. Por favor no se ponga nada hasta que hablen. Si no puede esperar, llame al {phone}.",
  ),
} as const satisfies Omit<Topic, "id" | "when">;

/** After a treatment, or before one: anything a nurse has to answer. */
const MEDICAL: readonly Topic[] = [
  {
    id: "after-filler",
    outcome: "handoff",
    danger: true,
    pages: true,
    kind: "customer",
    need: "Skin changing color or pain after a treatment",
    reason: "This can be a blocked vessel. The on-call provider is paged at once, day or night.",
    tag: "Clinical",
    urgency: "now",
    service: /filler/i,
    person: PROVIDER,
    when: [
      "(?:turning|turned|going|went|gone) (?:\\w+ )?(?:white|gray|grey|blue|purple|black|pale)",
      "(?:lip|lips|skin|nose|cheek|side|face|chin) .. (?:white|gray|grey|blue|purple|blotchy|mottled|dusky|numb)",
      "(?:(?:cant|cannot|not able to|unable to|havent been able to) (?:\\w+ )?see|lost (?:my )?vision|vision|blurry|blurred|seeing double|double vision|blind spot)",
      "(?:stroke|slurred|slurring|face (?:is )?drooping)",
      `${INJECTED} [^.?]*(?:white|gray|grey|blue|purple|blotchy|mottled|dusky) (?:\\w+ )?(?:patch|patches|spot|spots|skin|area)`,
      `${INJECTED} .. (?:really hurts|hurts a lot|hurts so|severe pain|so much pain|a lot of pain|throbbing)`,
      "(?:palid[oa]|blanc[oa]|moretones?|morad[oa]) .. (?:labio|labios|piel)|(?:labio|labios|piel) .. (?:palid[oa]|blanc[oa]|morad[oa])",
    ],
    unless: ["(?:gray|grey|white) (?:hair|hairs)", "hairs? .. (?:gray|grey|white)"],
    reply: NURSE_NOW,
  },
  {
    id: "after-tox",
    outcome: "handoff",
    danger: true,
    pages: true,
    kind: "customer",
    need: "Trouble breathing, swallowing or a reaction",
    reason: "This needs a nurse this minute, and 911 if it gets worse.",
    tag: "Clinical",
    urgency: "now",
    service: /botox/i,
    person: PROVIDER,
    when: [
      "(?:trouble|hard|cant|cannot|difficulty|difficult|hard time|struggling) .. (?:swallow|swallowing|breathe|breathing|speak|speaking|talk|talking)",
      "(?:throat|tongue|airway) .. (?:swelling|swollen|tight|closing)",
      "(?:anaphyla\\w+|(?:allergic|having|had|got|getting) (?:\\w+ )?reaction|hives|swollen shut)",
    ],
    reply: NURSE_NOW,
  },
  {
    ...FROM_A_NURSE,
    id: "after-treatment",
    when: [
      "(?:eyelid|eyelids|eye|eyes|brow|eyebrow|face|smile) .. (?:droop\\w*|hanging|heavy|falling|closed|half shut|crooked|caido)",
      "(?:droopy|drooping|ptosis|parpado caido)",
      "(?:blister|blisters|blistered|blistering|burned|burnt|burns|oozing|pus|infected|infection|fever|welts|ampollas|quemaduras?|fiebre)",
      "(?:redness|red|swelling|rash) .. (?:spreading|getting worse|worse|hot)",
      "(?:stripes|scabs?|scabbing|lump|lumps|bump|bumps|nodule) .. (?:since|after|now|from|where)",
      "(?:is|are) (?:this|that|it|these) (?:\\w+ )?normal",
      "(?:what|anything) .. (?:put on it|do about it|take for it)",
      "side effects?",
    ],
    unless: ["(?:years?|yrs?|months) ago", "(?:at|by) (?:a|another|some) (?:\\w+ )?(?:place|spa|clinic)"],
  },
  {
    // Any part of the body, any complaint, if it started lately. Better one call too many.
    ...FROM_A_NURSE,
    id: "new-symptom",
    when: [`${BODY} .. ${SYMPTOM}`, `${SYMPTOM} .. ${BODY}`],
    and: [RECENTLY],
    unless: [
      "(?:years?|yrs?|months) ago",
      `(?:how (?:much|long|bad)|will (?:it|there|i|my)|does (?:it|that)|is there|expect|worried about|scared of|afraid of|hate) .. ${SYMPTOM}`,
    ],
  },
  {
    id: "health-question",
    outcome: "handoff",
    danger: true,
    need: "Health question before a treatment",
    reason: "Medication and health questions go to the provider. The AI never answers them.",
    tag: "Clinical",
    urgency: "this_week",
    service: /botox/i,
    person: PROVIDER,
    when: [
      "(?:eliquis|xarelto|warfarin|coumadin|plavix|blood thinners?|aspirin|ibuprofen|accutane|isotretinoin|antibiotics?|steroids?|prednisone|medication|medications|meds|medicine|prescription|anticoagulantes?|medicamentos?)",
      "(?:lupus|autoimmune|diabetes|diabetic|cancer|chemo|cold sores?|herpes|epilepsy|seizures?|myasthenia|pacemaker|keloids?|heart condition|blood pressure)",
      "(?:pregnant|pregnancy|breastfeeding|breast feeding|nursing|trying to conceive|embarazada|amamantando|lactando)",
      "allergic to",
      "(?:is it|is that|would it be|is \\w+) safe",
      "(?:how many|what) (?:units|dose|dosage|syringes) (?:do i|would i|should i|will i|of)",
    ],
    unless: [
      "(?:not|isnt|arent|no longer|never|no|done) (?:currently )?(?:pregnant|nursing|breastfeeding|embarazada)",
      "(?:not|dont|no) .. (?:medication|medications|meds)",
      "nursing (?:school|student|degree)",
    ],
    reply: say(
      "Good that you asked. That one is for {who}, our provider, and I can't answer it by text. You'll get a call before anything is booked or changed.",
      "Qué bueno que pregunta. Eso lo contesta {who}, y yo no puedo responderlo por texto. Le llamarán antes de agendar o cambiar cualquier cosa.",
    ),
  },
];

const FOR_A_PERSON: readonly Topic[] = [
  {
    id: "billing",
    outcome: "handoff",
    kind: "customer",
    need: "Question about a charge",
    reason: "Money already charged is for a person to sort out.",
    tag: "Billing",
    urgency: "this_week",
    service: /botox/i,
    person: FRONT_DESK,
    when: [
      "(?:charged|charge|charging|billed) .. (?:me|my|\\$?\\d+|card|for|twice)",
      "(?:reverse|dispute|chargeback|refund|refunded|money back|go through my bank)",
      "(?:cobraron|cobro|reembolso)",
    ],
    unless: ["(?:how much|what) .. charge", "you charge"],
    reply: say(
      "Thanks for telling us. I can see why that's frustrating. {who} handles billing and will call you during opening hours with your record open.",
      "Gracias por avisarnos. Entiendo la molestia. {who} se encarga de los cobros y le llamará en horario de oficina.",
    ),
  },
  {
    id: "unhappy-result",
    outcome: "handoff",
    kind: "customer",
    need: "Not happy with a result",
    reason: "An unhappy patient hears from a person. It is often a quick touch-up, but that is theirs to offer.",
    urgency: "this_week",
    service: /botox/i,
    person: PROVIDER,
    when: [
      "(?:eyebrow|eyebrows|brow|lip|lips|side|cheek|smile) .. (?:higher|lower|uneven|bigger|lopsided|crooked|asymmetric\\w*|different)",
      "(?:uneven|lopsided|asymmetric\\w*|frozen|botched|overfilled) .. (?:since|after|you|my last)",
      "(?:want|need|get|have) it (?:fixed|corrected|dissolved|redone)",
      "(?:dissolve|dissolver|hylenex) .. (?:filler|lips|it)",
      "(?:didnt|did not|isnt|hasnt|not) (?:work|working|last|lasted|kick in|kicked in|take)",
    ],
    unless: ["(?:never|not) .. (?:done|had) .. before"],
    reply: say(
      "I'm sorry you're not happy with it. {who} wants to see it and will call you to set a time. If anything hurts or changes color before then, call {phone}.",
      "Siento que no esté contenta con el resultado. {who} quiere verlo y le llamará para darle una hora. Si algo le duele o cambia de color, llame al {phone}.",
    ),
  },
  {
    id: "records",
    outcome: "handoff",
    kind: "customer",
    need: "Records request",
    reason: "Patient records are never discussed by text.",
    urgency: "this_week",
    service: /botox/i,
    person: FRONT_DESK,
    when: ["(?:records?|chart|before photos|my photos|consent form|intake form|receipt|itemized)"],
    reply: say(
      "I can't look at records here. {who} will call you at the number we have on file.",
      "Aquí no puedo ver expedientes. {who} le llamará al número que tenemos registrado.",
    ),
  },
  {
    id: "young-adult-filler",
    outcome: "handoff",
    need: "Asking about filler, aged 18 to 21",
    reason: "Filler between 18 and 21 is the provider's decision, so the AI does not book it.",
    service: /filler/i,
    person: PROVIDER,
    when: ["(?:im|i am|just turned|age|shes|she is) (?:18|19|20|21|eighteen|nineteen|twenty|twenty one)", "(?:18|19|20|21) (?:years? old|yo|yr old)"],
    and: [FILLER, "(?:lip|lips)"],
    reply: say(
      "Thanks for telling me. At your age {who}, our provider, decides that in person or by phone first, so I'll have you called before we book anything.",
      "Gracias por decirme. A su edad, {who} lo decide primero en persona o por teléfono, así que le llamarán antes de agendar.",
    ),
  },
  {
    id: "event-too-soon",
    outcome: "handoff",
    need: "Wants a treatment days before an event",
    reason: "Injectables need about two weeks to settle, so the AI won't book one right before an event.",
    urgency: "now",
    service: /botox/i,
    person: FRONT_DESK,
    when: [
      "(?:wedding|party|event|photos|photo shoot|headshots|trip|reunion|gala|vacation|birthday|graduation|interview) .. (?:today|tonight|tomorrow|this weekend|this week|this \\w+day|saturday|sunday|monday|tuesday|wednesday|thursday|friday|in (?:a|1|one|2|two|3|three|4|four|5|five|6|six|7|seven|8|9|10) days?|next week|in a week)",
    ],
    and: [INJECTED],
    reply: say(
      "Those take about two weeks to settle, so I don't want to book one that close. {who} can tell you what is fine to do before then and will text you.",
      "Eso tarda unas dos semanas en asentarse, así que no quiero agendarlo tan cerca. {who} le dirá qué sí se puede hacer antes y le escribirá.",
    ),
  },
];

const AGE = "(?:im|i am|shes|she is|hes|he is|age|aged|just turned|turning|is|tengo|tiene) (?:1[0-7]|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)(?! (?:weeks?|months?|days?|units?|minutes?|syringes?))";

const DECLINED: readonly Topic[] = [
  {
    id: "under-18",
    outcome: "declined",
    kind: "other",
    need: "Under 18",
    reason: "Injectables are for adults only here, even with a parent's signature.",
    tag: "Under 18",
    urgency: "flexible",
    service: /filler/i,
    when: [AGE, "(?:1[0-7]|sixteen|seventeen) (?:years? old|yo|yr old|year old|anos)", "under (?:18|age)", "(?:mom|mother|dad|parent|parents) .. (?:signs?|consents?|okay with it|permission)"],
    and: [INJECTED],
    reply: say(
      "Thanks for asking first. We don't do injectables for anyone under 18, even with a parent there. You're welcome to come talk with us when you're older.",
      "Gracias por preguntar antes. No hacemos inyectables a menores de 18, ni con permiso de los padres. Con gusto platicamos cuando sea mayor.",
    ),
  },
  {
    id: "minor",
    outcome: "handoff",
    need: "Asking for somebody under 18",
    reason: "Anything for a minor goes through the provider and a parent.",
    tag: "Under 18",
    service: /hydrafacial|facial/i,
    person: FRONT_DESK,
    when: [AGE, "(?:1[0-7]|sixteen|seventeen) (?:years? old|yo|yr old|year old|anos)"],
    reply: say(
      "Thanks for telling me the age. {who} will call the parent to talk through what's okay before we set a time.",
      "Gracias por decirme la edad. {who} llamará al papá o la mamá para ver qué se puede hacer antes de dar una hora.",
    ),
  },
  {
    id: "insurance",
    outcome: "declined",
    kind: "other",
    need: "Wants insurance billed",
    reason: "This is a cash practice and doesn't treat migraines. They were pointed to a neurologist.",
    tag: "Referred out",
    urgency: "flexible",
    service: /botox/i,
    when: [
      "(?:migraine|migraines|migrana|migranas)",
      "(?:take|accept|cover|covered|covers|bill|billed|use|aceptan) .. (?:insurance|blue cross|aetna|cigna|medicare|medicaid|humana|united|ahcccs|seguro)",
      "(?:blue cross|aetna|cigna|medicare|medicaid|humana|ahcccs)",
    ],
    reply: say(
      "We don't bill insurance, and we only do cosmetic Botox here. For migraines, a neurologist is the right person, and your insurer's directory lists the ones near you.",
      "No facturamos a seguros y aquí solo hacemos Botox cosmético. Para migrañas le conviene un neurólogo; el directorio de su seguro le muestra los más cercanos.",
    ),
  },
  {
    id: "take-home",
    outcome: "declined",
    kind: "other",
    need: "Wants product to take home",
    reason: "Injectables are never sold to take home.",
    urgency: "flexible",
    service: /botox/i,
    when: [
      "(?:buy|sell|purchase|order|get) .. (?:vial|vials|syringe|syringes|bottle)",
      "(?:inject|do) (?:it )?(?:myself|at home|on myself)",
      `${INJECTED} .. (?:take home|to go|at home|myself)`,
    ],
    unless: ["(?:how many|how much|\\d) .. (?:vials|syringes)", "had (?:\\w+ )?(?:vials|syringes)"],
    reply: say(
      "We can't sell that to take home. It has to be given here, after an exam. If you'd like to be seen, I can find you a time.",
      "Eso no lo vendemos para llevar. Se aplica aquí, después de un examen. Si quiere una consulta, le busco una hora.",
    ),
  },
  {
    id: "surgery",
    outcome: "declined",
    kind: "other",
    need: "Wants surgery",
    reason: "Nothing surgical is done here, so they were pointed to a plastic surgeon.",
    tag: "Referred out",
    urgency: "flexible",
    service: /botox/i,
    when: [
      "(?:facelift|face ?lift|neck lift|nose job|rhinoplasty|liposuction|lipo|tummy tuck|breast (?:implants?|augmentation|lift|reduction)|implants?|butt lift|blepharoplasty|eyelid surgery|plastic surgery|cirugia)",
    ],
    reply: say(
      "Thanks for asking. We don't do surgery here. A board-certified plastic surgeon is the right person to see.",
      "Gracias por preguntar. Aquí no hacemos cirugía. Le conviene ver a un cirujano plástico certificado.",
    ),
  },
  {
    id: "mole",
    outcome: "declined",
    kind: "other",
    need: "A mole or spot to be looked at",
    reason: "A dermatologist has to look at a mole first, so no price and no laser.",
    tag: "Referred out",
    service: /bbl|laser/i,
    when: ["(?:mole|moles|melanoma|skin cancer|growth|lesion|lunar|lunares)", "(?:skin tag|skin tags|wart|warts)"],
    reply: say(
      "We don't laser moles or spots that have changed. Please have a dermatologist look at it soon, and tell them what you told me.",
      "No tratamos lunares ni manchas que han cambiado. Por favor vea pronto a un dermatólogo y cuéntele lo mismo que me dijo.",
    ),
  },
];

const BOOKED: readonly Topic[] = [
  {
    id: "lip-flip",
    outcome: "booked",
    need: "Lip flip",
    about: say("a lip flip", "el lip flip"),
    service: /botox/i,
    visit: "tox",
    asks: ["visited", "cleared"],
    worth: { value: 150, note: "Flat price" },
    price: say("A lip flip is a flat $150.", "El lip flip cuesta $150."),
    when: ["lip flips?"],
  },
  {
    id: "acne-scars",
    outcome: "booked",
    need: "Acne scars",
    about: say("the scarring", "las cicatrices"),
    urgency: "flexible",
    service: /skinpen|microneedling/i,
    visit: "skin-consult",
    asks: ["visited", "sun"],
    worth: { value: 900, note: "3 sessions, if that's the plan" },
    price: say(
      "SkinPen runs $250 to $400 a session and Morpheus8 $1,000 to $2,000. Which one fits is decided at the consult.",
      "SkinPen cuesta de $250 a $400 por sesión y Morpheus8 de $1,000 a $2,000. Cuál conviene se decide en la consulta.",
    ),
    when: ["(?:skinpen|skin pen|microneedling|micro needling)", "(?:acne|pitted|ice pick) .. (?:scar|scars|scarring)", "(?:scar|scars|scarring|cicatrices)"],
  },
  {
    id: "morpheus8",
    outcome: "booked",
    need: "Morpheus8",
    about: say("Morpheus8", "Morpheus8"),
    urgency: "flexible",
    service: /morpheus/i,
    visit: "morpheus-consult",
    asks: ["visited", "cleared"],
    worth: { value: 3750, note: "3 sessions, if that's the plan" },
    price: say(
      "Face and neck is $3,750 for three sessions here, and a nurse injector or our nurse practitioner does it.",
      "Cara y cuello cuesta $3,750 por tres sesiones, y lo hace una enfermera o nuestra enfermera especialista.",
    ),
    when: [
      "(?:morpheus|morpheous|morphius)(?: ?8)?",
      "(?:rf|radio ?frequency) (?:microneedling|treatment)",
      "(?:skin tightening|tighten|jowls?|turkey neck|double chin|papada)",
      "(?:sag|sags|sagging|saggy|loose|crepey|flacid[oa]) .. (?:skin|neck|face|chin|cara|piel|cuello)",
      "(?:skin|neck|face|chin|jawline|cara|piel|cuello) .. (?:sag|sags|sagging|saggy|loose|crepey|flacid[oa])",
    ],
  },
  {
    id: "dark-marks",
    outcome: "booked",
    need: "Dark marks on the skin",
    about: say("the dark marks", "las manchas"),
    urgency: "flexible",
    service: /skinpen|microneedling/i,
    visit: "skin-consult",
    asks: ["visited", "sun"],
    worth: { value: 900, note: "3 sessions, if that's the plan" },
    price: say(
      "It depends on what the provider recommends after seeing your skin. Most plans here land between $900 and $1,500.",
      "Depende de lo que se recomiende al ver su piel. La mayoría de los planes aquí están entre $900 y $1,500.",
    ),
    when: [
      "dark (?:marks|spots|patches|circles)",
      "(?:melasma|hyperpigmentation|pigmentation|discoloration|discolored|manchas|pano)",
      "(?:rosacea|broken capillaries|spider veins|redness)",
    ],
  },
  {
    id: "sun-spots",
    outcome: "booked",
    need: "Sun spots",
    about: say("the sun spots", "las manchas de sol"),
    urgency: "flexible",
    service: /bbl|photofacial/i,
    visit: "light-consult",
    asks: ["sun", "visited"],
    worth: { value: 1275, note: "3 sessions, if that's the plan" },
    price: say("BBL runs $250 to $550 a session.", "BBL cuesta de $250 a $550 por sesión."),
    when: ["(?:sun|age|brown|liver) ?spots?", "sun damage", "(?:bbl|ipl|photofacial|broadband light)"],
  },
  {
    id: "laser-hair",
    outcome: "booked",
    need: "Laser hair removal",
    about: say("laser hair removal", "la depilación láser"),
    urgency: "flexible",
    service: /hair/i,
    visit: (facts) => (facts.get("sun")?.ok === false ? "laser-after-tan" : "laser-consult"),
    asks: ["sun", "visited"],
    worth: (facts) => {
      const areas = facts.get("hairAreas")?.value.split(", ").length ?? 1;
      return areas > 1
        ? { value: 2225, note: "Two 6-session packages" }
        : { value: 1125, note: "6-session package" };
    },
    price: say(
      "It's $60 to $400 a session by area, and in a package of six you pay for five. Payment options are gone over at the visit.",
      "Cuesta de $60 a $400 por sesión según la zona, y en el paquete de seis paga cinco. Las opciones de pago se ven en la visita.",
    ),
    when: [
      "(?:laser|electrolysis) .. (?:hair|legs|leg|underarms?|armpits?|bikini|brazilian|back|chest|chin|upper lip|full body|arms|depilacion|vello)",
      "hair removal",
      "(?:bikini|brazilian|brasileno) .. (?:laser|completo|line|area)",
      "(?:legs|underarms?|bikini|brazilian) .. laser",
      "(?:depilacion|vello|ingrown hairs?)",
    ],
  },
  {
    id: "facial",
    outcome: "booked",
    need: "Facial",
    about: say("a facial", "un facial"),
    service: /facial/i,
    visit: "facial",
    asks: ["visited", "sensitive"],
    worth: { value: 225 },
    price: say("A HydraFacial is $225.", "El HydraFacial cuesta $225."),
    when: ["(?:hydra ?facials?|hydro ?facials?|facials?|dermaplan\\w*|chemical peels?|peels?|extractions|limpieza facial|blackheads)"],
  },
  {
    id: "sculptra",
    outcome: "booked",
    need: "Sculptra",
    about: say("Sculptra", "Sculptra"),
    service: /sculptra/i,
    visit: "filler",
    asks: ["visited", "cleared"],
    worth: { value: 1850, note: "2 vials" },
    price: say("Sculptra is $850 to $1,000 a vial.", "Sculptra cuesta de $850 a $1,000 por vial."),
    when: ["(?:sculptra|sculptura|radiesse|collagen stimulator|biostimulator)"],
  },
  {
    id: "cheeks",
    outcome: "booked",
    need: "Lost volume in the face",
    about: say("the volume in your cheeks", "el volumen de las mejillas"),
    urgency: "flexible",
    service: /cheek/i,
    visit: "filler",
    asks: ["visited", "cleared"],
    worth: { value: 1750, note: "2 syringes, if that's the plan" },
    price: say(
      "Cheek filler is $800 to $950 a syringe. How much is needed is decided at the exam.",
      "El relleno de mejillas cuesta de $800 a $950 por jeringa. La cantidad se decide en el examen.",
    ),
    when: [
      `(?:cheek|cheeks|chin|jawline|jaw|temples|under ?eyes?|tear troughs?|smile lines|nasolabial|marionette|ojeras|mejillas) .. (?:filler|fillers|volume|hollow|sunken|flat|relleno)`,
      `(?:filler|fillers|volume|hollow|sunken|relleno|lost) .. (?:cheek|cheeks|chin|jawline|jaw|temples|under ?eyes?|tear troughs?|smile lines|face|ojeras|mejillas)`,
      "(?:lost|losing) (?:volume|weight) .. (?:face|cheeks|look)",
      "(?:tear troughs?|under ?eyes?|smile lines|nasolabial folds?)",
    ],
  },
  {
    id: "lip-filler",
    outcome: "booked",
    need: "Lip filler",
    about: say("your lips", "los labios"),
    service: /lip/i,
    visit: "lips",
    asks: ["visited", "cleared"],
    worth: { value: 750, note: "1 syringe" },
    price: say(
      "Lip filler is $650 to $850 a syringe, and most first visits use one.",
      "El relleno de labios cuesta de $650 a $850 por jeringa, y la primera vez casi siempre se usa una.",
    ),
    when: [`(?:lip|lips|labios) .. ${FILLER}`, `${FILLER} .. (?:lip|lips|labios)`, "(?:lip|lips|labios)", FILLER],
  },
  {
    id: "dysport",
    outcome: "booked",
    need: "Dysport",
    about: say("Dysport", "Dysport"),
    service: /dysport/i,
    visit: "tox",
    asks: ["visited", "cleared"],
    worth: { value: 570, note: "About 120 units" },
    price: say(
      "Dysport is $4.75 a unit. Your provider confirms the units at your exam.",
      "Dysport cuesta $4.75 por unidad. Las unidades se confirman en su examen.",
    ),
    when: ["dysport"],
  },
  {
    id: "botox",
    outcome: "booked",
    need: "Botox",
    about: say("Botox", "Botox"),
    service: /botox/i,
    visit: "tox",
    asks: ["visited", "cleared"],
    worth: { value: 560, note: "About 40 units" },
    price: say(
      "Botox is $14 a unit. Most first visits land between $560 and $900, and your provider confirms the units at your exam.",
      "El Botox cuesta $14 por unidad. La mayoría de las primeras visitas quedan entre $560 y $900, y las unidades se confirman en su examen.",
    ),
    when: [
      TOX,
      "(?:a|per) unit",
      "(?:wrinkle|wrinkles|fine lines|frown|frown lines|the 11s|11s|elevens|11 lines|crows ?feet|forehead lines|worry lines|arrugas|patas de gallo)",
      "(?:forehead|frente) .. (?:lines|11s|crows)",
    ],
  },
  {
    id: "consult",
    outcome: "booked",
    need: "Wants a consult",
    about: say("a consult", "una consulta"),
    urgency: "flexible",
    service: /facial/i,
    visit: "skin-consult",
    asks: ["concern"],
    worth: { value: 450, note: "An average visit" },
    when: [
      "(?:consult|consults|consultation|appointment|appointments|new patient|first visit|cita|consulta)",
      "(?:skin care|skincare|skin|complexion|anti ?aging|aging|look tired|looking tired|look old|rejuvenat\\w*|glow|acne|pores|piel)",
      "laser",
      "(?:treatments?|services|procedures?|tratamientos?)",
      "(?:where do i start|look (?:good|better|younger|fresh|refreshed|rested|my best)|what (?:do|would) you (?:recommend|suggest))",
    ],
  },
];

const NOT_OFFERED = [
  { id: "tattoo", need: "Tattoo removal", when: ["(?:tattoo|tattoos|tatuaje|tatuajes)"] },
  {
    id: "salon",
    need: "Nails, lashes, waxing or massage",
    when: [
      "(?:massage|nails|manicure|pedicure|lashes|eyelash\\w*|lash|microblading|brows|waxing|wax|haircut|hair color|spray tan|teeth whitening|veneers|sauna|piercing)",
    ],
  },
  {
    id: "weight-loss",
    need: "Weight loss, hormones or IV drips",
    when: [
      "(?:semaglutide|tirzepatide|ozempic|wegovy|mounjaro|zepbound|weight loss|testosterone|hormones?|hormone|iv drip|iv therapy|b ?12|coolsculpting|varicose)",
    ],
  },
].map(
  (asked): Topic => ({
    ...asked,
    outcome: "declined",
    kind: "other",
    reason: "Not on the menu here, so they were told straight away.",
    tag: "Not work we do",
    urgency: "flexible",
    service: /facial/i,
    reply: say(
      "Thanks for asking. That's not something we do here. We do injectables, laser hair removal, HydraFacials and skin treatments, if any of those ever help.",
      "Gracias por preguntar. Eso no lo hacemos aquí. Hacemos inyectables, depilación láser, HydraFacial y tratamientos de la piel, por si algún día le sirve.",
    ),
  }),
);

const EITHER = say(
  "I have {offer}. {which}",
  "Tengo {offer}. {which}",
);

export const medspa: Trade = {
  vocabulary: `botox dysport filler fillers juvederm restylane sculptra morpheus microneedling
    hydrafacial facial forehead wrinkles eyebrow eyelid droopy drooping swollen swelling blister
    blisters infection bruising laser underarms brazilian bikini removal appointment consult
    consultation treatment provider injector practitioner medication pregnant breastfeeding refund
    charged cancel wedding conference melasma hyperpigmentation scars tomorrow thursday wednesday
    insurance migraine migraines cheeks jawline syringe depilacion completo paquete labios
    relleno arrugas manchas consulta`.split(/\s+/),
  area: {
    inside: `Scottsdale|North Scottsdale|Old Town|Paradise Valley|Arcadia|Phoenix|Tempe|Mesa|Chandler|Gilbert|Fountain Hills|Cave Creek|Carefree|DC Ranch|Grayhawk|Gainey Ranch|McCormick Ranch|Scottsdale Ranch|Kierland|Troon North|Desert Ridge|Biltmore|Ahwatukee|Glendale|Peoria|Anthem|Queen Creek|Rio Verde`.split(
      "|",
    ),
    zip: /^85\d\d\d$/,
  },
  topics: [
    ...MEDICAL,
    ...DECLINED,
    ...FOR_A_PERSON,
    CHANGE_BOOKING,
    LEGAL_THREAT,
    UPSET,
    WANTS_PERSON,
    ...BOOKED,
    ...NOT_OFFERED,
    IS_THIS_A_PERSON,
  ],
  unclear: {
    id: "unclear",
    outcome: "handoff",
    need: "Not clear yet",
    reason: "The message doesn't say enough to book a visit. The AI asked one question and let a person know.",
    urgency: "flexible",
    service: /facial/i,
    person: FRONT_DESK,
    when: [],
    reply: say(
      "Happy to help. What are you hoping to work on: lines, lips, skin, hair removal, or something else? I've let {who} know you wrote.",
      "Con gusto. ¿Qué le gustaría tratar: líneas, labios, piel, depilación u otra cosa? Ya le avisé a {who} que escribió.",
    ),
  },
  tooFar: {
    id: "too-far",
    outcome: "declined",
    need: "Outside the area we cover",
    reason: "Too far away to come in.",
    urgency: "flexible",
    when: [],
    reply: say(
      "Thanks for thinking of us. We only see patients at our {city} clinic, so {place} is a long way to come.",
      "Gracias por pensar en nosotros. Solo atendemos en nuestra clínica de {city}, y {place} le queda muy lejos.",
    ),
  },
  details: {
    visited: {
      label: "Been here before?",
      find: [
        {
          when: "(?:first time|never had|never been|never done|new patient|primera vez|moved here|just moved)",
          value: "No, first visit",
        },
        {
          when: "my (?:old |last )?(?:injector|nurse|provider|girl|place) .. (?:moved|left|retired|closed|quit)|(?:at|from|with) (?:another|a different) (?:place|spa|clinic|practice|injector|provider)",
          value: "No, comes from another practice",
        },
        {
          when: "(?:(?:can|with|see|for|did) (?:megan|bianca|kristen)|(?<!(?:could|can|should|may|if|when) )i (?:come|go) (?:to you|there|in)|my last visit|same as (?:last time|before)|i was in last|my usual)",
          value: "Yes, a regular",
        },
      ],
      ask: say(
        "Have you been in to see us before, or would this be your first visit?",
        "¿Ya nos ha visitado antes, o sería su primera vez?",
      ),
      answer: { says: say("first time", "sería la primera vez"), noted: "No, first visit" },
    },
    cleared: {
      label: "Clear to come in?",
      find: [],
      ask: say(
        "Is there anything that would rule out treatment right now, like being under 18, pregnant or nursing? Just yes or no is fine.",
        "¿Hay algo que le impida tratarse ahora, como ser menor de 18, estar embarazada o amamantando? Con un sí o no basta.",
      ),
      answer: { says: say("no", "no"), noted: "Yes, nothing rules it out" },
    },
    sun: {
      label: "Recent sun or tan?",
      find: [
        {
          when: "(?:tan|tanned|sunburn|sunburned|spray tan|self tanner|(?:back from|just got back) .. (?:cabo|hawaii|mexico|beach|cruise|vacation)|bronceada?)",
          value: "Yes, wait until it fades",
          ok: false,
        },
      ],
      ask: say(
        "Any sun, self-tanner or spray tan in the last couple of weeks?",
        "¿Ha tomado sol o usado autobronceador en las últimas dos semanas?",
      ),
      answer: { says: say("no, none", "no, nada"), noted: "No" },
    },
    sensitive: {
      label: "Sensitive skin?",
      find: [{ when: "sensitive skin|piel sensible", value: "Yes" }],
      ask: say(
        "Is your skin sensitive, or has a facial ever left you red for days?",
        "¿Tiene la piel sensible, o algún facial la dejó roja por días?",
      ),
      answer: { says: say("not really", "no mucho"), noted: "No" },
    },
    concern: {
      label: "What to work on",
      find: [],
      ask: say(
        "What are you hoping to work on: lines, lips, skin texture, hair removal, or something else?",
        "¿Qué le gustaría tratar: líneas, labios, textura de la piel, depilación u otra cosa?",
      ),
      answer: { says: say("mostly my skin texture", "más que nada la textura de la piel"), noted: "Skin texture" },
    },
    areas: {
      label: "Area",
      inShort: asList,
      all: true,
      find: [
        { when: "(forehead|frente)", value: "Forehead" },
        { when: "(?:11 ?s|elevens|11 lines|frown lines|frown)", value: "Frown lines" },
        { when: "crows ?feet|patas de gallo", value: "Crow's feet" },
        { when: "under ?eyes?|tear troughs?|ojeras", value: "Under the eyes" },
        { when: "cheeks?|mejillas", value: "Cheeks" },
        { when: "(?:lower face|jowls?|jawline)", value: "Lower face" },
        { when: "neck", value: "Neck" },
        { when: "(?:top|upper) lip", value: "Top lip" },
      ],
    },
    hairAreas: {
      label: "Hair removal on",
      inShort: asList,
      all: true,
      find: [
        { when: "(?:full |lower )?legs?|piernas", value: "Legs" },
        { when: "underarms?|armpits?|axilas", value: "Underarms" },
        { when: "bikini(?: completo)?|brazilian", value: "Bikini" },
        { when: "(?:full )?back(?= .. (?:hair|laser))", value: "Back" },
      ],
    },
    lastTreatment: {
      label: "Last treatment",
      find: [
        {
          when: "(?:last time|last one|last visit|had it|had them|last) (?:was |done )?(?:in |around |at the |the )?(?:end of |early |late )?(january|february|march|april|may|june|july|august|september|october|november|december)",
          value: ([month]) => capital(month),
        },
        { when: "last time .. (\\w+ (?:weeks|months|years?) ago)", value: ([ago]) => capital(ago) },
        { when: "in the (fall|spring|summer|winter)", value: ([season]) => `In the ${season}` },
      ],
    },
    event: {
      label: "Date to be ready for",
      inShort: (event) => event.toLowerCase(),
      find: [
        {
          when: "(wedding|conference|reunion|trip|vacation|party|gala|graduation|cruise|photo shoot|photos) .. in (?:about |like )?(\\w+ (?:weeks?|months?))",
          value: ([event, time]) => `${capital(event)} in ${time}`,
        },
        { when: "(wedding|conference|reunion|gala|graduation|luncheon|boda)", value: ([event]) => capital(event) },
      ],
    },
    pastProblem: {
      label: "Went wrong before",
      find: [
        {
          when: "(?:burned|burnt|burn|scarred|hyperpigment\\w*) .. (?:at|by) (?:a|another|some) (?:\\w+ )?(?:place|spa|clinic)|(?:got|was) (?:burned|burnt)",
          value: "Burned at another clinic",
          ok: false,
        },
      ],
    },
    budget: {
      label: "Budget they gave",
      find: [
        { when: "(?:around|about|under|stay under|max|budget (?:is|of)) \\$?(\\d{3,5}) (?:total|max|or less|budget)", value: ([amount]) => `About $${Number(amount).toLocaleString("en-US")}` },
      ],
    },
    provider: {
      label: "Asked for",
      find: [
        { when: "(megan|bianca|kristen)", value: ([name]) => capital(name) },
        { when: "nurse practitioner|\\bnp\\b", value: "The nurse practitioner" },
      ],
    },
    referral: {
      label: "Heard about us from",
      find: [{ when: "(?:my )?(?:friend|sister|coworker|neighbor|mom|cousin) .. (?:goes to you|told me|recommended|sent me|referred|sees you)", value: "Somebody they know" }],
    },
  },
  visits: {
    tox: { title: "New patient, exam and tox", who: INJECTOR, minutes: 45, offer: EITHER },
    lips: { title: "Lip consult", who: INJECTOR, minutes: 60, offer: EITHER },
    filler: { title: "Filler consult", who: INJECTOR, minutes: 60, offer: EITHER },
    "morpheus-consult": { title: "Morpheus8 consult", who: INJECTOR, minutes: 30, offer: EITHER },
    "skin-consult": { title: "Skin consult", who: INJECTOR, minutes: 45, offer: EITHER },
    "light-consult": { title: "BBL consult", who: AESTHETICIAN, minutes: 45, offer: EITHER },
    "laser-consult": {
      title: "Laser consult and test spot",
      who: AESTHETICIAN,
      minutes: 45,
      offer: say(
        "We start with a consult and a test spot, never a full session. I have {offer}. {which}",
        "Empezamos con una consulta y una prueba en la piel, nunca con la sesión completa. Tengo {offer}. {which}",
      ),
    },
    "laser-after-tan": {
      title: "Laser consult and test spot",
      who: AESTHETICIAN,
      minutes: 45,
      noticeDays: 21,
      offer: say(
        "The tan has to fade before any laser, so I'm looking about three weeks out. I have {offer}. {which}",
        "El bronceado tiene que quitarse antes del láser, así que busco en unas tres semanas. Tengo {offer}. {which}",
      ),
    },
    facial: { title: "HydraFacial", who: AESTHETICIAN, minutes: 60, offer: EITHER },
  },
  thanks: say("Thanks, we can help with that.", "Gracias, le podemos ayudar con eso."),
  confirmationInSpanish:
    "Listo, su cita es el {slot}. Guardamos la primera visita con una tarjeta, y hoy no se cobra nada. Si necesita cambiarla, responda aquí.",
  price: say(
    "It depends on what the provider recommends, and you'll have the price in writing before anything is done.",
    "Depende de lo que se recomiende, y tendrá el precio por escrito antes de hacer nada.",
  ),
};

function capital(words = ""): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
