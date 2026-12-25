/**
 * Plain word lists. They let the engine tell "what this person talks about"
 * from the glue every English speaker uses. Everything is lower case with a
 * straight apostrophe.
 */

function list(text: string): ReadonlySet<string> {
  return new Set(text.split(/\s+/).filter(Boolean));
}

/** Articles, pronouns, prepositions, helpers. They carry no topic and no attitude. */
export const FUNCTION_WORDS = list(`
  a an the this that these those
  i me my mine myself you your yours yourself yourselves we us our ours ourselves he him his himself she her hers
  herself it its itself they them their theirs themselves one ones someone somebody something anyone anybody anything
  everyone everybody everything nobody nothing none each every either neither both all any some no other others another
  such same own
  and or but nor so yet if because cause cuz since while when whenever where wherever until till unless although though
  whether than as
  of to in on at by for with from into onto over under about after before between through during without within against
  across along around behind below beneath beside besides beyond down up off out near above toward towards upon per via
  amid among inside outside
  am is are was were be been being do does did doing done have has had having can could will would shall should may
  might must ought need dare
  not never ever
  who whom whose which what why how
  here there then now just only also too very really quite even still already again almost always often sometimes usually
  maybe perhaps rather much many more most less least few fewer lot lots bit enough
  i'm i've i'd i'll you're you've you'd you'll we're we've we'd we'll they're they've they'd they'll he's he'd he'll
  she's she'd she'll it's it'd it'll that's that'd that'll there's there'd there'll here's what's what're what'd who's
  who'd who'll where's when's why's how's let's
  isn't aren't wasn't weren't don't doesn't didn't haven't hasn't hadn't can't cannot couldn't won't wouldn't shan't
  shouldn't mustn't needn't ain't y'all
  ok okay oh ah um uh er erm hmm yeah yes yep yup no nah nope well right like gonna wanna gotta kinda sorta
  dunno lemme gimme innit etc eg ie vs
`);

/** Words a phrase can't end on: they leave the listener waiting for the rest. */
export const DANGLING_WORDS = list(`
  a an the and or but nor so because cause if when while as than of to in on at by for with from into onto about over
  under through before after between without until till unless although though whether that which who whose where
  i we they he she you're i'm we're they're it's that's there's here's he's she's i've you've we've they've i'd you'd
  we'd they'd i'll you'll we'll they'll it'll
  my your his her their our its this these those every each some any no another
  am is are was were be been being has have had do does did don't doesn't didn't can could will would shall should may
  might must can't won't couldn't wouldn't shouldn't isn't aren't wasn't weren't haven't hasn't hadn't cannot
  not never very really too just even only also more most less much many quite rather such like gonna wanna
  got get getting going want need let make
`);

