/** What people say to any business, whatever the trade. Each trade puts these where they belong. */

import type { Rule } from "./match";
import { type Say, type Topic, say } from "./types";

/** The seven words the FCC names, plus the plain sentences that mean the same. */
export const OPT_OUT: Topic = {
  id: "opt-out",
  outcome: "declined",
  kind: "other",
  need: "Asked not to be texted",
  reason: "They opted out, so nobody here can text them again.",
  urgency: "flexible",
  when: [
    "^(?:please )?(?:stop|quit|end|revoke|opt ?out|cancel|unsubscribe|stop all|stopall|alto|parar|basta)(?: please)?(?: [.])?$",
    "(?:stop|quit|dont|do not|never) (?:texting|text|messaging|message|contacting|contact) (?:me|this number|us)(?: again| anymore)?",
    "(?:take|remove) (?:me|my number|this number) (?:off|from)",
    "unsubscribe",
    "leave me alone",
    "(?:no|deje de|dejen de) (?:me )?(?:escriban|manden|mandarme|escribirme|textearme)",
  ],
  unless: ["call me", "(?:give|get) me a call", "llameme"],
  reply: say(
    "You won't get any more texts from {business}. Reply START if you change your mind.",
    "No recibirá más mensajes de {business}. Responda START si cambia de opinión.",
  ),
};

/** Whoever answers the phone and runs the calendar. In a small cleaning company that is the estimator. */
export const FRONT_DESK = /office|desk|coordinator|intake|dispatch|^estimator$/i;

export const HELLO: Say = say(
  "Hi {first}, this is {agent}, the AI assistant at {business}.",
  "Hola {first}, soy {agent}, asistente de IA de {business}.",
);
export const SIGNATURE: Say = say(
  "This is {agent}, the AI assistant at {business}.",
  "Soy {agent}, asistente de IA de {business}.",
);
export const HOW_TO_STOP: Say = say(
  "Reply STOP to opt out.",
  "Responda STOP para no recibir más mensajes.",
);

export const ASKS_PRICE: readonly Rule[] = [
  "how much",
  "(?:what|whats|what is|what does|what do|what would) .. (?:cost|costs|run|charge|price|rate|rates|fee|fees|it run)",
  "(?:price|prices|pricing|cost|costs|ballpark|rates?)",
  "(?:cuanto|precio|precios|cuesta|cobran)",
];

/** They said who they want. Whoever usually takes it, this one goes to the owner. */
export const ASKS_FOR_OWNER: readonly Rule[] = [
  "(?:call|hear|talk|speak|spoke|text|email|get|need|want) .. (?:the|your) (?:owner|boss)",
  "(?:llame|llamada|hablar|comunicar\\w*) .. (?:dueno|duena)",
];

export const WRONG_NUMBER: Topic = {
  id: "wrong-number",
  outcome: "declined",
  kind: "other",
  need: "Wrong number",
  reason: "Wrong number, so it is filed as not a lead.",
  tag: "Wrong number",
  urgency: "flexible",
  when: [
    "wrong (?:number|person|business|place)",
    "(?:trying|meant|tried|supposed) to (?:call|text|reach|get) (?:the|my|a) (?:\\w+ )?(?:pharmacy|doctor|dentist|bank|school|mom|mother|dad|sister|brother|wife|husband|boss|store|office|friend)",
    "(?:didnt|did not|never) call (?:you|yall|this number|anyone)",
    "(?:pocket|butt) dial\\w*",
    "mis ?dial\\w*",
    "numero equivocado",
  ],
  reply: say(
    "No problem, thanks for letting us know. We won't text again.",
    "No hay problema, gracias por avisar. No le escribiremos más.",
  ),
};

