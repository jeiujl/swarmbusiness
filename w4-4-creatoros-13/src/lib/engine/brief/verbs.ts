/**
 * Verb forms, so typed text can be turned around: "growing" to "grow", "gives"
 * to "give", "I ran it" to "running it". Only everyday verbs are listed. A word
 * that isn't here is never guessed at, and the writers pick another line.
 */

export type VerbForm = "base" | "s" | "past" | "participle" | "ing";

export interface VerbReading {
  base: string;
  form: VerbForm;
}

const REGULAR = (
  "accept achieve act adapt add adjust admit adopt advertise advise affect afford age agree aim allow analyse analyze " +
  "announce annoy answer apologise apologize appear apply appreciate approach approve argue arrange arrive ask assemble " +
  "assume attach attack attempt attend attract automate avoid back bake balance ban bank bathe batch battle beg behave " +
  "believe belong blame blast bleach blend block blog boast boil bond book boost borrow bother bounce brag brew brine " +
  "brown browse brush budget bulk bully bump burn call calm camp cancel care carry carve cause celebrate challenge change " +
  "charge chase chat cheat check cheer chew chill choke chop claim clap clarify clean clear click climb clip clone close " +
  "coach coat code collapse collect color colour comb combine comfort comment commit communicate compare compete complain " +
  "complete compost compress concentrate confess confirm confuse connect consider contact contain continue contribute " +
  "control convert convince cook cool copy correct count cover crack craft crash crave crawl create criticise criticize " +
  "crochet crop cross crouch crunch crush cry cure curl customise customize cycle damage dance date deadlift debate debug " +
  "declare declutter decide decline decorate defend define delay delegate delete deliver demand deny depend describe " +
  "deserve design destroy detect develop dice diet dip disagree disappear discover discuss dislike display disturb ditch " +
  "dive divide divorce donate double doubt download draft drag drain dress drill drip drop drown dry duplicate dust dye " +
  "earn edit educate email embarrass embrace employ empty enable encourage end enjoy enter escape estimate evaluate " +
  "evolve examine exchange excuse exercise exfoliate exist expand expect experiment explain explode explore export express " +
  "extend face fade fail fake fancy fast fear feature ferment fetch file fill film filter finance finish fire fix flash " +
  "flatten flip float flood flop flow focus fold follow fool force foster frame freelance frighten frost fry frustrate " +
  "fund gain gamble garden gather glaze glow glue gossip grab grade graduate grate greet grill grip groom guarantee guard " +
  "guess guide hammer handle happen harm harvest hate haul heal heat help hike hire hope host hover hug hunt hurry " +
  "identify ignore illustrate imagine import impress improve include increase influence inform inherit inject injure " +
  "insist inspect inspire install insulate insure integrate intend interrupt interview introduce invent invest invite " +
  "iron irritate jog join joke journal judge juggle juice jump justify kick kill kiss knead knock label lack land last " +
  "laugh launch layer leak learn level lick lie lift like limit link list listen live load lock log look loop love lower " +
  "maintain manage manifest map marinate mark market marry mash massage master match matter measure meditate melt " +
  "memorise memorize mention microwave mind miss mix model moisturise moisturize monetise monetize monitor mop motivate " +
  "mount move mow mulch multiply nag nail name nap need negotiate nod note notice observe obsess occur offend offer open " +
  "operate optimise optimize order organise organize outline overcook overwater owe own pace pack paint panic park pass " +
  "paste pause peel perform permit persuade phone photograph pick pickle pile pin pitch place plan plant play plead please " +
  "plot plug point poke polish pop post pour practice practise praise pray predict prefer prep prepare present preserve " +
  "press pretend prevent price print process produce program promise promote prompt pronounce propagate propose protect " +
  "prove provide prune publish pull pump punch purchase purge push qualify question queue quiz race raise rank rate reach " +
  "react realise realize receive recharge recognise recognize recommend record recover recycle redecorate redesign reduce " +
  "refer refinance reflect refresh refund refuse regret reheat reject relate relax release rely remain remember remind " +
  "remove renovate rent repair repeat replace reply report repot request require rescue research resist respect respond " +
  "rest restart restock restore retain retire retouch return reuse reveal reverse review reward rinse risk roast rob rock " +
  "roll rotate rub ruin rush salt sand satisfy save scale scan scare schedule scoop score scrape scratch scream scroll " +
  "scrub seal sear search season seem select separate serve settle share sharpen shave ship shock shop shout sign simmer " +
  "simplify sip skip skim slam slice slip slow smash smile smoke snack snap sneeze sniff snore soak soften solve soothe " +
  "sort sound spark spot spray sprinkle sprint squash squat squeeze stack stage stain stare start starve stay steam step " +
  "stir stitch stock stop store strain strengthen stress stretch strip struggle stuff style submit subscribe substitute " +
  "succeed suffer suggest suit supply support suppose surf surprise survive suspect swallow swap sweat switch tackle tag " +
  "talk tan tap target taste tax tempt tend test text thank thaw thicken thrift thrive tidy tie tile time tip toast tone " +
  "toss touch tour track trade train transcribe transfer transform translate transplant trap travel treat trick trim trip " +
  "trust try tuck tune turn tweak twist type underestimate undercharge unfollow unlock unpack unplug unsubscribe update " +
  "upgrade upload use vacuum value vanish vary verify visit vlog volunteer vote wait walk wander want warm warn wash waste " +
  "watch water wave wax weigh welcome whip whisk whisper widen wipe wish wonder work worry wrap wreck yell zip zoom " +
  "ache ambush blister blur bobble buckle bunch clash clump contradict cramp crease curdle dissolve drift droop echo feather flake flinch flicker flower fog frizz gape gas ghost grumble haggle itch ooze pinch pill pucker rattle rot sag scorch seize shrivel smudge snag sneak spell spook squeak stall stiffen stray streak sulk swell tangle tense terrify tilt tunnel twinge unravel wilt wobble " +
  "arch bark bolt buzz cave chip decelerate die dread dream foul jam lean rain replay revolve ripen sail smell snow speed spill spoil stump top warp detox tarnish creak spike bloat inflame dehydrate clog flare relieve digest absorb regulate stimulate suppress " +
  "overheat sculpt tighten loosen brighten whiten lighten darken harden hydrate nourish"
).split(" ");

