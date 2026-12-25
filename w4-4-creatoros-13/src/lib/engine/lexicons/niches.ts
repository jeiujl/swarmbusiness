/**
 * What creators talk about, in the words people use for it.
 *
 * `strong` words settle a niche between them. `weak` words only count next to a
 * strong one: coffee in a story about apps doesn't make it a coffee account.
 * An `angle` narrows the label when its own words show up too, so a cook who
 * keeps mentioning the kids is "family cooking".
 */
export interface NicheAngle {
  label: string;
  when: ReadonlySet<string>;
  search: readonly string[];
}

export interface Niche {
  label: string;
  strong: ReadonlySet<string>;
  weak: ReadonlySet<string>;
  /** What a stranger would type into the search box. */
  search: readonly string[];
  angles: readonly NicheAngle[];
}

interface Entry {
  strong: string;
  weak?: string;
  search: string;
  /** Label, words that trigger it, search words. */
  angles?: readonly (readonly [string, string, string])[];
}

const split = (text: string) => text.split(",").map((item) => item.trim()).filter(Boolean);

function niche(label: string, entry: Entry): Niche {
  return {
    label,
    strong: new Set(split(entry.strong)),
    weak: new Set(split(entry.weak ?? "")),
    search: split(entry.search),
    angles: (entry.angles ?? []).map(([name, when, search]) => ({
      label: name,
      when: new Set(split(when)),
      search: split(search),
    })),
  };
}