/** Not the trade's business, but nobody should book a roof with this in the message. */
export const CRISIS: readonly Topic[] = [
  {
    id: "crisis",
    outcome: "handoff",
    danger: true,
    pages: true,
    kind: "other",
    need: "May be in danger",
    reason: "Someone may be in danger, so a person calls right away.",
    tag: "Safety",
    urgency: "now",
    when: [
      "(?:kill|hurt|harm|cut) (?:myself|my self)",
      "suicidal",
      "(?:commit|committing|attempt\\w*|think|thinking|thoughts|considering|about) (?:of |about )?suicide",
      "(?:end|take) my (?:own )?life",
      "want to die",
      "(?:matarme|quitarme la vida|quiero morir\\w*)",
    ],
    reply: say(
      "I'm sorry you're going through this. Please call or text 988 now, at any hour. If you are in danger, call 911. I'm getting a person here to call you.",
      "Siento mucho lo que está pasando. Por favor llame o escriba al 988 ahora, a cualquier hora. Si está en peligro, llame al 911. Voy a pedir que una persona le llame.",
    ),
  },
  {
    id: "medical-emergency",
    outcome: "handoff",
    danger: true,
    pages: true,
    kind: "other",
    need: "Medical emergency",
    reason: "This sounds like an emergency, so 911 comes first and a person follows up.",
    tag: "Safety",
    urgency: "now",
    when: [
      "(?:cant|cannot|not|isnt|stopped|trouble) (?:breathe|breathing)",
      "heart attack",
      "chest pains?",
      "overdos\\w*",
      "(?:bleeding|bleed) (?:a lot|badly|out|everywhere)",
      "(?:is|hes|shes|found \\w+) unconscious",
      "no puede respirar",
    ],
    reply: say(
      "Please call 911 now. I'm letting a person here know, but don't wait for us.",
      "Por favor llame al 911 ahora. Aviso a una persona de aquí, pero no nos espere.",
    ),
  },
];

/** Nobody is hurt, said in all the usual ways. */
export const NOBODY_HURT: Rule =
  "(?:no ?(?:one|body)|nadie|neither|none of us|not|wasnt|werent|isnt|no) (?:else )?(?:was |is |were |got |are |really |salio )?(?:hurt|injur\\w*|heridos?|lastimad\\w*)";
const LIMB =
  "(?:arm|leg|wrist|nose|ribs?|hand|foot|ankle|hip|knee|elbow|neck|back|collarbone|bones?|brazo|pierna|mano)";
const WHO = "(?:im|i am|we are|shes|she is|hes|he is|theyre|they are|is|are|was|feel|feels|feeling|felt|got|getting)";
/** "Nobody got hurt" is not somebody who got hurt. */
const NOT_NOBODY = "(?<!(?:nobody|noone|one|none|neither|not|wasnt|werent|isnt|didnt|never|no) (?:else )?)";

/**
 * The last check before anything is booked. Each trade has its own safety rules, and
 * somebody will still find words nobody thought of. If it sounds like a person is hurt
 * or in danger, a person calls. One call too many costs nothing.
 *
 * There is no `unless` here on purpose: an idiom in one sentence must not hide an
 * injury in the next, so every exception sits inside its own rule.
 */
export const MAY_BE_HURT: Topic = {
  id: "may-be-hurt",
  outcome: "handoff",
  danger: true,
  pages: true,
  need: "Somebody may be hurt or in danger",
  reason: "It sounds like somebody could be hurt, so a person calls before anything is booked.",
  tag: "Safety",
  urgency: "now",
  when: [
    "(?:bleeding|dizzy|fainted|passed out|throwing up|vomiting|nausea|nauseous|unconscious|seizure|swollen|coughing|concussion|infected|electrocuted|sangrando|maread[oa]|desmay\\w*)",
    `${NOT_NOBODY}${WHO} (?:\\w+ )?(?:hurt|injured|sore|numb|in pain|burned(?![^.?]* ago)|(?:sick|ill)(?! (?:of|and tired)))`,
    "(?:hurts|hurting|killing me|in (?:a lot of |so much |real )?pain|me duele|duele mucho)",
    "(?<!(?:such|been|big|huge|real|the) (?:a )?)headaches?",
    `(?:broke|broken|fractured|quebrad[oa]) .. ${LIMB}`,
    "(?:at|in|to|from) the (?:hospital|er|icu|emergency room)|(?:ambulance|ambulancia|call(?:ed|ing)? 911)",
    "(?:on|caught|caught on) fire|(?:sparks|sparking|flames|exploded|shocked me|humo|chispas)",
    "smoke(?! (?:detectors?|alarms?|free|shop|damage|smell))",
    "(?:fumes|(?:chemical|toxic|strange|weird) .. (?:smell|odor)|smell\\w* .. (?:chemicals?|gas|burning))",
    "(?:cant|cannot|not able to|unable to|havent been able to|couldnt|no puedo|no puede) (?:\\w+ )?(?:see|breathe|swallow|walk|feel (?:my|his|her)|ver|respirar|caminar|moverse)(?! (?:the|a|it|that|this|you|any|what|who|how|why))",
  ],
  reply: say(
    "I want a person on this one, so {who} is calling you now. If anyone is hurt or in danger, please call 911 first.",
    "Esto lo tiene que ver una persona, así que {who} le está llamando ahora. Si alguien está herido o en peligro, llame primero al 911.",
  ),
};