/** base, past, participle. A missing participle is the same as the past. */
const IRREGULAR = (
  "beat/beat/beaten become/became/become begin/began/begun bend/bent bet/bet bite/bit/bitten bleed/bled blow/blew/blown " +
  "break/broke/broken bring/brought build/built burst/burst buy/bought catch/caught choose/chose/chosen come/came/come " +
  "cost/cost creep/crept cut/cut deal/dealt dig/dug do/did/done draw/drew/drawn drink/drank/drunk drive/drove/driven " +
  "eat/ate/eaten fall/fell/fallen feed/fed feel/felt fight/fought find/found fit/fit fly/flew/flown forget/forgot/forgotten " +
  "forgive/forgave/forgiven freeze/froze/frozen get/got give/gave/given go/went/gone grind/ground grow/grew/grown hang/hung " +
  "have/had hear/heard hide/hid/hidden hit/hit hold/held hurt/hurt keep/kept know/knew/known lay/laid lead/led leave/left " +
  "lend/lent let/let light/lit lose/lost make/made mean/meant meet/met oversleep/overslept overthink/overthought pay/paid " +
  "put/put quit/quit read/read rebuild/rebuilt redo/redid/redone rewrite/rewrote/rewritten ride/rode/ridden ring/rang/rung " +
  "rise/rose/risen run/ran/run say/said see/saw/seen seek/sought sell/sold send/sent set/set sew/sewed/sewn " +
  "shake/shook/shaken shoot/shot show/showed/shown shrink/shrank/shrunk shut/shut sing/sang/sung sink/sank/sunk sit/sat " +
  "sleep/slept slide/slid sow/sowed/sown speak/spoke/spoken spend/spent spin/spun split/split spread/spread stand/stood " +
  "steal/stole/stolen stick/stuck strike/struck swear/swore/sworn sweep/swept swim/swam/swum swing/swung take/took/taken " +
  "teach/taught tear/tore/torn tell/told think/thought throw/threw/thrown understand/understood undo/undid/undone " +
  "overrun/overran/overrun overshoot/overshot sting/stung upset/upset wake/woke/woken wear/wore/worn win/won write/wrote/written"
).split(" ");

