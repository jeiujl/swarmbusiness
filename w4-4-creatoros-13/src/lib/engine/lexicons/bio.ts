/**
 * Word lists for reading a bio in any field: what people do, what about, who
 * for, and the phrases that say nothing. Lower case, straight apostrophes.
 */

function list(text: string): readonly string[] {
  return text
    .split(",")
    .map((item) => item.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

/**
 * Topics, grouped into lanes. "Bread, buns, coffee" is one shop; "gym, crypto,
 * astrology" is three accounts in one.
 */
export const TOPICS: Readonly<Record<string, readonly string[]>> = {
  ai: list(`ai, artificial intelligence, ai tools, ai tool, chatgpt, chatbots, ai prompts, prompts, automation,
    automations, machine learning`),
  tech: list(`software, coding, programming, web design, web development, websites, website, apps, data, data science,
    cybersecurity, tech, gadgets, no-code, robotics, spreadsheets, excel, notion, ux, saas, python, javascript`),
  business: list(`business, small business, startups, startup, ecommerce, sales, leadership, productivity, side hustle,
    side hustles, consulting, hr, hiring, freelancing, operations`),
  marketing: list(`marketing, social media, branding, brand strategy, seo, copywriting, email marketing, newsletters,
    advertising, ads, pr, captions, content strategy, funnels`),
  money: list(`money, budgeting, budget, budgets, investing, personal finance, finance, finances, debt, savings, tax,
    taxes, pensions, mortgages, mortgage, accounting, bookkeeping, crypto, insurance, stocks`),
  food: list(`food, cooking, recipes, recipe, dinner, dinners, lunch, lunches, breakfast, brunch, meal prep, meals, vegan,
    vegetarian, plant-based, gluten-free, dairy-free, air fryer, slow cooker, curry, curries, pasta, bbq, barbecue,
    sushi, pizza, burgers, tacos, street food, supper club, catering, spices, fermentation, ferments, pickles, cheese,
    chocolate, leftovers, family meals, soup, noodles, ramen, gnocchi, sauce, sauces, home cooking, one-pan`),
  baking: list(`baking, bread, sourdough, cakes, cake, cupcakes, pastry, pastries, buns, croissants, cookies, biscuits,
    brownies, bagels, doughnuts, donuts, focaccia, pies, loaves`),
  drinks: list(`coffee, tea, matcha, espresso, wine, wines, beer, beers, cocktails, gin, whisky, whiskey, cider, kombucha,
    ale, ales`),
  fitness: list(`fitness, gym, strength training, strength, weightlifting, lifting, weights, bodybuilding, crossfit, hiit,
    workouts, workout, personal training, kettlebells, kettlebell, calisthenics, fat loss, weight loss, muscle, mobility,
    posture, gains`),
  running: list(`running, marathon, marathons, half marathon, ultras, ultramarathon, trail running, 5k, 5ks, 10k, 10ks,
    couch to 5k, parkrun, triathlon, triathlons`),
  outdoors: list(`hiking, hikes, climbing, bouldering, cycling, bikes, bike, bikepacking, camping, surfing, kayaking,
    sailing, skiing, snowboarding, wild swimming, swimming, mountains, trails, fishing, vanlife, van life, backpacking,
    foraging, birdwatching, walks`),
  yoga: list(`yoga, pilates, breathwork, meditation, stretching, barre`),
  health: list(`health, gut health, hormones, menopause, perimenopause, pcos, endometriosis, adhd, autism, diabetes,
    migraine, migraines, back pain, injuries, rehab, physio, physiotherapy, fertility, nutrition, diet, pain, eczema,
    allergies, care homes`),
  sleep: list(`sleep, insomnia, naps`),
  dental: list(`dentistry, teeth, braces, orthodontics, implants, veneers, gums, smiles, smile`),
  mind: list(`mental health, anxiety, therapy, counselling, counseling, psychology, trauma, burnout, stress, grief,
    self-esteem, confidence, mindfulness, neurodiversity, cbt, emdr, overthinking`),
  beauty: list(`skincare, skin, acne, makeup, beauty, nails, gel nails, gel, biab, acrylics, manicures, lashes, brows, facials, hair, curls, curly hair, balayage,
    haircuts, haircut, fades, skin fades, beard trims, beards, perfume, fragrance, tattoos, tattoo`),
  fashion: list(`fashion, style, styling, outfits, outfit, capsule wardrobe, thrifting, vintage, vintage clothing,
    second-hand, sneakers, menswear, womenswear, modest fashion, jewellery, jewelry, dresses, handbags`),
  home: list(`interiors, interior design, home decor, decor, diy, renovation, renovations, kitchens, bathrooms,
    decluttering, organising, organizing, cleaning, ovens, windows, upcycling, furniture, upholstery, carpentry, joinery, woodwork,
    woodworking, plumbing, electrics, roofing, plastering, tiling, extensions, loft conversions, heating, boilers,
    repairs`),
  garden: list(`gardening, garden, gardens, plants, houseplants, vegetables, veg, allotment, tomatoes, potatoes, flowers,
    floristry, bouquets, seeds, herbs, basil, permaculture, compost, roses, dahlias, landscaping, lawns, beekeeping, bees,
    growing, balcony`),
  family: list(`parenting, motherhood, fatherhood, babies, toddlers, newborns, baby sleep, weaning, homeschooling,
    pregnancy, birth, postpartum, breastfeeding, adoption, fostering, family life`),
  pets: list(`dogs, dog, dog training, puppies, puppy, cats, cat, horses, horse riding, dog grooming, pets, rescue dogs,
    ponies`),
  art: list(`art, illustration, illustrations, painting, paintings, drawing, drawings, watercolour, watercolor, portraits,
    prints, printmaking, linocut, linocuts, murals, lettering, calligraphy, sculpture, digital art, comics, animation,
    graphic design, design, logos, posters, stickers, sketchbook`),
  ceramics: list(`ceramics, pottery, stoneware, porcelain, mugs, mug, bowls, vases, clay, glaze, glazes, kiln, tableware,
    pots, pot`),
  craft: list(`knitting, crochet, sewing, embroidery, quilting, quilts, weaving, macrame, candles, soap, leatherwork,
    leather, yarn, dressmaking, woodturning, handmade`),
  photo: list(`photography, photos, photo, videography, video, videos, filmmaking, film photography, video editing,
    podcast, podcasting`),
  music: list(`music, songs, song, album, ep, gigs, gig, guitar, piano, drums, singing, songwriting, indie, folk, jazz,
    techno, drum n bass, drum and bass, dnb, house music, garage, grime, hip hop, rap, punk, choir, vinyl, beats, opera, new single, debut single, setlist, live music`),
  books: list(`books, book, reading, poetry, poems, fiction, novels, novel, fantasy, memoir, journaling, publishing,
    children's books, zines, short stories, writing, thrillers, crime fiction, romance novels, sci-fi, horror, non-fiction`),
  learning: list(`teaching, education, maths, math, english, spanish, french, german, italian, japanese, languages,
    welsh, irish, gaelic, portuguese, arabic, mandarin, korean, polish, latin, sign language, bsl, grammar, science, biology, chemistry, physics, history, exams, revision, gcse, gcses, a-level, a-levels, ielts,
    phonics, tutoring, study tips, astronomy, philosophy, economics, politics`),
  travel: list(`travel, travelling, traveling, solo travel, budget travel, road trips, flights, hotels, city breaks,
    itineraries, digital nomad`),
  property: list(`property, real estate, houses, homes, home, lettings, renting, house hunting, home staging, staging,
    listings, house, flats, apartments, buy-to-let`),
  law: list(`law, legal, contracts, immigration, visas, family law, divorce, employment law, wills, trademarks, probate`),
  events: list(`weddings, wedding, wedding planning, events, event planning, parties, elopements`),
  motors: list(`cars, car, classic cars, motorbikes, motorcycles, car detailing, evs, electric cars, vans, engines, mots`),
  games: list(`gaming, games, board games, dnd, warhammer, minecraft, esports, chess, puzzles`),
  sport: list(`football, soccer, rugby, cricket, tennis, golf, basketball, netball, boxing, mma, bjj, jiu jitsu, martial
    arts, dance, ballet, gymnastics, darts, hockey, volleyball, judo, karate`),
  planet: list(`sustainability, zero waste, climate, recycling, nature, wildlife, conservation, solar, birds`),
  spirit: list(`astrology, tarot, crystals, reiki, spirituality, manifestation, faith, bible, horoscopes`),
  careers: list(`careers, career, cvs, cv, resumes, interviews, job search, public speaking, linkedin, job interviews`),
  love: list(`dating, relationships, marriage`),
  comedy: list(`comedy, sketches, stand-up, memes, satire, improv, jokes`),
};

/** So wide that they could sit in any bio. They get part of the topic points. */
export const BROAD_TOPICS = list(`lifestyle, wellness, wellbeing, content, motivation, inspiration, self-improvement,
  personal development, self-development, mindset, growth, success, entertainment, vlogs, life, self-care, positivity,
  fun, creativity, happiness, trends, self-love, inspo`);

/** Jobs and businesses, filed under the lane they belong to. */
export const ROLES: Readonly<Record<string, readonly string[]>> = {
  dental: list(`dentist, orthodontist, dental hygienist, dental nurse, dental practice, dental surgeon`),
  health: list(`doctor, gp, nurse, physio, physiotherapist, osteopath, chiropractor, dietitian, dietician,
    nutritionist, pharmacist, paramedic, surgeon, optician, optometrist, podiatrist, massage therapist, sports therapist,
    dermatologist, cardiologist, speech therapist, occupational therapist, acupuncturist, clinic, pharmacy`),
  family: list(`midwife, doula, childminder, nanny, sleep consultant, parenting coach, health visitor`),
  mind: list(`therapist, counsellor, counselor, psychologist, psychotherapist, hypnotherapist, psychiatrist, life coach,
    mindset coach, confidence coach`),
  fitness: list(`personal trainer, pt, strength coach, fitness coach, fitness instructor, gym owner, s&c coach`),
  running: list(`running coach, runner, marathoner, triathlete, triathlon coach, run club, running club`),
  yoga: list(`yoga teacher, yoga instructor, pilates teacher, pilates instructor, yoga studio, breathwork coach`),
  food: list(`chef, cook, private chef, home cook, caterer, butcher, fishmonger, cheesemonger, food writer, food blogger,
    restaurant, deli, food truck, takeaway, greengrocer, supper club, kitchen`),
  baking: list(`baker, home baker, bakery, micro-bakery, microbakery, cake maker, cake artist, pastry chef, patisserie,
    cake shop, bread maker`),
  drinks: list(`barista, café, cafe, coffee shop, coffee roaster, coffee roasters, roastery, brewery, brewer, pub, winery,
    sommelier, tea room, bartender, cocktail bar, wine bar, distillery`),
  ceramics: list(`potter, ceramicist, ceramic artist, pottery studio, ceramics studio`),
  art: list(`artist, illustrator, painter, designer, graphic designer, printmaker, animator, sculptor, muralist,
    calligrapher, cartoonist, art teacher, sign painter, sign writer, gallery, portrait artist`),
  craft: list(`maker, knitter, quilter, weaver, candle maker, soap maker, leatherworker, woodturner, crocheter,
    basket maker`),
  photo: list(`photographer, videographer, filmmaker, film maker, video editor, cinematographer, podcaster, youtuber`),
  music: list(`musician, singer, songwriter, singer-songwriter, dj, music producer, band, duo, trio, quartet, four-piece,
    three-piece, five-piece, guitarist, drummer, pianist, violinist, cellist, bassist, rapper, composer, orchestra,
    vocalist, mc, choir`),
  books: list(`writer, author, poet, novelist, journalist, bookseller, bookshop, bookstore, publisher, ghostwriter,
    playwright, screenwriter, librarian, translator, book editor`),
  home: list(`interior designer, carpenter, joiner, builder, electrician, plumber, roofer, plasterer, tiler, decorator,
    architect, handyman, upholsterer, cleaner, professional organiser, professional organizer, woodworker, cabinet maker,
    furniture maker, locksmith, gas engineer, heating engineer, glazier`),
  garden: list(`gardener, florist, garden designer, landscaper, farmer, grower, beekeeper, farm, farm shop,
    garden centre, tree surgeon, plant shop, flower farm, flower shop, smallholder, allotmenteer`),
  beauty: list(`hairdresser, hairstylist, hair stylist, barber, barbershop, makeup artist, mua, nail tech,
    nail technician, nail artist, beautician, esthetician, aesthetician, lash tech, brow artist, salon, hair salon,
    nail salon, colourist, colorist, tattooist, tattoo artist, tattoo studio, piercer, facialist, perfumer`),
  fashion: list(`stylist, personal stylist, tailor, dressmaker, seamstress, model, fashion designer, jeweller, jeweler,
    shoemaker, cobbler, boutique, milliner`),
  pets: list(`dog trainer, dog walker, vet, veterinary nurse, vet nurse, dog groomer, groomer, horse trainer, behaviourist,
    dog behaviourist, cattery, kennels, riding instructor`),
  learning: list(`teacher, tutor, lecturer, professor, teaching assistant, headteacher, historian, scientist, physicist,
    astronomer`),
  money: list(`accountant, bookkeeper, financial adviser, financial advisor, financial planner, mortgage broker,
    tax adviser, tax advisor, economist, money coach, insurance broker`),
  law: list(`lawyer, solicitor, barrister, attorney, paralegal, notary, mediator, conveyancer`),
  property: list(`estate agent, letting agent, realtor, real estate agent, property developer, property manager,
    home stager, landlord, surveyor`),
  tech: list(`developer, software engineer, engineer, programmer, data scientist, data analyst, web designer,
    web developer, ux designer, product designer, product manager, it consultant, game developer`),
  ai: list(`ai consultant, ai engineer, prompt engineer, ai trainer, ai educator`),
  marketing: list(`marketer, social media manager, copywriter, brand strategist, brand designer, seo consultant,
    seo specialist, pr consultant, virtual assistant, content strategist, community manager, media buyer,
    marketing agency, marketing consultant, marketing manager`),
  events: list(`wedding planner, event planner, celebrant, toastmaster, party planner, wedding venue`),
  motors: list(`mechanic, driving instructor, car dealer, detailer, courier, car garage`),
  sport: list(`footballer, boxer, tennis coach, football coach, golf pro, golf coach, dancer, dance teacher,
    ballet teacher, martial artist, referee, dance studio, boxing coach, swim coach, swimming teacher, cheerleader`),
  outdoors: list(`hiker, climber, cyclist, surfer, mountaineer, mountain guide, climbing gym, bike shop, skipper, swimmer,
    surf school, forager`),
  travel: list(`travel agent, tour guide, travel writer, travel blogger, flight attendant, pilot, cabin crew, hotel,
    guesthouse, hostel, b&b`),
  comedy: list(`comedian, stand-up comedian, actor, actress, performer, magician, improviser`),
  spirit: list(`astrologer, tarot reader, reiki practitioner, pastor, vicar, priest, imam`),
  planet: list(`ecologist, marine biologist, biologist, conservationist, park ranger, zoologist, climate scientist`),
  careers: list(`career coach, recruiter, cv writer, hr consultant, public speaker, interview coach`),
  love: list(`dating coach, relationship coach, matchmaker, sex therapist, couples therapist`),
  farewell: list(`funeral director, undertaker, funeral celebrant, embalmer, stonemason`),
  business: list(`business coach, executive coach, business consultant, business mentor, management consultant,
    leadership coach`),
};

/** Jobs that only mean something with a word in front: "running coach", "indie folk band". */
export const OPEN_ROLES = list(`coach, consultant, mentor, trainer, teacher, instructor, specialist, educator, agency,
  studio, shop, store, club, collective, academy, school, maker, reviewer, researcher, advocate, campaigner, critic,
  collector, practice, venue, magazine, newsletter, podcast, blog, channel, charity, writer, expert,
  geek, nerd, gallery, blogger, producer, importer, supplier, tester, student, apprentice, trainee`);

/** True of half the accounts on Instagram. */
export const GENERIC_ROLES = list(`content creator, creator, digital creator, influencer, entrepreneur, solopreneur, founder,
  co-founder, ceo, business owner, blogger, vlogger, freelancer, public figure, personal blog, brand ambassador, ambassador,
  thought leader, storyteller, multipotentialite, girl boss, girlboss, boss babe, investor, creative, creative director,
  serial entrepreneur, self-made, owner, ugc creator, influencer marketing, motivational speaker, speaker, coach, consultant,
  mentor, visionary, changemaker, disruptor, innovator, digital marketer, lifestyle blogger, lifestyle influencer,
  lifestyle creator`);

/** Things people say about themselves that a stranger learns nothing from. */
export const FILLER_LABELS = list(`dreamer, daydreamer, believer, doer, go-getter, hustler, wanderer, explorer, adventurer,
  free spirit, old soul, empath, optimist, perfectionist, overthinker, foodie, shopaholic, chocoholic, human, human being,
  earthling, main character, chaos coordinator, wanderlust, wanderluster, globetrotter, jetsetter, extrovert, introvert,
  night owl, early bird, coffeeholic, caffeine addict, creative soul, curious soul, gentle soul, kind soul, wild child,
  big dreamer, risk taker, eternal optimist, positive thinker, big heart, lover of life, life lover, beach bum, sun chaser,
  sunset chaser, storyteller at heart, kid at heart, creative at heart, unapologetically me, just me, simply me, living life,
  blessed, grateful, thankful`);

/** Whole phrases that could sit in anyone's bio. Patterns, matched as written. */
export const FILLER_PATTERNS: readonly string[] = [
  "(?:helping|help|inspiring|empowering|motivating|encouraging)(?: \\w+){0,3} (?:to )?(?:unlock|unleash|reach|achieve|realise|realize|fulfil|fulfill|discover|find|live|become|be|chase|follow|embrace|step into)(?: \\w+){0,3} (?:potential|dreams?(?! (?:home|house|flat|job|car|kitchen|garden|holiday|trip|wedding|dress|role|career|venue)s?)|goals|purpose|passion|truth|power|best (?:life|self|selves|version)|authentic self|true self|greatness|happiness|joy|calling)",
  "(?:unlock|unleash|reach|discover|find|embrace)(?:ing)? (?:your|their|my|our) (?:full |true |inner |own )?(?:potential|purpose|passion|power|greatness|magic|sparkle|best self)",
  "(?:be|become|being|becoming) (?:the |your |my )?best version(?: of (?:yourself|myself|you|me))?",
  "best version of (?:yourself|myself|you|me)",
  "(?:living|manifesting|creating|building|designing|enjoying) (?:my|your|our|the) (?:best|dream) life",
  "(?:all )?(?:views|opinions|thoughts|tweets|posts)(?: are)? (?:my|our) own",
  "living (?:life|one day)[^.|,\\n]{0,30}",
  "live[,.]? laugh[,.]? love",
  "live your best life",
  "(?:good|positive|high|great) (?:vibes?|vibrations|energy)(?: only)?",
  "(?:spreading|sharing|bringing|choosing|radiating)(?: \\w+)? (?:love|joy|positivity|happiness|kindness|light|smiles|good vibes)(?: (?:and|&) \\w+)?",
  "(?:making|creating) (?:magic|memories|waves|moves|the world a better place|a difference|dreams come true|it happen)",
  "(?:follow|chase|chasing|following|living) (?:your|my|our|the) dreams?",
  "chasing (?:sunsets|dreams|sunshine|adventures?|goals|waterfalls)",
  "dream big(?:[^|\\n]{0,24})?",
  "level(?:l?ing)?[- ]up(?: (?:your|my) \\w+)?",
  "(?:taking|take) (?:it|life|things) (?:one day|day by day|as it comes|to the next level)[^.|\\n]{0,20}",
  "one day at a time",
  "to the next level",
  "be kind(?: always)?",
  "be the change[^.|\\n]{0,40}",
  "progress (?:not|over) perfection",
  "(?:a )?work in progress",
  "rise (?:and|&) grind",
  "trust the process",
  "everything happens for a reason",
  "life is (?:short|beautiful|a journey|too short)[^.|\\n]{0,24}",
  "(?:just )?here for (?:a good time|the vibes|the ride|the fun|the memes|the snacks)",
  "just (?:a|another) (?:\\w+ )?(?:girl|boy|guy|gal|human|person|kid|dude|woman|man|lad|lass)(?: (?:living|trying|with|who|in|from|navigating)[^.|\\n]{0,40})?",
  "(?:\\w+ )?(?:is my|=) (?:passion|love language|therapy|happy place)",
  "(?:super |so |very |deeply |truly )?passionate about(?: all things)?",
  "with (?:a )?(?:passion|love|heart)(?: for \\w+)?",
  "(?:i )?(?:love|live for|obsessed with) all things(?: \\w+)?",
  "lover of (?:all things )?[^.|,\\n]{1,24}",
  "all things (?:\\w+)(?:(?:,| and| &) \\w+){0,2}",
  "(?:a )?bit of everything",
  "(?:a )?little bit of (?:this|everything)[^.|\\n]{0,20}",
  "jack of all trades",
  "sharing (?:my|our) (?:life|journey|story|thoughts|passion|world|adventures?)(?: (?:and|&|with)[^.|\\n]{0,24})?",
  "(?:join|follow)(?: me| us)? (?:on )?(?:my|our) (?:journey|adventures?)",
  "(?:my|our) (?:life|journey) (?:in|through) (?:pictures|photos|a lens)",
  "(?:documenting|navigating|embracing|enjoying) (?:my |the |this )?(?:life|journey|chaos|ride|adventure)[^.|\\n]{0,20}",
  "welcome to my (?:page|world|profile|life|little corner[^.|\\n]{0,24})",
  "(?:the )?official (?:page|account|instagram|profile)(?: (?:of|for)(?: the)?)?",
  "(?:daily |your daily )?(?:dose|source) of (?:inspiration|inspo|motivation|positivity|sunshine|happiness|joy)",
  "(?:daily )?(?:inspiration|motivation|inspo)(?: (?:and|&) (?:inspiration|motivation|inspo|positivity))?",
  "tips (?:and|&|n) tricks",
  "transform(?:ing)? (?:your|the) (?:life|lives|world|mindset)",
  "chang(?:e|ing) (?:your life|lives|the world|the game)",
  "(?:your )?one[- ]stop[- ]shop[^.|\\n]{0,30}",
  "not your average \\w+(?: \\w+)?",
  "(?:quality|excellence|passion|innovation)(?:, | and | & )(?:quality|excellence|passion|innovation|service|integrity)",
  "turning (?:dreams|ideas|passion|visions?) into (?:reality|profit|success)",
  "(?:the )?sky(?:'s| is) the limit",
  "hustle(?: hard)?(?: 24/7)?",
  "stay (?:humble|hungry|positive|weird|wild|golden)(?:[^.|\\n]{0,16})?",
  "no bad days",
  "(?:do|doing) what (?:you|i) love",
  "smile more[^.|\\n]{0,20}",
  "and (?:so )?much more",
  "(?:we're |we are |i'm )?(?:revolutioni[sz]ing|disrupting|re-?imagining|redefining|elevating)[^.|\\n]{0,34}",
  "(?:the )?future of [^.|\\n]{1,28}",
  "where [^.|\\n]{2,24} meets [^.|\\n]{2,24}",
  "(?:next[- ]level|next[- ]gen(?:eration)?|cutting[- ]edge|game[- ]chang(?:er|ing)|world[- ]class)",
  "your (?:go-to|ultimate|favou?rite) [^.|\\n]{1,28}",
  "(?:start|begin|join|continue)(?:ing)? (?:your|the|my|our) (?:\\w+ )?journey",
  "financial freedom",
  "full[- ]service",
  "quit your (?:job|9[- ](?:to[- ])?5)",
  "(?:captur(?:e|ing)|creating|preserving|celebrating) (?:your |life's |the |those |every )?(?:special|precious|beautiful|magical|perfect|big|love|moments|memories)(?: (?:day|moments?|memories|stories|story))?",
];

/** Words before "lover", "addict" and friends. A liking isn't a job. */
export const LIKING_WORDS = "lover|addict|enthusiast|junkie|obsessed|fanatic|fan|aficionado|admirer|devotee|holic|freak|buff|believer";

/** Private life. Fine in a bio, but each one is another lane. */
export const PERSONAL_LABELS = list(`mum, mom, mama, mummy, mumma, dad, wife, husband, dog mum, dog mom, dog dad, cat mum,
  cat mom, cat dad, boy mum, boy mom, girl mum, girl mom, girl dad, fur mama, plant mum, plant mom, sister, daughter, auntie,
  aunt, uncle, godmother, christian, catholic, muslim, leo, virgo, aries, taurus, gemini, cancer, libra, scorpio,
  sagittarius, capricorn, aquarius, pisces, infj, infp, enfp, enfj, intj, intp, introvert, vegan, reader, gamer, traveller,
  traveler, bookworm, cat person, dog person, gin drinker, wine drinker, tea drinker`);

/* ---------------------------- Who it is for ----------------------------- */

/** Nouns for a group of people narrow enough to recognise yourself in. */
export const PEOPLE = list(`beginners, beginner, owners, founders, families, family, parents, mums, moms, dads, mothers, fathers,
  women, men, kids, children, teens, teenagers, tweens, couples, brides, grooms, homeowners, landlords, renters, tenants,
  businesses, startups, brands, teams, nurses, carers, seniors, students, graduates, patients, clients, buyers, sellers,
  newbies, expats, introverts, solopreneurs, entrepreneurs, coaches, agencies, nonprofits, charities, schools, restaurants,
  cafes, salons, shops, clinics, tradespeople, creatives, professionals, executives, leaders, managers, veterans, athletes,
  over 40s, over 50s, over-40s, over-50s, over-60s, survivors, sleepers, adults, girls, boys, lads, neighbours, locals,
  small businesses, small brands, first-timers, newlyweds, twins, retirees, pensioners, widows, amateurs, hobbyists,
  perfectionists, commuters, vegans, vegetarians, coeliacs, allergy families, households, offices, freelancers`);

/** Real groups, and each one is millions of people. "Women with PCOS" is a group; "women" is half the world. */
export const BIG_GROUPS = list(`women, men, brands, businesses, adults, kids, children, clients, creatives, professionals, leaders,
  entrepreneurs, girls, boys, families, customers, companies, users, readers, teams, buyers, sellers, locals`);

/** Too wide for anyone to feel spoken to. */
export const EVERYONE = list(`everyone, everybody, anyone, anybody, people, folks, humans, others, you, all, the world, us, souls,
  someone, one and all, individuals, guys`);

/** Plurals that look like people and aren't. */
export const NOT_PEOPLE = list(`flowers, dinners, numbers, computers, stickers, posters, burgers, papers, answers, orders,
  offers, letters, planners, events, plants, restaurants, covers, headers, banners, containers, crackers, toasters, fryers,
  cookers, corners, chapters, matters, wonders, colors, colours, flavors, flavours, mirrors, doors, floors, errors, factors,
  sectors, motors, tractors, vendors, hours, tours, years, ideas, results, moments, presents, documents, comments, payments,
  appointments, treatments, investments, apartments, talents, contents, students', instruments, ingredients, parents',
  sneakers, trainers, drawers, showers, towers, powers, layers, prayers, summers, winters, timers, tiers, dumplings,
  reminders, starters, boosters, rollers, scooters, printers, scanners, trackers, newsletters, helmets, currents, accents,
  scents, cents, tents, vents, agents, wallpapers, partners, others, lists, artists', waters, checkers, folders`);

/* ---------------------------- What they get ----------------------------- */

/** Things a bio can promise that a visitor could hold, eat, book or use. */
export const OFFERS = list(`recipes, recipe, reviews, tutorials, guides, guide, lessons, classes, workshops, courses,
  course, appointments, commissions, prints, templates, checklists, checklist, plans, plan, patterns, sessions, tours,
  tickets, menus, quotes, consultations, repairs, deliveries, delivery, downloads, newsletter, episodes, walkthroughs,
  demos, tests, before and afters, listings, viewings, fittings, retreats, playlists, worksheets, ebook, e-book, challenge,
  audit, shortcuts, scripts, itineraries, swatches, teardowns, explainers, how-tos, step-by-steps, gift cards, hampers,
  collections`);

/** A benefit nobody could disagree with, or picture. */
export const VAGUE_GAINS = list(`grow, thrive, shine, glow, succeed, win, transform, evolve, elevate, scale, level up, heal,
  feel better, feel good, feel your best, look your best, be happy, live better, live well, do more, be more, achieve more,
  be your best, be yourself, find balance, find joy, find peace, feel confident, be confident, get inspired, be inspired,
  get motivated, stand out, make an impact, make a difference, reach your goals, achieve your goals, crush your goals,
  smash your goals, hit your goals, follow your dreams, improve your life, enjoy life, become unstoppable, get results,
  see results, build confidence, live your truth, dream bigger, find success, be successful, find happiness, lose weight fast,
  get fit, get shredded, make money, make money online, get rich, financial freedom, work smarter, save time`);

/* ---------------------------- The ask ------------------------------------ */

/** Verbs that tell a visitor what to do, and where each one sends them. */
export const ASK_VERBS: Readonly<Record<"link" | "message" | "email" | "call" | "visit" | "follow", readonly string[]>> = {
  link: list(`shop, book, order, pre-order, preorder, read, listen, watch, stream, download, get, grab, join, sign up,
    signup, subscribe, apply, buy, reserve, browse, start, try, take, learn, see, find, tap, click, register, enrol, enroll,
    donate, support, claim, explore, check out, view, pre-save, presave, request, choose, discover, binge, play, meet, hear,
    pick, taste, vote, head to`),
  message: list(`dm, dm me, dm us, message, message me, message us, send me, send us, tell me, tell us, ask me, ask, ask us, ask away,
    say hi, say hello, inbox, inbox me, drop me, comment, text, text me, text us, whatsapp`),
  email: list(`email, email me, email us, e-mail`),
  call: list(`call, call us, phone, ring, ring us, call me`),
  visit: list(`visit, visit us, come, come in, come by, come and, drop in, pop in, find us, see us, stop by`),
  follow: list(`follow, follow for, follow along`),
};

/** Asks aimed at brands, which leave a new visitor with nothing to do. */
export const BRAND_ASKS = list(`collabs, collab, collaborations, collaboration, partnerships, partnership, promo, promos,
  promotion, promotions, business, business enquiries, business inquiries, enquiries, inquiries, sponsorship, sponsorships,
  pr, bookings only, work, brand deals, paid promo, paid promos, press, management, mgmt, ambassador roles`);

/** What an ask promises when it promises nothing. */
export const EMPTY_ASKS = list(`more, info, more info, details, information, anything, everything, it, this, below, here, now,
  stuff, links, link, more info below, more details, my links, all my links, updates, today, in bio, me, us, all links,
  more content, content, daily content, more tips, tips, inspo, daily inspo, inspiration, motivation`);

/* ---------------------------- Proof -------------------------------------- */

/** Letters after a name, and the words that say someone else checked. Upper case, matched as written. */
export const POST_NOMINALS = `BDS|DDS|DMD|MBBS|MBChB|MD|PhD|DPhil|MSc|BSc|MA|BA|MFA|BFA|MBA|LLB|LLM|JD|RN|RGN|RMN|RD|RDN|SRD|CPT|NASM|ACE|RYT|E-RYT|RYT-?\\d{3}|E-RYT-?\\d{3}|ACCA|ACA|FCA|CPA|CFA|CIMA|CTA|MBACP|BACP|UKCP|HCPC|GDC|GMC|NMC|MCSP|RIBA|ARB|RICS|MRICS|FRICS|NVQ|PGCE|QTS|TEFL|CELTA|MRCVS|RCVS|KCAI|IMDT|APDT|UESCA|RRCA|LiRF|CiRF|FRCS|MRCP|MRCGP|FRSA|RIAS|ARLA|NAEA|Gas Safe|NICEIC|NAPIT|CIPD|MCIPD|FCIPD|PCC|MCC|ICF|ABRSM|LTCL|LRSM|RHS`;

/** Lower-case words for a credential. */
export const CREDENTIALS = list(`certified, qualified, chartered, registered, licensed, licenced, accredited, board-certified,
  board certified, fully insured, gas safe, michelin, michelin-starred, olympian, paralympian, nhs, published author,
  bestselling author, best-selling author, sold out, sold-out, signed to, trained at, trained in, graduate of, winner of,
  finalist, shortlisted, nominated for, grammy, bafta, emmy, stirling prize, ted speaker, tedx speaker, tedx, forbes 30 under 30,
  fellow of, member of, national champion, world champion, british champion, european champion, record holder, resident dj,
  head chef at, head coach at, lecturer at, columnist, columnist at`);

/** Praise nobody signed. */
export const UNSIGNED_PRAISE = list(`award-winning, award winning, multi-award-winning, expert, leading, best, top, number one,
  world-class, premier, renowned, trusted, experienced, highly rated, top-rated, top rated, acclaimed,
  celebrated, professional, bestselling, best-selling, certified expert, guru, ninja, rockstar, wizard, leading expert`);

/** Work someone has finished, which is a record even without a certificate. */
export const DONE_WORK = list(`tested, reviewed, tried, taught, trained, coached, built, published, sold, shipped, restored,
  repaired, fixed, installed, delivered, served, helped, treated, planned, raised, saved, claimed, rescued, rehomed, translated,
  edited, launched, photographed, filmed, hosted, performed, recorded, released, funded, married, matched, hired, audited, lost,
  won, earned, paid off, completed, finished, climbed, cycled, written, baked, counted, visited`);

/** What a number can count without proving anything about the work. */
export const OFFER_UNITS = list(`week, weeks, day, days, minute, minutes, min, mins, hour, hours, hr, hrs, step, steps, min call,
  minute call, second, seconds, ingredient, ingredients, pan, pans, pot, course, off, percent, am, pm, month, months, session,
  sessions, module, modules, part, parts, page, pages`);

/* ---------------------------- Places ------------------------------------- */

/** Common places in lower case, for bios typed without capitals. Anything after a pin emoji counts too. */
export const PLACES = list(`london, manchester, birmingham, leeds, liverpool, bristol, sheffield, newcastle, nottingham,
  leicester, glasgow, edinburgh, cardiff, belfast, dublin, cork, galway, brighton, bath, oxford, cambridge, york, yorkshire,
  hull, norwich, norfolk, suffolk, essex, kent, sussex, surrey, devon, cornwall, dorset, somerset, wales, scotland, ireland,
  england, uk, united kingdom, falmouth, hackney, brixton, peckham, shoreditch, margate, hastings, whitby, harrogate, durham,
  usa, us, united states, america, new york, nyc, brooklyn, queens, los angeles, la, san francisco, bay area, san diego,
  seattle, portland, chicago, boston, austin, dallas, houston, texas, california, florida, miami, atlanta, denver, colorado,
  nashville, tennessee, phoenix, arizona, philadelphia, detroit, michigan, ohio, minneapolis, minnesota, new orleans, las vegas,
  washington, dc, hawaii, utah, oregon, canada, toronto, vancouver, montreal, calgary, ottawa, australia, sydney, melbourne,
  brisbane, perth, adelaide, new zealand, auckland, wellington, paris, france, berlin, munich, hamburg, germany, madrid,
  barcelona, valencia, seville, spain, lisbon, porto, portugal, rome, milan, florence, italy, amsterdam, rotterdam,
  netherlands, brussels, belgium, copenhagen, denmark, stockholm, sweden, oslo, norway, helsinki, finland, vienna, austria,
  zurich, geneva, switzerland, prague, budapest, warsaw, krakow, poland, athens, greece, istanbul, turkey, dubai, abu dhabi,
  uae, doha, qatar, riyadh, tel aviv, cairo, egypt, lagos, abuja, nigeria, accra, ghana, nairobi, kenya, cape town,
  johannesburg, durban, south africa, mumbai, delhi, new delhi, bangalore, bengaluru, chennai, hyderabad, pune, kolkata, india,
  karachi, lahore, islamabad, pakistan, dhaka, bangladesh, colombo, sri lanka, kathmandu, nepal, singapore, malaysia,
  kuala lumpur, bangkok, thailand, hanoi, vietnam, manila, cebu, philippines, jakarta, bali, indonesia, hong kong, taipei,
  taiwan, seoul, korea, tokyo, osaka, kyoto, japan, shanghai, beijing, china, mexico city, mexico, bogota, medellin, colombia,
  lima, peru, buenos aires, argentina, santiago, chile, sao paulo, rio, brazil, europe, worldwide`);

/** Verbs a creator can put "I" in front of and have it mean a day's work. */
export const WORK_VERBS = list(`test, teach, make, bake, cook, grow, write, train, coach, build, design, paint, draw,
  photograph, shoot, film, edit, review, sell, style, restore, fix, repair, host, sing, explain, document, record, roast, brew,
  print, sew, knit, throw, carve, translate, plan, organise, organize, clean, treat, rescue, breed, study, research, report,
  curate, collect, hand-make, handmake, upcycle, renovate, cater, compose, perform, illustrate, animate, code, develop, audit,
  negotiate, forage, farm, ferment, quilt, weave, tailor, groom, walk, tutor, interview, cover, recreate, rate, rank, compare,
  break down, simplify, dye, craft, cut, colour, color, tattoo, massage, map, track, taste, hunt, source, declutter, landscape,
  crochet, embroider, stitch, reupholster, run, play, check, try, launch, list, move, prove, debunk, solve, unpack, demo`);

/** Verbs that need a real object before they say anything. */
export const SOFT_VERBS = list(`help, learn, share, show, support, guide, inspire, empower, motivate, encourage, talk about, post about,
  create, celebrate, promote, educate, connect, explore, discuss`);

/* ---------------------------- Writing a new one -------------------------- */

/** Subjects that need another word before "for beginners" can follow them. The rest read fine as they are. */
export const SAID_PLAINLY: Readonly<Record<string, string>> = {
  sleep: "sleep help",
  teeth: "dental advice",
  grief: "honest talk about grief",
  adhd: "help with ADHD",
  sobriety: "help staying sober",
  nursing: "nursing advice",
  property: "property advice",
  relationships: "relationship advice",
  careers: "career advice",
  leadership: "leadership advice",
  sales: "sales advice",
  marketing: "marketing help",
  "content creation": "help with your content",
  "small business": "small business advice",
  "back pain and movement": "back pain help",
  hair: "hair advice",
  nails: "nail advice",
  "mental health": "mental health support",
  "side income": "side income ideas",
  "personal style": "style advice",
  cars: "car advice",
  cats: "cat advice",
  horses: "horse riding help",
  books: "book recommendations",
  history: "history, told properly",
  parenting: "parenting help",
};

/**
 * What a visitor could write in about, by lane. They finish "DM me…" or
 * "Tell me…", and they're about the visitor, so they never claim anything on
 * the creator's behalf. "The one" needs a plural thing earlier in the bio.
 */
export const INVITES: Readonly<Record<string, readonly string[]>> = {
  ai: list(`the one you're about to pay for, the one you're not sure about, the next one to test, the one all over your feed,
    what you'd like to stop doing by hand`),
  tech: list(`the bug you're stuck on, what you're building, the setup you want to fix, what keeps crashing`),
  business: list(`the job you keep putting off, what you're stuck on this week, the question you'd ask over a coffee`),
  marketing: list(`the post that flopped, what you're trying to sell, the page you'd like a second pair of eyes on`),
  money: list(`the bill you're avoiding, what you're saving for, what you're paying off first,
    the money question you'd never ask out loud`),
  food: list(`what's in your fridge, what you're sick of cooking, what you're making tonight, what your lot won't eat`),
  baking: list(`what you're baking this weekend, the bake you're scared of, the last thing that came out flat,
    what's in the oven`),
  drinks: list(`what's in your cup, the bottle you don't know what to do with, what you're drinking this weekend`),
  fitness: list(`the lift you're stuck on, what kit you've got at home, the exercise you hate`),
  running: list(`your next race, the distance that scares you, how your last run went`),
  outdoors: list(`where you're heading next, the route you're not sure about, what's in your bag`),
  yoga: list(`the pose you're fighting with, how long you've got in the morning, what your back is telling you`),
  health: list(`what you'd like explained next, the word on your letter you didn't understand, the question you'd like a video about`),
  sleep: list(`the question that keeps you awake, what you would like explained next, what your bedtime looks like`),
  dental: list(`the question you're too nervous to ask in the chair, what you'd like explained next, the thing you always wondered about teeth`),
  mind: list(`what you'd like me to talk about next, the question you'd like a post about, the thing you wish people understood`),
  beauty: list(`a photo of the look you want, the product you're not sure about, what you've got on Saturday`),
  fashion: list(`the thing in your wardrobe you never wear, what you've got to dress for, the shoes you can't walk in`),
  home: list(`a photo of the room you're stuck on, the job you keep putting off, the corner you never know what to do with`),
  garden: list(`a photo of the plant you're worried about, what you're trying to grow, what's dying on your windowsill,
    how much sun your windowsill gets`),
  family: list(`the hardest bit of your day, what bedtime looks like at yours, the question you'd ask at 3am`),
  pets: list(`what your dog did this morning, the walk you dread, a photo of the culprit`),
  art: list(`what you'd like drawn, the wall you want to fill, the piece you've got in mind`),
  ceramics: list(`the mug you've been looking for, what you'd like made, a photo of your shelf`),
  craft: list(`a photo of what you're making, the bit you're stuck on, what's still half finished`),
  photo: list(`the photo you wish you had, what you'd like shot, where you'd like the pictures taken`),
  music: list(`the song you want to hear live, the last gig you loved, what you've got on repeat`),
  books: list(`the last book you couldn't finish, what you're reading, the book you press on people`),
  learning: list(`the question you got wrong, the bit you don't get, when your exam is`),
  travel: list(`where you're going next, how long you've got, the trip you keep putting off`),
  property: list(`the listing you're not sure about, the house you're about to view, the street you keep going back to`),
  law: list(`what you'd like put in plain words, the clause that makes no sense, the question you'd like a post about`),
  events: list(`the bit you haven't planned yet, your date and your venue, the thing keeping you up about the day`),
  motors: list(`the noise it's making, which light is on, what you've been quoted`),
  games: list(`what you're playing, the level you're stuck on, who you play with`),
  sport: list(`the shot you can't fix, when your next match is, what your coach keeps telling you`),
  planet: list(`what you saw this week, the last thing that stopped you on a walk, what lives in your garden`),
  spirit: list(`your question, what you'd like read, the day you were born`),
  careers: list(`the interview question you dread, the job you're going for, the line you're stuck on in your CV`),
  love: list(`the text you haven't sent, the question you'd ask a friend, what happened on Saturday`),
  comedy: list(`the worst joke you know, where you're watching from, who you'd bring`),
  ink: list(`the idea you've been carrying around, a photo of the spot you've got in mind, the tattoo you'd fix`),
  show: list(`what you'd like an episode about, who I should talk to next, the last one that stuck with you`),
};

/** Things people test so you know before you spend: what you'd do with one, and the words after it. */
export const SAFER_TO_BUY: readonly (readonly [RegExp, string, string])[] = [
  [/\b(?:tools?|apps?|software|plugins?|planners?|platforms?|subscriptions?|courses?)$/i, "pay", " for them"],
  [/\b(?:restaurants?|caf\u00E9s?|cafes?|hotels?|spas?|venues?|tours?|hostels?)$/i, "book", ""],
  [/\b(?:gadgets?|products?|serums?|moisturi[sz]ers?|creams?|foundations?|lipsticks?|mascaras?|sunscreens?|shampoos?|trainers|shoes|boots|bras|bags?|cameras?|lenses|mics?|microphones?|headphones|keyboards?|laptops?|phones?|mattresses|prams|car seats|toys|games|books|knives|pans|air fryers|coffee machines|tents|bikes|vacuums|candles|perfumes?|wines?)$/i, "buy", " them"],
];

/** For a subject that isn't on any list. */
export const ANY_INVITE = list(`the question you've been sitting on, what you're stuck on, what you'd like to see next`);

/** Where a link leads, when the address says so: "omarhaddad.example/call". */
export const LINK_WORDS: readonly (readonly [RegExp, string])[] = [
  [/\/(?:shop|store)\b/i, "Shop online"],
  [/\/(?:call|consult\w*)\b/i, "Book a call"],
  [/\/(?:book|booking|bookings|appointments?)\b/i, "Book online"],
  [/\/(?:tickets?|tour|shows?|gigs?)\b/i, "Book tickets"],
  [/\/(?:newsletter|letter|subscribe)\b/i, "Read the newsletter"],
  [/\/(?:guide|freebie)\b/i, "Get the guide"],
  [/\/(?:plan)\b/i, "Get the plan"],
  [/\/(?:menu)\b/i, "See the menu"],
  [/\/(?:podcast|episodes?|listen)\b/i, "Listen to the podcast"],
  [/\/(?:portfolio|work|gallery)\b/i, "See the work"],
  [/\/(?:blog|articles?)\b/i, "Read the blog"],
  [/\/(?:course|class|classes|workshops?)\b/i, "Join a class"],
  [/\/(?:commissions?)\b/i, "Order a commission"],
];