/** Common words that would be junk on a list of "what they talk about". */
export const COMMON_WORDS = list(`
  able ability act action actual add added adding adds afternoon age ago agree agreed ahead alone amount answer answered
  anyway anywhere apart appear area arrive arrives arrived ask asked asking asks attempt available avoid away
  back backs bad badly based basic basically bear became become becomes becoming began begin beginning begins begun
  believe believed believes believing belief best better big bigger biggest bits block blow blows blew bother bottom
  bought break breaks breaking broke broken bring brings bringing brought build builds building built bunch
  busy buy buying buys
  call called calling calls came care careful carefully cares carry carried case catch caught center certain certainly
  chance change changed changes changing check checked checking checks choice choose chose chosen clear clearly click
  clicked clicking clicks close closed closer closing come comes coming common complete completely connect consider
  considered continue convinced correct cost costs count counted counting counts couple course cover covered covering
  create created creating crazy cut cuts cutting
  daily day days deal dealing dead decide decided decision deep depend depends describe different difficult direct
  directly discover do's draft drink drinks drop dropped dropping drops due dying
  early easier easiest easily easy eat eating eats effect effort eight eighteen eighty eldest eleven else end ended
  ending ends enjoy entire entirely especially etcetera evening event eventually exact exactly example except expect
  expected experience explain explained extra
  face faced facing fact facts fail failed failing fails fair fairly fall falling falls false far fast faster feed
  feeding feeds feel feeling feels fell felt fifteen fifth fifty figure figured fill filled finally find finding finds
  fine finish finished first five fix fixed flip flipped follow followed following follows forever forget forgets forgot
  form forty forward found four fourteen fourth free fresh friend friends front full fully fun funny further
  game gave general generally get gets getting give given gives giving glad go god goes going gone good goodbye
  got gotten great greater grew ground group grow growing grown grows guess guy guys
  habit had half hand hands happen happened happening happens happy hard harder hardest hardly hate head hear heard
  hearing hello help helped helpful helping helps hey hi high higher hit hold holding holds honest honestly hope hoping
  hour hours huge hundred hundreds hurt hype
  idea ideas imagine immediately important impossible include included includes including incredible inside instead
  interested interesting invented issue issues item items
  job jobs join joined jump
  keep keeping keeps kept key kick kind kinds knew know knowing known knows
  large last late later latest laugh lead learn learned learning learns learnt leave leaves leaving led left lesson
  lessons let lets letting level life likely limit line lines listen listening literally little live lived lives living
  long longer look looked looking looks lose losing loss lost loud love loved loves low lower luck lucky
  mad made main major make makes making manage managed march mark matter matters mean meaning means meant meet 
  meets mention mentioned met middle mind mine minute minutes miss missed missing mistake mistakes moment monday 
  month months morning mornings move moved moves moving
  name named names nearly necessary needed needing needs new newer next nice night nights nine nineteen ninety normal
  normally note noted notice noticed number numbers
  obviously odd offer okay old older once oldest ones onto open opened opening opens option options order ordinary
  original outcome overall
  packet page paid pair part parts pass passed past paste pasted pay paying pays people perfect perfectly period person
  personal pick picked picking piece pieces place places plan planned plus point points poor possible possibly post
  posted posting posts press pretty previous probably problem problems process promise proper properly prove proved
  provide public pull pulled pulls pure push pushed put puts putting
  question questions quick quickly quiet quietly quit
  ran random rate reach reached read reading reads ready real realise realised realize realized reason reasons
  recommend record recorded recording recovering reel reels regular remember remembered remembering remove removed repeat
  reply rest result results return returned returns rid ridiculous rise risk room rough round rule rules run running runs
  safe safely said sat save saved saves saving say saying says scared second seconds secret see seeing seem seemed seems
  seen self sell selling send sending sends sense sent separate serious seriously set sets setting settle seven seventeen
  seventy several share shared sharing short shorter should've show showed showing shown shows side sides sign similar
  simple simpler simplest simply single sit sitting sits situation six sixteen sixty slightly slow slower slowly small
  smaller smallest smart sold solid solve somehow sometime somewhere soon sooner sorry sort sorts sound sounds
  speak speaking special specific specifically spend spending spent split splits stand standing stands start started
  starting starts state stay stayed staying stays step steps stick sticks stop stopped stopping stops story straight
  strange stuck stuff stupid sudden suddenly suggest super suppose supposed sure surprise surprised
  take taken takes taking talk talked talking talks teach tell telling tells ten tend time times term terms terrible test tested
  testing tests text texted texts thank thanks thing things think thinking thinks third thirteen thirty thought thoughts
  thousand thousands three threw throw throwing thrown throws thursday tiny title today together told tomorrow
  tonight took top total totally touch tough track tried tries trick true truly trust truth try trying tuesday turn
  turned turning turns twelve twenty twice two type types
  understand understanding understood unless up upset upside use used useful user uses using usual
  value version video videos view
  wait waited waiting wake waking walk walked walking walks wall want wanted wanting wants warm watch watched watching
  way ways wear wednesday week weekend weekends weeks weird welcome went whatever whole widespread win wins wish woke
  won wonder wondered word words work worked working works world worried worry worse worst worth write writes writing
  written wrong wrote
  yeah year years yesterday young younger yourselves
  friday saturday sunday january february april june july august september october november december
  o'clock dont im ive cant wont thats whats didnt doesnt isnt youre
  pound pounds dollar dollars quid euro euros pence cent cents grand kilo kilos gram grams metre metres meter meters cm inch
  inches foot feet mile miles km percent cup cups spoon spoons litre litres degrees
  bed boy boys chair chairs corner cupboard door doors envelope floor furniture garage girl girls hello highlighter husband
  lamp mother mum mom dad sister brother grandma nan neighbour neighbor pile piles room rooms shoes shoe table wife
  colour color size sizes sock socks window windows
`);

/**
 * Words with attitude: how someone says it, not what about. Only words from
 * this list count as "flavor", so the list stays free of junk.
 */
