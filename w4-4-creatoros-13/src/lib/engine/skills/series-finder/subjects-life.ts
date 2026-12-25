import type { SubjectList } from "./subjects";

/** Sport, people, places, culture, animals and machines. */
export const LIFE_SUBJECTS: Readonly<Record<string, SubjectList>> = {
  football: {
    claims:
      "You need both feet | Tall players make better defenders | You should always shoot | Fitness comes first | Kids should specialise early | Possession wins games | You need expensive boots | Goalkeepers are mad",
    jobs:
      "One touch, over and over | A wall and a ball | The first few yards | A corner, drawn on a napkin | Taking a penalty when it counts | Training alone | Watching a game with the sound off | A throw-in done properly",
    snags:
      "your first touch runs away | your weaker foot lets you down | you watch the ball and not the runner | you're puffed by half time | the free kick hits the wall | nobody calls for it | your marker gets behind you | you rush the finish",
  },
  basketball: {
    claims:
      "You have to be tall | You need to shoot more | Dribbling is about speed | The left hand doesn't matter | Free throws are easy | You should watch the ball | Dunking is everything | Zone defence is lazy",
    jobs:
      "One free throw routine | Dribbling in a car park | A layup from the wrong side | Defending without reaching | Just before a game | One shot, slowed down | Playing with bigger people | The pass nobody sees",
    snags:
      "your shot goes flat | your elbow flies out | you pick up your dribble | the layup spins out | you foul when you're tired | you drift on defence | your left hand hides | free throws fall short",
  },
  golf: {
    claims:
      "You should keep your head down | You need new clubs | You have to swing harder to hit further | You should hit the driver on every hole | Putting is luck | You need lessons as a kid | Handicaps don't lie | Expensive balls fly further",
    jobs:
      "One putt, different speeds | The first tee with people watching | A bucket of balls with a plan | Getting out of a bunker | A round with half the bag | Reading one green | A warm-up in the car park | The shot after a bad shot",
    snags:
      "you slice every drive | you top the ball | every green takes an extra putt | your last few holes fall apart | the bunker keeps it | you decelerate on short putts | your grip creeps | the range swing stays at the range",
  },
  "tennis and padel": {
    claims:
      "You need a big serve | The hardest hitter wins | You should stay on the baseline | Padel is easy tennis | You need an expensive racket | Backhands are harder | You have to start young | Doubles is for older people",
    jobs:
      "A serve you trust under pressure | One bucket of balls | The split step | Playing somebody better | A backhand against the wall | Doubles without shouting | The return nobody practises | Changing a grip",
    snags:
      "your toss wanders | you hit it late | the ball sails long | you stand still and watch | the net gets in the way | your elbow aches | double faults arrive together | you go for the winner too soon",
  },
  cycling: {
    claims:
      "You need lycra | A lighter bike makes you faster | You should pump tyres rock hard | Hills are about legs | You need clip-in pedals | Helmets are uncomfortable | Commuting by bike is dangerous | You need to ride for hours",
    jobs:
      "Changing a tube at the roadside | What's in the saddle bag | One hill, twice | Cleaning a chain without the mess | Riding to work in the rain | Setting your saddle height | A bike check before you leave | Your first ride with a group",
    snags:
      "your hands go numb | the chain slips | the wind is always against you | your knees ache | the puncture happens in the rain | your saddle hurts | you run out of food | the gears click",
  },
  swimming: {
    claims:
      "You need to kick hard | You should breathe every stroke | Swimming is easy on the joints | Cold water makes you ill | You need to wait an hour after eating | Goggles are for racing | Tall people swim faster | You burn more in cold water",
    jobs:
      "One length, fewer breaths | Getting into cold water | A drill with a float | The first lane session | Turning without a somersault | What's in a swim bag | Floating, properly | A morning swim before work",
    snags:
      "you run out of breath | your legs sink | your goggles leak | water goes up your nose | you drift across the lane | your shoulders ache | you panic in deep water | your hair hates the pool",
  },
  hiking: {
    claims:
      "You need expensive boots | Your phone is enough of a map | Cotton is fine | You should start with the highest hill | Poles are for old people | Summer is the best time | You need to be fit first | You can drink from any stream",
    jobs:
      "What's in a day bag | Reading a map on a windy hill | A walk you can reach by train | Lunch on a rock | Lacing for the way down | A wet tent in the morning | The first hill of the year | Turning back",
    snags:
      "your heels blister | the weather turns | your knees go on the way down | the path disappears | you pack too much | the view is a cloud | your socks are wet by mid-morning | everybody else is faster",
  },
  climbing: {
    claims:
      "You need strong arms | You should be scared of heights to be careful | Bouldering is safer | You need to be thin | Chalk fixes your grip | Tight shoes are better | You should train on a hangboard straight away | Falling means failing",
    jobs:
      "One route, read from the floor | Falling properly | A grade below your best | Using your feet | Warming up on the easy wall | Taping a finger | The move you always avoid | Resting on the wall",
    snags:
      "your forearms pump out | your feet cut loose | you grip too hard | your skin splits | you skip the footholds | the last move wins | you get stuck at the same grade | your elbow grumbles",
  },
  "martial arts": {
    claims:
      "You need to be aggressive | The biggest person wins | You need a black belt to defend yourself | You should learn to punch first | Martial arts are bad for your knees | You're too old to start | Kata is useless | You have to spar hard",
    jobs:
      "Your first class | One escape, slowly | Tying a belt | Sparring with somebody bigger | Falling without getting hurt | A drill you can do alone | Wrapping your hands | What to do when you're stuck underneath",
    snags:
      "you hold your breath | you use too much strength | you freeze when it speeds up | your guard gets passed | your hands drop | you tense your shoulders | you gas out in a minute | you go blank in class",
  },
  fishing: {
    claims:
      "You need expensive tackle | Early morning is the only time | You have to be patient | Fish can hear you talking | Rain is bad for fishing | Bigger bait catches bigger fish | Fishing is just sitting there | You need a boat",
    jobs:
      "One knot | A tackle box, emptied | An hour before work | Reading a river | A cheap rod | Putting one back properly | Bait from the kitchen | A blank day",
    snags:
      "the line tangles | the bait falls off | the fish stop biting at noon | the hook snags the bottom | the biggest fish goes at the net | the weather changes | your spot is taken | the reel jams",
  },
  "skiing and snowboarding": {
    claims:
      "Snowboarding is easier | You need lessons as a kid | Expensive kit makes you better | You should lean back | You need to be fit | Jeans are fine | Black runs prove you're good | Skiing is only for rich people",
    jobs:
      "The first morning | Getting off a chairlift | Boots that don't hurt | One blue run, a different way each time | What's in a jacket pocket | Falling and getting up | A trip on a budget | A turn in slow motion",
    snags:
      "your thighs burn before lunch | your boots pinch | you catch an edge | your goggles fog | the nursery slope terrifies you | your hands freeze | the lift queue eats the morning | you sit back on steep bits",
  },
  dance: {
    claims:
      "You need rhythm | You should start as a child | You need a dancer's body | You have to learn ballet first | Mirrors help | Counting is for beginners | You need a partner | Big moves look better",
    jobs:
      "One short routine, slowed down | One step, half speed | Dancing in socks in a kitchen | The bit everyone rushes | Learning a routine in an hour | A warm-up for stiff hips | What to do with your hands | Freestyling for half a minute",
    snags:
      "you're always half a beat late | your arms look stiff | you forget the middle bit | you look at the floor | your turns wobble | you stop when you make a mistake | the music is faster than you practised | your face goes blank",
  },
  parenting: {
    claims:
      "You should sleep when the baby sleeps | Screens ruin their brains | Tantrums mean bad parenting | You need a routine | Boys are harder | Sharing has to be taught early | You'll miss this | Siblings should share a room | You should never bribe them | Babies need silence to nap | Good kids share | You shouldn't go back in",
    jobs:
      "The last bit of bedtime | A tantrum in a supermarket | One cardboard box | Getting out of the door | A rainy Sunday | The bag by the front door | Saying sorry to a small child | Dinner with no fight | Getting down on the floor | A walk that takes an hour | The question they ask every night | One toy, put away | A small birthday party | Brushing teeth without a chase | A car journey with no screen | Letting them pour the milk",
    snags:
      "shoes go missing on the way out | bedtime takes all evening | kids only listen when you shout | the toddler hits | nobody eats the dinner | everyone cries before dinner | the car seat starts a war | the kids wake up earlier on Saturdays | everyone wants the blue cup | the nap ends the minute you sit down | the birthday party ends in tears | your child is an angel for everyone else",
  },
  homeschooling: {
    claims:
      "Homeschooled kids won't make friends | You need to be a teacher | You have to follow the curriculum | Home has to look like school | Homeschooling is only for religious families | Homeschooled kids fall behind | You need a classroom | One parent has to quit work",
    jobs:
      "Maths with a recipe | A day with no plan | One library trip | A lesson in the car | The kitchen table on a Monday | Teaching different ages at once | What to do with a no | A Friday walk that counts",
    snags:
      "nobody wants to start | the workbook gets hidden | relatives ask about friends | the kids never finish together | you doubt it by Wednesday | the house is never clean | the plan falls apart by mid-morning | a question stumps you",
  },
  relationships: {
    claims:
      "You should never go to bed angry | Opposites attract | Love shouldn't be work | You have to share hobbies | Jealousy means they care | Counselling is the end | You should know straight away | Fighting is a bad sign",
    jobs:
      "One argument, slowed down | Saying the awkward thing | A question for a long drive | A night in with no phones | The text you shouldn't send | Dividing up the housework | Meeting their friends | A proper apology, word for word",
    snags:
      "you have the same argument again | your partner goes quiet | the replies get shorter | the in-laws visit | you keep score | Sunday nights turn into logistics | you apologise first every time | the good morning texts stop",
  },
  weddings: {
    claims:
      "You need a big budget | You have to invite everyone | Flowers have to be fresh | Saturday is the only day | You need a sit-down meal | The dress should be white | You need a wedding planner | Speeches have to be long",
    jobs:
      "A seating plan on the floor | One centrepiece, made cheaper | Straight after the ceremony | A timeline for the morning | What to cut first | Writing vows on a bus | A playlist for all ages | The guest list, trimmed",
    snags:
      "the budget goes on chairs | the group photo takes an hour | your aunt wants a plus one | the rain turns up for the photos | the speeches overrun | the flowers wilt | the day goes too fast | nobody knows where to stand",
  },
  grief: {
    claims:
      "Time heals everything | Grief comes in stages | You should keep busy | You'll be over it in a year | You shouldn't mention their name | Children don't understand | Crying makes it worse | You have to be strong",
    jobs:
      "What to write in a card | The first birthday without them | A box of their things | Saying their name out loud | Telling somebody new | The empty chair at Christmas | A photo you can't look at yet | What a friend can actually do",
    snags:
      "people stop asking after a month | a song ambushes you in a shop | everyone says the wrong thing | the paperwork never ends | the good day feels like a betrayal | the phone still has their number | anniversaries arrive early | nobody mentions them",
  },
  teaching: {
    claims:
      "You get long holidays | You shouldn't smile before Christmas | Good teachers never raise their voice | Marking shows you care | Rows are better than groups | You need to be entertaining | Homework helps | A quiet class is learning",
    jobs:
      "The start of a lesson | One worksheet, halved | Learning a whole class's names | A seating plan | Marking in half the time | The last lesson on a Friday | One question that gets everyone talking | A note home",
    snags:
      "the back row drifts | the starter takes the whole lesson | nobody has a pen | the marking follows you home | the same hand always goes up | the class goes wild when it's windy | the plan runs out before the bell | the printer dies before registration",
  },
  "student life": {
    claims:
      "You should pull an all-nighter | Highlighting is revising | First year doesn't count | You have to go out every night | You need every textbook | Group work is fair | You'll make friends straight away | Coffee is a food group",
    jobs:
      "An essay plan on one page | One lecture, one page | Dinner with a kettle | The library first thing | A week's food on a small budget | Reading the end first | The night before an exam | Emailing a tutor",
    snags:
      "the deadline moves closer overnight | the loan runs out in November | the introduction takes all afternoon | the fridge has a thief | the notes make no sense later | nobody does the group slides | you sit at the back and miss it | the referencing eats the evening",
  },
  travel: {
    claims:
      "You should book flights on a Tuesday | You need to see everything | Guidebooks are dead | Solo travel is lonely | You should exchange money at the airport | The cheapest flight is the best deal | You need a big suitcase | Tourist places aren't worth it",
    jobs:
      "One bag, one week | The first hour in a new city | Lunch away from the main square | A train instead of a plane | What to pack last | A day with no plan | Asking a local one question | A hotel room, checked",
    snags:
      "the airport eats a day | your feet give up by mid-afternoon | the hotel looks nothing like the photos | the queue goes round the block | your bag is overweight | everything is shut on Monday | the jet lag wins | the best meal was near the station",
  },
  "van life": {
    claims:
      "A van is cheaper than rent | You wake up to a sea view | You need solar panels | You can park anywhere | Winter is impossible | You need to be handy | You'll fall out in a small space | Van life is all freedom",
    jobs:
      "Making the bed in a metre of space | A shower with no shower | One pan, one hob | Finding a park up at dusk | Emptying the bit nobody films | A rainy day inside | What broke this month | A full tank, worked out",
    snags:
      "the battery dies by morning | condensation runs down the walls | someone knocks at midnight | the water runs out mid-wash | the cupboard flies open on a bend | nothing is ever where you left it | the height barrier wins | the laundry never dries",
  },
  photography: {
    claims:
      "You need an expensive camera | You should always shoot in manual | Golden hour is the only light | Editing is cheating | More megapixels are better | You need a studio | Phones can't take real photos | Black and white fixes a bad photo",
    jobs:
      "One window, one face | The same mug, photographed until it works | A photo at noon | Shooting with one lens | A simple edit, start to finish | Making somebody relax | The bad ones, explained | A walk to the corner shop",
    snags:
      "faces come out dark | everything is slightly blurred | the horizon tilts | people stiffen up | the photo looks flat | the background steals it | you take loads and keep none | the colours look wrong at home",
  },
  filmmaking: {
    claims:
      "You need a cinema camera | You should always shoot in the highest quality | Story comes after gear | A drone makes it look expensive | You can fix it in the edit | Long takes are boring | You need a crew | Slow motion adds emotion",
    jobs:
      "One scene, hardly any shots | Sound with a coat over your head | A cut on a look | Lighting with a lamp | Filming a cup of tea | An interview in a noisy room | The shot I nearly deleted | Editing without music",
    snags:
      "the sound lets you down | the footage doesn't cut together | the gimbal wobbles | the light changes halfway | the interview has no ending | every shot is the same size | you overshoot by hours | the music does all the work",
  },
  guitar: {
    claims:
      "You need to learn theory | Your fingers are too small | You should start on acoustic | You need an expensive guitar | You have to practise an hour a day | Tabs are cheating | You're too old | Pedals fix your tone",
    jobs:
      "One chord change | A riff with hardly any notes | Changing a string | A quick practice before work | Barre chords for weak hands | Playing with a metronome | The song everyone asks for | Learning by ear",
    snags:
      "your fingers buzz on the strings | the F chord hurts | you speed up in the easy bit | you only know intros | the guitar goes out of tune | your picking hand tenses | you stop at every mistake | your practice turns into noodling",
  },
  piano: {
    claims:
      "You need to start as a child | You have to read music | You need a real piano | You should practise scales first | Small hands can't play it | You need an hour a day | Looking at your hands is bad | Pop songs don't count",
    jobs:
      "One bar, both hands | A song with simple chords | Practising on a table | The left hand alone | A short practice, no phone | A keyboard from a charity shop | Playing slower than feels right | Sight reading one line",
    snags:
      "the left hand gives up | you rush the easy part | your wrists ache | you always start at the beginning | the pedal turns to soup | you lose your place on the page | you freeze when someone listens | the hard bar never gets easier",
  },
  singing: {
    claims:
      "You're born with it | You should sing from your stomach | Honey fixes your voice | High notes need more air | You need vibrato | You can't sing if you can't read music | Whispering rests your voice | Belting is shouting",
    jobs:
      "One warm-up in the car | A high note, step by step | Breathing in the right place | Singing quietly | The first line of a song | Recording yourself and listening back | Finding your key | Karaoke without fear",
    snags:
      "your voice cracks on the high note | you run out of breath | your throat goes tight | you sound different on a recording | you sing through your nose | you're flat at the end of the line | your voice is gone by Sunday | nerves take the low notes",
  },
  books: {
    claims:
      "You have to finish every book | Audiobooks don't count | The book is always better | You should read the classics first | Romance isn't proper reading | You need to read a book a week | Prologues can be skipped | You can't write in a book",
    jobs:
      "One page, read out loud | A charity shop haul | A book I gave up on | The first line | Reading a few pages a day | A shelf with half the books gone | One book in one sentence | What to read on a train",
    snags:
      "you read the same page twice | the middle sags | the pile grows faster than you read | you fall asleep after a paragraph | the film cover ruins it | everybody loves it and you don't | the ending cheats | you forget who's who",
  },
  writing: {
    claims:
      "You need to write every day | You should wait for the idea | Good writers don't edit | Adverbs are banned | You need a quiet room | First drafts should be good | You have to know the ending | You should always show and not tell",
    jobs:
      "One paragraph, cut in half | A first line, written every way you can | Writing in a noisy café | Dialogue with no tags | The scene I've been avoiding | A page by hand | Killing a sentence I love | Reading a draft to the wall",
    snags:
      "the middle falls apart | every character sounds the same | the opening keeps changing | you edit instead of writing | the villain has no reason | the blank page wins | the chapter ends too late | you explain the joke",
  },
  "film and TV": {
    claims:
      "The original is always better | Subtitles spoil it | Long films are too long | Horror is just jump scares | Sequels ruin it | You have to see it in a cinema | Critics hate fun | Black and white is boring",
    jobs:
      "One scene, no sound | The opening scene | A film I was wrong about | The background nobody looks at | One line, read differently | A trailer that lied | The best cut in it | A film from the year you were born",
    snags:
      "the ending doesn't land | the trailer gives it away | everyone whispers | the next season drops off | the twist is on the poster | you scroll for an hour and watch nothing | the villain is more fun | the music tells you how to feel",
  },
  history: {
    claims:
      "Everybody died young | Everyone thought the earth was flat | Vikings wore horned helmets | Medieval people never washed | Napoleon was short | Romans were always at war | Castles were for kings | The past was simpler",
    jobs:
      "One object, one minute | A street name, explained | A letter nobody meant to keep | What they had for breakfast | A map that got it wrong | The person at the edge of the painting | A law that made sense at the time | One date worth remembering",
    snags:
      "the film gets the clothes wrong | everyone in the story has the same name | the famous quote was never said | the statue leaves things out | the dates blur together | the good story isn't true | the winners wrote it down | the museum label says too little",
  },
  "language learning": {
    claims:
      "You need to live there | Kids learn faster | You should start with grammar | Apps are enough | You have to lose your accent | You need to think in the language | Watching films is studying | You're too old",
    jobs:
      "Ordering a coffee | One verb, all day | Words from your kitchen | Talking to yourself in the car | A menu, no dictionary | A children's book | Saying it wrong out loud | One minute on the phone",
    snags:
      "you understand more than you can say | everyone replies in English | the words disappear when you need them | the grammar has more exceptions than rules | you translate in your head | natives talk too fast | your accent embarrasses you | you've been a beginner for years",
  },
  science: {
    claims:
      "People only use a bit of their brains | Lightning never strikes twice | Water drains the other way in Australia | Sugar makes kids hyper | Goldfish forget everything | You can see the Great Wall from space | Cold weather gives you a cold | Hair grows back thicker",
    jobs:
      "One egg, one bottle | A glass of water, upside down | Something in the fridge, explained | A question from a child | What a balloon can do | The moon tonight | One word scientists use differently | A mistake that turned into a discovery",
    snags:
      "ice floats | the sky goes red | bread goes stale and crackers go soft | your ears pop | the shower curtain attacks you | the mirror swaps left and right | hot water freezes strangely | the kettle gets louder before it boils",
  },
  faith: {
    claims:
      "You have to feel it every time | Doubt is a failure | Prayer needs the right words | You have to read it all | Faith makes things easy | You can't ask questions | Sunday is what counts | Good people don't struggle",
    jobs:
      "One verse, one minute | A prayer for a bad day | A question I still have | Quiet, for one minute | What I got wrong about grace | A hymn, line by line | Praying when you're angry | One small kindness",
    snags:
      "the words feel empty | your mind wanders | you stop going and feel guilty | someone uses it as a weapon | the answer doesn't come | you compare your faith to theirs | Monday undoes Sunday | the hard passage stays hard",
  },
  "astrology and tarot": {
    claims:
      "Mercury retrograde ruins everything | Your sun sign is all you need | The death card means death | Scorpios are dangerous | You can't buy your own deck | The right signs always work out | Horoscopes are all the same | You have to be psychic",
    jobs:
      "One card, one question | A birth chart in plain English | The card everyone's scared of | What your moon sign does on a Monday | Shuffling, properly | This week's sky | A reading for a bad mood | Opposite signs in one kitchen",
    snags:
      "the reading makes no sense | the same card keeps turning up | your sign sounds nothing like you | the books disagree about your sign | you ask the same question twice | your rising sign is a mystery | the chart looks like a maths test | the answer isn't what you wanted",
  },
  "dog training": {
    claims:
      "You have to be the alpha | Treats are bribery | Old dogs can't learn | A wagging tail means happy | You should rub their nose in it | Dogs know when they're guilty | Crates are cruel | Tired dogs behave",
    jobs:
      "One minute of sit | The doorbell | A walk past another dog | Settling in a café | A treat pouch, unpacked | The first night with a puppy | Drop it, start to finish | Nail trimming without a wrestle",
    snags:
      "the dog pulls on the lead | the dog barks at the postman | recall works until a squirrel | the puppy bites your sleeves | the dog cries when you leave | the dog eats whatever's on the pavement | guests get jumped on | the dog only listens when you have food",
  },
  cats: {
    claims:
      "Cats don't need you | Milk is good for them | Cats always land on their feet | Purring means happy | Indoor cats are bored | You can't train a cat | Cats hate water | One cat is lonely",
    jobs:
      "Getting one into a carrier | A box from the recycling | Reading a tail | Giving a tablet | The middle of the night sprint | A scratching post they'll use | Introducing another cat | What that noise means",
    snags:
      "cats scratch the sofa | cats wake you before the alarm | cats ignore the expensive bed | the litter goes everywhere | cats stare at the wall | cats refuse the new food | cats knock the glass off | cats bite when you stop",
  },
  horses: {
    claims:
      "Riding isn't exercise | You need long legs | Horses can smell fear | Bigger is scarier | You need your own horse | Barefoot is always better | You should show them who's boss | A quiet horse is a safe horse",
    jobs:
      "Getting to the yard | Picking up a foot | One transition | Loading without a fight | Mucking out in the dark | Fitting a bridle | A lesson from the ground | What the ears are saying",
    snags:
      "the horse won't stand still at the mounting block | the horse spooks at the same bush | your heels creep up | the canter falls apart | the rug slips | the farrier cancels | the horse naps at the gate | the mud never ends",
  },
  cars: {
    claims:
      "You should warm the engine up first | You need premium fuel | You have to go to the main dealer | You can skip an oil change | Red cars cost more to insure | High mileage means don't buy | Electric cars can't do long trips | Neutral saves fuel",
    jobs:
      "What that light means | Checking a used car quickly | One tyre, up close | The noise when you turn left | Topping up the right thing | A battery on a cold morning | Reading a garage quote | Cleaning the bit nobody cleans",
    snags:
      "the car squeaks in the morning | the car pulls to the left | the light goes off before the garage sees it | the windscreen fogs | the battery dies on a Monday | the brakes grumble | the car smells of something sweet | the bill doubles",
  },
  motorbikes: {
    claims:
      "Bigger bikes are more dangerous | You should lay it down to avoid a crash | Loud pipes save lives | Jeans are enough | You have to ride with a group | You need a big bike for motorways | Automatic isn't real riding | Winter means the garage",
    jobs:
      "A check before every ride | Your first roundabout | Looking where you want to go | A clean chain | Kit for a wet commute | Slow riding in a car park | Picking up a dropped bike | One corner, again and again",
    snags:
      "you target fix on the kerb | your hands go numb | the chain sags | drivers don't see you | your visor fogs | you stall at the lights | the bike won't start in January | your turns go wide",
  },
};
