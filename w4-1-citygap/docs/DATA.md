# Data

CityGap reads one dataset at a time: four tables about one city. It ships with a modeled Toronto and takes your own tables as CSV or JSON.

**The demo figures are modeled. They are not official statistics, the businesses are invented, and the storefronts are not listings.** Every screen and report says so.

- [The four tables](#the-four-tables)
- [Import your own data](#import-your-own-data)
- [Columns](#columns)
- [Export and samples](#export-and-samples)
- [How the demo is made](#how-the-demo-is-made)
- [Public feeds](#public-feeds)
- [Sources and licenses](#sources-and-licenses)
- [For developers](#for-developers)

## The four tables

| Table | One row is | Needs | Demo rows |
| --- | --- | --- | --- |
| `neighborhoods` | A neighborhood: who lives and works there, income, ages, transit, growth | | 112 |
| `spending` | What the average household of one neighborhood spends a year in each of seven categories | `neighborhoods` | 112 |
| `businesses` | An open shop, restaurant or service, with its category, size and location | `neighborhoods` | About 3,400 |
| `vacancies` | An empty storefront: size, asking rent, frontage, zoning, days vacant, nearest transit | `neighborhoods` | 242 |

The other tables point to a neighborhood by its id. A row that gives only a location is matched to the neighborhood around it.

The seven spending categories are groceries, restaurants and cafés, fitness, clinics and personal care, laundry and household services, pharmacy, and childcare. Spending is counted before the income adjustment that the model applies. [MODEL.md](MODEL.md) explains what happens with it.

Money is in dollars a year. Shares are fractions, so 0.36 is 36%.

A dataset carries no shapes. Toronto neighborhoods are matched to their real boundaries by id and position. A neighborhood CityGap has no boundary for is drawn as a circle of the right area, trimmed where it would run into the next one. That is how another city works without a boundary file.

## Import your own data

Open **Data** in the app. Choose files, drop them anywhere on the page or paste a table. CityGap reads them in the browser, shows what it understood and what would change, and replaces nothing until you agree. Files are never uploaded.

### What it reads

- **CSV** for one table per file. The table is recognized by its column names, so the file can have any name. Case, spaces and punctuation in the names do not matter, and common other names work too: `Sq. Ft.`, `TMI` and `Neighbourhood` are all understood. The separator can be a comma, a semicolon, a tab or a bar. A title above the header row is skipped.
- **JSON** as a list of records for one table, or as a bundle with any of the four tables. GeoJSON works when it holds points.
- **Several files at once**, up to 12. Files with the same kind of table are joined.
- **Numbers as people write them**: `$1,250.00`, `1 250,50 $`, `1,250 sq ft`, `36%` or `0.36`.

### What it checks

Problems name the row, the column, what is wrong and how to fix it.

- An **error** leaves out the row: a required cell is empty, a number cannot be read, a location is outside every neighborhood, an id occurs twice.
- A **warning** keeps the row and points at something unusual: a rent of $900 a square foot, more households than people, swapped coordinates that were put back.

You can import the good rows and fix the rest later. Optional cells that are empty get a sensible default, and the review lists every default with the number of rows that needed it.

### What happens to the other tables

Importing one table keeps the others. The badge then says how many tables still hold modeled demo data.

When you replace the neighborhoods, the businesses and storefronts that stay are matched to the new ones by location. Those outside are left out, and the review says how many.

### Limits

| | Limit |
| --- | --- |
| Files | 12 at a time, 20 MB each |
| Rows | 600 neighborhoods, 600 spending profiles, 25,000 businesses, 2,500 vacant storefronts |
| Area | One city at a time, within 120 km, in Canada or the United States |
| Text | UTF-8, UTF-16 or Windows-1252. Longer names and notes are shortened. |

Excel workbooks are not read. Save the sheet as CSV first.

An import stays in this browser, in IndexedDB, until you return to the demo data. The model's assumptions about sales, costs and habits are the same for every city, so review them for your market before you rely on a result.

## Columns

The importer, the templates, the Data page and the tables below all read the same definitions in `src/lib/data/schema`. Only the required columns have to be there. "Also read" lists other column names that are understood.

<!-- seed:columns -->

#### neighborhoods

One neighborhood, with the people who live and work there. Up to 600 rows.

| Column | Unit | Example | What it holds | When it is missing | Also read |
| --- | --- | --- | --- | --- | --- |
| `id` | text | the-junction | Short name the other tables can refer to. It also finds the drawn boundary of a Toronto neighborhood. | Made from the name | neighborhood id, area id, neighborhood code, code |
| `name` (required) | text | The Junction | The name people use. Each one once. | The row is left out | neighborhood, neighborhood name, area name, community, community name |
| `district` | text | West End | Broad part of the city, used to group long lists. | The name of the city | borough, region, ward, part of city, sector |
| `lat` (required) | degrees | 43.6655 | Latitude of the middle of the neighborhood. | The row is left out | latitude, y, centroid lat, center lat |
| `lng` (required) | degrees | -79.4705 | Longitude of the middle. West of Greenwich, so it starts with a minus sign. | The row is left out | longitude, lon, long, x, centroid lng, center lng |
| `area_sq_km` | km² | 2.6 | Land area. It sets how large the neighborhood is drawn when there is no boundary. | Population at 4,500 people per km² | area km2, area, land area, land area in square kilometers, square kilometers, sq km, km2 |
| `population` (required) | people | 14600 | People who live here. | The row is left out | pop, residents, people, total population, population 2021 |
| `households` | households | 6300 | Private households. Spending is counted per household. | Population divided by household size, or by 2.4 | total households, private households, occupied dwellings, dwellings |
| `median_household_income` (required) | $ a year | 98000 | Median household income before tax. Can be left out where nobody lives. | $84,000, only where nobody lives. Otherwise the row is left out | median income, household income, income, median total household income, average household income |
| `age_under_15` | share | 0.15 | Share of people aged under 15. The five age columns can also hold percentages or counts, and are fitted to 100%. | A typical city's age mix, for all five | age mix under 15, under 15, 0 to 14, 0-14, age 0 to 14, ages 0-14, children |
| `age_15_to_24` | share | 0.08 | Share of people aged 15 to 24. The five age columns can also hold percentages or counts, and are fitted to 100%. | A typical city's age mix, for all five | age mix youth 15 to 24, 15 to 24, 15-24, ages 15-24, youth |
| `age_25_to_44` | share | 0.38 | Share of people aged 25 to 44. The five age columns can also hold percentages or counts, and are fitted to 100%. | A typical city's age mix, for all five | age mix adult 25 to 44, 25 to 44, 25-44, ages 25-44 |
| `age_45_to_64` | share | 0.26 | Share of people aged 45 to 64. The five age columns can also hold percentages or counts, and are fitted to 100%. | A typical city's age mix, for all five | age mix adult 45 to 64, 45 to 64, 45-64, ages 45-64 |
| `age_65_plus` | share | 0.13 | Share of people aged 65 and over. The five age columns can also hold percentages or counts, and are fitted to 100%. | A typical city's age mix, for all five | age mix senior 65 plus, 65 plus, 65+, 65 and over, 65 and older, seniors, ages 65+ |
| `household_size` | people | 2.3 | People per household. | Population divided by households | average household size, avg household size, people per household, persons per household |
| `daytime_workers` | people | 5400 | People who work here on a typical weekday. They buy lunch, coffee and errands. | 3 for every 10 residents | workers, jobs, employment, employees, daytime population |
| `transit_score` | 0 to 100 | 78 | 0 where everyone drives, 100 where several frequent lines are a short walk away. | 50, the middle of the scale | transit, transit rating |
| `growth_rate` | share | 0.06 | Expected population growth over five years. Negative where people are leaving. | 4% over five years | growth, population growth, five year growth, 5 year growth, expected growth |
| `renter_share` | share | 0.52 | Share of households that rent. | Stays empty | renters, renter, renter households, percent renters, tenants |
| `one_person_share` | share | 0.36 | Share of households with one person. | Stays empty | one person households, single person households, living alone |
| `character` | text | Brick main street on Dundas West with breweries and design shops in former rail buildings. | One sentence about the place, for a leasing conversation. | Stays empty | description, about, summary |

#### spending

One neighborhood, with what its average household spends in each category. Up to 600 rows.

| Column | Unit | Example | What it holds | When it is missing | Also read |
| --- | --- | --- | --- | --- | --- |
| `neighborhood` (required) | text | the-junction | Id or name of a neighborhood. Each one once. | The row is left out | neighborhood id, neighborhood name, name, id, area, area name |
| `groceries` | $ a year | 8450 | What an average household spends on groceries in a year, wherever the shop is. | $8,200, a typical household | per household groceries, grocery, food at home, food from stores, food purchased from stores |
| `restaurants` | $ a year | 3900 | What an average household spends on restaurants and coffee in a year, wherever the shop is. | $3,400, a typical household | Restaurants and coffee, per household restaurants, dining, eating out, food away from home, food purchased from restaurants, food services |
| `fitness` | $ a year | 820 | What an average household spends on fitness and recreation in a year, wherever the shop is. | $760, a typical household | Fitness and recreation, per household fitness, recreation, gym, gyms, sports, sports and recreation |
| `clinics` | $ a year | 1700 | What an average household spends on personal care and clinics in a year, wherever the shop is. | $1,650, a typical household | Personal care and clinics, per household clinics, personal care, clinic, health, health and personal care, health care |
| `laundry` | $ a year | 610 | What an average household spends on laundry and household services in a year, wherever the shop is. | $640, a typical household | Laundry and household services, per household laundry, household services, laundry and dry cleaning, dry cleaning |
| `pharmacy` | $ a year | 1120 | What an average household spends on pharmacy in a year, wherever the shop is. | $1,150, a typical household | per household pharmacy, drugs, medicine, medicines and pharmacy products, prescriptions |
| `childcare` | $ a year | 1350 | What an average household spends on childcare in a year, wherever the shop is. | $1,180, a typical household | per household childcare, daycare |

#### businesses

One shop, restaurant or service that is open today. Up to 25,000 rows.

| Column | Unit | Example | What it holds | When it is missing | Also read |
| --- | --- | --- | --- | --- | --- |
| `id` | text | junction-01 | Your own reference for the business. | Made from the name | business id, licence no, license number, reference |
| `name` (required) | text | Switchman's Coffee | Trading name. | The row is left out | business, business name, operating name, store, store name, shop, company, tenant |
| `category` (required) | one value | restaurants | The spending category the business serves. Everyday words such as “coffee shop” or “dentist” work too. Accepts groceries, restaurants, fitness, clinics, laundry, pharmacy and childcare. | Taken from the segment. Otherwise the row is left out | type, business type, kind, sector, industry, class |
| `segment` | one value | cafe | What kind of shop it is within its category. It decides which new shops it competes with. Accepts supermarket, small-grocer, greengrocer, specialty-food, convenience, cafe, bakery-cafe, restaurant, takeout, bar, gym, studio, martial-arts, recreation, medical, dental, physio, optical, salon, barber, spa, laundromat, dry-cleaner, tailor, repair, pharmacy, daycare, preschool and after-school. | Stays empty | subcategory, sub type, detail |
| `size_tier` | one value | small | Small, medium or large for its kind. It sets how much spending the shop can serve. Accepts small, medium and large. | medium | size, scale, store size |
| `neighborhood` | text | the-junction | Id or name of the neighborhood it is in. | Found from the location | neighborhood id, neighborhood name, area, area name, community |
| `lat` (required) | degrees | 43.66553 | Latitude of the front door. | The row is left out | latitude, y |
| `lng` (required) | degrees | -79.46812 | Longitude, with its minus sign. | The row is left out | longitude, lon, long, x |
| `address` | text | 2962 Dundas St W | Street address, shown beside the name. | Stays empty | street address, civic address, location |

#### vacancies

One empty unit that could be leased. Up to 2,500 rows.

| Column | Unit | Example | What it holds | When it is missing | Also read |
| --- | --- | --- | --- | --- | --- |
| `id` | text | 2950-dundas-st-w | Used in the link to the brief. | Made from the address and unit | vacancy id, listing id, property id, reference, mls |
| `address` (required) | text | 2950 Dundas St W | Street address, without the city. | The row is left out | street address, property address, civic address, property, location |
| `unit` | text | Unit 3 | Unit or suite, as it should be printed, when the building has several. | Stays empty | suite, unit number, unit no, suite number, unit suite |
| `neighborhood` | text | the-junction | Id or name of the neighborhood it is in. | Found from the location | neighborhood id, neighborhood name, area name, community, submarket |
| `lat` (required) | degrees | 43.6656 | Latitude of the storefront. | The row is left out | latitude, y |
| `lng` (required) | degrees | -79.46787 | Longitude, with its minus sign. | The row is left out | longitude, lon, long, x |
| `sqft` (required) | sq ft | 9600 | Rentable floor area at street level. | The row is left out | square feet, size, size sqft, sf, size sf, area, area sqft, gla, rentable area, leasable area, floor area |
| `asking_rent_psf` (required) | $ per sq ft a year | 29 | Net asking rent, before taxes, maintenance and insurance. | The row is left out | asking rent, asking rent per sqft, asking rent sqft, asking rent sf, rent, rent psf, rent per sqft, rent sqft, net rent, net rent psf, asking net rent, base rent, price psf |
| `additional_rent_psf` | $ per sq ft a year | 13.25 | Taxes, maintenance and insurance, often called TMI. | 30% of the asking rent, from $8 to $25 | additional rent, tmi, tmi psf, taxes and maintenance, operating costs, cam, nnn, t and m |
| `frontage_type` | one value | main-street | What the storefront faces. It decides who walks or drives past. Accepts corner, main-street, side-street, condo-podium, plaza, mall, transit-concourse and standalone. | main-street | frontage, storefront type, location type, exposure, retail type |
| `frontage_ft` | ft | 52 | Width of the storefront. | Stays empty | frontage feet, frontage width, width, width ft, store width |
| `condition` | one value | vanilla-box | How ready the unit is: a bare shell, a finished shell, previously fitted, or move-in ready. Accepts shell, vanilla-box, second-generation and turnkey. | vanilla-box, a finished shell | unit condition, delivery condition, state, fit out, build out |
| `zoning_code` | text | CR 2.5 (c1.0; r2.5) | The code in the zoning bylaw. | “Not given” | zoning, zone, zoning bylaw, zoning category |
| `zoning_note` | text | Commercial main street. Gyms need approval. Laundromats and childcare are not allowed. | What the zoning means for a tenant, in a sentence or two. | A note to check the zoning | zoning notes, zoning description, permitted uses |
| `zoning_prohibited` | one or more values | laundromat; childcare | Business types the zoning rules out, separated by semicolons. Accepts coffee, gym, grocery, clinic, laundromat, pharmacy and childcare. | Stays empty | prohibited uses, prohibited, not permitted, excluded uses |
| `zoning_conditional` | one or more values | gym | Business types that need a variance or another approval first. Accepts coffee, gym, grocery, clinic, laundromat, pharmacy and childcare. | Stays empty | conditional uses, conditional, needs approval, uses needing approval |
| `days_vacant` | days | 287 | Days since the last tenant left. The longer, the more a landlord may give. | 90 days | days on market, dom, vacant days, days empty, vacancy days |
| `transit_mode` | one value | bus | rail, streetcar, bus or none. Accepts rail, streetcar, bus and none. | The nearest rail station within 800 m, or none | nearest transit mode, transit type, mode |
| `transit_name` | text | Dundas St West and Pacific Ave | Name of the nearest stop or station. | Found with the mode | nearest transit, nearest transit name, transit, nearest stop, nearest station, transit stop |
| `transit_lines` | list | 40 | Line numbers or names that stop there, separated by semicolons. | Stays empty | nearest transit lines, lines, routes, transit routes |
| `transit_distance_m` | m | 70 | Walk to that stop. | 250 m when a stop is named | nearest transit distance m, transit distance, distance to transit, walk to transit |
| `transit_daily_riders` | riders a day | 900 | People who get on or off there on a typical day. Some of them walk past. | 20,000 for rail, 1,500 for a streetcar and 800 for a bus | nearest transit daily riders, daily riders, ridership, boardings, transit riders |
| `previous_use` | text | Furniture showroom | What the unit was before. | Stays empty | former use, last use, former tenant, previous tenant, last tenant |
| `features` | list | 14 ft ceilings; Rear loading door off the lane | Short facts a broker would mention, separated by semicolons. Up to six. | Stays empty | highlights, amenities, remarks, notes, selling points |

<!-- /seed:columns -->

### The JSON bundle

A bundle holds the tables under their names, with the same column names as the CSV files. Lists such as `features` are arrays. `city` names the city, and `notice` is shown in the review.

```json
{
  "notice": "Modeled demo data — not official statistics.",
  "city": "Hamilton",
  "neighborhoods": [{ "id": "durand", "name": "Durand", "lat": 43.2502, "lng": -79.8738, "population": 12300, "median_household_income": 57500 }],
  "spending": [{ "neighborhood": "durand", "groceries": 5970, "restaurants": 3640 }],
  "businesses": [{ "name": "Hilltop Espresso", "category": "cafe", "lat": 43.25088, "lng": -79.87162 }],
  "vacancies": [{ "address": "155 James St S", "lat": 43.25231, "lng": -79.87108, "sqft": 2250, "asking_rent_psf": 25.5 }]
}
```

## Export and samples

The Data page downloads each table as CSV and the whole dataset as one JSON bundle. Both can be imported again without loss. Text that a spreadsheet would run as a formula gets an apostrophe in front, and the importer removes it again.

`samples/` holds files to try, and the Data page offers the same files for download.

| File | What it is |
| --- | --- |
| `neighborhoods.csv`, `spending.csv`, `businesses.csv`, `vacancies.csv` | The Junction and the fifteen neighborhoods around it, cut from the demo. Each file works alone and all four work together. |
| `citygap-hamilton.json` | A second city: 12 neighborhoods, 167 businesses and 20 vacant storefronts in Hamilton, Ontario. Written by hand and invented, with approximate positions and no boundaries. |

`businesses.csv` alone leaves the rest of Toronto without shops, and the review says so. Import the four files together for a complete picture.

## How the demo is made

`npm run seed` writes the demo tables, the samples and the generated parts of this page. The same inputs always give the same files, and a test fails when they are out of date. Never edit the JSON in `src/data/demo` by hand. Change `scripts/seed`, run `npm run seed`, then `npm run calibrate`, and read the distributions.

### What is real and what is invented

<!-- seed:origins -->

| Part | Kind | Where it comes from |
| --- | --- | --- |
| Neighborhood boundaries, streets, rivers, railways, transit lines and stations | Real | City of Toronto open data. |
| Shoreline and contour lines | Real | Public elevation data. |
| People, households, income, ages and renters | Modeled | The scale of the City’s 2021 neighborhood profiles, then rounded and adjusted. |
| Household spending | Modeled | Follows from household size, age, children and renting. |
| Daytime workers, expected growth and rent levels | Modeled | Set by hand for each neighborhood. |
| Riders at a stop | Modeled | The scale of published TTC figures for stations. Surface stops are modeled. |
| Businesses and their names | Invented | Any resemblance to a real business is a coincidence. |
| Vacant storefronts, rents, former uses and zoning notes | Invented | Zoning codes follow the format of the bylaw but describe no real lot. |
| Street numbers | Invented | Counted along real blocks. No particular building is meant. |

<!-- /seed:origins -->

### Businesses

How many shops a neighborhood gets follows from its households, workers and spending, times a local pattern in `scripts/seed/supply-patterns.ts`. The patterns are meant to be recognized: too many restaurants in Little Italy, too many gyms at Yonge and Eglinton, too few grocers in Weston. Shops stand on the streets people shop on.

Names are put together from parts written by hand in `scripts/seed/names`, by kind of shop and by the communities that keep shops in each part of the city. No name is used twice, and only characters that the PDF fonts carry are allowed.

### Storefronts that test the product

Most storefronts are generated. These are written by hand in `scripts/seed/written-vacancies.ts`, because the product has to cope with them.

<!-- seed:storefronts -->

| Storefront | Neighborhood | What it tests |
| --- | --- | --- |
| 2950 Dundas St W | The Junction | The one-minute demo. Coffee is crowded out, a gym does better and a small-format grocery wins. |
| 836 Bathurst St, Kiosk 1 | The Annex | A tiny unit. At 240 sq ft every business type is too big for it. |
| 1338 Kennedy Rd | Dorset Park | A huge unit. No business type can use all 41,800 sq ft, and small ones would be lost in it. |
| 1106 Weston Rd | Mount Dennis | Vacant for more than five years, in a neighborhood with no gym at all. |
| 295 Roncesvalles Ave | Roncesvalles | Came up this week. |
| 187 Geary Ave | Wallace Emerson | Employment zoning rules out four of the seven business types. |
| 119 Cumberland St | Yorkville | Nothing works at the asking rent, although every business type fits and zoning is open. |
| 101 King St W, Suite 102 | Financial District | An office district, with seventeen workers for every resident. |
| 6545 Steeles Ave E | Morningside Heights | No transit stop within walking distance, so every customer drives. |
| 2549 Lake Shore Blvd W, Unit 1 | Mimico | Two storefronts in one building, at the same point on the map. |
| 2549 Lake Shore Blvd W, Unit 2 | Mimico | The larger of the two storefronts in that building. |
| 2055 Kipling Ave | Rexdale | Only the required facts are known. There is no frontage, former use or feature to show. |

<!-- /seed:storefronts -->

The tables hold other hard cases on purpose:

- **No supply at all.** Mount Dennis has no gym or studio, and Highland Creek has no laundromat or dry cleaner.
- **Far too much supply.** Restaurants in Little Italy and Greektown, clinics in Yorkville, gyms at Yonge and Eglinton.
- **Near ties.** At 1106 Weston Rd and 295 Roncesvalles Ave, the first two business types score within a few points of each other.
- **Nothing works.** In about one storefront in seven, no business type can pay the asking rent.

### What the tests hold it to

2,800 to 3,600 businesses and 230 to 260 vacancies, unique ids and names, valid references, every point inside its own neighborhood, plausible sizes and rents, and zoning notes that name every type they limit. Across the city, each of the five core business types is the best fit for at least 8% of storefronts, and 6% to 15% have none.

## Public feeds

Three adapters in `src/lib/data/adapters` show how to connect public sources. **Nothing calls them yet.** Each one builds its request as plain data and turns the answer into rows with the column names above, so the importer checks a feed exactly like a file. None needs a key.

<!-- seed:feeds -->

#### 2021 Census Profile

Fills `neighborhoods`. Published by Statistics Canada. License: [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). [Documentation](https://www12.statcan.gc.ca/wds-sdw/2021profile-profil2021-eng.cfm).

- **Gives:** People, households, median income, ages, household size, renters and one-person households for any postal area in Canada.
- **Lacks:** Positions, land area, daytime workers, a transit score and expected growth.
- **Tested:** The request was sent once and answered. The mapping is tested on that recorded answer.
- **Credit to show:** Source: Statistics Canada, 2021 Census of Population, Census Profile.

#### OpenStreetMap

Fills `businesses`. Published by OpenStreetMap contributors, through the Overpass API. License: [Open Database License 1.0](https://www.openstreetmap.org/copyright). [Documentation](https://wiki.openstreetmap.org/wiki/Overpass_API).

- **Gives:** Name, kind, position and often the address of shops, restaurants, clinics, gyms and daycares, anywhere in Canada.
- **Lacks:** Store sizes. Coverage is good downtown and thinner in the suburbs, so check a street you know.
- **Tested:** Not checked against the live service. The mapping is tested on an example in its format.
- **Credit to show:** © OpenStreetMap contributors

#### Toronto business licenses

Fills `businesses`. Published by City of Toronto, Municipal Licensing and Standards. License: [Open Government Licence – Toronto](https://open.toronto.ca/open-data-license/). [Documentation](https://open.toronto.ca/dataset/municipal-licensing-and-standards-business-licences-and-permits/).

- **Gives:** Every licensed restaurant, bar, take-out counter, corner store, grocer and holistic center in Toronto, updated daily.
- **Lacks:** Positions, which need the City's address points, and any business that needs no license: gyms, clinics, laundromats, pharmacies and daycares.
- **Tested:** Column names, categories and address style were checked against the live portal. The mapping is tested on invented records in its format.
- **Credit to show:** Contains information licensed under the Open Government Licence – Toronto.

<!-- /seed:feeds -->

To connect one, call it from a server, because most public services do not answer a browser on another site:

```ts
const request = censusProfile.buildRequest(query);
const answer = await fetch(request.url, request);
const rows = censusProfile.map(await answer.text(), query);
const review = reviewImport([feedSource(censusProfile, rows)], context);
```

Household spending has no free feed at the level of a neighborhood. Statistics Canada publishes the Survey of Household Spending by province, and finer figures are commercial products. Vacancies come from a brokerage or a business improvement area, usually as a spreadsheet.

## Sources and licenses

<!-- seed:credits -->

- **[City of Toronto Open Data](https://open.toronto.ca/open-data-license/)**: Neighbourhoods, Toronto Centreline, Business Improvement Areas, TTC Routes and Schedules, TTC Subway Station Usage and the 2021 Neighbourhood Profiles. Contains information licensed under the Open Government Licence – Toronto.
- **[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)**: Contour lines and the shoreline. Combines public elevation data, including data from Natural Resources Canada under the Open Government Licence – Canada and data courtesy of the U.S. Geological Survey.

<!-- /seed:credits -->

- **Recorded census answer** in `src/lib/data/adapters/fixtures`: Statistics Canada, 2021 Census of Population, under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence).
- **Everything else** is modeled or invented, as the table under [How the demo is made](#how-the-demo-is-made) says.

OpenStreetMap data is not part of CityGap. If you import it, credit "© OpenStreetMap contributors" wherever you show the result. Its license also asks you to share a database that you derive from it under the same terms, so take advice before you publish one.

## For developers

| Module | What it does |
| --- | --- |
| `src/lib/data/schema` | The four tables as data: every column with its type, unit, range, example, description, other names and default |
| `src/lib/data/import` | `reviewImport(sources, context)` reads files and changes nothing. `applyImport(review, current, { city, importedAt })` returns the new dataset. Pure functions without React. |
| `src/lib/data/export` | `tableToCsv`, `templateCsv` and `datasetToJson` |
| `src/lib/data/quality` | The facts about each table that the Data page shows |
| `src/lib/data/adapters` | The public feeds |
| `src/lib/state/data-store.ts` | `importDataset` and `resetToDemo`, and the copy kept in the browser |

To add a column, add it to the schema and to its `toRecord` and `toCells`. The importer, templates, exports and the Data page follow. Then run `npm run seed` to update this page.

To let the app start with your own data, return a `Dataset` from a function and call it where `src/lib/state/data-store.ts` calls `loadDemoDataset()`.