export const FLAVOR_WORDS = list(`
  absolutely absurd actually adorable amazing angry annoying anxious appalling ashamed awful awkward
  bananas basically beautiful begging bloody bold bonkers boring brilliant brutal bullshit
  chaos chaotic cheap cheeky cheerful chill clunky comfortable comforting committed confused cosy cozy cracking crap
  crazy cringe cringey crisp crispy cruel crunchy cute
  damn daft deadly deeply delicate delicious delightful depressing desperate devastated dodgy done dramatic dreadful dull
  dumb
  easy embarrassed embarrassing encourage entirely epic evil exhausted exhausting expensive
  fabulous fake fancy fantastic fascinating favourite favorite fierce filthy firmly flat fluffy forgiving frankly
  freaking frustrating fun fussy
  gentle gently genuine genuinely ghastly gorgeous grateful grim gross grumpy
  happily harsh hate heartbreaking hideous hilarious honest honestly hopeless horrible horrific horrid humble hype hyped
  incredible incredibly infuriating insane insanely intense iconic
  joy joyful juicy
  kindly
  lazy legendary legit literally lovely ludicrous
  magical massive mean mental messy mild mindful miserable moody mysterious
  nasty natural naughty neat nervous nightmare nonsense normal nope nuts
  obsessed obviously okay-ish ordinary overpriced overrated overwhelmed overwhelming
  painful pathetic patient peaceful perfect petty phenomenal picky plain pointless posh precious proper properly proud
  quiet quietly quirky
  random rebellious reckless relaxed relentless ridiculous romantic rotten rubbish rude
  sad sadly sassy savage scary scared seriously shameless sharp shocking shy silly sincerely sketchy slick sloppy smooth
  smug sneaky soft softly solid sorry spectacular spicy splendid stressed stressful strict stubborn stunning stupid subtle
  suspicious sweet
  tacky tasty tempting tender terrible terrifying thankful thoughtful thrilled tidy tired tiring totally tough toxic
  trashy trash tricky trust truly
  ugly unbelievable underrated unfair unhinged unreal upset useless
  vibe vibes vicious vulnerable
  warm warmly wasteful weak weird wicked wild wildly wise witty wobbly wonderful worried wrong
  yikes yuck yum yummy
`);

/** Everyday spoken words that make a line sound like talk rather than writing. */
export const CASUAL_WORDS = list(`
  ok okay yeah yep yup nope nah hey hiya hi guys guy dude mate bro folks kid kids gonna wanna gotta kinda sorta dunno
  lemme gimme stuff thing things bit bits lot lots totally literally super pretty crazy mad nuts insane weird
  cool awesome chill vibe vibes nap loo tenner quid fiver bucks telly sorted reckon cheers ta crap damn heck hell
  oops whoops ugh yikes wow lol lmao omg haha tbh idk imo btw fyi nah meh yay booze grub snack snacks
  tummy veggies fridge meds sus legit lowkey highkey cringe y'all ain't innit cuz cause chuck chucked shove plonk whack
  bung bash binned bin freaking bloody honestly basically seriously obviously whatever
`);

/** What people call the friends on the other side of the screen. */
export const PET_NAMES = list(`
  babe babes bestie besties love loves lovelies lovely darling darlings hun hon honey sweetheart gorgeous queen queens mija
  mijo cariño gente chicas fam mate mates pal pals legends angels
`);

/** Spoken words that say how someone talks and nothing about the subject. */
export const SPOKEN_WORDS = list(`
  ok okay yeah yep yup nope nah hey hiya mate bro dude y'all guys folks gonna wanna gotta kinda sorta dunno lemme gimme
  stuff totally literally super cheers reckon sorted oops whoops ugh yikes wow haha meh yay innit ain't babes babe besties
  bestie mija hun legit lowkey highkey
`);

/** Words that belong in a lecture or a letter. */
export const FORMAL_WORDS = list(`
  accordingly additionally albeit alternatively approximately arithmetic ascertain assist commence concerning
  consequently considerable considerably constitute demonstrate endeavour endeavor ensure entirely evident evidently
  examine excessive facilitate frequently furthermore hence henceforth hereby however indeed indicate initial initially
  insufficient likewise merely moreover namely nevertheless nonetheless notwithstanding numerous obtain occasionally
  ordinarily ordinary otherwise particularly possess precisely primarily prior provided purchase regarding regardless
  require requires respectively shall significant significantly somewhat subsequent subsequently substantial substantially
  sufficient therefore thereby thus typically undertake upon whereas whereby whilst widespread
  encourage advise recommend appointment treatment clinical evidence research practice patients colleagues
`);

/** Words that take the edge off a statement. */
export const HEDGES = list(`
  maybe perhaps possibly probably might may could somewhat rather slightly fairly often sometimes generally usually
  typically occasionally seems seem seemingly apparently arguably relatively considerably kindly gently please suggest
  encourage consider tend tends
`);

/** Words that leave no room for argument. */
export const ABSOLUTES = list(`
  never always stop wrong no nobody none nothing must don't won't can't zero exactly nonsense rubbish useless pointless
  waste terrible awful worst ridiculous stupid serious seriously done period
`);

