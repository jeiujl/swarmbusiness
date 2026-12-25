import type { SubjectList } from "./subjects";

/** Home, garden, looks and things made by hand. */
export const HOME_SUBJECTS: Readonly<Record<string, SubjectList>> = {
  gardening: {
    claims:
      "You have to water every day | Coffee grounds feed everything | You need a big garden | Expensive compost is better | You should feed plants all year | Talking to plants helps | Gravel in the pot helps it drain | Shade means nothing grows | You need green fingers | Slugs hate eggshells | Rain is enough | You have to start in spring",
    jobs:
      "One packet of seeds | A shady corner | Moving a plant that hates its spot | A tray of seedlings on a windowsill | Taking a cutting | What to do in the garden in January | Pruning with your eyes open | A pot from the bin | One metre of soil | A bucket of rainwater | Saving seed from a tomato | The tool I use every day | A wall with nothing on it | Splitting one plant into several | What's flowering in October | A bag of compost, opened",
    snags:
      "leaves go yellow | seedlings fall over | the hanging basket dries out | nothing flowers | something is eating the lettuce | the pot floods | the mint takes over | the strawberries stay green | something digs up the bulbs | the lawn goes patchy | weeds come back by Friday | the courgettes take over",
  },
  "balcony gardening": {
    claims:
      "You need a garden to grow food | You have to water every day | Pots need gravel at the bottom | Herbs are easy | A north-facing balcony is useless | You need expensive compost | Coffee grounds feed everything | Big pots are always better | You can't grow root vegetables in a pot | Tomatoes need full sun | Eggshells keep slugs off | You need to start in spring",
    jobs:
      "Salad leaves in a washing-up bowl | Chillies in a yoghurt pot | A strawberry plant in a hanging basket | Mint in its own pot | Spring onions from the kitchen bin | Peas up a piece of string | A windy corner | Watering when you're away for a week | A tomato from a supermarket slice | One bag of compost, as many pots as it fills | Runner beans up a drainpipe | Garlic from the kitchen | A pot with a hole in it | Bees this high up | What fits on a windowsill | Radishes from seed | A shady corner | The heaviest pot, moved",
    snags:
      "leaves go yellow | seedlings fall over | the compost dries out by lunch | the chillies don't turn red | the wind snaps everything | the lettuce goes bitter | aphids turn up overnight | the mint takes over | the pots tip over | flowers drop off before they fruit | the leaves have holes in them | the neighbours get dripped on",
  },
  houseplants: {
    claims:
      "You should water once a week | Misting helps | A bigger pot means a bigger plant | Yellow leaves mean it needs water | Succulents are impossible to kill | Plants clean the air | You need a grow light | Brown tips mean it's dying",
    jobs:
      "The plant in the darkest corner | Repotting without a mess | A cutting in a jam jar | Finding the root rot | A supermarket orchid | Wiping one leaf | A week away from home | The saddest plant in the shop",
    snags:
      "the tips go brown | the leaves droop after watering | little flies move in | the whole plant leans to one side | nothing has grown since spring | the leaves have no splits | the soil goes hard | the plant drops a leaf a day",
  },
  interiors: {
    claims:
      "White makes a room bigger | You need matching furniture | Small rooms need small furniture | Dark paint shrinks a room | You should start with the sofa | Renters can't change anything | Rugs go in the middle | Big lights are bad",
    jobs:
      "One corner, one lamp | Moving the sofa | A rental wall | A shelf that isn't cluttered | Testing paint at different times of day | A rug that's too small | One charity shop find | A hallway nobody looks at",
    snags:
      "the room feels cold | the gallery wall looks messy | the paint looks different at night | the rug floats | everything ends up beige | cushions multiply | the sofa blocks the door | the big light ruins it",
  },
  "old furniture": {
    claims:
      "You need proper upholstery fabric | Foam lasts as long as springs | Old chairs aren't worth the money | Staples are as good as tacks | You should strip everything back to the frame | A wobble means it's finished | Velvet is impossible to clean | You need a workshop | New furniture is better made | You can't paint over varnish",
    jobs:
      "A dining chair with a flat seat | The office chair everyone hates | A piano stool | One chair from a set | The chair the cat got to first | A footstool with no legs | A rocking chair that creaks | A headboard nobody wanted | A chair that's been done before | A drawer that won't open | A nursing chair from a house clearance | A stool from a school | A chair under a coat of gloss | A child's chair | A garden chair, brought indoors | A sofa arm with a past | Old jeans on a seat pad | A wool coat, cut up | A tablecloth that deserves better | A bedspread, still in one piece | Webbing, stretched by hand | Cutting round a leg | One spring, up close | The tools worth owning",
    snags:
      "the seat sags | the pattern doesn't line up | the frame creaks | the fabric puckers at the corners | the staples won't come out | the piping goes wavy | the webbing goes slack | the legs don't match | the pile runs the wrong way | you run out of fabric on the last side",
  },
  "home renovation": {
    claims:
      "You should knock through | Tiling is a job for a pro | You can paint over anything | You should pick the middle quote | A bathroom takes a weekend | Cheap tools are fine | You should live in it first | Kitchens sell houses",
    jobs:
      "One tile, laid properly | Filling a crack | Cutting in with no tape | What's under the carpet | A door that sticks | Reading a builder's quote | Drilling into a wall you don't trust | Stripping one spindle",
    snags:
      "the paint peels | nothing in the house is square | the builder goes quiet | the grout cracks | the budget goes on things nobody sees | dust gets into everything | the shelf isn't level | you run out of the same white",
  },
  "home repairs": {
    claims:
      "You need a plumber for that | Bleach clears a drain | A bit of damp is normal | You should turn the heating off at night | Tape fixes most things | New boilers don't need servicing | You can ignore a drip | A tripping fuse is nothing",
    jobs:
      "A dripping tap | Finding your stopcock | Bleeding one radiator | What to turn off first | A toilet that won't stop running | A door that won't close | A slow drain, no chemicals | The tools worth owning",
    snags:
      "the radiator is cold at the top | the boiler loses pressure | the tap drips at night | the fuse keeps tripping | the drain smells | the toilet runs on | the shower goes cold | the bulb blows again",
  },
  cleaning: {
    claims:
      "Vinegar cleans everything | Bleach is the strongest thing you can use | You need a different spray for each room | Hot water kills germs | Newspaper is best for windows | More product cleans better | You should clean top to bottom | Baking soda fixes any smell",
    jobs:
      "One shelf of the fridge | A burnt pan | The bit behind the tap | Just before the guests arrive | A mattress on a Sunday | One cloth, one bucket | The oven door | A white T-shirt with a history",
    snags:
      "the shower door goes cloudy | towels smell after one use | the floor feels sticky | the grout stays grey | windows streak | the bin smells an hour later | dust comes back by Tuesday | the kettle flakes",
  },
  decluttering: {
    claims:
      "You should throw out what you haven't worn in a year | You need storage boxes | You have to do a whole room | Everything you keep has to spark joy | You should sell everything | Minimalists own nothing | Sentimental things have to go first | Kids' toys are impossible",
    jobs:
      "One drawer, one song | The chair with the clothes on it | A bag for the charity shop | The cupboard under the stairs | Old cables | The kitchen gadget you never use | A shelf of books | Letting go of a present",
    snags:
      "the pile moves from room to room | the bag for charity lives in the hall | the drawer fills up again | you find photos and stop | someone else keeps everything | the loft becomes the answer | the boxes need boxes | you keep it just in case",
  },
  woodworking: {
    claims:
      "You need a workshop | Pine is only for practice | Glue is weaker than screws | You need power tools | Sanding is the boring part | Measuring twice is enough | Expensive chisels stay sharp | Oil is better than varnish",
    jobs:
      "One joint, by hand | A box from an old pallet | Sharpening a chisel | A shelf with no screws showing | Fixing a wobbly stool | Reading the grain | One plank, no waste | The jig I use every week",
    snags:
      "the joint has a gap | the glue squeezes out | the wood splits at the end | the saw drifts | the finish goes blotchy | the board warps overnight | the drawer sticks in winter | the clamps are never long enough",
  },
  "low-waste living": {
    claims:
      "You have to do all of it | Glass is always better than plastic | Recycling fixes it | Low-waste shopping costs more | Compost smells | Paper bags are greener | Used clothes are unhygienic | One person makes no difference",
    jobs:
      "One bin, one week | A shop with your own jars | Mending a sock | Soap instead of a bottle | Leftovers in a jar | A party with no plastic | The bathroom shelf, swapped slowly | What to do with a dead toaster",
    snags:
      "the compost goes slimy | the jars never have lids | the shampoo bar goes mushy | the bags are always at home | the packaging comes anyway | the family isn't on board | the tote bags multiply | the refill shop is miles away",
  },
  homesteading: {
    claims:
      "You need acres | Chickens are easy | Your own eggs are cheaper than the shop's | You can't have a holiday | Raw milk is healthier | You need to do it all | Bees look after themselves | Country life is peaceful",
    jobs:
      "The morning round | One batch of jam | Mending a fence | An egg, from hen to pan | A coop in the rain | What to do with too many courgettes | Winter feed, worked out | The first hour after a storm",
    snags:
      "the hens stop laying | the jam doesn't set | the fox finds a way in | the goat finds the gate | everything ripens at once | the water freezes | the seedlings bolt | mud gets into everything",
  },
  farming: {
    claims:
      "Farmers have the winter off | Organic means no spraying | Cows are bad for the planet | Farming is all machines now | Free range means outside | Farmers are rich | Sheep are stupid | Rain is always good",
    jobs:
      "A night in lambing season | One field, one year | A tractor that won't start | What a pint of milk costs to make | Reading the sky | Moving cattle down a road | A gate, explained | Feeding time",
    snags:
      "the rain comes at harvest | the price drops | the tractor breaks on a Sunday | one ewe always gets out | the forecast changes | walkers leave the gate open | the bill comes before the money | the ground is too wet to drive on",
  },
  makeup: {
    claims:
      "Foundation should match your hand | Expensive mascara lasts longer | You need primer | Older skin can't wear shimmer | Red lipstick doesn't suit everyone | You should follow the trend | Powder sets everything | More brushes help",
    jobs:
      "A face for the school run | One lipstick, every way it works | Makeup on a bus | A face for a video call | Matching foundation in daylight | Eyeliner with a shaky hand | A supermarket mascara | Taking it off without rubbing",
    snags:
      "the foundation goes orange | the mascara ends up under your eyes | the concealer creases | the liner doesn't match | the lipstick is on your teeth | the blush goes patchy | your eyelids eat the shadow | your makeup looks different in photos",
  },
  hair: {
    claims:
      "You should wash your hair every day | Trims make it grow faster | Heat protection is optional | Grey hair is coarser | You need to brush it every night | Silicones are bad | Cold water makes it shine | Air drying is always better",
    jobs:
      "A blow dry with one brush | Hair that's due a wash | A fringe that won't behave | What to say to your hairdresser | One curl, from wet to dry | Taking a hair tie out without the dent | Dry shampoo, in a hurry | A holiday wash bag",
    snags:
      "the roots go flat | the ends split | curls drop by lunch | the colour goes brassy | the fringe separates | your hair frizzes in the rain | the parting won't move | the bun slides out",
  },
  nails: {
    claims:
      "Gel ruins your nails | Nails need to breathe | One coat is enough | Cutting your cuticles is fine | Press-ons fall off in a day | You need a lamp | White spots mean you need calcium | You should file back and forth",
    jobs:
      "One hand, one colour | A manicure with your wrong hand | Taking gel off gently | Fixing a chip | Shaping a square nail | A design with a cocktail stick | Press-ons for a wedding | Pushing cuticles back",
    snags:
      "polish chips by Tuesday | gel lifts at the edge | the colour goes streaky | bubbles show up | one nail always breaks | the corner catches on everything | the topcoat smudges | the cuticles go ragged",
  },
  "personal style": {
    claims:
      "Black is slimming | Stripes make you wider | You need a capsule wardrobe | You should dress for your shape | You can't wear navy with black | Trends are for the young | Jeans aren't smart | Expensive clothes last longer",
    jobs:
      "One shirt, all week | The thing you never wear | A charity shop on a small budget | Getting dressed in the dark | A coat for nearly all year | Packing for a weekend | Trousers that nearly fit | An outfit from the back of the wardrobe",
    snags:
      "the jumper bobbles | nothing goes with the skirt | the waistband gapes | the white shirt goes grey | the shoes rub | a full wardrobe has nothing to wear in it | the hem drops | the online order looks nothing like it",
  },
  "men's grooming": {
    claims:
      "Shaving makes it grow thicker | Beards are low maintenance | Soap is fine for your face | You should shave against the grain | Expensive razors shave closer | A fade needs doing weekly | Moisturiser isn't for men | You can't fix a patchy beard",
    jobs:
      "The neckline | A shave with one blade | What to ask your barber for | Beard oil from the kitchen | A trim between cuts | Shaving in the shower | A cowlick, tamed | The quick version before work",
    snags:
      "razor burn comes back | the beard itches | the neckline goes too high | the clippers leave lines | the moustache gets in your coffee | one side grows faster | flakes land on your shirt | the haircut only looks good once",
  },
  perfume: {
    claims:
      "Expensive perfume lasts longer | You should rub your wrists | A perfume smells the same on everyone | Cologne is for men | You need a signature scent | Strong means better | Dupes smell the same | You should keep it in the bathroom",
    jobs:
      "One spray, checked again at bedtime | A cheap one next to a dear one | One bottle in the rain | Blind smelling with a friend | Describing a smell with no fancy words | The bottle at the back of the shelf | A sample over one day | What to wear on a train",
    snags:
      "the scent fades by lunch | a friend's perfume smells different on you | the sample smelled better | one spray gives people a headache | the bottle turns sour in the heat | you stop smelling it yourself | the bottle leaks in your bag | the description says nothing",
  },
  tattoos: {
    claims:
      "Colour hurts more | You should haggle | Fine line fades in a year | Hands are a bad idea | Numbing cream ruins it | A tattoo has to mean something | Old tattoos can't be fixed | You can go swimming the next day",
    jobs:
      "The first line of the day | A stencil on a moving arm | What to eat before | Turning an idea into a drawing | Cleaning down the station | A cover-up, planned | Aftercare in a minute | Choosing where it goes",
    snags:
      "the lines blow out | the tattoo itches for days | the colour heals patchy | the reference photo is blurry | people flinch at the ribs | the scab comes off early | the design is too small to last | the sun fades it",
  },
  "knitting and crochet": {
    claims:
      "You need expensive yarn | Crochet is easier than knitting | You have to follow the pattern | Knitting is for grandmas | You should start with a scarf | Acrylic is rubbish | You need to swatch every time | Mistakes mean starting again",
    jobs:
      "One granny square | Reading a pattern out loud | Fixing a dropped stitch | A hat in a weekend | Weaving in the ends | The ball at the bottom of the bag | One stitch, slowed down | A blanket that lies flat",
    snags:
      "the edges curl | the stitches go tight | you lose count | the sleeves don't match | the yarn runs out | the colours clash | the hole appears a few rows later | the ends come loose",
  },
  sewing: {
    claims:
      "You need an expensive machine | You should always pre-wash | Zips are hard | Patterns fit straight out of the packet | Hand sewing is weaker | Pins are enough | Cheap thread is fine | You have to press every seam",
    jobs:
      "A hem by hand | A zip without the tears | One sleeve | Threading a needle first time | Taking in a waist | A bag from an old shirt | A button that stays on | What the dial does",
    snags:
      "the thread bunches underneath | the needle snaps | the hem goes wavy | the pattern comes out too big | the fabric slides | the zip puckers | the machine jams at midnight | the sleeve goes in backwards",
  },
  "painting and drawing": {
    claims:
      "You have to be born with it | You need expensive paint | Tracing is cheating | You should paint every day | Black out of the tube is wrong | You need a style | Good artists don't use an eraser | Watercolour is for beginners",
    jobs:
      "One mug, drawn again and again | A face from the wrong side | Mixing one green | The first mark on a white page | Drawing with your other hand | A sketchbook page nobody sees | Water, painted | A quick sketch on a bench",
    snags:
      "the paper buckles | colours turn to mud | the eyes don't match | you stop before it's finished | hands look like mittens | the middle gets overworked | the drawing leans | the white page wins",
  },
  pottery: {
    claims:
      "You need a wheel | Clay is messy | You can fire it in your oven | Glaze is just paint | Wonky means bad | You need strong hands | Handmade mugs always leak | You should centre with force",
    jobs:
      "Centring, start to finish | A mug handle | A bowl with no wheel | Trimming the foot | Opening the kiln | One glaze on different clays | Fixing a crack | Wedging a bag of clay",
    snags:
      "the wall collapses | the handle cracks | the glaze runs onto the shelf | the base is too thick | the lid doesn't fit | the pot sticks to the bat | air bubbles go bang | the colour comes out brown",
  },
  "candles and soap": {
    claims:
      "Soy is cleaner than paraffin | More fragrance smells stronger | You need a thermometer | Homemade soap is harsh | You can use crayons for colour | Any jar will do | Candles cure overnight | Lye is too dangerous",
    jobs:
      "One wick, tested | Pouring a small batch | A label that stays on | Soap from the kitchen cupboard | Rescuing an old jar | Cutting a loaf of soap | Smelling it cold and lit | Working out what one candle costs",
    snags:
      "the candle tunnels | the top goes lumpy | the wick drowns | the scent disappears | the soap sweats | the colour fades | the jar goes black | the batch seizes",
  },
  jewellery: {
    claims:
      "Gold is always better than silver | You can't mix metals | Handmade is fragile | Real pearls feel smooth | Real silver never tarnishes | You need expensive tools | Rings should be tight | Bigger stones cost more",
    jobs:
      "One ring from a strip of silver | Cleaning a tarnished chain | Setting a stone | Fixing a broken clasp | Sizing without a ring stick | A bench at the end of the day | Turning a coin into something | Earrings from offcuts",
    snags:
      "the solder won't flow | the chain tangles | the ring turns your finger green | the stone rattles | the clasp fails | the polish shows scratches | the metal cracks | the other earring comes out bigger",
  },
  lettering: {
    claims:
      "You need nice handwriting | You need expensive pens | Calligraphy is just slow writing | Left-handers can't do it | You should copy fonts | Guidelines are for beginners | Fountain pens leak | You have to practise every day",
    jobs:
      "One letter, over and over | A birthday card at the last minute | Filling a pen without a mess | An envelope worth keeping | The word I always get wrong | A cheap pen, pushed | A page of thin lines | Fixing a wobble",
    snags:
      "the ink feathers | the spacing goes at the end | the nib scratches | your hand cramps | the lines shake | the paper bleeds through | the last word doesn't fit | the ink smudges under your hand",
  },
};
