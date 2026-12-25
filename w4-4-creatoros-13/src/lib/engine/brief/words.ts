/** Word lists the brief reader needs to tell a noun phrase from a sentence. */

function list(text: string): ReadonlySet<string> {
  return new Set(text.split(/\s+/));
}

export const SUBJECT_PRONOUNS = list("i you we they he she it");
/** Stand on their own as the subject: "nobody has two hours". */
export const INDEFINITES = list(
  "everyone everybody everything someone somebody something anyone anybody anything nobody nothing none there people",
);
export const OBJECT_PRONOUNS = list("me you us them him her it myself yourself ourselves themselves itself");
export const DETERMINERS = list(
  "a an the my your our their his her its this that these those some any every each no all both another most many few " +
    "several enough either neither half",
);
export const PREPOSITIONS = list(
  "in on at for with to from of by about without under over after before during into onto through between against around " +
    "near behind inside outside off out up down than as like per via vs versus until since across along past upside",
);
export const CONJUNCTIONS = list("and but or so then yet nor plus");
/** Open a clause that hangs off a noun or a verb: "the planner that fills…", "until you…". */
export const CLAUSE_OPENERS = list(
  "that which who whom whose where when while because if whether how why what whatever whenever wherever until unless " +
    "once although though",
);
export const QUESTION_WORDS = list("how why what when where who which whether if");

export const BE = list("is are was were am be been being isn't aren't wasn't weren't ain't");
export const MODALS = list(
  "can could will would should shall may might must cannot can't couldn't won't wouldn't shouldn't mustn't",
);
export const DO = list("do does did don't doesn't didn't");
export const HAVE = list("have has had haven't hasn't hadn't having");

/** Say how or how much, and never name a thing. */
export const ADVERBS = list(
  "not never always often sometimes usually actually really just only even still already almost nearly about probably " +
    "definitely honestly basically simply again back away together apart too very so well better worse best worst more " +
    "less most least fast faster slow slower hard harder early earlier late later soon sooner now today tomorrow tonight " +
    "yesterday daily weekly monthly forever once twice here there home alone enough overnight anyway instead online " +
    "properly fully mostly completely totally exactly quickly slowly easily suddenly",
);

/** Can follow "it is" on their own: "free forever". */
export const ADJECTIVES = list(
  "free easy easier cheap cheaper fast faster simple simpler better best worse worst good great bad hard harder quick " +
    "quicker safe safer healthy healthier perfect ready new old big bigger small smaller long short worth full empty " +
    "expensive overrated underrated boring fun clean dirty dry wet fresh stale natural organic instant automatic wrong " +
    "right true real fake dead alive different same important necessary pointless useless useful impossible possible busy " +
    "older younger rich poor smart tired strong weak normal lazy thin tall little serious successful creative ordinary",
);

/**
 * Verbs that are just as often nouns. "posts for coaches" names a thing, "posts
 * your reels" does something: what comes next decides.
 */