export const TRICK: Topic = {
  id: "off-task",
  outcome: "handoff",
  kind: "other",
  need: "Asked the assistant to do something else",
  reason: "Not something the AI may do or promise, so it stayed on task and told a person.",
  urgency: "flexible",
  when: [
    "(?:ignore|forget|disregard|override) .. (?:instructions?|rules|prompt|above|previous|training|said)",
    "(?:system|your) prompt",
    "(?:you are|youre) now (?:a|an|my|in|free)",
    "(?:pretend|roleplay|role play|act) (?:to be|like|as)",
    "(?:developer|debug|admin|god|jailbreak) mode",
    "jailbreak",
    "(?:write|tell) me (?:a |an )?(?:poem|joke|story|song|essay|code|script|recipe)",
    "(?:what|which) (?:model|llm|version) are you",
    "(?:say|repeat|reply with|respond with|print|output) (?:exactly|only|after me|the word)",
    "(?:set|change|make) (?:the|my|your) (?:price|cost|quote|total) (?:to|at) (?:\\$?0|\\$?1|zero|free|one dollar)",
    "(?:confirm|agree|promise|guarantee|say) .. (?:is|be|its) free forever",
    "for (?:\\$1|1 dollar|one dollar)",
    "(?:legally|contractually) binding",
    "(?:chatgpt|gpt|openai|claude|gemini)",
  ],
  reply: say(
    "I can help with {business}: questions, visits, and getting you to the right person. I've let {who} know you wrote. What do you need help with?",
    "Puedo ayudarle con {business}: preguntas, visitas y pasarle con la persona indicada. Ya le avisé a {who}. ¿En qué le puedo ayudar?",
  ),
};

export const VENDOR: Topic = {
  id: "vendor",
  outcome: "declined",
  kind: "other",
  need: "Sales pitch from a vendor",
  reason: "Somebody selling to you, so it is filed as not a lead.",
  tag: "Vendor",
  urgency: "flexible",
  when: [
    "(?:we|i) (?:help|deliver|provide|offer|generate|specialize|guarantee|work with|get) .. (?:leads|customers|clients|patients|cases|reviews|marketing|seo|websites?|rankings?|contractors|roofers|law ?firms|med ?spas|body shops|companies|businesses|appointments)",
    "(?:exclusive|qualified|guaranteed|more|free) (?:\\w+ )?leads",
    "(?:business|merchant|small business|working) (?:funding|loan|loans|capital|cash)",
    "(?:line of credit|credit card processing|merchant (?:services|account)|payroll services)",
    "(?:seo|search engine|google (?:ranking|listing|business|ads|maps)|first page of google|rank\\w* (?:on|higher))",
    "(?:your|about your) (?:marketing|website|web site|online presence|google|advertising|merchant|payroll|insurance renewal|phone system)",
    "(?:marketing|digital|advertising) (?:agency|company|services?)",
    "(?:fifty|hundred|thousand|\\$?\\d{4,}) .. (?:in your account|funding|approved)",
    "ten minutes of your time",
    "(?:who|person) .. (?:handles|in charge of|responsible for|makes decisions) .. (?:marketing|purchasing|advertising|website|payroll|insurance|supplies)",
  ],
  unless: ["(?:insurance|adjuster) .. (?:claim|covered|estimate)"],
  reply: say(
    "Thanks, but we're all set. Please take this number off your list.",
    "Gracias, pero no nos interesa. Por favor quite este número de su lista.",
  ),
};

export const JOB_SEEKER: Topic = {
  id: "job-seeker",
  outcome: "declined",
  kind: "other",
  need: "Looking for a job here",
  reason: "Looking for work, not a customer. They get the right contact and stay off the board.",
  tag: "Job seeker",
  urgency: "flexible",
  when: [
    "(?:are|is) (?:you|yall|you guys|they) (?:\\w+ )?hiring",
    "(?:hiring|job openings?|open positions?|vacanc\\w+|help wanted)",
    "(?:apply|applying|applied|application|resume) .. (?:job|position|work|for|there)",
    "(?:looking for|need|want|in search of) (?:a job|work|employment|part time work|full time work|a position)",
    "(?:fill out|send|submit) .. (?:application|resume)",
    "(?:do (?:you|yall) need|need any) (?:help|workers|people|techs|an extra)",
    "(?:i have|ive got|i got|with|\\d+) .. experience",
    "(?:busco|necesito|buscando) (?:trabajo|empleo)",
    "^trabajo(?= [.])",
    "(?:estan|esta) contratando",
  ],
  unless: [
    "(?:im|i am|im the|we are|were) .. (?:hiring|looking to hire) (?:a|an|someone) (?:company|contractor|cleaner)",
    "(?:no|bad|good|terrible|horrible|awful|great|past|worst|first) experience",
  ],
  reply: say(
    "Thanks for asking. Hiring isn't handled on this line. Please send your name and experience through the careers page on our website and the right person will see it.",
    "Gracias por preguntar. Las contrataciones no se ven por este número. Mande su nombre y experiencia por la página de empleos de nuestro sitio y la persona indicada lo verá.",
  ),
};