export const NICHES: readonly Niche[] = [
  /* ---------------------------- Business and work ---------------------- */
  niche("AI tools", {
    strong:
      "ai, a.i, prompt, prompts, prompting, chatbot, chatbots, llm, automation, automate, automated, automating, machine learning, artificial intelligence, deepfake, deepfakes",
    weak: "app, apps, tool, tools, software, bot, bots, plugin, website, homepage, summary, summaries, captions, meetings, workflow, template, templates, laptop",
    search: "AI tools, AI tool reviews, AI for beginners, AI prompts, AI apps, AI automation",
  }),
  niche("small business", {
    strong:
      "small business, my business, own business, my shop, invoice, invoices, invoicing, bookkeeping, bookkeeper, payroll, supplier, suppliers, cash flow, storefront, shopfront, wholesale, stockist, stockists, footfall",
    weak: "customers, clients, staff, orders, business, pricing, prices, profit, brand, launch",
    search: "small business tips, small business owner, running a small business, small business advice",
  }),
  niche("marketing", {
    strong:
      "marketing, marketer, marketers, email list, newsletter, landing page, funnel, funnels, seo, ad spend, facebook ads, google ads, copywriting, copywriter, conversion rate, campaign, campaigns, branding, positioning",
    weak: "brand, audience, leads, launch, ads, clicks, subject line, website, customers",
    search: "marketing tips, email marketing, copywriting tips, brand strategy, marketing for small business",
  }),
  niche("content creation", {
    strong:
      "social media, hashtag, hashtags, algorithm, carousel, carousels, content creator, content creators, content calendar, engagement, going viral, ring light, talking head, b-roll, brand deal, brand deals, ugc, instagram growth",
    weak: "followers, reel, reels, hook, hooks, captions, content, audience, viral, posting, views, feed, filming",
    search: "content creation tips, social media tips, reels ideas, how to grow on Instagram, content ideas",
  }),
  niche("freelancing", {
    strong:
      "freelance, freelancer, freelancers, freelancing, retainer, retainers, day rate, scope creep, self employed, self-employed, client work, kill fee",
    weak: "clients, client, proposal, proposals, invoice, rates, portfolio, pitch, project",
    search: "freelancing tips, how to find clients, freelance rates, freelance life",
  }),
  niche("online shops", {
    strong:
      "online store, online shop, shopify, etsy, dropshipping, ecommerce, e-commerce, print on demand, product photos, abandoned cart, fulfilment, fulfillment, amazon fba",
    weak: "orders, shipping, listing, listings, packaging, customers, product, products, returns",
    search: "Etsy shop tips, Shopify tips, how to sell online, ecommerce tips",
  }),
  niche("careers", {
    strong:
      "job interview, interviews, interviewer, resume, resumes, cv, cover letter, recruiter, recruiters, hiring manager, job hunting, job search, job offer, notice period, career change, career, careers, linkedin",
    weak: "salary, manager, boss, promotion, interview, job, role, team, hiring, hired, applying",
    search: "job interview tips, CV tips, career advice, career change, salary negotiation",
  }),
  niche("leadership", {
    strong: "leadership, direct report, direct reports, one on ones, line manager, new manager, managing people, team culture, performance review",
    weak: "leader, leaders, managers, manager, team, feedback, culture, delegate, trust",
    search: "leadership tips, new manager advice, how to give feedback, managing a team",
  }),
  niche("sales", {
    strong: "cold call, cold calls, cold calling, cold email, cold emails, prospecting, prospects, quota, sales call, sales calls, discovery call, objection, objections, crm, closing deals",
    weak: "prospect, pipeline, pitch, deal, deals, leads, buyer, closing, follow-up",
    search: "sales tips, cold calling tips, how to handle objections, B2B sales",
  }),
  niche("productivity", {
    strong: "productivity, productive, to-do list, to do list, time blocking, procrastination, procrastinating, deep work, inbox zero, time management, second brain",
    weak: "calendar, focus, routine, planner, tasks, task, habit, habits, notion, distractions",
    search: "productivity tips, time blocking, how to stop procrastinating, planner setup",
  }),
  niche("public speaking", {
    strong: "public speaking, keynote, speech, speeches, presentation, presentations, stage fright, ted talk, toastmasters",
    weak: "slides, audience, nerves, stage, microphone, script, eye contact",
    search: "public speaking tips, presentation skills, how to stop being nervous on stage",
  }),
  niche("side income", {
    strong: "side hustle, side hustles, passive income, extra income, second income, side income, matched betting, survey sites",
    weak: "money, month, earn, earned, earning, weekend, selling",
    search: "side hustle ideas, extra income, ways to make money at home",
  }),
  niche("property", {
    strong:
      "real estate, realtor, realtors, estate agent, estate agents, open house, landlord, landlords, tenant, tenants, viewings, first home, first-time buyer, first time buyer, house hunting, property, properties, escrow, survey, conveyancing, home inspection, buy to let",
    weak: "mortgage, listing, listings, list a house, viewing, buyers, seller, sellers, deposit, offer, roof, boiler, damp, house, houses, flat, rent",
    search: "house buying tips, first time buyer, property tips, real estate advice, home viewing checklist",
    angles: [["real estate", "real estate, realtor, realtors, open house, escrow, closing costs, home inspection", "real estate tips, first time home buyer, home buying tips, realtor advice"]],
  }),

  /* ---------------------------- Money and law -------------------------- */
  niche("personal finance", {
    strong:
      "budgeting, savings account, savings, debt, debts, credit card, credit cards, credit score, emergency fund, pension, pensions, index fund, index funds, overdraft, interest rate, interest rates, payday, sinking fund, sinking funds, money mindset",
    weak: "budget, money, salary, bank, mortgage, spending, bills, isa, saving, loan, loans, invest, investing",
    search: "budgeting tips, how to save money, paying off debt, money tips, personal finance for beginners",
    angles: [["getting out of debt", "debt, debts, overdraft, loan, loans", "paying off debt, how to get out of debt, debt payoff tips"]],
  }),
  niche("investing", {
    strong: "etf, etfs, dividend, dividends, stock market, share price, crypto, bitcoin, ethereum, portfolio, bull market, bear market, compounding, brokerage",
    weak: "stocks, shares, index funds, invest, investing, investment, returns, market, trading, risk",
    search: "investing for beginners, index funds, dividend investing, how to invest",
  }),
  niche("tax and bookkeeping", {
    strong: "tax, taxes, tax return, accountant, accountants, accounting, vat, hmrc, irs, deduction, deductions, self assessment, allowable expenses, write-off, write-offs, bookkeeping",
    weak: "receipts, expenses, invoice, invoices, deadline, profit, audit, self employed",
    search: "tax tips, self assessment help, tax deductions, bookkeeping for small business",
  }),
  niche("law in plain English", {
    strong: "lawyer, lawyers, solicitor, solicitors, attorney, small claims, lawsuit, sued, legal advice, legal rights, copyright, trademark, tenancy agreement, prenup",
    weak: "agreement, contract, contracts, clause, court, judge, rights, legal, law, custody, signed",
    search: "know your rights, contract tips, legal advice explained, small claims court",
  }),
  niche("frugal living", {
    strong: "frugal, frugality, thrifty, coupons, coupon, no spend, no-spend, yellow sticker, charity shop, cashback, bargain, bargains",
    weak: "cheap, cheaper, budget, save, saved, supermarket, bills, money, groceries",
    search: "frugal living tips, save money on groceries, no spend month, cheap meals",
  }),

  /* ---------------------------- Health --------------------------------- */
  niche("sleep", {
    strong: "sleep, sleeping, asleep, insomnia, melatonin, body clock, sleep apnoea, sleep apnea, circadian, sleepless, snoring, lie awake",
    weak: "night, nights, wake, waking, woke, nap, naps, bed, bedtime, tired, pillow, mattress, dream, dreams, clock, morning, patients",
    search: "how to sleep better, insomnia help, sleep tips, waking up at night, bedtime routine",
  }),
  niche("nutrition", {
    strong: "nutrition, nutritionist, dietitian, dietician, protein, calories, calorie, fibre, fiber, macros, blood sugar, gut health, carbs, micronutrients, ultra-processed, ultra processed, cholesterol",
    weak: "diet, diets, healthy, eating, vitamins, vitamin, snack, snacks, sugar, breakfast, hungry",
    search: "nutrition tips, high protein meals, gut health, healthy eating, balanced diet",
  }),
  niche("strength training", {
    strong: "squat, squats, squatting, deadlift, deadlifts, bench press, barbell, dumbbell, dumbbells, kettlebell, kettlebells, progressive overload, hypertrophy, pull-up, pull-ups, press-ups, push-ups, personal trainer, strength training, weightlifting, lifting weights, rest day, rest days, leg day, protein, gym",
    weak: "reps, sets, lifting, muscle, muscles, workout, workouts, strength, stronger, weaker, warm-up, training, trained, coach, coached, knees, glutes, sore, body weight, bodyweight, shakes, belt, grams, plates",
    search: "strength training for beginners, gym tips, workout plan, how to build muscle, dumbbell workout",
    angles: [["home workouts", "living room, no equipment, at home, resistance band, resistance bands", "home workout, no equipment workout, 20 minute workout"]],
  }),
  niche("weight loss", {
    strong: "weight loss, lose weight, losing weight, lost weight, calorie deficit, fat loss, slimming, ozempic, mounjaro, wegovy",
    weak: "scale, scales, pounds, stone, kilos, calories, diet, gym, steps, hungry",
    search: "weight loss tips, calorie deficit, how to lose weight, fat loss for beginners",
  }),
  niche("running", {
    strong: "marathon, marathons, half marathon, 5k, 10k, strava, long run, parkrun, tempo run, easy run, interval training, couch to 5k, runner, runners, ultramarathon, shin splints",
    weak: "running, run, runs, pace, miles, mile, trainers, shoes, race, races, training, km, legs",
    search: "running for beginners, couch to 5k, marathon training, running tips, how to run faster",
  }),
  niche("yoga", {
    strong: "yoga, vinyasa, asana, downward dog, savasana, shavasana, yin yoga, sun salutation, yogi, child's pose, warrior two",
    weak: "mat, stretch, breath, breathe, pose, poses, hips, hamstrings, flow, balance",
    search: "yoga for beginners, morning yoga, yoga for back pain, yoga stretches",
  }),
  niche("pilates", {
    strong: "pilates, reformer, the hundred, mat pilates, wall pilates",
    weak: "core, pelvic floor, glutes, spine, mat, posture, pose, studio",
    search: "pilates for beginners, reformer pilates, pilates at home, core workout",
  }),
  niche("back pain and movement", {
    strong: "physio, physiotherapist, physiotherapy, physical therapist, physical therapy, back pain, knee pain, neck pain, sciatica, rehab, chiropractor, osteopath, mobility",
    weak: "posture, stretch, stretches, joint, joints, muscle, muscles, hips, spine, pain, desk, ankle, shoulder",
    search: "back pain relief, mobility exercises, knee pain exercises, posture tips, desk stretches",
  }),
  niche("mental health", {
    strong: "therapy, therapist, therapists, anxiety, anxious, depression, panic attack, panic attacks, trauma, burnout, mental health, overthinking, intrusive thoughts, nervous system, people pleasing, people-pleasing",
    weak: "boundaries, feelings, emotions, session, stress, stressed, worry, coping, triggers, self-care, journaling",
    search: "anxiety tips, mental health support, burnout recovery, how to set boundaries, coping skills",
    angles: [["anxiety", "anxiety, anxious, panic attack, panic attacks, overthinking", "anxiety tips, how to calm anxiety, panic attack help"], ["burnout", "burnout, burned out, burnt out", "burnout recovery, signs of burnout, work stress"]],
  }),
  niche("ADHD", {
    strong: "adhd, neurodivergent, executive dysfunction, executive function, body doubling, autism, autistic, audhd, neurodiversity, hyperfocus",
    weak: "dopamine, brain, focus, diagnosis, diagnosed, medication, routine, distracted, forget",
    search: "ADHD tips, ADHD in adults, ADHD in women, executive dysfunction, ADHD routine",
  }),
  niche("pregnancy and birth", {
    strong: "pregnant, pregnancy, midwife, midwives, doula, trimester, birth plan, postpartum, breastfeeding, contractions, c-section, hospital bag, due date, newborn",
    weak: "birth, labour, labor, baby, bump, scan, feeding, epidural, mum, mom",
    search: "pregnancy tips, hospital bag checklist, birth preparation, postpartum recovery, breastfeeding help",
  }),
  niche("women's health", {
    strong: "menopause, perimenopause, hot flush, hot flushes, hot flash, hot flashes, pcos, endometriosis, hrt, pelvic floor, menstrual cycle, luteal phase, hormones, fertility, ivf",
    weak: "period, periods, cycle, symptoms, doctor, women, hormone, cramps",
    search: "perimenopause symptoms, PCOS tips, hormone health, menopause support, endometriosis",
    angles: [
      ["menopause", "menopause, perimenopause, hot flush, hot flushes, hot flash, hot flashes, hrt", "menopause support, perimenopause symptoms, HRT explained"],
      ["PCOS", "pcos", "PCOS tips, PCOS diet, living with PCOS"],
      ["endometriosis", "endometriosis, endo", "endometriosis support, living with endometriosis"],
    ],
  }),
  niche("nursing", {
    strong: "nurse, nurses, nursing, night shift, night shifts, icu, paramedic, a&e, scrubs, nclex, student nurse, ward",
    weak: "patients, patient, hospital, shift, shifts, doctor, medication, handover",
    search: "nurse life, student nurse tips, night shift tips, nursing school",
  }),
  niche("teeth", {
    strong: "dentist, dentists, dental, gums, flossing, floss, cavity, cavities, tooth, teeth, whitening, root canal, enamel, hygienist, braces, veneers, invisalign",
    weak: "brush, brushing, smile, mouth, toothpaste, mouthwash, plaque",
    search: "teeth whitening, how to floss, dentist tips, gum health",
  }),
  niche("meditation", {
    strong: "meditation, meditate, meditating, mindfulness, breathwork, breathing exercise, breathing exercises, body scan",
    weak: "breath, breathe, calm, present, stillness, stress, mindful, quiet",
    search: "meditation for beginners, breathing exercises, mindfulness tips, how to calm down",
  }),
  niche("living with chronic illness", {
    strong: "chronic illness, chronic pain, chronic fatigue, autoimmune, lupus, fibromyalgia, crohn's, wheelchair, disability, disabled, flare-up, flare up, long covid, pots syndrome",
    weak: "symptoms, fatigue, pacing, doctor, diagnosis, pain, energy, appointment, spoons",
    search: "chronic illness tips, pacing for fatigue, living with chronic pain, disability advocate",
  }),
  niche("sobriety", {
    strong: "sober, been sober, sobriety, alcohol free, alcohol-free, stopped drinking, quit drinking, hangover, hangovers, dry january, relapse, recovery meeting",
    weak: "drinking, drink, alcohol, wine, pub, craving, cravings, days",
    search: "sober curious, alcohol free drinks, how to stop drinking, sober living",
  }),
  niche("skincare", {
    strong: "skincare, spf, sunscreen, retinol, retinoid, moisturiser, moisturizer, cleanser, cleansers, serum, serums, niacinamide, hyaluronic, rosacea, acne, salicylic, dermatologist, skin barrier, eczema",
    weak: "skin, pores, face, breakout, breakouts, routine, dry, oily, toner, spots",
    search: "skincare routine, acne tips, best sunscreen, sensitive skin, skincare for beginners",
  }),

  /* ---------------------------- Food and drink ------------------------- */
  niche("home cooking", {
    strong:
      "recipe, recipes, cook, cooking, cooked, garlic, onion, onions, curry, simmer, saute, roast, roasted, pasta, gnocchi, chickpeas, lentils, parmesan, frying pan, saucepan, stock cube, casserole, stew, soup, noodles, weeknight, traybake, slow cooker, air fryer, marinade, leftovers",
    weak:
      "dinner, dinners, lunch, meal, meals, kitchen, oil, salt, pepper, butter, sauce, rice, tomatoes, tomato, pan, pans, tray, oven, chicken, chop, fry, boil, ginger, coconut milk, cheese, eggs, stock, carrot, celery, fridge, spices, potato, potatoes",
    search: "easy dinner recipes, weeknight dinners, one pan dinners, home cooking, quick recipes",
    angles: [
      ["family cooking", "kids, family, feeding a family, toddler, eldest, youngest, lunchbox, school night, picky eater, fussy eater", "family dinners, easy family meals, budget family meals, dinners kids will eat"],
      ["plant-based cooking", "vegan, plant-based, plant based, tofu, tempeh, vegetarian", "vegan recipes, plant based dinners, easy vegan meals"],
      ["budget cooking", "budget, cheap, cheaper, tenner, fiver, under a pound, student", "budget meals, cheap dinners, meals under five pounds"],
      ["air fryer cooking", "air fryer", "air fryer recipes, easy air fryer dinners"],
    ],
  }),
  niche("baking", {
    strong: "bake, baking, baker, bakery, sourdough, starter, dough, cupcake, cupcakes, buttercream, loaf, loaves, bread, proving, proofing, cookies, brownies, pastry, croissant, croissants, yeast, frosting, macarons",
    weak: "flour, oven, cake, cakes, sugar, butter, icing, tin, knead, whisk, eggs, vanilla, chocolate, crumb, crust",
    search: "easy baking recipes, sourdough for beginners, cake decorating, baking tips, homemade bread",
    angles: [["sourdough", "sourdough, starter, levain", "sourdough for beginners, sourdough starter, homemade sourdough"], ["gluten-free baking", "gluten free, gluten-free, coeliac, celiac", "gluten free baking, gluten free bread, coeliac recipes"]],
  }),
  niche("meal prep", {
    strong: "meal prep, meal prepping, batch cook, batch cooking, prep day, freezer meals",
    weak: "containers, lunches, fridge, protein, sunday, week, portion, portions, rice, chicken",
    search: "meal prep ideas, healthy lunch prep, batch cooking, freezer meals",
  }),
  niche("coffee", {
    strong: "espresso, barista, latte, latte art, pour over, pour-over, aeropress, flat white, cortado, coffee beans, cold brew, moka pot, crema, coffee shop, roastery",
    weak: "coffee, beans, grinder, grind, milk, brew, roast, cup, cafe",
    search: "coffee at home, espresso tips, latte art, best coffee beans, pour over coffee",
  }),
  niche("wine", {
    strong: "sommelier, vineyard, vineyards, winemaker, tannins, rioja, riesling, pinot, chardonnay, sauvignon, natural wine, wine tasting, corked",
    weak: "wine, wines, red, white, bottle, bottles, glass, grape, grapes, pairing, tasting",
    search: "wine for beginners, wine tasting tips, food and wine pairing, best wine under 10",
  }),
  niche("cocktails", {
    strong: "cocktail, cocktails, bartender, mixology, negroni, margarita, martini, vermouth, mezcal, bitters, mocktail, mocktails, old fashioned",
    weak: "gin, vodka, rum, tequila, whiskey, whisky, lime, ice, shaker, syrup, bar",
    search: "easy cocktail recipes, cocktails at home, mocktail recipes, home bar",
  }),
  niche("barbecue", {
    strong: "brisket, barbecue, bbq, pitmaster, pulled pork, smoked meat, ribs, pellet grill, dry rub, offset smoker",
    weak: "smoker, grill, grilling, charcoal, smoke, meat, steak, coals",
    search: "BBQ recipes, how to smoke brisket, grilling tips, barbecue for beginners",
  }),
  niche("eating out", {
    strong: "restaurant, restaurants, food truck, street food, michelin, tasting menu, hidden gem, brunch, waiter, dumplings, ramen, small plates, food spots",
    weak: "menu, chef, table, booking, ordered, pizza, bill, queue, dish, dishes, neighbourhood",
    search: "best restaurants near me, hidden food spots, where to eat, food reviews",
  }),

  /* ---------------------------- Home and garden ------------------------ */
  niche("gardening", {
    strong:
      "garden, gardening, gardener, seedlings, seedling, compost, mulch, slugs, aphids, basil, raised bed, raised beds, allotment, perennials, bulbs, pruning, weeds, weeding, greenhouse, tomato plants, grow your own, courgettes, zucchini, sow, sowing, potting",
    weak: "tomato, tomatoes, plant, plants, pot, pots, soil, water, watering, seeds, herbs, flowers, leaves, roots, harvest, spring, frost, balcony, spade, copper tape, windowsill, lawn, slug, beans",
    search: "gardening for beginners, grow your own vegetables, gardening tips, easy plants to grow",
    angles: [
      ["balcony gardening", "balcony, balconies, container, containers, third floor, windowsill, patio", "balcony gardening, container gardening, growing vegetables in pots, small space gardening"],
      ["allotment growing", "allotment, allotments, plot", "allotment for beginners, allotment tips, grow your own"],
      ["vegetable gardening", "vegetables, vegetable, raised bed, raised beds, courgettes, zucchini, harvest", "vegetable garden for beginners, raised bed gardening, grow your own vegetables"],
    ],
  }),
  niche("houseplants", {
    strong: "houseplant, houseplants, monstera, pothos, repot, repotting, propagate, propagating, propagation, succulent, succulents, fiddle leaf, snake plant, calathea, spider plant, fungus gnats, root rot, overwatering",
    weak: "plant, plants, leaves, pot, pots, light, soil, watering, humidity, window, roots",
    search: "houseplants for beginners, how to repot, plant care tips, low light plants",
  }),
  niche("interiors", {
    strong: "interior design, interiors, interior designer, wallpaper, cushions, throw pillows, gallery wall, paint colour, paint color, renter friendly, renter-friendly, home decor, decor, mood board, statement lamp, curtains, rug",
    weak: "sofa, lighting, room, living room, bedroom, furniture, lamp, shelf, shelves, paint, walls, flat, apartment, cosy, cozy",
    search: "living room ideas, renter friendly decor, small space interior design, home decor on a budget",
  }),
  niche("home renovation", {
    strong: "diy, renovation, renovating, renovate, splashback, plastering, drywall, tiling, grout, grouting, sander, skirting board, skirting, joist, joists, fixer upper, fixer-upper, stud wall, subfloor, caulk, sealant",
    weak: "drill, screwdriver, spacers, tile, tiles, paint, kitchen, bathroom, builder, builders, floorboards, screws, plumbing, wall, walls, floor, ladder, house",
    search: "DIY home renovation, how to tile, home improvement tips, first time renovation",
  }),
  niche("home repairs", {
    strong: "plumber, plumbers, plumbing, electrician, electricians, handyman, boiler, radiator, fuse box, circuit breaker, stopcock, leaking tap, blocked drain, hvac, thermostat",
    weak: "leak, pipe, pipes, tap, wiring, valve, pressure, socket, repair, repairs",
    search: "home repair tips, how to fix a leaking tap, boiler tips, plumbing basics",
  }),
  niche("cleaning", {
    strong: "limescale, descale, mop, mopping, bleach, bicarb, baking soda, scrubbing, spotless, deep clean, cleaning tips, stain remover, washing up, hoover, vacuuming",
    weak: "clean, cleaning, vinegar, stain, stains, laundry, washing, sponge, oven, bathroom, grease, spray",
    search: "cleaning tips, how to clean an oven, stain removal, laundry tips, cleaning routine",
  }),
  niche("decluttering", {
    strong: "declutter, decluttering, decluttered, clutter, organising, organizing, minimalism, minimalist, professional organiser, professional organizer, junk drawer, storage bins",
    weak: "drawer, drawers, wardrobe, closet, shelves, boxes, tidy, donate, keep, labels",
    search: "decluttering tips, how to organise your home, minimalism for beginners, wardrobe clear out",
  }),
  niche("woodworking", {
    strong: "woodworking, woodworker, woodwork, plywood, chisel, chisels, joinery, sawdust, table saw, dovetail, bandsaw, router bit, hand plane, workbench, wood glue",
    weak: "oak, pine, wood, saw, clamp, clamps, shed, workshop, sand, sanding, grain, screws",
    search: "woodworking for beginners, easy woodworking projects, hand tools, DIY furniture",
  }),
  niche("low-waste living", {
    strong: "zero waste, zero-waste, low waste, low-waste, reusable, refill shop, single use, single-use, plastic free, plastic-free, sustainable, sustainability, eco friendly, eco-friendly, recycling, repair cafe, carbon footprint",
    weak: "plastic, compost, jar, jars, second hand, waste, packaging, planet, bin, repair",
    search: "zero waste tips, sustainable living, eco friendly swaps, how to reduce waste",
  }),
  niche("homesteading", {
    strong: "homestead, homesteading, chickens, hens, coop, goats, canning, beekeeping, beehive, bees, hive, smallholding, off grid, off-grid, self sufficient",
    weak: "eggs, jars, honey, land, barn, garden, feed, winter, acre, acres",
    search: "homesteading for beginners, keeping chickens, beekeeping for beginners, canning recipes",
    angles: [["beekeeping", "beekeeping, beehive, bees, hive, honey", "beekeeping for beginners, how to start a hive"], ["keeping chickens", "chickens, hens, coop", "keeping chickens for beginners, chicken coop ideas"]],
  }),
  niche("farming", {
    strong: "farmer, farmers, farming, tractor, cattle, lambing, dairy farm, combine harvester, silage, calving, livestock",
    weak: "farm, sheep, cows, harvest, fields, field, barn, crop, crops, hay",
    search: "farm life, day in the life of a farmer, lambing season, farming explained",
  }),

  /* ---------------------------- Style and beauty ----------------------- */
  niche("makeup", {
    strong: "makeup, make-up, foundation, concealer, mascara, eyeliner, eyeshadow, lipstick, contour, blush, bronzer, brow gel, setting spray, lip liner",
    weak: "brush, brushes, palette, skin, primer, powder, lashes, brows, shade, blend",
    search: "makeup for beginners, everyday makeup, makeup tips, drugstore makeup",
  }),
  niche("hair", {
    strong: "hairstylist, hairdresser, balayage, curly hair, curl pattern, shampoo, conditioner, split ends, blow dry, blowout, frizz, frizzy, curtain bangs, hair oil, leave-in, toner, keratin, wash day",
    weak: "hair, curls, curly, salon, highlights, colour, color, fringe, bangs, scalp, roots, ends, cut",
    search: "curly hair routine, hair care tips, easy hairstyles, how to fix frizzy hair",
    angles: [["curly hair", "curly hair, curl pattern, curls, curly, wash day, frizz", "curly hair routine, how to define curls, wash day routine"]],
  }),
  niche("nails", {
    strong: "manicure, pedicure, cuticle, cuticles, nail art, gel polish, acrylics, nail tech, press-ons, press ons, builder gel",
    weak: "nails, nail, gel, polish, file, tips, lamp, chrome, set",
    search: "nail art ideas, gel nails at home, nail care tips, easy nail designs",
  }),
  niche("personal style", {
    strong: "outfit, outfits, capsule wardrobe, styling, stylist, thrifted, thrifting, fashion, streetwear, wear it with, colour analysis, color analysis, vintage clothes",
    weak: "wardrobe, jeans, dress, dresses, trousers, blazer, shirt, shoes, coat, style, wear, wearing, size, linen",
    search: "outfit ideas, capsule wardrobe, how to style, thrift finds, everyday outfits",
    angles: [["thrifting", "thrifted, thrifting, charity shop, vintage, vinted, depop, second hand", "thrift haul, how to thrift, second hand outfits"]],
  }),
  niche("men's grooming", {
    strong: "barber, barbers, beard, beards, skin fade, straight razor, pomade, beard oil, hairline, aftershave",
    weak: "shave, razor, fade, trim, clippers, moustache, haircut, neckline",
    search: "beard care, men's haircut ideas, how to trim a beard, barber tips",
  }),
  niche("perfume", {
    strong: "perfume, perfumes, fragrance, fragrances, cologne, eau de parfum, base notes, top notes, sillage, scent",
    weak: "vanilla, musk, amber, bottle, spray, smell, smells, notes, rose, wear",
    search: "best perfumes, perfume for beginners, long lasting fragrance, summer scents",
  }),
  niche("tattoos", {
    strong: "tattoo, tattoos, tattooist, tattooing, tattooer, flash sheet, fine line, cover-up, aftercare",
    weak: "ink, needle, needles, skin, design, studio, heal, healing, sleeve, flash",
    search: "tattoo ideas, first tattoo tips, tattoo aftercare, fine line tattoos",
  }),

  /* ---------------------------- Sport and outdoors --------------------- */
  niche("football", {
    strong: "football, footballer, soccer, goalkeeper, striker, midfielder, midfield, offside, premier league, grassroots football, penalty kick, first touch",
    weak: "pitch, goal, goals, match, ball, coach, team, training, boots, pass, league, player, players",
    search: "football training drills, soccer skills, football coaching, first touch drills",
  }),
  niche("basketball", {
    strong: "basketball, dribbling, free throw, free throws, jump shot, layup, nba, three-pointer, crossover, point guard",
    weak: "court, hoop, ball, shot, defence, defense, coach, drill, drills, handles",
    search: "basketball drills, how to shoot a basketball, ball handling, basketball training",
  }),
  niche("golf", {
    strong: "golf, golfer, golfers, fairway, bunker, handicap, putting green, tee box, backswing, slice, birdie, par three",
    weak: "swing, putt, putting, driver, iron, irons, club, clubs, ball, course, grip",
    search: "golf tips for beginners, how to fix a slice, golf swing drills, putting tips",
  }),
  niche("tennis and padel", {
    strong: "tennis, padel, pickleball, backhand, forehand, racket, racquet, topspin, drop shot, baseline",
    weak: "serve, court, net, match, grip, ball, volley, coach, doubles",
    search: "tennis tips, padel for beginners, pickleball rules, how to serve",
  }),
  niche("cycling", {
    strong: "cycling, cyclist, cyclists, puncture, inner tube, road bike, gravel bike, mountain bike, bikepacking, derailleur, cadence, ftp, zwift, saddle sore, e-bike",
    weak: "bike, bikes, ride, rides, rode, gears, saddle, climb, tyres, tires, helmet, chain, miles",
    search: "cycling for beginners, bike maintenance, road cycling tips, bikepacking gear",
  }),
  niche("swimming", {
    strong: "swimming, swimmer, freestyle, front crawl, breaststroke, backstroke, open water, cold water swimming, wild swimming, tumble turn",
    weak: "swim, pool, lane, lanes, goggles, kick, stroke, lengths, breathing, wetsuit",
    search: "how to swim front crawl, swimming tips, open water swimming, swim drills",
  }),
  niche("hiking", {
    strong: "hiking, hiker, hikers, trail, trails, summit, backpacking, wild camping, rucksack, waterproofs, national park, thru-hike, munro, munros",
    weak: "hike, hikes, mountain, mountains, boots, tent, camping, walk, walks, map, pack, view, miles",
    search: "hiking for beginners, best hiking trails, hiking gear, wild camping tips",
  }),
  niche("climbing", {
    strong: "climbing, climber, bouldering, boulder, belay, crag, chalk bag, crimps, crimp, climbing wall, lead climbing",
    weak: "climb, grip, route, routes, holds, fingers, chalk, shoes, wall, rope",
    search: "bouldering for beginners, climbing tips, grip strength, climbing technique",
  }),
  niche("martial arts", {
    strong: "jiu jitsu, jiu-jitsu, bjj, karate, boxing, boxer, muay thai, kickboxing, judo, taekwondo, sparring, mma, self defence, self defense",
    weak: "gloves, belt, mat, guard, punch, jab, rounds, gym, coach, ring, footwork",
    search: "boxing for beginners, BJJ tips, self defence basics, boxing workout",
  }),
  niche("fishing", {
    strong: "fishing, angler, anglers, carp, trout, bait, tackle box, fly fishing, lure, lures, bass fishing, casting",
    weak: "rod, river, lake, catch, hook, line, fish, boat, bank, tackle",
    search: "fishing for beginners, carp fishing tips, fly fishing, best bait",
  }),
  niche("skiing and snowboarding", {
    strong: "skiing, skier, snowboarding, snowboard, ski resort, piste, off-piste, apres ski, ski boots, chairlift, powder day",
    weak: "ski, skis, snow, slope, slopes, mountain, lift, season, bindings, goggles",
    search: "skiing for beginners, snowboarding tips, ski trip packing list",
  }),
  niche("dance", {
    strong: "choreography, choreographer, dancer, dancers, ballet, salsa, hip hop dance, contemporary dance, ballroom, tap dance, dance class, pirouette",
    weak: "dance, dancing, routine, music, count, counts, stage, studio, steps, partner",
    search: "easy dance tutorial, learn to dance, dance for beginners, salsa steps",
  }),

  /* ---------------------------- Making things -------------------------- */
  niche("knitting and crochet", {
    strong: "knitting, knit, knitted, crochet, crocheting, yarn, granny square, granny squares, cast on, purl, stitch marker, amigurumi, wool",
    weak: "stitch, stitches, needles, hook, pattern, patterns, jumper, sweater, scarf, blanket, row, rows",
    search: "crochet for beginners, knitting patterns, easy crochet projects, how to knit",
  }),
  niche("sewing", {
    strong: "sewing, sew, sewn, sewing machine, seam, seams, hem, hemming, overlocker, serger, zipper, seam allowance, quilting, quilt, dressmaking",
    weak: "fabric, thread, pattern, patterns, needle, zip, pins, stitch, lining, pocket, pockets",
    search: "sewing for beginners, easy sewing projects, how to hem trousers, sewing tips",
  }),
  niche("painting and drawing", {
    strong: "watercolour, watercolor, watercolours, watercolors, gouache, oil painting, acrylic paint, sketchbook, sketching, illustrator, illustration, procreate, charcoal drawing, life drawing, easel",
    weak: "paint, painting, brush, brushes, canvas, colour, color, draw, drawing, sketch, paper, shading, artist, art",
    search: "watercolour for beginners, drawing tips, sketchbook ideas, how to draw, Procreate tutorial",
  }),
  niche("pottery", {
    strong: "pottery, potter, clay, kiln, glaze, glazes, glazing, ceramics, ceramic, wheel throwing, hand building, slip, bisque",
    weak: "wheel, bowl, bowls, mug, mugs, studio, fire, firing, vase",
    search: "pottery for beginners, hand building pottery, wheel throwing, glaze ideas",
  }),
  niche("candles and soap", {
    strong: "candle making, soy wax, wick, wicks, soap making, cold process, lye, wax melts, fragrance oil, candles, candle",
    weak: "soap, wax, scent, jar, jars, pour, poured, pouring, pouring day, batch, labels, moulds, by hand, studio",
    search: "candle making for beginners, soap making, homemade candles, candle business",
  }),
  niche("jewellery", {
    strong: "jewellery, jewelry, silversmith, goldsmith, earrings, necklace, necklaces, gemstone, gemstones, beading, engagement ring, sterling silver",
    weak: "ring, rings, gold, silver, stone, stones, beads, chain, bench, solder, clasp",
    search: "handmade jewellery, jewellery making, how to clean jewellery, ring stacking",
  }),
  niche("lettering", {
    strong: "calligraphy, hand lettering, lettering, fountain pen, nib, brush pen, penmanship, bullet journal, journaling spread",
    weak: "ink, pen, pens, paper, letters, handwriting, journal, strokes",
    search: "calligraphy for beginners, hand lettering, bullet journal ideas, handwriting practice",
  }),
  niche("graphic design", {
    strong: "graphic design, graphic designer, typography, typeface, kerning, logo design, figma, canva, colour palette, color palette, brand identity, mockup",
    weak: "font, fonts, logo, logos, layout, design, designer, designers, poster, client, grid, brand",
    search: "graphic design tips, logo design process, Canva tips, font pairing",
  }),

  /* ---------------------------- Family and people ---------------------- */
  niche("parenting", {
    strong: "parenting, toddler, toddlers, tantrum, tantrums, potty training, screen time, nursery, sleep training, weaning, naptime, terrible twos, gentle parenting, school run, stay at home mum, stay at home mom",
    weak: "kids, kid, baby, babies, child, children, mum, mom, dad, bedtime, school, nap, playground, snack, son, daughter",
    search: "toddler tips, gentle parenting, tantrum help, activities for toddlers, mum life",
    angles: [["parenting teenagers", "teenager, teenagers, teen, teens, exams", "parenting teenagers, how to talk to teens"]],
  }),
  niche("homeschooling", {
    strong: "homeschool, homeschooling, homeschooled, home education, home ed, unschooling, curriculum, montessori",
    weak: "kids, lesson, lessons, maths, math, reading, school, learning, worksheet, worksheets",
    search: "homeschooling for beginners, homeschool routine, Montessori at home, home education",
  }),
  niche("relationships", {
    strong: "dating, first date, situationship, attachment style, breakup, break-up, marriage, married couples, couples therapy, divorce, hinge, tinder, red flag, red flags, love language, love languages",
    weak: "relationship, relationships, partner, ex, husband, wife, boyfriend, girlfriend, love, argument, trust, text back",
    search: "dating advice, relationship tips, how to get over a breakup, attachment styles",
    angles: [["dating", "dating, first date, hinge, tinder, situationship", "dating advice, first date ideas, dating app tips"]],
  }),
  niche("weddings", {
    strong: "wedding, weddings, bride, brides, groom, bridesmaid, bridesmaids, vows, seating plan, wedding planner, reception, engaged, bouquet, wedding dress",
    weak: "venue, guests, budget, cake, flowers, ceremony, dress, photographer, invitations, aisle",
    search: "wedding planning tips, wedding on a budget, wedding checklist, wedding ideas",
  }),
  niche("grief", {
    strong: "grief, grieving, bereavement, bereaved, funeral, widow, widowed, mourning, loss of a parent",
    weak: "died, death, loss, memories, anniversary, ashes, sorry",
    search: "coping with grief, what to say when someone dies, grief support",
  }),
  niche("teaching", {
    strong: "teacher, teachers, classroom, pupils, lesson plan, lesson plans, behaviour management, ofsted, marking, parents evening, teaching assistant, kindergarten, year six, third grade",
    weak: "students, school, lesson, lessons, class, term, kids, worksheet, desks, seating, head teacher",
    search: "teacher tips, classroom management, lesson ideas, new teacher advice",
  }),
  niche("student life", {
    strong: "university, uni, college dorm, dorm, freshers, student loan, dissertation, essay, essays, exam, exams, revision, studying, gcse, a-levels, flashcards, study tips",
    weak: "lecture, lectures, notes, library, deadline, deadlines, student, students, course, seminar",
    search: "study tips, revision tips, uni life, how to study for exams, essay writing tips",
  }),

  /* ---------------------------- Travel --------------------------------- */
  niche("travel", {
    strong: "travel, travelling, traveling, traveller, traveler, itinerary, passport, flight, flights, hostel, hostels, airport, jet lag, layover, carry-on, hand luggage, city break, solo travel, visa, budget airline",
    weak: "trip, trips, hotel, hotels, train, beach, city, country, packing, booked, airbnb, suitcase, abroad, tourist, holiday",
    search: "travel tips, cheap flights, packing list, solo travel, weekend city breaks",
    angles: [["solo travel", "solo travel, travelling alone, traveling alone, solo trip", "solo travel tips, solo female travel, best places to travel alone"], ["budget travel", "hostel, hostels, budget airline, cheap flights", "budget travel tips, cheap flights, hostel tips"]],
  }),
  niche("van life", {
    strong: "van life, vanlife, in a van, campervan, camper van, motorhome, van conversion, leisure battery, park up, solar panel",
    weak: "van, camper, road trip, parked, bed, roof, diesel, stove, travel",
    search: "van life for beginners, van conversion, campervan tips, road trip ideas",
  }),

  /* ---------------------------- Tech ----------------------------------- */
  niche("coding", {
    strong: "coding, javascript, typescript, python, developer, developers, programmer, programming, debugging, pull request, react, css, html, github, stack overflow, software engineer, bootcamp, api",
    weak: "code, bug, bugs, function, server, database, deploy, junior, app, terminal, git",
    search: "learn to code, Python for beginners, web developer tips, coding projects, junior developer",
  }),
  niche("tech reviews", {
    strong: "iphone, android, macbook, airpods, headphones, smartwatch, smartphone, usb-c, unboxing, processor, pixel phone, noise cancelling, megapixels, gadget, gadgets",
    weak: "phone, laptop, camera, battery, charger, screen, specs, apple, samsung, tablet, keyboard, update, software, last year's model, settings",
    search: "tech reviews, best phone, iPhone tips, best headphones, gadgets worth buying",
  }),
  niche("online safety", {
    strong: "phishing, hacker, hackers, hacked, vpn, two factor, two-factor, password manager, data breach, malware, scammers, identity theft, cybersecurity, cyber security, ransomware",
    weak: "password, passwords, scam, scams, privacy, link, links, account, bank, security",
    search: "online safety tips, how to spot a scam, password tips, cybersecurity basics",
  }),
  niche("spreadsheets", {
    strong: "spreadsheet, spreadsheets, excel, google sheets, pivot table, pivot tables, vlookup, xlookup, formula, formulas, sql, power bi, conditional formatting",
    weak: "cell, cells, column, columns, row, rows, data, chart, charts, dashboard, sheet",
    search: "Excel tips, Google Sheets tutorial, spreadsheet templates, Excel formulas",
  }),
  niche("photography", {
    strong: "photography, photographer, photographers, photograph, photographs, photographed, photographing, aperture, shutter speed, lightroom, photoshoot, raw files, golden hour, depth of field, mirrorless, portraits, composition",
    weak: "camera, cameras, lens, lenses, photo, photos, light, window light, iso, shoot, shot, edit, editing, preset, presets, flash, client, shadows, highlights, subject, slider, frame, weddings",
    search: "photography tips, phone photography, portrait photography, Lightroom editing, camera settings",
  }),
  niche("filmmaking", {
    strong: "filmmaking, filmmaker, videographer, premiere pro, capcut, davinci resolve, colour grading, color grading, gimbal, storyboard, shot list, screenplay, cinematography, voiceover",
    weak: "filming, footage, editing, edit, lens, tripod, camera, cut, cuts, scene, sound, lighting, video",
    search: "video editing tips, CapCut tutorial, filmmaking for beginners, cinematic video",
  }),
  niche("gaming", {
    strong: "gaming, gamer, gamers, xbox, playstation, nintendo, twitch, minecraft, fortnite, zelda, speedrun, speedrunning, esports, boss fight, side quest, indie game",
    weak: "game, games, console, controller, level, levels, boss, steam, stream, player, players, quest",
    search: "gaming tips, best indie games, cosy games, game reviews",
  }),
  niche("podcasting", {
    strong: "podcast, podcasts, podcasting, podcaster, show notes, rss feed, interview guests, listeners",
    weak: "episode, episodes, mic, microphone, guest, guests, audio, recording, editing, intro",
    search: "how to start a podcast, podcast tips, podcast equipment, podcast ideas",
  }),

  /* ---------------------------- Arts and ideas ------------------------- */
  niche("guitar", {
    strong: "guitar, guitars, guitarist, chords, barre chord, barre chords, strumming, fretboard, riff, riffs, fingerpicking, ukulele, capo",
    weak: "chord, strings, string, amp, song, songs, practice, pick, scale, scales, tuning",
    search: "guitar for beginners, easy guitar songs, guitar chords, how to play guitar",
  }),
  niche("piano", {
    strong: "piano, pianist, sight reading, arpeggio, arpeggios, sheet music, metronome, left hand part",
    weak: "keys, scales, scale, chords, practice, song, songs, notes, hands, pedal",
    search: "piano for beginners, easy piano songs, how to read music, piano practice tips",
  }),
  niche("singing", {
    strong: "singing, singer, singers, vocal coach, vocal cords, falsetto, vibrato, head voice, chest voice, high notes, choir",
    weak: "sing, voice, pitch, breath, warm-up, warm up, song, songs, throat, notes, range",
    search: "singing tips, vocal warm ups, how to sing high notes, singing for beginners",
  }),
  niche("music production", {
    strong: "music producer, producing music, ableton, logic pro, fl studio, mixing, mastering, synth, synths, sample pack, 808, 808s, drum pattern, compressor, sidechain, songwriting, songwriter",
    weak: "beat, beats, track, tracks, bass, vocals, drums, song, songs, plugin, studio, loop, melody, lyrics",
    search: "music production tips, how to make beats, mixing vocals, songwriting tips",
  }),
  niche("books", {
    strong: "novel, novels, booktok, bookstagram, bookshop, bookshops, audiobook, audiobooks, paperback, hardback, book club, kindle, tbr, plot twist, romantasy, memoir",
    weak: "book, books, author, authors, chapter, chapters, reading, read, reader, readers, library, fantasy, romance, pages, story, series",
    search: "book recommendations, books to read, book club picks, best thrillers, book reviews",
  }),
  niche("writing", {
    strong: "manuscript, first draft, screenwriting, screenwriter, writer's block, writers block, self publishing, self-publishing, literary agent, beta readers, nanowrimo, word count, protagonist, short story",
    weak: "writing, writer, writers, draft, drafts, novel, character, characters, editor, chapter, plot, dialogue, publish, published",
    search: "writing tips, how to write a novel, writer's block, self publishing tips",
  }),
  niche("film and TV", {
    strong: "movie, movies, cinema, box office, screenplay, director's cut, netflix, sitcom, horror film, film review, oscars, remake, sequel",
    weak: "film, films, series, episode, scene, scenes, director, actor, actors, character, watch, watched, ending, trailer",
    search: "movie recommendations, what to watch, film reviews, best series on Netflix",
  }),
  niche("history", {
    strong: "history, historian, historians, medieval, roman empire, romans, victorian, victorians, tudor, tudors, archaeology, archaeologist, world war, ancient egypt, dynasty, archives, century, centuries",
    weak: "king, queen, war, battle, empire, castle, museum, ancient, letters, died, built",
    search: "history facts, medieval history, British history, history explained",
  }),
  niche("language learning", {
    strong: "learning english, learning spanish, learning french, learning german, learning italian, learning japanese, learning korean, learning portuguese, learning arabic, learning mandarin, learned english, learned spanish, learning a language, new language, another language, your accent, language learning, learn spanish, learn french, learn english, learn german, learn italian, learn japanese, learn korean, duolingo, conjugation, subjunctive, native speaker, native speakers, fluent, fluency, polyglot, ielts, pronunciation",
    weak: "grammar, vocabulary, verb, verbs, phrase, phrases, accent, word, words, tense, spanish, french, german, italian, language, languages",
    search: "language learning tips, speaking practice, how to learn a language, useful phrases",
    angles: [
      ["learning English", "english", "learn English, English speaking practice, English accent"],
      ["learning Spanish", "spanish", "learn Spanish, Spanish for beginners, Spanish phrases"],
      ["learning French", "french", "learn French, French for beginners, French phrases"],
      ["learning German", "german", "learn German, German for beginners"],
      ["learning Italian", "italian", "learn Italian, Italian for beginners"],
    ],
  }),
  niche("science", {
    strong: "physics, physicist, chemistry, chemist, biology, biologist, marine biologist, octopus, octopuses, species, fossil, fossils, astronomy, astronomer, neuroscience, neuroscientist, black hole, black holes, molecule, molecules, dna, telescope, quantum, evolution",
    weak: "scientist, scientists, experiment, experiments, atoms, atom, planet, planets, space, study, studies, lab, brain, data, research",
    search: "science explained, space facts, physics for beginners, science experiments",
  }),
  niche("faith", {
    strong: "scripture, bible, gospel, church, jesus, sermon, pastor, quran, qur'an, ramadan, prayer, prayers, psalm, psalms, torah, shabbat, worship, devotional",
    weak: "faith, god, pray, praying, verse, spirit, blessed, grace, mosque, fasting, soul",
    search: "daily devotional, Bible verses, prayer for anxiety, faith encouragement",
  }),
  niche("astrology and tarot", {
    strong: "astrology, astrologer, zodiac, horoscope, birth chart, mercury retrograde, retrograde, tarot, rising sign, moon sign, scorpio, capricorn, sagittarius, aquarius, virgo",
    weak: "leo, gemini, libra, pisces, aries, taurus, cards, moon, energy, reading, sign, signs",
    search: "birth chart explained, tarot reading, zodiac signs, mercury retrograde",
  }),

  /* ---------------------------- Animals and wheels --------------------- */
  niche("dog training", {
    strong: "puppy, puppies, dog training, dog trainer, leash, recall training, crate training, reactive dog, kibble, loose lead, separation anxiety, barking, dog, dogs",
    weak: "lead, treats, treat, walk, walks, sit, bark, vet, breed, breeds, rescue, tail, park, cocker, labrador",
    search: "puppy training tips, loose lead walking, reactive dog help, crate training, dog training at home",
  }),
  niche("cats", {
    strong: "cat, cats, kitten, kittens, litter box, litter tray, scratching post, catnip, feline",
    weak: "vet, purr, purring, whiskers, toy, toys, food, claws, rescue, sofa",
    search: "cat care tips, new kitten checklist, why does my cat, litter box tips",
  }),
  niche("horses", {
    strong: "horse, horses, equestrian, dressage, showjumping, paddock, farrier, girth, stables, pony, ponies, canter",
    weak: "riding, ride, saddle, stable, trot, hooves, reins, yard, lesson",
    search: "horse riding for beginners, horse care, dressage tips, groundwork exercises",
  }),
  niche("cars", {
    strong: "mechanic, mechanics, gearbox, oil change, brake pads, engine light, mot, horsepower, mileage, clutch, catalytic converter, electric car, ev charger, detailing, spark plugs",
    weak: "car, cars, engine, garage, tyre, tyres, tire, tires, brakes, dealer, fuel, petrol, gas, drive, wheel",
    search: "car maintenance tips, used car buying tips, car detailing, engine light on",
  }),
  niche("motorbikes", {
    strong: "motorbike, motorbikes, motorcycle, motorcycles, biker, bikers, harley, ducati, countersteering, full-face helmet",
    weak: "helmet, ride, riding, gear, gloves, throttle, clutch, leathers, engine",
    search: "motorcycle for beginners, motorbike tips, riding gear, bike maintenance",
  }),
];