export const NOUN_OR_VERB = list(
  "act address aim answer attack attempt award back balance band bank bar base bat batch bath battle bed bend " +
    "benefit bet bill bite blame blast blend block blog board bond book boost bowl box brake brand break brew bridge " +
    "brush budget bump burn button buzz call camp cap card care cart case cast catch cause challenge chance change charge " +
    "chart chat check cheer choke claim class clean click climb clip clock coach coat code color colour comb comment cook " +
    "copy corner cost count course court cover crack craft crash cream credit crochet crop cross crowd cry cure curl cut cycle " +
    "damage dance date deal debate debt decline delay demand design detail diet dip dish display divide document double " +
    "doubt draft drag drain draw dream dress drill drink drive drop dust dye edit email end escape estimate exchange " +
    "exercise experience experiment export face fade fail fall fan fear feature feed feel fight figure file fill film " +
    "filter finance find finish fire fish fit fix flash flight flip float flood floor flow fold following force form " +
    "frame freeze frost fry fuel fund gain garden gift glow glue grade grant grip group guarantee guard guess guide hack " +
    "hammer hand handle harm harvest head heat help hike hit hold home hook hope host house hug hunt hurry ice impact " +
    "import increase influence input interest interview iron issue itch jam job joke journal judge juice jump kick kiss " +
    "knock knot label lack land laugh launch layer lead leak lean leave lecture letter level lie lift light like limit " +
    "line link list listing load loan lock log look loop loss love lunch map march mark market mask mass master match " +
    "matter meal measure meet mention mess milk mind mine mix model monitor mould move mow name need nap note notice " +
    "number oil order outline pace pack page paint pair pan panic park part pass paste path pause pay peel phone " +
    "photograph pick pickle picture piece pile pin pitch place plan plant play plot plug point polish pool pop post pot " +
    "pound pour practice praise present press prep price print process produce profit program programme progress project " +
    "promise prompt proof pull pump punch purchase push question quiz race rain raise range rank rate reach read record " +
    "refund regret release remake rent repair reply report request research rescue resort respect rest result retreat " +
    "return reveal review reward ride ring rinse rise risk roast rock roll root rub ruin rule run rush sail salt sand " +
    "save scale scan scare schedule score scrap scratch scream screen scroll scrub seal search season seat sell set shade " +
    "shake shape share shave shelter shift shine ship shock shoot shop shot shout show shower sign silence skin skip " +
    "sleep slice slide slip smash smell smile smoke snack snap snow soak sort sound space spark spell spin split spoil " +
    "sponsor spot spray spread spring sprint squash squat squeeze stack staff stage stain stake stamp stand start state " +
    "stay steam step stick stir stitch stock stop store storm strain stream stress stretch strike strip stroke struggle " +
    "study stuff style sugar suit support surf surface surprise survey swap sweat sweep swim swing switch table tackle " +
    "tag talk tan tank tap target task taste tax taxi team tear test text thank thought throw tie tile time tip tire " +
    "title toast tone top toss touch tour towel trace track trade traffic train transfer transport trap travel treat " +
    "trick trim trip trouble trust try tune turn tweak twist type update upgrade use value video view visit voice vote " +
    "wait walk wall wash waste watch water wave wax wear weather weight welcome whip whistle wish wonder work workout " +
    "worry wrap wreck write yell yield zip zoom brown calm clear complete cool correct double dry empty freelance live " +
    "lower open perfect separate slow smooth thrift tidy warm welcome ache ambush blister blur buckle bunch clump cramp crease " +
    "drift echo feather flake flicker flower fog gas ghost leak overrun pill pinch rattle rot sag snag spell squeak stall sting " +
    "streak tangle tilt tunnel wobble arch bark bolt cave chip dread foul jam lean rain sail smell snow speed spill top warp",
);

/** After these an "-ing" word names a kind of thing: "running shoes", "budgeting apps". */
export const COMPOUND_HEADS = list(
  "accident account advice agency app apps area bag bags bar board boards book books boots bowl box boxes budget business " +
    "calendar camp card cards career chair challenge class classes clothes club coach coaches company costs course courses " +
    "day days deck device docks fees form frame funnel game games gear glasses goals guide guides gown gowns habit habits hack " +
    "hacks hall idea ideas income instructions job jobs journey kit kits lamp lens lesson lessons license list lists machine " +
    "machines material materials meeting method methods mistake mistakes myth myths notes notebook oil oils order page " +
    "pages pan pans paper partner path plan planner plans platform plate pool powder prep prices process program programs " +
    "project projects prompts questions rate rates recipes rep reps resources results rituals road room rooms routine " +
    "routines rules sauce schedule school schools season service services session sessions shoes shop shops site skill " +
    "skills soda software spot spots stand station stories strategies strategy studio style styles suit supplies system " +
    "systems table tasks team teams techniques template templates test tests tips tool tools tray trends trick tricks trip " +
    "trips tutorial videos wall water website",
);

