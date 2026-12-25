/** Fixes one word, or hands it back as it was. */
export type Respell = (word: string) => string;

/** Typos cost one edit in a short word and two in a long one. */
const SHORT = 5;
const LONG = 8;

/**
 * Real words that sit one letter away from a trade word. Without this list
 * "leaning" becomes "leaking" and "later" becomes "laser".
 */
const LEAVE_ALONE = new Set(
  `about above across actual adjust advice after again agree ahead alarm alone along already always
  annual another answer anyone anything appear around arrive asked aside asleep awake away awhile
  badly basic beach begin behind being believe below better between beyond board boats books borrow
  bought brand break breathe bring brings broken brother brought brown budget bunch buried carry
  casual cause causes center chain chance change changed charge charged charges cheap cheaper check
  checks choice choose chose church class clear clearing cleared client clients close closed closer
  closes closing clothes coach coast comes coming common confirm could couple course cover covers
  crack cracks cream create crews cross crowd current daily dance dealer dealers decide delay
  depend detail details differ dinner direct doing doors double doubt draft drain drink drive
  driven driver drives driving during early earth easily eight either elder email empty enough enter
  entire error estate evening event every exact except expect extra faced facts faint falls false
  family fancy father fault favor feels fence fever field fifth fight filed files filing filled
  filter final finally finds fingers finish first fixed flash flat flight float floor focus folks
  follow forced forget forgot forms forward found frame fresh friend friends front fully funny
  further garage gather gently getting given gives giving glass going grade grand grant great green
  gross group grown guard guess guest guide habit hands handle handy hanging happen happens happy
  hardly having heading health heard hearing heart heavens heavy height hello helped helper helps
  hence hidden higher hired hoses hotel hours house houses human hurry ideas image inches inner
  inside issue items itself joint judge keeps kinda kitchen knees knife knock known knows label
  large lasted later latest laugh layer leading leads learn learning leased least leave leaves
  leaving ledge legal letter level lever light lights liked likely limit lined lines lists liter
  little lived lives living loaded local locate locked logic longer looked looking loose losing
  lovely lower lowest lucky lunch makes making manage manner march match matter maybe mayor meals
  means meant meets member mention metal might minor minute missed misses model moment money month
  months moral mostly mother motion motor mouth moved moves movie moving music myself named names
  needed needs never newer night nights noise normal north noted nothing notice number nurse
  occur offer offers office officer often older opened order other others ought outer outside
  owned owner paint painted pants paper parent parked parking parks parts party passed patch paths
  patient pause peace people period person phase phone photo piece place places plain plane planet
  plans plant plate please plenty point pools posted pound power press pretty price priced prices
  prime print prior prize prove proof puts quick quickly quiet quite quote quoted quotes raise
  range ranges rapid rather reach react ready really reason recent record refer regard relax
  remain remind remote repeat reply report rescue rest result return right rights river rough round
  route routine ruined rules safely safety sales same save saved saying scale scared scene school
  score scrap sealing search season seated second seeing seems seller selling sending sense serve
  served seven severe shade shake shall shape share sharp sheet shelf shift shine shirt shock shoes
  shoot shops shore short shots should showed shower shown shows sides sight silent silver simple
  since single sister sixth sized skill sleep slide slight slope small smart smile smoke smooth
  solid solve someone something sorry sorts sound south space spare speak speed spend spent spill
  spite split spoke sport spots stack staff stage stairs stand stands start started starts state
  states stay steam steel steep steps stick still stock stone stood stops store stores story strap
  stream street stress strict strong stuck study stuff style sugar suite suited sunny super sweet
  swing switch table taken takes taking talked tasks taste teach teeth tells tends terms tests
  thank thanks theft their theme there these thick thing things think third those though thought
  threw throat throw tight tiles timer times tired title today topic total touch tough towards
  tower toward track trade trail train treat trees trend trial tried trips truck trunk truly trust
  truth trying turned turns twice under unite units until upper upset usual value vary visit voice
  wages wagon waist waiting walls wants waste watch water weigh weird wheel wheels where which
  while white whole whose widow width wiped wires within without woman women wonder words worked
  worker working works world worry worse worst worth would write wrong wrote yards years yells
  yesterday young yours`.split(/\s+/),
);

/** Letters added, dropped, swapped or changed to get from one word to the other. */
function distance(a: string, b: string): number {
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + (same ? 0 : 1));
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      if (swapped) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, previous] = [previous, row];
  }
  return previous[b.length];
}

/** "helppp" and "sooo" are typed on purpose; "freeezing" is not spelled with one e. */
function withoutDrag(word: string, known: ReadonlySet<string>): string {
  if (!/(.)\1\1/.test(word)) return word;
  const doubled = word.replace(/(.)\1{2,}/g, "$1$1");
  return known.has(doubled) ? doubled : word.replace(/(.)\1{2,}/g, "$1");
}

/**
 * Fixes misspelled trade words. A word in the vocabulary, or in `correct`, is never
 * touched: "cleaned" must not become "cleaner".
 */
export function speller(vocabulary: readonly string[], correct: readonly string[] = []): Respell {
  const known = new Set([...vocabulary, ...correct]);
  const seen = new Map<string, string>();
  const fix = (typed: string): string => {
    const word = withoutDrag(typed, known);
    if (word.length < SHORT || known.has(word) || LEAVE_ALONE.has(word)) return word;
    let best = word;
    let bestDistance = word.length >= LONG ? 3 : 2;
    for (const candidate of vocabulary) {
      if (candidate.length < SHORT || candidate[0] !== word[0]) continue;
      if (Math.abs(candidate.length - word.length) >= bestDistance) continue;
      const edits = distance(word, candidate);
      if (edits < bestDistance) [best, bestDistance] = [candidate, edits];
    }
    return best;
  };
  return (word) => {
    const fixed = seen.get(word) ?? fix(word);
    seen.set(word, fixed);
    return fixed;
  };
}