/** Words of someone checking a claim instead of repeating it. */
export const DOUBT_WORDS = list(`
  hype claim claims claimed says promise promises promised supposed supposedly apparently allegedly myth myths fake
  scam actually really worth checked check tested test tried prove proof evidence truth lie lies lying trick marketing
  overrated overpriced suspicious doubt doubtful wrong invented decoration honest belief believe convinced
  pretend pretends pretending skeptical sceptical
`);

/** Base forms that open an instruction: "Get a freezer bag." */
export const COMMAND_VERBS = list(`
  add adjust aim allow apply arrange ask assume avoid bake batch be beat begin blend block boil book break breathe bring
  brush budget build buy call cancel carry catch change charge check choose chop chuck clean clear click close collect
  combine come comment compare consider cook copy count cover create cut decide delete ditch divide do don't double drag
  drain draw dress drink drive drop dry eat email enjoy expect feed feel fill film find finish fix flip focus fold follow
  forget freeze fry get give glue go google grab grate grease grill grow guess hang have heat hide hit hold ignore
  imagine invest invite iron join jot jump keep kick knead label lay layer learn leave let lie lift light limit list
  listen load lock look lower make mark massage measure melt mention message mix move name never note notice open order
  organise organize pack paint pat pause pay peel pick pin place plan plant play please plug poach point post pour
  practise practice prep press print prune pull push put quit raise reach read record reduce refuse relax remember remind
  remove rent repeat replace reply rest rinse rip roast roll rub run save say schedule screenshot scroll season seal
  search see sell send serve set sew shake share shop show shut sift sign simmer sit skip sleep slice slow smell smooth
  soak sort speak spend split spray spread sprinkle squeeze stack stand start stay steal steam step stick stir stop store
  strain stretch subscribe swap switch tag take talk tap taste teach tell test text thank think throw tie tilt toast top
  toss touch trace track trade train treat trim trust try tuck turn twist type unfollow use visit wait wake walk wash
  watch water wear weigh whisk wipe work wrap write
`);

/** Commands that read as nouns or adjectives unless something follows them. */
export const AMBIGUOUS_COMMANDS = list(`
  book batch block budget brush change charge check comment cook cover cut double drink drop dry email feed film fix
  focus grill guess heat iron label layer light like limit list load lock lower mark massage message mix name note open
  order paint pause pin place plan plant play point post practice press print prune rent rest roast roll run sale schedule
  season seal search set shake share shop sign sleep slice slow smooth sort split spray spread stack stand start step stick
  store stretch swap switch tag talk tap taste test text tie toast top touch trace track trade train treat trim trust turn
  twist type visit walk wash watch water work wrap clean clear close
`);

/** Lead-ins people drop in front of a sentence without changing it. */
export const LEAD_INS = list(`
  so and but now well okay ok right then because cause honestly look see anyway anyways alright oh yeah also plus just
  please again seriously basically actually hey
`);

/** Words that make a sentence on their own: "Listen." "Done." */
export const STANDALONE_WORDS = list(`
  listen look right okay ok alright friends hello hey hi hiya stop wait quick confession update storytime psa guys
  everyone ladies folks team welcome morning people babes besties fellas mate done sorted easy boom exactly anyway
`);

/** People, so "they are so committed" about clients isn't read as a joke about slugs. */
export const PEOPLE_WORDS = list(`
  client clients customer customers people person parent parents kid kids child children baby babies husband wife partner
  friend friends mum mom dad mother father sister brother son daughter team staff student students patient patients
  women woman men man girl girls boy boys couple couples follower followers colleague colleagues boss family guys guy crew audience viewers members neighbours neighbors
`);

/** Little set phrases people lean on. Two mentions are enough to count as a habit. */
export const DISCOURSE_FRAMES: ReadonlySet<string> = new Set([
  "the thing is",
  "the truth is",
  "the trick is",
  "the point is",
  "my point is",
  "the problem is",
  "the good news is",
  "the bad news is",
  "long story short",
  "to be fair",
  "to be honest",
  "i'll be honest",
  "not gonna lie",
  "i'm not gonna lie",
  "trust me",
  "believe me",
  "fun fact",
  "pro tip",
  "hot take",
  "real talk",
  "plot twist",
  "spoiler alert",
  "bottom line",
  "in other words",
  "for what it's worth",
  "if you ask me",
  "i kid you not",
  "mark my words",
  "hear me out",
  "let me explain",
  "let me show you",
  "you know what",
  "guess what",
  "here's why",
  "here's how",
  "here's the deal",
  "quick tip",
]);

/** Verbs and nouns too plain to make a repeated run of words worth keeping. */
export const BLAND_WORDS = list(`
  want wanted need needed know knew think thought going go goes get got make made see seen say said look looking way lot
  time people good really feel come came take took use used put let try give keep start work different first last
  thing things
`);