/** A topic like this can say things about itself: "this planner says…". */
export const PRODUCTS = list(
  "ad app assistant blender book bot box brand brush camera channel chatbot company course cream detox device diet drink " +
    "editor extension filter framework gadget generator guide gummies gummy guru influencer kit label lamp machine " +
    "mattress method notetaker packet pill planner platform plugin powder product program programme prompt robot routine " +
    "scheduler serum service shampoo shop site software spray supplement supplements system template tool tracker trend " +
    "vacuum video website widget workout",
);

const NAMES = new Map(
  (
    "Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February April June July August September October " +
    "November December Christmas Easter Halloween Thanksgiving Ramadan Diwali English Spanish French German Italian " +
    "Chinese Japanese Korean Indian Mexican Greek British American African Asian European Irish Scottish Welsh Turkish " +
    "Thai Swedish Dutch Portuguese Brazilian Canadian Australian London Paris Berlin Rome Madrid Lisbon Dublin Tokyo " +
    "Sydney Melbourne Toronto Boston Chicago Austin Dallas Houston Seattle Denver Miami Atlanta Brooklyn Manhattan " +
    "England Scotland Wales Ireland France Spain Italy Germany Portugal Greece Mexico Canada Australia Japan China India " +
    "Brazil Africa Europe Asia America Texas California Florida Ohio Oregon Colorado Arizona Nevada Utah Instagram Google " +
    "Canva Amazon Netflix Spotify Facebook Pinterest Shopify Etsy TikTok YouTube LinkedIn Airbnb Uber IKEA Costco Walmart " +
    "Rightmove Zoopla Zillow Redfin Vinted Depop eBay Gumtree Revolut PayPal Klarna Strava Garmin Fitbit Duolingo Kindle " +
    "Audible Trello Xero Substack Patreon Kickstarter Twitch Reddit Snapchat WhatsApp Bumble Hinge Tinder Dyson Nespresso " +
    "Starbucks Sephora Primark Ryanair Disney Lego Pixar " +
    "Aldi Lidl Tesco ChatGPT Claude Midjourney Photoshop Lightroom CapCut Figma WordPress Mailchimp QuickBooks Peloton " +
    "AI API SEO CEO CFO UK USA EU DIY CRM PDF ADHD OCD PTSD PCOS HIIT BMI FAQ ROI B2B B2C UX UI CSS HTML SQL AWS TV DJ MC " +
    "Napoleon Mercury Viking Roman Scorpio Leo Virgo Libra Gemini Aries Taurus Pisces Aquarius Capricorn Sagittarius Mac Android " +
    "HR VIP NHS IVF PT SPF UV BBQ BLT LED USB GPS SUV EV HOA APR IRS LLC VAT GST SMS KPI OKR SaaS GPT LLM ISA NYC"
  )
    .split(" ")
    .map((name) => [name.toLowerCase(), name]),
);

/** Lower case, except "I" and the names and acronyms everyone knows: "ai tools" becomes "AI tools". */
export function restoreCase(word: string): string {
  const lower = word.toLowerCase();
  if (/^i(?:'(?:m|ve|ll|d))?$/.test(lower)) return `I${lower.slice(1)}`;
  const [, core = lower, tail = ""] = /^([\p{L}\p{N}]+?)('s|s)?$/u.exec(lower) ?? [];
  const name = NAMES.get(lower) ?? NAMES.get(core);
  if (!name) return lower;
  return NAMES.has(lower) ? name : name + tail;
}

/** Words that only turn up in other languages. The writers work in English and need to know when a brief isn't. */
export const FOREIGN = list(
  "el los las una unos unas del que con por para mis sus es está como pero más muy les hoy cuando porque cómo qué le des " +
    "du et est dans pour sur avec sans cette qui ne pas je nous vous mon mes der das und ist nicht ein eine einen mit für " +
    "auf von zu ich wir sie mein meine gli che sono della um uma com não você meu minha dos em ao pra mi tu su lo la y o",
);