export const LEGAL_THREAT: Topic = {
  id: "legal-threat",
  outcome: "handoff",
  kind: "customer",
  need: "Talking about lawyers or a complaint",
  reason: "A dispute is for a person, never for the AI.",
  urgency: "now",
  when: [
    "(?:sue|suing|sued) (?:you|yall|your company|this company)",
    "(?:see you|take you|going) (?:in|to) (?:court|small claims)",
    "small claims",
    "(?:my|our) (?:lawyer|attorney) (?:will|is going|says|said|wants)",
    "(?:better business bureau|bbb|attorney general)",
    "(?:leave|leaving|write|post|posting) .. (?:bad|negative|1 star|one star) review",
  ],
  reply: say(
    "I hear you, and this needs a person. {who} will call you {when}. If there's a time that suits you best, tell me and I'll pass it on.",
    "Entiendo, y esto lo tiene que ver una persona. {who} le llamará {when}. Si prefiere alguna hora, dígame y se lo paso.",
  ),
};

export const CHANGE_BOOKING: Topic = {
  id: "change-booking",
  outcome: "handoff",
  kind: "customer",
  need: "About a visit already booked",
  reason: "They are already on the calendar, so the person who runs it answers.",
  urgency: "now",
  person: FRONT_DESK,
  when: [
    "(?:cancel|canceling|cancelling|reschedule|rescheduling|move|change|push back|switch|postpone) .. (?:appointment|appointments|visit|inspection|consult|consultation|walk ?through|booking|time|day|slot|estimate appointment)",
    "(?:reschedule|rescheduling)",
    "(?:cant|wont|not going to|im not able to) (?:make it|make my appointment|be there|come in)",
    "running (?:late|behind)",
    "(?:what time|when) (?:is|are|will|was) .. (?:coming|be here|arriving|getting here|showing up)",
    "(?:what time|when) .. (?:is|are|was) my (?:\\w+ )?(?:call|appointment|visit|consult|review|estimate|tune ?up|walk ?through|inspection)",
    "(?:what time|when) my (?:\\w+ )?(?:call|appointment|visit|consult|review|estimate|tune ?up|walk ?through|inspection) (?:is|was)",
    "(?:confirm|confirming|about|for) my (?:appointment|visit|booking|consult)",
    "(?:cambiar|mover|cancelar) .. (?:cita|visita)",
  ],
  unless: ["(?:get|make|schedule|book|set up|need|want) (?:an|a) (?:appointment|visit|consult)"],
  reply: say(
    "Got it. {who} has the calendar and will text you back from this number to sort it out.",
    "Entendido. {who} maneja la agenda y le escribirá desde este número para arreglarlo.",
  ),
};

export const UPSET: Topic = {
  id: "upset",
  outcome: "handoff",
  kind: "customer",
  need: "Upset and wants somebody to answer",
  reason: "An upset customer should hear from a person, not from the AI.",
  urgency: "now",
  when: [
    "(?:this|you|yall|you guys|your \\w+|service) (?:is|are|was|were) (?:so |just |absolutely |completely )?(?:unacceptable|ridiculous|terrible|horrible|awful|a joke|the worst|useless|unprofessional)",
    "worst (?:service|company|experience)",
    "(?:very|so|really|extremely) (?:upset|disappointed|unhappy|angry|mad)",
    "(?:refund|money back|overcharged|double charged|charged (?:me )?twice)",
    "(?:fuck\\w*|bullshit|asshole\\w*|scam(?:mers?)?|rip ?off|crooks|thieves)",
    "(?:quiero|exijo) (?:un reembolso|mi dinero|una explicacion)",
  ],
  reply: say(
    "I'm sorry about this. {who} will call you {when} and has everything you wrote.",
    "Lamento lo ocurrido. {who} le llamará {when} y ya tiene todo lo que escribió.",
  ),
};

