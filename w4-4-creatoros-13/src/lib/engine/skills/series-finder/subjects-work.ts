import type { SubjectList } from "./subjects";

/** Work, money and screens. */
export const WORK_SUBJECTS: Readonly<Record<string, SubjectList>> = {
  "AI tools": {
    claims:
      "The app that writes your invoices | A chatbot that answers your customers | The logo maker that only needs a sentence | The tool that turns a photo into an advert | The app that reads contracts for you | A headshot made from your selfies | The assistant that plans your week | The voice that reads your script | The app that sorts your inbox | The tool that writes your job adverts | An AI that answers the phone | The app that turns a sketch into a poster | The app that names your business | The tool that tidies your spreadsheet | An AI that reads the terms and conditions | The app that turns a voice note into a newsletter | The tool that answers your reviews | The app that picks your prices",
    jobs:
      "A quote for a new client | A month of receipts | A menu in another language | A job advert for a Saturday assistant | A product description from one bad photo | A voice note turned into a to-do list | A complaint that needs a calm reply | A returns policy in plain English | A week of customer emails | A price list that needs tidying | A thank-you note that doesn't sound like a robot | A contract with the boring bits explained | A shift rota for the whole team | Your worst review, answered politely | A spreadsheet nobody understands | A birthday post for a regular",
    snags:
      "a chatbot makes up a source | every answer sounds like a brochure | the app forgets what you told it yesterday | the logo maker spells your name wrong | a chatbot agrees with everything you say | the numbers don't add up | the summary skips the part about money | the free version runs out | a chatbot invents a phone number | the same sentence keeps turning up | the caption sounds nothing like you | the picture has too many fingers",
  },
  "small business": {
    claims:
      "You need a website before your first sale | The customer is always right | You have to be on every platform | Discounts bring people back | You need a business plan to start | Weekends are your best days | You should never turn work down | A bigger order is a better order | You need to be open every day | Your friends will buy from you | You should copy the shop next door | Loyalty cards work",
    jobs:
      "Pricing one product from scratch | A quiet Monday in the shop | Packing an order start to finish | Saying no to a big customer | The first email of the day | Counting the till on a slow day | Chasing one late invoice | Everything on the workbench right now | One shelf, rearranged | A day of only card payments | The first customer through the door | A sign people will read | Opening up, lights first | A box of returns | Trying your own checkout | One product you'd stop selling",
    snags:
      "customers go quiet after the quote | the till never matches | a regular stops coming | orders arrive late | nobody opens the newsletter | the card fee eats the profit | suppliers put prices up | reviews mention parking | the quiet day gets quieter | someone calls in sick on a Saturday | the window display stops nobody | the parcel goes missing",
  },
  marketing: {
    claims:
      "You have to post every day | Long emails don't get read | Nobody clicks blue links | You need a brand before a product | Short copy always wins | Subject lines need emoji | A discount fixes a bad offer | Everyone reads the first line",
    jobs:
      "Rewriting one bad headline | A landing page with half the words gone | One email, a few subject lines | A bus stop advert, taken apart | A price page nobody understands | An about page from a real shop | A welcome email from scratch | One product, described to a child",
    snags:
      "the button gets ignored | people open and never click | the advert sounds like everyone else's | the offer needs explaining | readers leave at the price | the testimonial says nothing | the first line talks about you | the form asks too much",
  },
  "content creation": {
    claims:
      "You need to post every day | Hashtags are dead | You need a proper camera | Short videos always win | You have to follow the trend | The first hour decides everything | You need a niche on day one | Captions don't matter | Nobody watches past a minute | You need to show your face | Trending audio is the trick | You should post at the perfect time",
    jobs:
      "A week of ideas from one conversation | Filming in a messy kitchen | One idea, a handful of first lines | Editing a video on your phone | An old post, done again | Filming with no idea what to say | A caption written out loud | One day of filming, start to finish | One question from a stranger, answered | A video with no talking | The worst video on your page | Filming the same thing twice | A caption in under a minute | Your phone, cleaned out | A first line, said every way you can | What's in shot behind you",
    snags:
      "people leave before the point | your voice goes flat on camera | the good take has a dog in it | nobody saves the post | ideas run out on a Sunday | the caption repeats the video | the ending drags on | old videos make you wince | comments dry up | the trend is over by the time you film it | your best idea turns up in the shower | the lighting changes halfway",
  },
  freelancing: {
    claims:
      "You should charge by the hour | You need a portfolio to start | Cheap clients turn into good ones | You should always do a free sample | A contract scares people off | You need to look bigger than you are | Raising your rates loses clients | Busy means you're doing well",
    jobs:
      "Writing one proposal from start to finish | A client brief, read line by line | Saying a price out loud | The email that asks for a deposit | A Monday with no work booked | Turning a no into a next time | One invoice, checked twice | Setting up a new client folder",
    snags:
      "clients vanish after the quote | the small job keeps growing | invoices get paid late | everyone at the client has feedback | the deposit never arrives | a good client goes cold | every project overruns | the scope was never written down",
  },
  "online shops": {
    claims:
      "Free postage sells more | You need hundreds of products | Lower prices bring more orders | A white background always works | You need to list every day | Bigger photos sell better | Nobody reads the description | Reviews come on their own",
    jobs:
      "One listing, rewritten | A product photo by the window | Packing an order for the post | Pricing something handmade | Answering a grumpy buyer | A title people would search for | The parcel that has to survive | Restocking on a small budget",
    snags:
      "people fill the basket and leave | the colour looks wrong online | nobody finds the listing | parcels arrive crushed | a bestseller stops selling | returns eat the profit | buyers ask the same question | the shop goes quiet in January",
  },
  careers: {
    claims:
      "Your CV has to fit one page | You should apply for everything | You need to know every requirement | The first offer is the best offer | A gap on your CV looks bad | You should never talk money first | Cover letters get read | Loyalty gets rewarded",
    jobs:
      "One CV line, made better | The question everybody dreads | Asking for more money, word for word | A job advert, decoded | The first minute of an interview | An email after you didn't get it | Your job title in plain English | Resigning without the drama",
    snags:
      "applications go nowhere | the interviewer goes quiet | the salary isn't on the advert | your answer runs on too long | the interviewer asks about the gap | the recruiter disappears | you freeze on the easy question | the job isn't what they described",
  },
  leadership: {
    claims:
      "Good managers have the answers | You should praise in public and criticise in private | Busy teams are good teams | You need to be liked | Meetings keep people aligned | Remote teams get less done | The best worker makes the best manager | You should treat everyone the same",
    jobs:
      "The start of a one to one | Giving feedback you've been avoiding | A meeting that could be an email | Saying you got it wrong | A new starter's first morning | Handing over a job you like doing | Asking a quiet person what they think | The awkward chat, word for word",
    snags:
      "nobody speaks in meetings | feedback lands badly | your best person looks bored | the same mistake comes back | people wait for you to decide | the plan changes every week | somebody stops talking in meetings | you end up doing it yourself",
  },
  sales: {
    claims:
      "You have to be an extrovert | More calls mean more sales | You should never talk price first | A no is a no forever | You need a script | People buy the features | Friday is a dead day | Discounts close deals",
    jobs:
      "The first line of a cold call | One email, cut in half | An objection answered out loud | The follow-up nobody wants to send | Asking for the order | A demo with no slides | Leaving a voicemail people return | A quiet afternoon on the phones",
    snags:
      "the buyer says send me an email | the deal goes quiet at the end | the first question is about a discount | the wrong person is in the room | your opener sounds like a script | buyers ghost after the demo | the price gets a long silence | your pipeline is full of maybes",
  },
  productivity: {
    claims:
      "You should wake up before everyone else | You need the right app | A clean desk helps you think | You should do the hardest thing first | Multitasking saves time | You need a morning routine | You can build a habit in a month | A full calendar is a good calendar",
    jobs:
      "Tomorrow's list, written tonight | One hour with the phone in a drawer | An inbox from the top | Planning a week on paper | The job you've put off since spring | A Sunday reset | A day with no meetings | Deleting half a to-do list",
    snags:
      "the list only gets longer | the planner is empty by February | mornings vanish | you tidy the desk and never start | small jobs eat the day | the timer gets ignored | you say yes too fast | Friday's jobs turn up on Monday",
  },
  "public speaking": {
    claims:
      "You should picture them in their underwear | You need to memorise every word | Good speakers don't get nervous | You should open with a joke | More slides make it clearer | You need a big voice | You should practise in the mirror | Pauses make you look lost",
    jobs:
      "The first line of a speech | One slide with half the words gone | A short wedding toast | Introducing yourself without the job title | Reading out loud with a pencil in your hand | Ending on the right word | Answering a question you can't answer | A story told in a minute",
    snags:
      "your hands don't know where to go | you speed up in the middle | your mouth goes dry | people look at their phones | you lose your place | the joke falls flat | your voice shakes on the first line | you say um before every point",
  },
  "side income": {
    claims:
      "You need money to start | Passive income is passive | You can earn it in an hour a day | You should quit your job first | Everyone's selling the same thing | Your side job has to be your passion | You need a big following | Weekends are enough",
    jobs:
      "Selling what's in one drawer | A Saturday at a car boot sale | Pricing your first job | One evening after work, start to finish | A listing for something you'd bin | The first message to a buyer | Working out what an hour paid | A cupboard turned into cash",
    snags:
      "the first sale never comes | fees take a slice of everything | buyers haggle over pennies | the side job eats the weekend | the tax bill is a surprise | the course costs more than it earns | friends expect it for free | you run out of things to sell",
  },
  property: {
    claims:
      "You need a big deposit | Spring is the best time to sell | A new build has no problems | You should paint everything white | The asking price is the price | A survey is a waste of money | South facing always sells | You should offer low | Agents always inflate the price | You should buy the worst house on the street | An empty house is easier to sell | You can't sell with a dog",
    jobs:
      "A viewing when you're in a hurry | What's behind the wardrobe | A listing photo, decoded | Reading a survey out loud | A street during the school run | The cupboard under the sink | Making a small room look its size | The questions to ask at the door | The meter cupboard | Turning every tap on | A garden, seen from upstairs | What the neighbours can tell you | A floor plan with a red pen | The loft hatch | One room, seen by different buyers | Parking on a Tuesday night",
    snags:
      "a house sits for months | the photos hide the bathroom | buyers go quiet after a viewing | the chain breaks | the loft smells musty | the water pressure drops | the price gets cut twice | half the garden belongs to next door | the boiler is older than the agent | damp comes back after the paint | the offer falls through | nobody books another viewing",
  },
  "personal finance": {
    claims:
      "Renting is throwing money away | You should pay off debt before saving | Budgets don't work | You need to give up coffee | Credit cards are always bad | A pay rise fixes it | You have to earn more to save | Checking your score hurts it | You should buy a house as soon as you can | Kids can't learn about money | Rounding up makes no difference | You can't save on a low income",
    jobs:
      "A bank statement with a highlighter | The food shop, receipt by receipt | Cancelling something you forgot you pay for | Payday, the minute it lands | A week of cash only | Ringing up to ask for less | Naming a savings pot | The bill you've been avoiding | A receipt from the corner shop | One subscription, read to the end | Christmas, in September | Splitting a bill fairly | A payslip, line by line | A week on pocket money | The cheapest dinner out | What a car costs in a month",
    snags:
      "the money runs out before payday | the savings pot keeps getting raided | small payments pile up | the budget breaks in December | direct debits land on the wrong day | the emergency was a birthday | the minimum payment never ends | the joint account runs dry | the birthday money vanishes | the bank charges you for being short | you check the balance with one eye shut | the sale was never a saving",
  },
  investing: {
    claims:
      "You need a lot of money to start | You should wait for a dip | You have to pick stocks | Property is safer | You should check it every day | Investing is the same as gambling | You're too late | Experts beat the market",
    jobs:
      "Reading a fund's fees out loud | One jargon word, explained | Your first few pounds, step by step | The same chart, up close and far away | What's inside one fund | The form everyone gets stuck on | A bad day, without the headlines | Setting it up and closing the app",
    snags:
      "the fees are hidden in the small print | you sell at the worst moment | the app sends an alert every hour | friends brag about one good pick | the jargon puts you off | you wait for the right day | everything drops in the same week | the graph looks scary up close",
  },
  "tax and bookkeeping": {
    claims:
      "You can claim your lunch | You only need receipts for big things | An accountant is for big companies | Cash doesn't count | You can leave it until January | You can claim your whole phone bill | Side money is tax free | A bank statement is enough",
    jobs:
      "A shoebox of receipts | One form, box by box | A Friday afternoon tidy up | A spreadsheet a child could use | Finding a missing receipt | What you put aside from every payment | A letter from the tax office, translated | Setting up a separate account",
    snags:
      "the numbers don't match the bank | receipts fade in your wallet | the deadline sneaks up | you mix up your accounts | the bill is bigger than you thought | the login stops working | mileage never gets written down | the invoice has no date",
  },
  "law in plain English": {
    claims:
      "A verbal agreement means nothing | You have to sign on the day | Finders keepers is the law | A landlord can keep your whole deposit | You can't sue without a lawyer | Small print always counts | A text isn't evidence | You need a reason to cancel",
    jobs:
      "One clause, read slowly | A letter that sounds scarier than it is | Filling in a small claims form | What to write down on the day | A contract with a pen in your hand | The email that starts a paper trail | A parking ticket, line by line | The question to ask before you sign",
    snags:
      "the deposit comes back short | the contract says one thing and they say another | the builder stops answering | the refund gets refused | the notice period is wrong | the other side goes silent | a signature is missing | the terms change after you've signed",
  },
  "frugal living": {
    claims:
      "Buying in bulk is always cheaper | You get what you pay for | The big shop saves money | Cheap food is bad food | Used means worn out | Coupons aren't worth it | Brands taste better | You can't enjoy a no spend month",
    jobs:
      "A week of dinners from the freezer | The reduced shelf in the evening | One coat from a charity shop | A birthday for under a tenner | Everything in the back of the cupboard | Own brand against the real thing | Mending something you'd bin | A weekend that costs nothing",
    snags:
      "the bargain goes off by Wednesday | the shop costs more every week | you buy it because it's reduced | the freezer is full of mystery tubs | the electric bill jumps | the cheap version breaks | the list stays at home | small treats add up",
  },
  coding: {
    claims:
      "You need to be good at maths | You should learn lots of languages | Real developers don't look things up | You need a degree | Comments are a sign of bad code | You have to code every day | Tests slow you down | The newest framework is the best one",
    jobs:
      "One error message, read slowly | Fixing a bug on camera | A function with half the lines gone | A form from an empty page | Explaining a loop with cutlery | The first hour in somebody else's code | Naming one variable properly | Deleting code that nobody uses",
    snags:
      "the code only works on your machine | the tutorial skips a step | the bug vanishes when someone watches | the page loads twice | the error points at the wrong line | a small change breaks something else | the date is a day out | nobody can read last year's code",
  },
  "tech reviews": {
    claims:
      "You need the newest phone | More megapixels mean better photos | You should charge it overnight | Closing apps saves battery | Expensive cables work better | You need the pro version | Noise cancelling blocks everything | A case ruins the design",
    jobs:
      "One battery, one full day | The camera nobody uses at night | A cheap one next to the real one | Setting up a phone for your mum | A laptop on a train table | The buttons nobody presses | What's left in the box | A year old and still in my bag",
    snags:
      "the battery dies by teatime | storage fills up overnight | the update slows it down | the headphones fall out on a run | the screen cracks on day one | the charger is sold separately | the photos look yellow | the app wants your birthday",
  },
  "online safety": {
    claims:
      "You need to change your password every month | Macs don't get viruses | A padlock means the site is safe | Nobody would bother hacking you | You can spot a scam by the spelling | Incognito hides you | Public wifi is always dangerous | A strong password is enough",
    jobs:
      "One scam text, word by word | A password a person can remember | Checking what an app knows about you | Setting up your parents' phone | The email that looked right | Your privacy settings, start to finish | A fake shop, spotted | What to do in the first hour",
    snags:
      "the code arrives when you didn't ask for it | the link looks nearly right | the caller knows your name | an old account gets hacked | the password gets reused | your mum clicks yes to everything | the parcel text comes on the wrong day | the app asks for your contacts",
  },
  spreadsheets: {
    claims:
      "You need to learn formulas first | Pivot tables are for experts | More tabs make it tidier | Colour coding helps | You should do it by hand to be sure | Merged cells look neater | A template will fix it | You need the paid version",
    jobs:
      "One messy list, cleaned | A budget from an empty sheet | The formula worth learning first | A long list of names, sorted | A chart your boss can read | One shortcut, used all day | A sheet someone else built | Splitting a full name into columns",
    snags:
      "the total is off by one | dates turn into numbers | the formula shows an error | somebody sorts one column | the file has final in its name twice | the sheet takes a minute to open | a space hides at the end | the chart has too many colours",
  },
  "graphic design": {
    claims:
      "White space is wasted space | You need expensive software | A logo should say what you do | More fonts look creative | Black text is boring | Good design needs a big idea | Clients know what they want | Trends make you look current",
    jobs:
      "One poster with half the text gone | A logo on the back of a receipt | A menu people can read in the dark | A pair of fonts that get along | A bad flyer, fixed | Picking one colour | A business card for a dog walker | Lining things up properly",
    snags:
      "the client asks for it to pop | the logo disappears when it's small | the print comes out dull | the text sits too close to the edge | everything shouts at once | the font says birthday party | feedback comes by screenshot | the colours fight",
  },
  gaming: {
    claims:
      "You need the expensive controller | Practice alone makes you better | Older games are easier | You need a fast screen | You have to play the meta | Tutorials ruin the fun | Hard mode is the real game | Console players can't aim",
    jobs:
      "One boss, no upgrades | The level everybody quits on | A game from a charity shop | The first hour, no guide | One setting to change today | A run with the worst weapon | Teaching a friend from scratch | The side quest nobody finishes",
    snags:
      "you panic in the last minute | the lag hits at the worst time | your aim goes after midnight | the team stops talking | the save file disappears | the boss reads your mind | the controller drifts | you miss the door on the left",
  },
  "music production": {
    claims:
      "You need a proper studio | Expensive plugins sound better | Louder is better | You should mix on headphones | You need to play an instrument | The first idea is the best | Presets are cheating | You have to finish every track",
    jobs:
      "A beat from kitchen noises | One loop, taken apart | Drums with hardly any sounds | A track finished in an hour | Cutting half the layers | A vocal recorded in a wardrobe | One plugin, one evening | The same song at half speed",
    snags:
      "the bass disappears on a phone | the vocal sits on top | the loop never becomes a song | everything fights in the middle | the mix sounds flat the next day | the drop doesn't drop | your hard drive is full of beginnings | the kick turns to mud",
  },
  podcasting: {
    claims:
      "You need an expensive mic | Episodes should be an hour long | You need famous guests | You have to release weekly | Nobody listens to the intro | You need a co-host | Editing takes forever | Video is the only way now",
    jobs:
      "The opening, cut down | A guest who gives short answers | Recording under a duvet | One question that always works | Cutting an hour down to the good part | A trailer made in an evening | Asking the follow-up | The pause everyone wants to edit out",
    snags:
      "the room echoes | the guest talks over you | the fridge is on every episode | listeners leave after the intro | both of you laugh off mic | the levels don't match | the good bit happens after you stop | the outro goes on",
  },
};
