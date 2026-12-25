import type { SubjectList } from "./subjects";

/** Health, food and drink. Beliefs people repeat, never advice: the creator decides what is true. */
export const BODY_SUBJECTS: Readonly<Record<string, SubjectList>> = {
  sleep: {
    claims:
      "Everybody needs the same amount of sleep | Warm milk helps you sleep | You should never read on a screen in bed | Snoring means deep sleep | You can train yourself to need less | A cold room is better | Counting sheep works | Older people need less sleep | You can bank sleep for later | Naps ruin your night | You should stay in bed until you drop off | Dreams mean you slept well",
    jobs:
      "A bedroom, seen from the bed | The hour before bed | A week of keeping a sleep diary | What to do when you wake too early | Packing for a night away from your own bed | A wind-down that isn't a screen | The first thing you do in the morning | Getting back to bed after a night shift | The bedside table, cleared | A bed shared with a bad sleeper | What to do with a worry at midnight | Caffeine, counted for a day | The snooze button | A nap that ends on time | Your bedroom with the lights off | One line in a notebook before bed",
    snags:
      "Sunday nights are the worst | your mind starts up when the light goes off | you wake before the alarm | the bedroom is too warm in July | your partner's snoring wakes you | you fall asleep on the sofa and not in bed | travel throws you for days | you feel worse after a long lie-in | the clocks change and you feel it for a week | you're tired all day and awake at bedtime | you dread going to bed | the baby sleeps and you don't",
  },
  nutrition: {
    claims:
      "Breakfast is the most important meal | Carbs make you gain weight | You should drink water all day long | Eating late is bad for you | Fruit has too much sugar | Everyone needs more protein | Frozen vegetables are worse | A detox clears you out",
    jobs:
      "A supermarket shelf, read slowly | The back of one cereal box | Lunch at a petrol station | A plate built in a minute | One portion on a kitchen scale | A snack that lasts until dinner | A shopping basket for one | The vegetables at the bottom of the fridge",
    snags:
      "you're hungry again before lunch | the healthy lunch gets left | the label hides the sugar | weekends undo the week | the diet stops working | you eat standing up | the salad doesn't fill you | everyone in the house wants something else",
  },
  "strength training": {
    claims:
      "Lifting makes you bulky | You need to train every day | No pain means no gain | Machines are for beginners | You should stretch before you lift | You need protein straight after | Light weights do nothing | You're too old to start | You need a trainer | Sore means it worked | You should copy the biggest person in the gym | Abs come from sit-ups",
    jobs:
      "One exercise, slowed right down | A workout with one dumbbell | Your first time in the weights room | A warm-up for people who skip it | A workout with a kitchen chair | What to do when the rack's taken | Filming your own set | The last rep, up close | A rucksack full of books | One set, honestly counted | The machine nobody explains | A workout in a hotel room | Your first deadlift with a broom handle | Stairs, twice | The end of a long week | Writing down one session",
    snags:
      "your lower back does all the work | your grip goes first | the weight stops going up | your knees cave in | you skip the warm-up | your shoulders creep up to your ears | you rush the way down | you dread leg day | you lose count | one side is stronger | progress photos look the same | your elbows ache on press day",
  },
  "weight loss": {
    claims:
      "You have to cut out bread | Late dinners make you gain weight | You need to be hungry | Cardio is the answer | The scale tells the truth | A cheat day ruins it | Small meals speed you up | Fat makes you fat",
    jobs:
      "A normal Tuesday, plate by plate | The scale for a week | A takeaway you still order | Walking after dinner | One jar, one spoon, one label | What's in the cupboard late at night | A portion without a scale | Eating out with friends",
    snags:
      "the scale goes up overnight | the weight stops coming off after a month | weekends undo it | people push food on you | the scale stays put when the jeans get looser | you're starving by the afternoon | you give up after one bad day | the plan has no puddings",
  },
  running: {
    claims:
      "Running ruins your knees | You need to run every day | You should always run faster | Expensive shoes stop injuries | You need to carb load | Walking is cheating | You have to stretch first | You need a runner's body",
    jobs:
      "Your first mile, talked through | Tying your laces so they stay tied | An easy run that's actually easy | What's in my pockets | Running in the rain | The last hill | A route from your own front door | Shoes that have had enough",
    snags:
      "you start too fast | your shins hurt when you've only just started | you get a stitch every time | your toenails go black | the wall comes at the same mile | your watch says you're slow | you talk yourself out of it | your legs are heavy on Mondays",
  },
  yoga: {
    claims:
      "You need to be flexible | You should push into the pain | A proper class is an hour | Yoga isn't exercise | You need a quiet mind | Hot yoga detoxes you | You have to touch your toes | Yoga is only for women",
    jobs:
      "One pose with a cushion | A stretch before you look at your phone | A stretch for the end of a desk day | Falling out of a balance | One breath, counted | The pose everybody rushes | Yoga in a tiny room | Getting up off the floor",
    snags:
      "your wrists hurt in down dog | your hamstrings don't budge | you hold your breath | your mind writes a shopping list | your hips feel stuck | the mat slides | you compare yourself to the front row | your heels don't touch",
  },
  pilates: {
    claims:
      "Pilates is only for dancers | You need the machine | Pilates is just stretching | You should feel it in your neck | You need to suck your stomach in | Slow means easy | Pilates is only for backs | You need an hour",
    jobs:
      "The plank, broken down | One move against a wall | A core workout lying in bed | A quick one between meetings | Finding your pelvic floor | One leg circle, done slowly | A towel instead of a machine | Standing up properly",
    snags:
      "your neck does the work | your spine arches | your legs shake straight away | you can't feel the right muscle | you forget to breathe | your ribs pop up | you use momentum | your hip clicks",
  },
  "back pain and movement": {
    claims:
      "You should rest a bad back | Sitting up straight fixes it | Cracking your joints causes arthritis | You need a firm mattress | Lifting is dangerous | Pain means damage | You need a scan | A standing desk solves it",
    jobs:
      "Picking up a laundry basket | One stretch at your desk | Getting out of a low chair | A walk to the end of the road | Your chair, seen from the side | Tying your shoes on a bad day | One movement for a stiff morning | Carrying shopping up the stairs",
    snags:
      "your back goes when you sneeze | your neck is stiff by mid-afternoon | your hip hurts at night | your knee clicks on the stairs | the pain comes back every winter | the stretch makes it worse | your shoulder catches | mornings are the worst",
  },
  "mental health": {
    claims:
      "Boundaries are selfish | You should always talk about it | Rest has to be earned | Strong people don't need help | You need to stay positive | Therapy is for a crisis | You should forgive to move on | Crying means it's getting worse",
    jobs:
      "Saying no in a text message | One worry, written down | The start of a bad day | A script for a hard phone call | A walk without headphones | Asking somebody how they are, twice | What to say when you cancel | Naming the feeling out loud",
    snags:
      "Sunday evenings feel heavy | you say yes and regret it | the advice makes you feel worse | you replay the conversation at midnight | rest feels like failing | you snap at the wrong person | your chest goes tight in the queue | you go quiet when it matters",
  },
  ADHD: {
    claims:
      "Everyone's a bit ADHD | ADHD is a childhood thing | You just need a planner | You can focus when you want to | ADHD is an excuse | Quiet rooms help | You need more discipline | Reminders fix it",
    jobs:
      "Starting the job with a timer | A bag that's always packed | Doing the washing up with someone on the phone | One drawer, one song | The alarms before school | A list with only one thing on it | Finding your keys | Eating when you forgot to eat",
    snags:
      "you lose the whole morning to one afternoon meeting | the planner only works for a week | the last few minutes take half an hour | you start in the middle | you forget the washing in the machine | the message sits unread for days | small jobs feel huge | everything lives on the floor",
  },
  "pregnancy and birth": {
    claims:
      "Morning sickness stops at lunchtime | A birth plan is pointless | You should stop exercising | Bumps tell you if it's a boy | You'll know when it's time | Spicy food starts labour | Breastfeeding comes naturally | You bounce back in a few weeks",
    jobs:
      "A hospital bag, unpacked | What to ask at the next appointment | Getting comfortable near the end | One page of a birth plan | A freezer full of dinners | What the other parent does | The car seat, before you need it | Visitors in the first week",
    snags:
      "nobody warns you about the nights | your ribs hurt | people touch the bump | the advice contradicts itself | the baby comes off the breast | your feet don't fit your shoes | the birth plan changes | everyone has a horror story",
  },
  "women's health": {
    claims:
      "Bad periods are normal | Menopause is only hot flushes | It's just your hormones | Weight gain means you're lazy | You can't exercise on your period | HRT is always risky | You'd know if something was wrong | It's all in your head",
    jobs:
      "What to write down before an appointment | A symptom diary for one week | One hormone, explained with cutlery | Asking for another opinion | A drawer for the bad days | The question to end an appointment on | A hot flush in a meeting | Explaining it to your partner",
    snags:
      "you wake up boiling in the night | the appointment is over before you've started | your moods scare you | the blood test comes back normal | you forget the word for things | your cycle changes without warning | nobody takes the pain seriously | your sleep falls apart",
  },
  nursing: {
    claims:
      "You need to be good at science | Night shifts are quiet | Nurses just follow orders | You get used to it | You shouldn't cry at work | You can sleep it off | You need a strong stomach | The uniform has pockets for everything",
    jobs:
      "What's in my pockets on a night shift | A handover that's quick and clear | Sleeping in the daytime | The first hour on a new ward | One kind sentence for a relative | Eating in the middle of the night | A shift bag, unpacked | Getting home and switching off",
    snags:
      "your feet ache by lunch | you forget to eat | your free days vanish | you take it home with you | nobody finds the bladder scanner | the handover misses something | your body clock gives up | the bank holiday is yours again",
  },
  teeth: {
    claims:
      "Whitening ruins your enamel | You should brush straight after eating | Harder brushing cleans better | Bleeding gums mean you should stop flossing | Sugar is the only problem | Mouthwash replaces flossing | Baby teeth don't matter | Electric brushes are a gimmick",
    jobs:
      "Brushing, timed properly | Flossing for people who hate it | One brush under a magnifying glass | The back teeth everybody misses | Reading a toothpaste label | Brushing a toddler's teeth | What to do with a chipped tooth on a Sunday | Getting through a check-up",
    snags:
      "your gums bleed | your teeth twinge with cold water | the stains come back | the floss gets stuck | morning breath won't shift | you grind at night | the same tooth keeps catching food | whitening strips sting",
  },
  meditation: {
    claims:
      "You have to empty your mind | You need a spare half hour | You should sit cross-legged | Meditation makes you calm straight away | Falling asleep means you failed | You need an app | Meditation is religious | Busy people can't do it",
    jobs:
      "One minute at a red light | A breath before you answer | Sitting in a kitchen chair | A walk with nothing in your ears | Washing one plate | The first minute of the day | Listening to one sound | A body scan in bed",
    snags:
      "your mind won't stop | your foot goes numb | you check the timer | you fall asleep | nothing seems to happen | you only do it on bad days | the house is never quiet | you get annoyed at relaxing",
  },
  "living with chronic illness": {
    claims:
      "You have to look ill to be ill | You should push through it | Yoga would help | It's because you're tired | You must be feeling better by now | Rest fixes it | You're lucky to be home | You just need to get out more",
    jobs:
      "A day with half the energy | What's in a flare-up drawer | Cooking sitting down | Saying no without explaining | An appointment, prepared | The good day trap | Getting dressed the easy way | Planning a trip with an escape route",
    snags:
      "a good day costs you the rest of the week | people stop asking you out | the pain moves around | you explain it from the start every time | the shower uses up your morning | the plan changes at the last minute | your brain goes foggy by noon | the form asks the wrong question",
  },
  sobriety: {
    claims:
      "You have to hit rock bottom | You can't have fun without a drink | One won't hurt | You'll lose your friends | Alcohol helps you sleep | You need willpower | Dry January proves you're fine | Parties are boring without a drink",
    jobs:
      "What to order at the bar | Friday after work | Telling a friend | A wedding with a lime and soda | The first Sunday with no hangover | What's in the glass instead | Leaving a party early | A craving, minute by minute",
    snags:
      "people ask why | the craving comes at the same time every day | the holiday revolves around drinking | everyone offers you just one | evenings feel long | you miss the ritual more than the drink | old photos sting | the toast gets awkward",
  },
  skincare: {
    claims:
      "You need a long routine | Natural products are always safe | Oily skin doesn't need moisturiser | Expensive cream works better | You only need sunscreen in summer | Tingling means it's working | Pores open and close | You should scrub every day",
    jobs:
      "A bathroom shelf with half of it gone | How much sunscreen is enough | One label, read slowly | A routine for people who hate routines | Taking off a full face of makeup | Patch testing on your arm | A cheap one next to a posh one | Washing your face properly",
    snags:
      "the sunscreen pills | your skin stings after washing | spots turn up on your chin | the serum does nothing | your makeup slides off by noon | winter dries everything out | the new product breaks you out | your nose peels",
  },
  "home cooking": {
    claims:
      "You need a big pan of water for pasta | You can't freeze cooked rice | Searing seals in the juices | Fresh herbs always beat dried | You should never wash mushrooms | You need stock for a good soup | Salt makes water boil faster | You should cook with your best olive oil | Garlic should be crushed | You need a sharp knife for everything | Pasta water has to be boiling hard | Frozen fish is worse than fresh",
    jobs:
      "A bag of frozen peas | Half a cabbage | Eggs and nothing else | The end of a loaf | A tin of tuna | A packet of sausages | Leftover roast potatoes | A packet of mince | One onion, cooked every way | A jar of pesto | A lemon that's seen better days | The sauce at the bottom of the pan | Rice from last night | A tin of chickpeas | Dinner in the time it takes to boil a kettle | Whatever's in the salad drawer",
    snags:
      "rice sticks to the pan | a sauce splits | chicken breast goes dry | roast potatoes go soggy | garlic turns bitter | pasta clumps together | a stew tastes flat | pancakes burn before they cook | eggs go rubbery | the oven cooks one side | the soup is too salty | mash turns to glue",
  },
  "family cooking": {
    claims:
      "You need to rinse rice until the water runs clear | The serving size on the packet is right | You should add oil to the pasta water | Mince needs browning first | The oven has to be hot before anything goes in | You have to peel carrots | Stock cubes are cheating | You can't freeze cooked rice | Frozen vegetables don't count | Kids hate anything green | A slow cooker saves time | Packed lunches save money | You have to cook separate dinners | Leftovers are boring",
    jobs:
      "A bag of frozen peas | Not enough sausages to go round | The end of a loaf | A chicken that has to last till Wednesday | Eggs and nothing else in the fridge | A packet of mince | Dinner before swimming | Half a cabbage nobody wants | A tin of tuna and a hungry teenager | Rice from last night | Whatever's in the salad drawer | Breakfast for dinner | A jar of pesto, stretched | Bananas nobody will eat | A picnic from what's left | The Sunday roast on a Monday | Soup from a bag of carrots | Fish fingers, dressed up",
    snags:
      "rice sticks to the pan | roast potatoes go soggy | everyone wants something different | chicken breast goes dry | pasta clumps together | dinner is late every Thursday | the packed lunch comes home again | mince tastes of nothing | the oven cooks one side | mash turns to glue | someone hates it this week | the sauce is too thin",
  },
  baking: {
    claims:
      "You have to sift the flour | Butter must be room temperature | You can't bake without scales | Opening the oven ruins the cake | Bread needs hours of kneading | Baking soda and baking powder are the same | You need fresh yeast | Egg whites need cream of tartar",
    jobs:
      "One bowl, one spoon | A loaf with no kneading | Bananas nobody will eat | Biscuits from the back of the cupboard | A cake tin that sticks | Baking with a bad oven | A birthday cake in an evening | Cutting a cake without wrecking it",
    snags:
      "the middle sinks | the bottom burns first | bread comes out like a brick | cookies spread into one | the icing slides off | the top cracks | pastry shrinks | the cake is dry the next day",
  },
  "meal prep": {
    claims:
      "You have to eat the same thing all week | Meal prep takes your whole Sunday | Rice goes off in a day | You need matching containers | Salad can't be prepped | Chicken and rice is the only way | Freezing ruins the texture | Meal prep only works for one person",
    jobs:
      "Lunches from one tray | One hour on a Sunday | A freezer, labelled | A lunch that survives a bag | The Wednesday slump | One sauce, all week | A box for a day on the road | Prepping with no oven",
    snags:
      "lunch goes soggy by Tuesday | you're bored by Wednesday | the rice dries out | the containers lose their lids | everything smells of onion | Friday's box goes in the bin | the fridge runs out of space | the avocado turns brown",
  },
  coffee: {
    claims:
      "Darker beans have more caffeine | You need an expensive machine | Boiling water burns coffee | Espresso is stronger than filter | You should keep beans in the freezer | Instant is always bad | The crema tells you it's good | You need a scale",
    jobs:
      "One bag, every way you can make it | A flat white with no machine | Beans on the day they were roasted | The cheapest grinder in the shop | Milk in a jam jar | Coffee on a campsite | Cleaning the machine you've been ignoring | A supermarket bag, tasted properly",
    snags:
      "the coffee tastes sour | the milk goes bubbly | the shot runs too fast | the cup goes cold before you finish | the grinder clumps | every bag tastes the same | the filter collapses | the café version tastes better",
  },
  wine: {
    claims:
      "Expensive wine tastes better | Red goes with meat | A screw cap means cheap | Older is better | You should let it breathe | Legs mean quality | White should be ice cold | Natural wine doesn't give you a headache",
    jobs:
      "The cheap one next to the pricey one | Reading one label | A glass with a bag of crisps | Tasting with a peg on your nose | Ordering without panicking | What's left in the bottle on Sunday | One grape, different countries | Opening it without a corkscrew",
    snags:
      "the cork breaks | the bottle tastes of wet cardboard | the list has no names you know | the bottle goes flat overnight | the red gives you a headache | the waiter hovers | the label tells you nothing | the same wine tasted better on holiday",
  },
  cocktails: {
    claims:
      "You need a full bar | Shaken is better than stirred | Fresh lime makes no difference | Cheap vodka is fine | More ice waters it down | Egg white is dangerous | You need fancy glasses | A mocktail is just juice",
    jobs:
      "What you can make from the back of the cupboard | A jam jar instead of a shaker | Something for the driver | Syrup from a bag of sugar | The bottle at the back of the cupboard | Clear ice from a cool box | A jug for a crowd | One drink, half the sugar",
    snags:
      "the drink comes out too sweet | the ice melts straight away | the foam disappears | the mint goes black | the drink tastes of nothing but gin | the rim is all salt | the jug separates | the garnish sinks",
  },
  barbecue: {
    claims:
      "You need an expensive smoker | Charcoal beats gas | You should flip it once | Lighter fluid is fine | You need to soak wood chips | Boiling ribs makes them tender | More smoke is better | Burgers need pressing",
    jobs:
      "One bag of charcoal | Chicken thighs for a crowd | A cheap cut, cooked slowly | Lighting it with no firelighters | Vegetables that aren't an afterthought | A rub from the spice rack | Cooking in the rain | What to do with cold brisket",
    snags:
      "the outside burns before the middle cooks | the temperature jumps about | the coals die at the wrong time | the skin sticks to the grill | the meat stalls for hours | everyone turns up before the coals are ready | the smoke turns bitter | the buns go soggy",
  },
  "eating out": {
    claims:
      "The house wine is the trap | A long menu is a bad sign | Tourist streets are always bad | Specials are leftovers | You should never order fish on Monday | A queue means it's good | Small plates are a rip-off | Lunch is the same food for less",
    jobs:
      "One street, one lunch | The thing the staff eat | A menu, read by its prices | Ordering the dish nobody orders | A table for one | The place with no sign | Under a tenner in the centre | The best seat in the room",
    snags:
      "the portion is tiny | the photo looks nothing like it | the bill has extras | the good place shuts on Mondays | the music is too loud | the dish you loved has gone | the table by the toilet is yours | everyone orders the same thing",
  },
};