/** The last letter doubles: "stop, stopped, stopping". */
const DOUBLED = new Set(
  (
    "admit ban beg begin blog brag cancel chat chop clap clip commit control crop cut dig dip drag drip drop " +
    "chip fit flip flop forget get grab grip hit hug jam jog let log map mop nag nap nod occur permit pin plan plot plug pop prefer " +
    "prep program put quit quiz refer regret repot rob rub run scan scrub set ship shop shut sip sit skim skip slam slip " +
    "sag snag snap spin split spot squat step stir stop strip submit swap swim tag tan tap tip top transfer trap travel trim trip unplug " +
    "upset vlog whip win wrap zip"
  ).split(" "),
);

/** Second spellings we should understand but never write. */
const ALSO = "learnt/learn burnt/burn spelt/spell spilt/spill spoilt/spoil leant/lean dreamt/dream gotten/get".split(" ");

function stem(base: string): string {
  if (base.endsWith("ic")) return `${base}k`;
  return DOUBLED.has(base) ? base + base[base.length - 1]! : base;
}

function addS(base: string): string {
  if (base === "have") return "has";
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ies`;
  return /(?:s|x|z|ch|sh|o)$/.test(base) ? `${stemForS(base)}es` : `${base}s`;
}

/** "quiz" is the one everyday verb that doubles before "es". */
function stemForS(base: string): string {
  return base === "quiz" ? "quizz" : base;
}

function addEd(base: string): string {
  if (base.endsWith("e")) return `${base}d`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`;
  return `${stem(base)}ed`;
}

function addIng(base: string): string {
  if (base.endsWith("ie")) return `${base.slice(0, -2)}ying`;
  if (/[^eoy]e$/.test(base)) return `${base.slice(0, -1)}ing`;
  return `${stem(base)}ing`;
}

const TABLE = new Map<string, Record<VerbForm, string>>();
const READINGS = new Map<string, VerbReading[]>();

function learn(base: string, past: string, participle: string) {
  const forms: Record<VerbForm, string> = { base, s: addS(base), past, participle, ing: addIng(base) };
  TABLE.set(base, forms);
  for (const form of ["base", "s", "past", "participle", "ing"] as const) {
    const known = READINGS.get(forms[form]) ?? [];
    known.push({ base, form });
    READINGS.set(forms[form], known);
  }
}

for (const base of REGULAR) learn(base, addEd(base), addEd(base));
for (const entry of IRREGULAR) {
  const [base = "", past = "", participle = past] = entry.split("/");
  learn(base, past, participle);
}
for (const entry of ALSO) {
  const [spelling = "", base = ""] = entry.split("/");
  READINGS.set(spelling, [
    { base, form: "past" },
    { base, form: "participle" },
  ]);
}

/** Every way a word can be read as a verb. Empty when it isn't one we know. */
export function readVerb(word: string): readonly VerbReading[] {
  return READINGS.get(word.toLowerCase()) ?? [];
}

export function isVerb(word: string, form: VerbForm): boolean {
  return readVerb(word).some((reading) => reading.form === form);
}

/**
 * "zhuzhes" in "it zhuzhes your hair". Straight after "it" or "they" a word we've
 * never seen is a verb, and this is what to call it when "does" takes the ending.
 */
export function guessBase(word: string): string | null {
  if (readVerb(word).length > 0 || !/^\p{Ll}{3,}[^su']s$/u.test(word)) return null;
  return word.replace(/ies$/, "y").replace(/(x|ch|sh|zh)es$/, "$1").replace(/([^s])s$/, "$1");
}

/** "growing" to "grow", "ran" to "run". Null for words that aren't in the list. */
export function baseOf(word: string): string | null {
  return readVerb(word)[0]?.base ?? null;
}

/** "grow" to "growing". Null when we don't know the verb. */
export function verbForm(base: string, form: VerbForm): string | null {
  return TABLE.get(base.toLowerCase())?.[form] ?? null;
}
