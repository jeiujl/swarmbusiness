# How the model works

CityGap answers two questions. Which businesses is a neighborhood missing? And what would happen if one of them opened in this vacant storefront? This document gives the method and its formulas, every assumption with its value and the reason for it, one storefront worked out in full, and a list of [what the model does not do](#what-the-model-does-not-do).

Three things to know before you rely on a result:

- **The demo data is modeled.** Toronto's neighborhood outlines, streets and transit lines come from the city's open data, and its neighborhood profiles set the rough scale of the population figures. Spending, shops, storefronts and rents are invented. None of it is an official statistic. [DATA.md](DATA.md) lists the sources and shows how to bring your own data.
- **The assumptions are judgment.** They are set to land where a Toronto retail broker would expect them. They were not fitted to sales records, and none of them is quoted from a published source.
- **The arithmetic is fixed.** Nothing is random and nothing was learned from data, so the same input always gives the same answer. The app shows the sums behind each figure under "How this was calculated", and you can redo them with a calculator.

Money is in Canadian dollars. Spending, sales and rents are for one year.

## The method in short

To test a business type in a storefront, the model does five things:

1. It adds up what the households and workers within reach spend at that kind of business. People count for less the farther away they are.
2. It subtracts what the shops already there can serve. The rest is unmet spending.
3. It gives the new store a share of the unmet spending, a little of what existing shops sell today, and a few of the transit riders who pass the door.
4. It caps those sales at what the floor space can sell.
5. It takes off running costs and rent. What is left decides how soon the fit-out is repaid, how much rent the business could pay, and what that is worth to the landlord.

It repeats this for seven business types and ranks them. The neighborhood view uses the same people, spending and shops, but counts only what is inside the neighborhood's border.

## How to read the tables

Every setting has its name in the code under its label, such as `referenceIncome`. A star stands for the row: in the row for groceries, `categories.*.localShare` is `categories.groceries.localShare`. A `(type)` stands for the business type that the row names. All of them are in [`src/lib/engine/assumptions.ts`](../src/lib/engine/assumptions.ts). A test reads these tables and fails when a value here is not the one the model uses.

## Neighborhoods

### What people spend

```
income adjustment = (median household income ÷ reference income) ^ income effect,
                    kept between a lowest and a highest value
residents         = households × spending per household × income adjustment
workers           = people who work there × spending per worker     (restaurants and coffee only)
local demand      = residents + workers
```

Spending per household comes from the spending table. It is what a household there would spend at the reference income, so it can reflect the size and age of households while the income adjustment does the rest. A neighborhood without a row in that table gets the default below, and one without an income gets an adjustment of 1.

| Category | Spending per household<br>`categories.*.defaultSpend` | Income effect<br>`categories.*.incomeElasticity` | Spent close to home<br>`categories.*.localShare` | Why |
| --- | ---: | ---: | ---: | --- |
| Groceries | $8,200 | 0.32 | 88% | Everyone eats, whatever they earn, and most people shop near home. The rest goes to warehouse stores, stores on the way and delivery. |
| Restaurants and coffee | $3,400 | 0.72 | 35% | Eating out grows with income, and most of it happens elsewhere: downtown, near work, where friends live. |
| Fitness and recreation | $760 | 0.85 | 68% | The easiest category to give up, so it follows income most closely. A gym has to be near, but courts, pools and classes draw people across the city. |
| Personal care and clinics | $1,650 | 0.6 | 62% | What households and their insurers pay, without public health care. Many people keep the dentist or hairdresser they know. |
| Laundry and household services | $640 | −0.15 | 70% | The one category that shrinks as income grows, because more homes have a washer. |
| Pharmacy | $1,150 | 0.18 | 80% | Prescriptions follow age and health more than income, and people fill them near home. |
| Childcare | $1,180 | 0.4 | 74% | An average over all households, most of which have no small child. Some parents choose a place near work. |

An income effect of 0.5 means that 10% more income buys about 5% more. The part that is not spent close to home always leaves, whatever opens there.

| Setting | Value | Why |
| --- | ---: | --- |
| Income that leaves spending unchanged<br>`referenceIncome` | $84,000 | The middle of the demo's neighborhoods, so about half are adjusted up and half down. |
| Lowest income adjustment<br>`incomeAdjustmentBounds.min` | 0.72 | Households with little money still buy food and medicine. |
| Highest income adjustment<br>`incomeAdjustmentBounds.max` | 1.55 | A household with three times the income does not eat out three times as often. |
| Spending per worker on a day at work<br>`worker.dailySpend` | $11.50 | A coffee and a snack on most days, a bought lunch on some. |
| Working days in a year<br>`worker.workdays` | 230 | Five days a week, less holidays, vacation and sick days. |
| Share of working days spent on site<br>`worker.attendance` | 62% | About three days in five. |

### What shops there can sell

```
what a shop can sell = sales for its category and size × how its format compares
local supply         = the sum over all shops in the neighborhood
```

The model does not know what any shop sells. It assumes that a shop could sell about as much as others of its category, size and format, and it takes three sizes because a size is far easier to find out than sales.

| Category | Small<br>`categories.*.capacity.small` | Medium<br>`categories.*.capacity.medium` | Large<br>`categories.*.capacity.large` | Why |
| --- | ---: | ---: | ---: | --- |
| Groceries | $3,200,000 | $16,000,000 | $42,000,000 | A corner grocer, a neighborhood store and a full supermarket. |
| Restaurants and coffee | $1,200,000 | $3,000,000 | $7,000,000 | A small independent, a full dining room and a very large one. |
| Fitness and recreation | $800,000 | $2,400,000 | $5,600,000 | A few hundred members, a standard club and a large one with a pool. |
| Personal care and clinics | $1,100,000 | $3,000,000 | $6,500,000 | A practice with a few rooms, a group practice and a medical center. |
| Laundry and household services | $650,000 | $1,500,000 | $3,000,000 | A neighborhood shop, a busy one and a plant that also serves other shops. |
| Pharmacy | $2,100,000 | $4,800,000 | $8,600,000 | An independent, a chain store and a large chain store that sells much besides medicine. |
| Childcare | $1,000,000 | $2,200,000 | $4,200,000 | About 55, 120 and 225 places at the daily fee used below. |

Formats differ in two ways: how much they sell for their size, and how directly they compete with the business type the simulator would open.

| Format | Sales against a full format<br>`segmentCapacity.*` | Business type it meets | How directly it competes<br>`uses.(type).competesWith.*` | Why |
| --- | ---: | --- | ---: | --- |
| Supermarket | 100% | Small-format grocery | 100% | The full format. It sells everything a small grocery does. |
| Small grocer | 100% | Small-format grocery | 100% | The same trip in a smaller store. |
| Fruit and vegetable shop | 75% | Small-format grocery | 85% | Covers most of a fresh-food trip, with fewer goods on the shelf. |
| Specialty food | 55% | Small-format grocery | 55% | A butcher or cheese shop replaces part of the basket. |
| Convenience store | 40% | Small-format grocery | 45% | Snacks, drinks and basics between larger trips. |
| Café | 45% | Coffee shop | 100% | Small sales per visit keep it below a restaurant of the same size. Competes head to head. |
| Bakery café | 55% | Coffee shop | 75% | Part of what it sells is bread and cake to take home. |
| Restaurant | 100% | Coffee shop | 6% | The full format. It sells coffee mostly at the end of a meal. |
| Takeout | 75% | Coffee shop | 10% | Quick food and few seats. Some customers would otherwise buy a coffee and a snack. |
| Bar | 105% | Coffee shop | Not at all | Drinks raise sales per seat. It is busy when coffee shops are closed. |
| Gym | 100% | Gym | 100% | The full format. |
| Fitness studio | 55% | Gym | 55% | Classes only, for fewer people at a time. About half its members would consider a gym. |
| Martial arts | 45% | Gym | 30% | Small groups at fixed hours, and a different habit for most members. |
| Recreation | 105% | Gym | 35% | Climbing, courts and pools. Only part of it replaces a gym. |
| Medical clinic | 110% | Specialty clinic | 70% | Several practitioners share the rooms. Part of what it does is general care. |
| Dental clinic | 115% | Specialty clinic | 90% | High fees for its size. |
| Physiotherapy | 85% | Specialty clinic | 100% | The kind of clinic the simulator has in mind. |
| Optical | 80% | Specialty clinic | 70% | Partly care, partly a shop for glasses. |
| Hair and nails | 60% | Specialty clinic | Not at all | Personal care, but not a clinic. |
| Barber | 40% | Specialty clinic | Not at all | Personal care, but not a clinic. |
| Spa | 70% | Specialty clinic | 15% | Massage overlaps a little. |
| Laundromat | 100% | Laundromat | 100% | The full format. |
| Dry cleaner | 95% | Laundromat | 25% | Many also wash and fold. |
| Tailor and alterations | 45% | Laundromat | Not at all | A household service that washes nothing. |
| Repairs | 60% | Laundromat | Not at all | A household service that washes nothing. |
| Pharmacy | 100% | Pharmacy | 100% | The only format in its category. |
| Childcare center | 100% | Childcare center | 100% | The full format. |
| Preschool | 75% | Childcare center | 80% | Shorter days, and only for older children. |
| After-school program | 55% | Childcare center | 40% | A few hours a day, for children who are already in school. |

### What stays and what leaves

```
spent close to home = local demand × share spent close to home
won by shops here   = the smaller of local supply and spent close to home
gap                 = local demand − won by shops here
leakage             = gap ÷ local demand
winnable spending   = spent close to home − won by shops here
supply against demand close to home = local supply ÷ spent close to home
```

Leakage is never zero, because some spending always leaves. About two thirds of restaurant spending leaves even a street full of restaurants. Winnable spending leaves that part out, so use it, not leakage, to judge the size of an opportunity.

| Setting | Value | Why |
| --- | ---: | --- |
| Underserved below this supply against demand<br>`supply.underservedBelow` | 70% | With almost a third of the spending unserved, a new shop does not have to take customers from others. |
| Full above this supply against demand<br>`supply.fullAbove` | 105% | A small margin above exactly enough. |

### Opportunity score

Each category gets 0 to 100 points from five parts. A part earns nothing at one end of its range, all its points at the other, and a straight line in between.

| Part | Most points<br>`score.weights.*` | No points at<br>`score.ranges.*.from` | All points at<br>`score.ranges.*.to` | Why |
| --- | ---: | ---: | ---: | --- |
| Size of the winnable gap | 30 points | 0 shops | 3 shops | Winnable spending, counted in medium shops of the category. The size of the prize matters most, and room for three is more than one developer takes on. |
| Spending that leaves | 25 points | 0% | 80% | Winnable spending as a share of what is spent close to home. It shows how badly served people are, in a small neighborhood as well as a large one. |
| Population growth | 15 points | 0% | 18% | Growth over five years. New residents have no fixed habits yet. The demo's fastest-growing neighborhoods reach 18%. |
| Vacant storefronts | 10 points | 0 units | 4 units | A gap can only be filled where a unit is free. More than four adds little choice. |
| Room left by competitors | 20 points | 130% | 30% | Supply against demand close to home. Shops with room to spare can win spending back faster than a new one can open. |

The second and the last part both read supply against demand, so together they are 45 points for how poorly people are served today. They differ once there is enough: the second part stops at zero, and the last one keeps falling until supply is 30% above demand.

```
neighborhood score = weight × score of its best category
                     + (1 − weight) × average score of all seven, weighted by local demand
```

| Setting | Value | Why |
| --- | ---: | --- |
| Weight of the best category<br>`score.bestCategoryWeight` | 50% | One large gap makes a neighborhood worth a visit, even where everything else is well served. |

### Room for new shops

This is the list under "Missing here". A category can be short of restaurants and still have enough coffee shops, so the model counts only the part of the category that belongs to one business type.

```
spent at this type   = spent close to home × the type's share of the category
served by shops here = the sum of what each shop can sell × how directly it competes
left for a new shop  = spent at this type − served by shops here,
                       at least 0 and at most the category's winnable spending
room                 = left for a new shop ÷ sales of a full store of the usual size
```

Only whole stores count as room. A type is listed when its category is not full and enough is left to fill the smallest store of its kind. Types with room for the most stores come first.

| Business type | Share of the category<br>`uses.*.shareOfCategory` | A shop of unknown format competes<br>`uses.*.defaultCompetition` | Why |
| --- | ---: | ---: | --- |
| Coffee shop | 17% | 25% | About a sixth of what people spend on eating and drinking out. Most shops in the category are restaurants. |
| Gym | 65% | 60% | The rest goes to classes, courts and pools. |
| Small-format grocery | 100% | 90% | It competes for every food purchase. |
| Specialty clinic | 62% | 45% | The rest is hair, nails and beauty. |
| Laundromat | 56% | 45% | The rest is dry cleaning, alterations and repairs. |
| Pharmacy | 100% | 100% | The category is pharmacies. |
| Childcare center | 90% | 85% | The rest is care after school. |

`npm run calibrate` prints these shares beside the ones that follow from the shops in the data. They should be close.

## Storefronts

### Who comes

```
travel factor            = 1 + extra distance without transit × (1 − transit score ÷ 100)
interest halves over     = half distance × travel factor
nobody comes from beyond = limit × travel factor
weight                   = 0.5 ^ (distance ÷ half distance), and 0 beyond the limit
```

Each neighborhood spreads its people and jobs evenly over about 48 points inside its outline. The model measures the straight line from the storefront to every point, in this neighborhood and in the ones around it, and counts the households and workers at that point for its weight. A household at the half distance counts half, one twice as far a quarter. The distances below are for a neighborhood with the best transit, where the travel factor is 1.

| Business type | Interest halves over<br>`uses.*.halfDistanceM` | Nobody comes from beyond<br>`uses.*.maxDistanceM` | Why |
| --- | ---: | ---: | --- |
| Coffee shop | 260 m | 1,000 m | Three minutes on foot. Few people cross a neighborhood for an everyday coffee. |
| Gym | 620 m | 2,600 m | Eight minutes on foot. Members come several times a week, so a long trip ends the membership. |
| Small-format grocery | 560 m | 2,200 m | Seven minutes on foot. Bags are heavy, and most people pass another food store on the way. |
| Specialty clinic | 820 m | 3,200 m | Ten minutes on foot. People go a few times a year and travel for the right practitioner. |
| Laundromat | 380 m | 1,500 m | Five minutes on foot, carrying the laundry. |
| Pharmacy | 480 m | 1,900 m | Six minutes on foot. Pharmacies resemble each other, so the closest tends to win. |
| Childcare center | 640 m | 2,600 m | Eight minutes on foot, twice a day, often on the way to work. |

The limit is about four times the half distance. Interest is down to about 6% there, so little is lost by stopping.

| Setting | Value | Why |
| --- | ---: | --- |
| Extra distance where there is no transit<br>`reach.carBonus` | 90% | Most trips are by car there, and people cover almost twice the distance. |
| Transit score of an unknown neighborhood<br>`reach.unknownTransitScore` | 50 | The middle of the scale. |

### Spending within reach

```
residents = the sum over all points of
            weight × households × spending per household × income adjustment
            × the type's share of the category × share spent close to home
workers   = the sum over all points of weight × people who work there × spending per nearby worker
spending within reach = residents + workers
```

| Business type | Spending per nearby worker<br>`uses.*.workerSpend` | Why |
| --- | ---: | --- |
| Coffee shop | $430 | About one visit a week. |
| Gym | $42 | About six visits a year. A few people train near work, and most never do. |
| Small-format grocery | $190 | One basket on the way home about every eight weeks. |
| Specialty clinic | $58 | One appointment near work about every 20 months. |
| Laundromat | $0 | People do their laundry near home. |
| Pharmacy | $64 | One or two purchases a year. |
| Childcare center | $36 | As if one worker in 500 had a child in care near work. |

### Unmet spending

```
shops here can serve = the sum over all shops within the limit of
                       what the shop can sell × how directly it competes × its weight by distance
already served       = the smaller of that and the spending within reach
unmet spending       = spending within reach − already served
```

A shop's weight falls with distance the same way a household's does. Unlike the neighborhood view, this one looks across borders.

| Setting | Value | Why |
| --- | ---: | --- |
| Named as a competitor from this directness<br>`competitors.namedFrom` | 30% | A restaurant takes a little from a coffee shop, but nobody would call it a competitor. It still counts in the sum. |
| Competitors named, closest first<br>`competitors.listed` | 8 | Enough to know the street by. The others count too. |

### What one store could sell

```
frontage factor     = 1 + how much sales depend on frontage × (frontage − 1)
size factor         = (space leased ÷ ideal size) ^ small store effect, at most 1
riders passing      = riders a day at the closest stop × 0.5 ^ (distance to it ÷ half distance)

from unmet spending = unmet spending × share one store wins × frontage factor × size factor
from shops here     = spending already served × share won from them × frontage factor × size factor
from transit riders = riders passing × share who stop in × average sale × days open × frontage factor
demand supports     = the three together

the space can sell  = space leased × sales per square foot of a full store that size
base case sales     = the smaller of what demand supports and what the space can sell
```

| Business type | Share of unmet spending one store wins<br>`uses.*.unmetCapture` | Share won from shops here<br>`uses.*.competitorCapture` | Depends on frontage<br>`uses.*.streetReliance` | Riders who stop in<br>`uses.*.transitStopRate` | Why |
| --- | ---: | ---: | ---: | ---: | --- |
| Coffee shop | 27% | 7% | 100% | 0.45% | Chosen in passing, so the street decides. Regulars are easy to win over. |
| Gym | 32% | 6% | 30% | 0.06% | People compare two or three gyms before they join. A sign helps, but they look it up. |
| Small-format grocery | 28% | 3.5% | 50% | 0.12% | One small store fills part of the weekly shop. People rarely leave the supermarket they know. |
| Specialty clinic | 15% | 4% | 25% | 0.02% | One practice covers one kind of care. Referrals and trust fill it, not the window. |
| Laundromat | 60% | 8% | 40% | 0.01% | There are few to choose from, so the first one nearby takes most of the unmet need. |
| Pharmacy | 50% | 6% | 60% | 0.07% | The closest one tends to win, but moving a prescription takes effort. |
| Childcare center | 33% | 4% | 10% | 0% | Places fill from waiting lists. Nobody picks one on the way to the train. |

| Business type | Smallest size<br>`uses.*.size.min` | Ideal size<br>`uses.*.size.ideal` | Largest size<br>`uses.*.size.max` | Sales per sq ft at the smallest<br>`uses.*.salesPsf.smallest` | Sales per sq ft at the largest<br>`uses.*.salesPsf.largest` | Why |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Coffee shop | 450 sq ft | 1,250 sq ft | 2,400 sq ft | $1,050 | $620 | From a counter to a café with seats. Seats sell less than the counter does. |
| Gym | 2,800 sq ft | 6,500 sq ft | 16,000 sq ft | $235 | $125 | Machines and changing rooms need space. Larger clubs add courts and pools. |
| Small-format grocery | 1,800 sq ft | 9,000 sq ft | 20,000 sq ft | $980 | $740 | Large enough for a full basket, small enough for a main street. Small stores keep only what sells fast. |
| Specialty clinic | 900 sq ft | 2,200 sq ft | 5,000 sq ft | $760 | $540 | Two to a dozen treatment rooms. Larger practices add waiting and staff rooms. |
| Laundromat | 900 sq ft | 1,900 sq ft | 3,600 sq ft | $320 | $220 | Limited by how many loads a machine turns in a day. |
| Pharmacy | 1,100 sq ft | 3,200 sq ft | 9,000 sq ft | $1,150 | $800 | Prescriptions sell from a small counter. The shelves around it sell less. |
| Childcare center | 2,400 sq ft | 5,200 sq ft | 10,000 sq ft | $250 | $235 | About 75 sq ft for each child, halls and washrooms included. |

Between the smallest and the largest size, sales per square foot follow the logarithm of the size, so each doubling of the space lowers them by the same amount.

| Frontage | Walk-in sales against a main street unit<br>`frontage.*` | Why |
| --- | ---: | --- |
| Corner | 1.1 | Glass on two sides and two streets of people passing. |
| Main street | 1 | The one the others are measured against. |
| Side street | 0.78 | Few people pass who were not coming anyway. |
| Condo podium | 0.92 | New and clean, but often set back and shared with a lobby. |
| Plaza | 0.96 | Parking at the door brings drivers and hides the window. |
| Mall | 1.04 | A steady flow of people who came to shop. |
| Transit concourse | 1.1 | Everyone who changes trains walks by. |
| Standalone building | 1 | Easy to see from every side, with no neighbors to share customers with. |

| Setting | Value | Why |
| --- | ---: | --- |
| Small store effect<br>`space.smallStorePull` | 0.5 | Four times the space draws twice the share, so a store of half the ideal size still wins about 70%. |
| Largest unit a tenant leases whole, against its largest size<br>`space.absorbUpTo` | 115% | Most tenants would rather take a little too much space than pay for a wall. In a larger unit it leases its largest size and the unit has to be divided. |
| Smallest part of a unit a type can fill<br>`space.minShare` | 20% | Below this, the deal is about the rest of the unit. The type is ruled out. |
| Riders passing the door halve over<br>`transit.halfDistanceM` | 140 m | Less than two minutes from the stop. Riders notice what is on their way. |
| No riders from beyond<br>`transit.maxDistanceM` | 700 m | Five times the half distance, where 3% of the riders are left. |

### Visits, and the low and high cases

```
visits a day = base case sales ÷ average sale ÷ days open
low case     = base case sales × low
high case    = base case sales × high
```

Residents, workers and transit riders share the visits the way they share the spending.

| Business type | Average sale<br>`uses.*.ticket` | Days open<br>`uses.*.daysOpen` | Low case<br>`uses.*.revenueBand.low` | High case<br>`uses.*.revenueBand.high` | Why |
| --- | ---: | ---: | ---: | ---: | --- |
| Coffee shop | $8.25 | 360 | 78% | 124% | A drink, and something to eat with about every second one. The people behind the counter make the difference, so the range is wide. |
| Gym | $7.40 | 360 | 80% | 122% | About $64 a month for a member who comes twice a week. |
| Small-format grocery | $28.50 | 362 | 84% | 116% | A basket for a day or two. |
| Specialty clinic | $96 | 270 | 80% | 120% | One appointment, whoever pays for it. Five days a week and some Saturdays. |
| Laundromat | $13.50 | 364 | 84% | 118% | Two washes and a dry. |
| Pharmacy | $39 | 358 | 84% | 115% | A prescription or a small basket. |
| Childcare center | $74 | 250 | 86% | 112% | One child for one day, before any subsidy. Fees are known in advance and places are limited, so the range is narrow. |

The low and high cases stand for a weak and a good operator in the same unit. They do not say how wrong the model could be.

### Rent, fit-out and payback

```
rent for the year   = (asking rent + additional rent) × space leased
share of sales      = rent for the year ÷ base case sales
fit-out             = cost per square foot for a finished shell × condition × space leased
cash left in a year = base case sales × cash margin before rent − rent for the year
payback in months   = fit-out ÷ cash left in a year × 12
```

Additional rent is property tax, insurance and maintenance. The cash margin is what is left of sales after stock, staff and every cost except rent. Fit-out is construction, fixtures and equipment. It does not include opening stock or working capital.

| Business type | Cash margin before rent<br>`uses.*.marginBeforeRent` | Healthy rent, bottom<br>`uses.*.rentRatio.low` | Healthy rent, top<br>`uses.*.rentRatio.high` | Fit-out per sq ft<br>`uses.*.fitOutPsf` | Why |
| --- | ---: | ---: | ---: | ---: | --- |
| Coffee shop | 26% | 8% | 14% | $225 | Coffee is cheap and staff are not. Plumbing, power and a bar in a small space make each square foot expensive. |
| Gym | 42% | 15% | 27% | $118 | No stock and few staff, so more of its sales can go to rent. Floors, showers and machines are spread over a large space. |
| Small-format grocery | 11.8% | 3% | 6.2% | $175 | Thin margins on high sales, so a small change in rent decides. Refrigeration is the largest part of the fit-out. |
| Specialty clinic | 21% | 6% | 11% | $245 | Most of the fee goes to the practitioner. Treatment rooms need plumbing, power and quiet walls. |
| Laundromat | 50% | 15% | 26% | $215 | Hardly any staff. The machines are most of the fit-out. |
| Pharmacy | 11.5% | 3% | 6% | $155 | Medicine is expensive to buy in. The fit-out is shelves, a counter and a small dispensary. |
| Childcare center | 31% | 10% | 19% | $170 | The law sets how many staff each group needs, and they are the main cost. Washrooms, a kitchen and safe doors add to the fit-out. |

At a healthy rent, a pharmacy or a grocery keeps about 6% to 9% of its sales and a laundromat 24% to 35%, before interest and income tax. The other types lie between.

| Condition | Fit-out against a finished shell<br>`condition.*` | Why |
| --- | ---: | --- |
| Bare shell | 118% | No floor, ceiling, washroom or heating yet. |
| Finished shell | 100% | The one the others are measured against. |
| Previously fitted | 76% | Plumbing, power and walls can be used again. |
| Move-in ready | 55% | Most of the last tenant's work stays. Signs, equipment and paint do not. |

### The rent a business could pay

```
comfortable rent      = the smaller of
                          base case sales × healthy top
                          base case sales × cash margin before rent − fit-out ÷ 48 × 12
                        ÷ space leased − additional rent
the most it could pay = the same with healthy top × 125% and 84 months
```

Both are net rents per square foot. The first keeps a business a strong fit, and the second keeps it workable, by the rules that follow.

### Strong, workable, weak or ruled out

| Result | When |
| --- | --- |
| Ruled out | The zoning does not allow it, the unit is smaller than its smallest size, or it would fill too little of the unit. |
| Strong fit | It passes every test. Rent takes no more of sales than the healthy top, the fit-out is repaid in 48 months, there is unmet spending within reach, the zoning allows it without an approval, and it takes the whole unit. |
| Workable | It misses at least one of those tests, but the fit-out is repaid in 84 months and rent takes no more than 125% of the healthy top. |
| Weak fit | It misses by more. |

| Setting | Value | Why |
| --- | ---: | --- |
| Longest payback of a strong fit<br>`viability.strongPayback` | 48 months | Repaid a year before a typical five-year first lease ends. |
| Longest payback of a workable fit<br>`viability.workablePayback` | 84 months | About the longest term a lender gives for work on a leased space. |
| Highest rent of a workable fit, against the healthy top<br>`viability.rentStretch` | 125% | About what a rent-free period or a stepped rent can make up for. |

Shares are compared to a tenth of a percent and paybacks to a month, the way they appear on screen, so no figure contradicts its result.

The best fit is the first of the strong ones, or of the workable ones when none is strong. Within a group the fit score decides. When no type is strong or workable, the app says so. It names the type that could pay the most and the rent it could work at, or says that nothing works at any rent when even that is a token.

### Fit score

Five parts add up to 100 points. They order the business types within a group, and they feed the citywide ranking.

| Part | Most points<br>`fit.weights.*` | Why |
| --- | ---: | --- |
| Payback speed | 36 points | The first question a lender asks. |
| Unmet spending won | 24 points | A store that meets a real need depends less on taking customers from others. |
| Rent against sales | 16 points | What closes shops in a weak year. |
| Room left by competitors | 14 points | The share of spending within reach that nobody serves yet. |
| Size and zoning | 10 points | The rules above have already sorted out what cannot work, so this only separates close results. |

| Setting | Value | Why |
| --- | ---: | --- |
| All points for payback at or below<br>`fit.payback.best` | 18 months | Excellent for a new store. Faster than this earns no more. |
| No points for payback from<br>`fit.payback.worst` | 84 months | The limit for a workable fit. |
| No points for unmet spending won at or below<br>`fit.unmetSpend.from` | $150,000 | Too little to carry a store. |
| All points for unmet spending won from<br>`fit.unmetSpend.to` | $9,000,000 | More than a full grocery of the usual size sells. |
| No points when this share is unmet<br>`fit.unmetShare.from` | 0% | Everyone is served already. |
| All points when this share is unmet<br>`fit.unmetShare.to` | 65% | About as open as a built-up city gets. |
| Part of the points at the healthy top<br>`fit.rent.atCeiling` | 50% | Healthy, but with nothing to spare. The bottom of the range earns all points. |
| No points for rent from this multiple of the healthy top<br>`fit.rent.zeroAt` | 150% | Beyond any lease that could work. |
| Part of the points at the smallest and largest size<br>`fit.space.atEdge` | 45% | It works, with compromises. The ideal size earns all points. In a unit that has to be divided, this part shrinks with the share it would fill. |
| Part of the size points kept while an approval is needed<br>`fit.space.needsApproval` | 50% | An approval takes months and can be refused. |

Unmet spending and size are scaled by their logarithms, so doubling them adds the same number of points anywhere in the range. Without that, a grocery would always beat a coffee shop, because food is a bigger business. The other parts follow a straight line.

### What filling the space does for the landlord

```
rent the landlord could agree
  = asking rent × (1 + negotiated share × (1 − asking rent ÷ comfortable rent))
      when the comfortable rent is above the asking rent, up to the most it could pay
  = the smaller of the asking rent and the most it could pay
      when it is not

lost to time vacant = days vacant ÷ 365 × loss per year, up to a limit
value while vacant  = asking rent × (1 − costs not covered) × (1 − lost to time vacant)
                      ÷ yield while vacant
value once leased   = agreed rent × (1 − costs not covered) ÷ yield with this tenant
                      − agreed rent × months free and commission ÷ 12
```

Values are per square foot. When the unit is divided, the rest keeps its vacant value. The rent uplift is the agreed rent against the asking rent, and the change in property value is the value once leased less the value while vacant.

| Setting | Value | Why |
| --- | ---: | --- |
| Part of the difference a landlord wins<br>`uplift.negotiatedShare` | 25% | A tenant that could pay more rarely says so. The landlord wins some of it, never most of it. |
| Lowest rent that counts as rent<br>`uplift.lowestRentPsf` | $1 | Below a dollar a square foot there is no lease to sign. |
| Lowest rent worth proposing<br>`uplift.tokenRentPsf` | $5 | Less than this is a token. The app then says that nothing works at any rent, instead of quoting one. |
| Yield with no particular tenant<br>`uplift.baseCapRate` | 6.4% | Between the yields of the seven types below. |
| Extra yield while vacant<br>`uplift.vacantYieldPremium` | 1% | One point for the risk of not finding a tenant. |
| Value lost per year of vacancy<br>`uplift.vacancyDiscountPerYear` | 6% | An empty year costs the owner most of a year's net rent, and buyers expect more of the same. |
| Most value lost to vacancy<br>`uplift.maxVacancyDiscount` | 20% | Past three years or so, the price already reflects it. |
| Rent lost to costs a tenant does not cover<br>`uplift.nonRecoverable` | 4% | Management, small repairs and gaps between tenants. |
| Rent-free period and commission<br>`uplift.leaseUpMonths` | 9 months | About half a year free while the tenant builds, and a commission of about three months' rent. |

| Business type | Yield with this tenant<br>`uses.*.capRate` | Why |
| --- | ---: | --- |
| Coffee shop | 6.5% | Small operators close or sell more often. |
| Gym | 6.6% | Members cancel early in a bad year. |
| Small-format grocery | 6.1% | People buy food in any year, so investors accept a lower yield. |
| Specialty clinic | 6.2% | Moving equipment and patients is costly, so clinics stay. |
| Laundromat | 6.7% | Usually one owner, with no larger company behind the lease. |
| Pharmacy | 6.1% | Steady sales, and often a chain behind the lease. |
| Childcare center | 6.2% | Licensed to the address, so it rarely moves. |

### The citywide ranking

```
opportunity = weight × fit score + (1 − weight) × neighborhood opportunity score
```

| Setting | Value | Why |
| --- | ---: | --- |
| Weight of the fit score<br>`opportunity.fitWeight` | 70% | The unit decides most. A strong neighborhood still helps, because the next tenant will need it too. |

## Worked example

<!-- Worked example. Written by `npm run calibrate -- --write-docs`, so do not edit it here. -->

The example is **2950 Dundas St W**, the storefront the README suggests trying first. The demo data says this about it:

| Fact | Value |
| --- | --- |
| Neighborhood | The Junction |
| Size | 9,600 sq ft |
| Asking rent per sq ft | $29.00 |
| Additional rent per sq ft | $13.25 |
| Frontage | Main street |
| Condition | Finished shell |
| Vacant | 287 days |
| Closest stop | Dundas St West and Pacific Ave, 70 m away, 900 riders a day |

The app gives this verdict:

> **A small-format grocery is the best fit for this space.** People nearby would spend $108M a year at local grocery stores, $28.7M more than the ones here can serve. In 9,600 sq ft, a small-format grocery could sell $6.6M to $9.1M a year, about $5.8M of it from that unmet spending. Rent would take 5.2% of sales and the fit-out is repaid in 39 months. A gym comes second with 567 visits a day and $1.2M to $1.8M in sales. A coffee shop would get 88 visits a day, too few to pay this rent.

These are all seven business types, best first:

| Business type | Result | Visits a day | Unmet spending won | Sales a year | Payback, months | Rent uplift |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Small-format grocery | Strong fit | 757 | $5.8M | $6.6M to $9.1M | 39 | +5% |
| Gym | Workable | 567 | $1.4M | $1.2M to $1.8M | 60 | 0% |
| Childcare center | Workable | 122 | $1.9M | $1.9M to $2.5M | 66 | 0% |
| Laundromat | Workable | 108 | $460K | $444K to $624K | 83 | 0% |
| Specialty clinic | Weak fit | 67 | $1.3M | $1.4M to $2.1M | 94 | −13% |
| Pharmacy | Weak fit | 138 | $1.5M | $1.6M to $2.2M | Never | No rent |
| Coffee shop | Weak fit | 88 | $172K | $203K to $323K | Never | No rent |

The steps for a small-format grocery follow, as they appear under "How this was calculated". Figures are rounded for reading, so a sum redone by hand can differ in the last digits.

### 1. How far customers come

Distance for this business type × travel factor. Where transit is weaker, more trips are by car and people come from farther away.

| Input | Value | From |
| --- | ---: | --- |
| Transit score, The Junction<br>Out of 100 | 69 | Data |
| Extra distance where there is no transit | 90% | Assumption |
| Interest halves over | 560 m | Assumption |
| Nobody comes from beyond | 2,200 m | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Travel factor | 1 + 90% × (1 − 69 ÷ 100) | **1.279** |
| Interest halves over | 560 × 1.279 | **716 m** |
| Nobody comes from beyond | 2,200 × 1.279 | **2,814 m** |

### 2. Spending within reach

Households × what each spends at grocery stores close to home, plus people who work nearby × what each spends. Distance counts: 716 m away counts half, twice as far counts a quarter.

| Input | Value | From |
| --- | ---: | --- |
| Households inside the limit | 72,974 | Data |
| Share spent close to home | 88% | Assumption |
| Workers inside the limit | 48,412 | Data |
| The same workers, counted by distance | 10,316 | Step 1 |
| Spending per nearby worker | $190 | Assumption |
| Spending per household, The Junction | $8,050 | Data |
| Median household income, The Junction | $96,000 | Data |
| Income that leaves spending unchanged | $84,000 | Assumption |
| How strongly spending follows income | 0.32 | Assumption |

| Neighborhood | Households counted | Each spends | Spending |
| --- | ---: | ---: | ---: |
| High Park | 4,275 | $6,855 | $29,307,395 |
| The Junction | 3,249 | $7,393 | $24,019,801 |
| Corso Italia | 1,898 | $7,556 | $14,338,887 |
| Wallace Emerson | 1,818 | $7,014 | $12,747,472 |
| Bloor West Village | 1,060 | $8,519 | $9,031,373 |
| 9 other neighborhoods |  |  | $17,049,043 |
| **Residents** |  |  | **$106,493,970** |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Income adjustment in The Junction, kept between 0.72 and 1.55 | min(1.55, max(0.72, ($96,000 ÷ $84,000) ^ 0.32)) | **1.0437** |
| Each household in The Junction | $8,050 × 1.0437 × 88% | **$7,393** |
| People who work nearby | 10,316 × $190 | **$1,960,057** |
| Spending within reach | $106,493,970 + $1,960,057 | **$108,454,027** |

### 3. What shops here can serve

Sales each shop can handle × how directly it competes × how much of its pull reaches this address. 100% competes head to head.

| Input | Value | From |
| --- | ---: | --- |
| Competing shops within reach | 39 | Data |
| Interest halves over | 716 m | Step 1 |

| Shop | Can handle | Competes | Reaches | Counted |
| --- | ---: | ---: | ---: | ---: |
| The Weekday Grocer<br>Supermarket, 913 m | $42,000,000 | 100% | 41.35% | $17,364,985 |
| Lam Foods<br>Supermarket, 1,384 m | $42,000,000 | 100% | 26.21% | $11,007,009 |
| Plenty Foods<br>Supermarket, 1,130 m | $16,000,000 | 100% | 33.51% | $5,362,028 |
| Runnymede Fresh Market<br>Supermarket, 2,247 m | $42,000,000 | 100% | 11.37% | $4,774,242 |
| Paper Bag Grocery<br>Supermarket, 1,273 m | $16,000,000 | 100% | 29.19% | $4,669,708 |
| The Lentil Jar<br>Small grocer, 1,365 m | $16,000,000 | 100% | 26.69% | $4,270,948 |
| 33 other shops |  |  |  | $32,270,199 |
| **Together they can serve** |  |  |  | **$79,719,119** |

| Figure | Sum | Answer |
| --- | --- | ---: |
| How much of The Weekday Grocer reaches here | 0.5 ^ (913 ÷ 716) | **41.35%** |

### 4. Unmet spending

Spending within reach − what shops here serve of it.

| Input | Value | From |
| --- | ---: | --- |
| Spending within reach | $108,454,027 | Step 2 |
| Shops here can serve | $79,719,119 | Step 3 |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Already served, the smaller of the two | min($108,454,027, $79,719,119) | **$79,719,119** |
| Unmet spending | $108,454,027 − $79,719,119 | **$28,734,908** |

### 5. Sales that demand supports

Unmet spending this store wins, plus what it wins from shops already here, plus transit riders who stop in. A visible frontage helps, and a store below its ideal size wins less.

| Input | Value | From |
| --- | ---: | --- |
| Unmet spending | $28,734,908 | Step 4 |
| Share of it one store wins | 28% | Assumption |
| Spending already served | $79,719,119 | Step 4 |
| Share won from shops here | 3.5% | Assumption |
| Frontage, main street | 1 | Assumption |
| How much sales depend on frontage | 50% | Assumption |
| Space leased | 9,600 sq ft | Data |
| Ideal size | 9,000 sq ft | Assumption |
| Riders a day at Dundas St West and Pacific Ave | 900 | Data |
| Distance to the stop | 70 m | Data |
| Riders who stop in | 0.12% | Assumption |
| Average sale | $28.50 | Assumption |
| Days open | 362 | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Frontage factor | 1 + 50% × (1 − 1) | **1** |
| Size factor, 1 at the ideal size | min(1, 9,600 ÷ 9,000) ^ 0.5 | **1** |
| From unmet spending | $28,734,908 × 28% × 1 × 1 | **$8,045,774** |
| From shops already here | $79,719,119 × 3.5% × 1 × 1 | **$2,790,169** |
| Riders passing the door, halving every 140 m | 900 × 0.5 ^ (70 ÷ 140) | **636** |
| From transit riders | 636 × 0.12% × $28.50 × 362 × 1 | **$7,879** |
| Demand supports | $8,045,774 + $2,790,169 + $7,879 | **$10,843,822** |

### 6. Sales in a year

The smaller of what demand supports and what the floor space can sell. The low and high cases cover how well the store is run.

| Input | Value | From |
| --- | ---: | --- |
| Demand supports | $10,843,822 | Step 5 |
| Space leased | 9,600 sq ft | Data |
| Sales per sq ft of a full store at 1,800 sq ft | $980.00 | Assumption |
| Sales per sq ft of a full store at 20,000 sq ft | $740.00 | Assumption |
| Low case | 84% | Assumption |
| High case | 116% | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Sales per sq ft of a full store this size | $980.00 − ($980.00 − $740.00) × ln(9,600 ÷ 1,800) ÷ ln(20,000 ÷ 1,800) | **$813.15** |
| The space can sell | 9,600 × $813.15 | **$7,806,285** |
| Base case, the smaller of the two | min($10,843,822, $7,806,285) | **$7,806,285** |
| Low case | $7,806,285 × 84% | **$6,557,280** |
| High case | $7,806,285 × 116% | **$9,055,291** |
| Unmet spending won in the base case | $8,045,774 × $7,806,285 ÷ $10,843,822 | **$5,792,018** |

### 7. Visits a day

Base case sales ÷ average sale ÷ days open. Transit, residents and workers share the visits the way they share the spending.

| Input | Value | From |
| --- | ---: | --- |
| Base case sales | $7,806,285 | Step 6 |
| Average sale | $28.50 | Assumption |
| Days open | 362 | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Visits a day | $7,806,285 ÷ $28.50 ÷ 362 | **757** |
| Transit riders | 757 × $7,879 ÷ $10,843,822 | **0.5** |
| Everyone else | 757 − 0.5 | **756** |
| Residents | 756 × $106,493,970 ÷ $108,454,027 | **742** |
| People who work nearby | 756 × $1,960,057 ÷ $108,454,027 | **13.7** |

### 8. Rent as a share of sales

Asking rent plus additional rent × space leased, divided by base case sales.

| Input | Value | From |
| --- | ---: | --- |
| Asking rent per sq ft | $29.00 | Data |
| Additional rent per sq ft<br>Property tax, insurance and maintenance | $13.25 | Data |
| Space leased | 9,600 sq ft | Data |
| Base case sales | $7,806,285 | Step 6 |
| Healthy range, bottom | 3% | Assumption |
| Healthy range, top | 6.2% | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Rent for the year | ($29.00 + $13.25) × 9,600 | **$405,600** |
| Share of sales | $405,600 ÷ $7,806,285 | **5.2%** |

### 9. Fit-out and payback

Fit-out ÷ the cash left each year after every cost and the rent. A unit that needs less work costs less to fit out.

| Input | Value | From |
| --- | ---: | --- |
| Fit-out per sq ft for a finished shell | $175.00 | Assumption |
| Condition, finished shell | 100% | Assumption |
| Cash margin before rent<br>After stock, staff and every cost except rent | 11.8% | Assumption |
| Space leased | 9,600 sq ft | Data |
| Base case sales | $7,806,285 | Step 6 |
| Rent for the year | $405,600 | Step 8 |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Fit-out | $175.00 × 100% × 9,600 | **$1,680,000** |
| Cash left in a year | $7,806,285 × 11.8% − $405,600 | **$515,542** |
| Payback in months | $1,680,000 ÷ $515,542 × 12 | **39.1 months** |

### 10. Rent this business could pay

The highest rent that keeps its share of sales in range and repays the fit-out in time, less the additional rent. Comfortable means the healthy range and 48 months. The most it could pay allows 125% of the healthy top and 84 months.

| Input | Value | From |
| --- | ---: | --- |
| Base case sales | $7,806,285 | Step 6 |
| Fit-out | $1,680,000 | Step 9 |
| Healthy range, top | 6.2% | Assumption |
| Cash margin before rent | 11.8% | Assumption |
| Space leased | 9,600 sq ft | Data |
| Additional rent per sq ft | $13.25 | Data |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Comfortable | min($7,806,285 × 6.2%, $7,806,285 × 11.8% − $1,680,000 ÷ 48 × 12) ÷ 9,600 − $13.25 | **$37.17** |
| The most it could pay | min($7,806,285 × 6.2% × 125%, $7,806,285 × 11.8% − $1,680,000 ÷ 84 × 12) ÷ 9,600 − $13.25 | **$49.77** |

### 11. What filling the space does for the landlord

Value = net rent kept ÷ the yield investors expect. A tenant that can comfortably pay more lets the landlord win part of the difference. An empty unit is worth less the longer it stands empty.

| Input | Value | From |
| --- | ---: | --- |
| Comfortable rent per sq ft | $37.17 | Step 10 |
| Part of the difference a landlord wins | 25% | Assumption |
| Asking rent per sq ft | $29.00 | Data |
| Space leased | 9,600 sq ft | Data |
| Days vacant | 287 | Data |
| Value lost per year of vacancy<br>At most 20% | 6% | Assumption |
| Rent lost to costs a tenant does not cover | 4% | Assumption |
| Yield while vacant | 7.4% | Assumption |
| Yield with this tenant | 6.1% | Assumption |
| Rent-free period and commission | 9 months | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Rent the landlord could agree | $29.00 × (1 + 25% × (1 − $29.00 ÷ $37.17)) | **$30.59** |
| Lost to time vacant | min(20%, 287 ÷ 365 × 6%) | **4.72%** |
| Value per sq ft while vacant | $29.00 × (1 − 4%) × (1 − 4.72%) ÷ 7.4% | **$358.47** |
| Value while vacant | $358.47 × 9,600 | **$3,441,284** |
| Value per sq ft once leased | $30.59 × (1 − 4%) ÷ 6.1% − $30.59 × 9 ÷ 12 | **$458.52** |
| Value once leased | $458.52 × 9,600 | **$4,401,765** |
| Change in value | $4,401,765 − $3,441,284 | **$960,481** |

### 12. Fit score

Five parts, each worth a set number of points. Together they make 100.

| Input | Value | From |
| --- | ---: | --- |
| Payback | 39.1 months | Step 9 |
| Unmet spending won | $5,792,018 | Step 6 |
| Rent as a share of sales | 5.2% | Step 8 |
| Unmet share of spending within reach | 26.5% | Step 4 |
| Space leased | 9,600 sq ft | Data |
| Smallest size | 1,800 sq ft | Assumption |
| Ideal size | 9,000 sq ft | Assumption |
| Largest size | 20,000 sq ft | Assumption |

| Figure | Sum | Answer |
| --- | --- | ---: |
| Payback speed, all 36 points at 18 months or less, none from 84 | (84 − 39.1) ÷ (84 − 18) × 36 | **24.5** |
| Unmet spending won, all 24 points from $9,000,000, none below $150,000 | ln($5,792,018 ÷ $150,000) ÷ ln($9,000,000 ÷ $150,000) × 24 | **21.4** |
| Rent against sales, all 16 points at 3% or less, 8 at 6.2%, none from 9.3% | 8 + (16 − 8) × (6.2% − 5.2%) ÷ (6.2% − 3%) | **10.5** |
| Room left by competitors, all 14 points when 65% is unmet | 26.5% ÷ 65% × 14 | **5.7** |
| Size and zoning, all 10 points at the ideal size, 4.5 at the smallest and largest | 4.5 + (10 − 4.5) × ln(9,600 ÷ 20,000) ÷ ln(9,000 ÷ 20,000) | **9.6** |
| Fit score | 24.5 + 21.4 + 10.5 + 5.7 + 9.6 | **71.7** |

<!-- End of the worked example. -->

## Calibrate the model

Run `npm run calibrate` after you change data or assumptions. It simulates every storefront and prints how the results are spread, from the tenth percentile (p10) to the ninetieth (p90). It ends with a list of checks, each marked "ok" or "look". A "look" is not an error. It points to something a broker would question.

| Part of the output | What it tells you |
| --- | --- |
| Categories | How much each category leaks, and in how many neighborhoods it is underserved, balanced or full. A category in the same state everywhere does not help anyone choose a neighborhood. |
| Share of the category | The assumed share of each business type beside the one that follows from the shops in the data. |
| Neighborhood scores | The spread, both ends of the ranking, and the type each neighborhood misses most. |
| Best fits, results by business type | How often each type wins, and how often it is strong, workable, weak or ruled out. |
| Visits, sales, rent, payback, value, fit score | The spread for each business type, wherever it is not ruled out. |
| Top storefronts | The first page of the leaderboard. Read it aloud. If you would not say it to a client, something is off. |
| Checks | What a broker would expect of a believable city, and what the model gives. |

Change one setting at a time, then run it again.

| What you see | Look at first |
| --- | --- |
| A category leaks far too much or too little | The sizes and formats of its shops in the data, then `categories.*.capacity` and `categories.*.localShare` |
| One business type wins almost everywhere | `uses.*.unmetCapture`, then `uses.*.marginBeforeRent` and `uses.*.rentRatio` |
| Paybacks are too short | `uses.*.fitOutPsf`, then `uses.*.marginBeforeRent` |
| Sales per square foot are too high | `uses.*.salesPsf` |
| Sales are right and visits are not | `uses.*.ticket` and `uses.*.daysOpen` |
| Assumed and actual shares of a category differ | `uses.*.shareOfCategory`, or `uses.*.competesWith` |
| Too many storefronts suit nothing | The asking rents in the data, then `viability` |

With real records you can replace judgment with evidence. In order of value:

1. **Sales per square foot, rent shares and margins** from the sales reports tenants give their landlords. They set `salesPsf`, `rentRatio` and `marginBeforeRent`.
2. **Distances** from customer postal codes or loyalty programs. They set `halfDistanceM` and `maxDistanceM`.
3. **The share spent close to home** from card spending by home neighborhood. It sets `localShare`.
4. **What a shop can sell** from reported sales by size and format. It sets `capacity` and `segmentCapacity`.

Two rules keep the result honest. If your spending table already reflects local income, set every `incomeElasticity` to 0, or income counts twice. And test the model on storefronts it was not fitted to: take 20 to 30 units leased in recent years, run them as they stood before the lease, and see how often the tenant that came, and is still there, was rated strong or workable.

The demo's shops were generated from the settings for categories, formats and workers. After you change `categories`, `segmentCapacity` or `worker`, run `npm run seed` to generate them again.

Then finish with two commands. The first writes the example above again, and the second checks that this document and the model agree.

```sh
npm run calibrate -- --write-docs
npm test
```

## What the model does not do

**It has not been validated.** No forecast has been compared with a real store. The demo cannot show that the model is right, because its shops were generated with the same settings.

**Time**

- It describes one normal year. There is no slow start after opening, no inflation and no yearly rent increase.
- Population growth raises a neighborhood's score. It does not raise a store's sales.
- There are no seasons, and no difference between days of the week.

**Money**

- Interest, income tax, opening stock, working capital and losses before opening are left out. A loan would make the payback longer.
- Property value is an estimate from the unit's rent alone. It leaves out the land, the right to build more, the upper floors and the other tenants. It is not an appraisal.
- The asking rent is taken as the market rent. A unit that asks too much looks more valuable while vacant than it is.

**People and places**

- Distance is a straight line. Rivers, rail corridors, highways and hills slow nobody down, and parking is not considered.
- People and jobs are spread evenly over each neighborhood. A tower and a street of houses look the same.
- Each neighborhood has one median income and one row of spending.
- Someone who lives and works within reach of the same storefront counts twice, once in each place.
- Online shopping is not modeled on its own. It is part of the spending that always leaves.

**Shops**

- All shops of the same category, size and format can sell the same. Brand, quality, price and opening hours are unknown.
- Existing shops do not react to a new one.
- Every storefront is simulated as if it were the only one to open. Do not add up the results of several.
- A neighborhood's leakage counts only shops inside its border, so a supermarket across the street can be missed. The storefront simulation looks across borders.
- There are seven business types. "Nothing works here" means that none of these seven does. A dentist, a bookstore or a warehouse is not tested.

**The unit**

- Zoning is reduced to three answers: allowed, allowed with an approval, not allowed. Licenses and building code are not checked.
- Ceiling height, venting, loading, power and parking appear as notes. They do not change a result.

**The range**

- The low and high cases describe how well the store is run. They are not a margin of error, and the real result can fall outside them.

Treat a result as a reason to look closer. It is not financial, legal or appraisal advice.