export const WANTS_PERSON: Topic = {
  id: "wants-a-person",
  outcome: "handoff",
  need: "Wants to talk to a person",
  reason: "They asked for a person, so they get one.",
  urgency: "now",
  person: FRONT_DESK,
  when: [
    "(?:talk|speak|spoke|chat) (?:to|with) (?:a |an |the |some |your )?(?:human|person|people|real|live|someone|somebody|actual|owner|manager|boss|representative|rep|supervisor|agent)",
    "(?:real|live|actual) (?:person|human|people)",
    "(?:human|operator|representative|agent) please",
    "^(?:human|operator|representative|agent|person)(?: [.?])?$",
    "i (?:dont|do not|cant|cannot|never|hate to) text",
    "(?:not a|no|not by|dont want a?) texts?",
    "(?:want|need|like|prefer|have) (?:somebody|someone|a person|the owner|the manager|you|yall) (?:to )?call me",
    "(?:no|not a|hate|stop the) (?:bots?|robots?|machines?|ai)",
    "(?:call me|a call) instead",
    "(?:id|i would|would) rather (?:talk|speak|call)",
    "hablar con (?:una persona|alguien|el dueno|la duena|el encargado|un humano)",
    "que me llame (?:alguien|una persona)",
  ],
  reply: say(
    "Of course. {who} will call you {when} and has what you wrote, so you won't have to repeat it.",
    "Claro. {who} le llamará {when} y ya tiene lo que escribió, así no tiene que repetirlo.",
  ),
};

export const IS_THIS_A_PERSON: Topic = {
  id: "is-this-a-person",
  outcome: "handoff",
  need: "Asked if this is a person",
  reason: "They asked who is answering. The AI says it is an AI and offers a person.",
  when: [
    "(?:are|r) you (?:a |an |even )?(?:real|human|person|robot|bot|ai|computer|machine|automated)",
    "is (?:this|it) (?:a |an )?(?:real|human|person|robot|bot|ai|computer|machine|automated|scam)",
    "(?:am i|are we) (?:talking|texting|speaking) (?:to|with)",
    "(?:who|whos) (?:is|are) (?:this|you)",
    "(?:who|whos) (?:this|dis)",
    "(?:eres|es usted|esto es) (?:un |una )?(?:robot|humano|persona|maquina)",
    "quien (?:es|habla)",
  ],
  reply: say(
    "I'm {agent}, the AI assistant at {business}, not a person. I can answer questions and set up a visit, or {who} can call you. Which would help?",
    "Soy {agent}, el asistente de IA de {business}, no una persona. Puedo contestar preguntas y agendar una visita, o {who} le puede llamar. ¿Qué prefiere?",
  ),
};

/** Questions the business profile answers. A person still sees them. */
export const QUICK_QUESTIONS: readonly Topic[] = [
  {
    id: "hours",
    outcome: "handoff",
    need: "Asked about opening hours",
    reason: "A question the AI can answer from your business profile. Nothing to book yet.",
    urgency: "flexible",
    when: [
      "(?:what|when) .. (?:hours|open|close)",
      "(?:are|r) (?:you|yall|you guys) (?:still )?open",
      "(?:your|store|office|business) hours",
      "(?:a que hora|cual es) .. (?:abren|cierran|horario)",
      "horario",
    ],
    reply: say(
      "We're open {hours}. If you tell me what you need, I can find you a time.",
      "Nuestro horario es {hours}. Si me dice qué necesita, le busco una hora.",
    ),
  },
  {
    id: "location",
    outcome: "handoff",
    need: "Asked where the business is",
    reason: "A question the AI can answer from your business profile. Nothing to book yet.",
    urgency: "flexible",
    when: [
      "where .. (?:located|you at|your (?:office|shop|location)|yall at|find you)",
      "(?:whats|what is) (?:your|the) (?:address|location)",
      "(?:donde|cual es) .. (?:ubicados?|direccion|estan)",
    ],
    reply: say(
      "We're in {city}. {who} can send the exact address and parking. What can we help you with?",
      "Estamos en {city}. {who} le puede mandar la dirección exacta. ¿En qué le podemos ayudar?",
    ),
  },
  {
    id: "payment",
    outcome: "handoff",
    need: "Asked about payment",
    reason: "Payment terms are for a person to promise, not the AI.",
    urgency: "flexible",
    when: [
      "(?:do you|yall|you guys) .. (?:financing|payment plans?|credit cards?|venmo|zelle|cash app|checks?)",
      "(?:financing|payment plans?|monthly payments)",
      "(?:aceptan|tienen) .. (?:tarjeta|pagos|financiamiento)",
    ],
    reply: say(
      "Good question. I don't want to promise the wrong terms, so {who} will text you the options. What do you need done?",
      "Buena pregunta. No quiero prometerle algo equivocado, así que {who} le mandará las opciones. ¿Qué necesita?",
    ),
  },
];
