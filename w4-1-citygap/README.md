# CityGap

CityGap finds the businesses a neighborhood is missing and tests them inside a vacant storefront. It combines demographics, household spending, existing businesses and empty commercial space into a model of the city, then estimates how residents, workers and transit riders would use each new shop.

It is written for commercial real estate brokers, franchise developers, local investors and lenders, and city economic-development offices.

The app ships with Toronto: 112 neighborhoods, about 3,000 businesses and 237 vacant storefronts. **The figures are modeled for demonstration. They are not official statistics, and the storefronts are not real listings.** You need no API key, account or database.

## Start

You need Node.js 22.12 or newer.

```sh
npm install
npm run build
npm start
```

Open http://localhost:3000. While you change code, use `npm run dev` instead of the last two commands.

To see the main idea in a minute, search the map for **2950 Dundas St W**. The panel compares seven business types in that unit and explains why a small grocery beats a gym and a coffee shop there. Then open its brief.

## Screens

| Screen | What it does |
| --- | --- |
| Map, `/` | Shades neighborhoods by opportunity, leakage, income or population. Layers add existing businesses, vacant storefronts, transit and contours. Select a neighborhood to see what it is missing, or a storefront to test business types in it. |
| Leaderboard, `/leaderboard` | Simulates every storefront, then ranks, filters and sorts the results and exports them as CSV. |
| Brief, `/brief/<storefront id>` | The Neighborhood Opportunity Brief: one page to print or send to a tenant or landlord. |
| Data, `/data` | Shows what the model reads, imports your own CSV or JSON files and returns to the demo data. |

"How this was calculated" opens the arithmetic behind a figure, with every input and where it came from.

Your theme, map settings, selection and shortlist stay in this browser's `localStorage`. An imported dataset stays in its IndexedDB. Nothing is uploaded.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build and server |
| `npm run check` | Lint, types, unit tests and a build. Run it before you commit. |
| `npm test` | Unit tests with Vitest |
| `npm run test:e2e` | Browser tests with Playwright |
| `npm run seed` | Writes the demo tables again from `scripts/seed` |
| `npm run calibrate` | Prints how the model behaves across the city. Run it after you change data or assumptions. |

## Project structure

```
src/app/           Routes
src/components/    Screens and the shared controls in ui/
src/lib/engine/    The model: demand, supply, scores and the storefront simulator
src/lib/data/      Loads, imports and checks a dataset
src/lib/geo/       Map projection, distances and neighborhood shapes
src/lib/state/     Two stores: the dataset, and what the person is looking at
src/data/          Demo tables and Toronto map layers
scripts/           Seed and calibration scripts
samples/           Files to try on the Data page
e2e/               Browser tests
docs/              Handbooks
```

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the parts fit together, and the Next.js rules that matter here
- [docs/MODEL.md](docs/MODEL.md): what the model assumes and how it computes each figure
- [docs/DATA.md](docs/DATA.md): tables, columns, file formats and import rules
- [docs/DESIGN.md](docs/DESIGN.md): colour, type, layout and wording

## Connect real data

The model reads one object, a `Dataset` with four tables (`src/lib/types.ts`). It does not know where they came from, so there are two ways to bring your own.

1. **Import files.** The Data page takes CSV or JSON for any of the four tables. Tables you leave out keep their demo figures, and the badge says so. This needs no code.
2. **Load from a feed.** Return a `Dataset` from your own function and call it where `src/lib/state/data-store.ts` calls `loadDemoDataset()`. Fetch from a route handler if the source needs a key, so the key stays on the server.

| Table | Where real figures come from |
| --- | --- |
| `neighborhoods` | Statistics Canada Census Profile, or your city's own neighborhood profiles |
| `spending` | Statistics Canada Survey of Household Spending, or a licensed household-expenditure product |
| `businesses` | Municipal business licences, or a points-of-interest dataset |
| `vacancies` | A brokerage listings export, or a business improvement area's vacancy survey |

Another city works without a boundary file. A neighborhood that has only a centre point and an area is drawn as a circle of that size.

Every setting the model uses is in `src/lib/engine/assumptions.ts`. Review them for your market before you rely on a result.

## Tests

`npm test` covers the model, the import and the map geometry.

The browser tests need Chromium once:

```sh
npx playwright install chromium
npm run test:e2e
```

They build the app, start it on a free port, and run on a desktop and a phone screen. To test a server that is already running, which is faster, set its address:

```sh
E2E_BASE_URL=http://localhost:3000 npm run test:e2e
```

## Deploy

CityGap is a standard Next.js app with no environment variables. Any host that runs Node.js can serve it with `npm run build` and `npm start`. On Vercel, set the root directory to this folder and keep the defaults.

## Data and licences

Neighborhood outlines, streets, rivers, railways, transit lines, stations and business districts are drawn from [City of Toronto Open Data](https://open.toronto.ca): Neighbourhoods, Toronto Centreline, Business Improvement Areas, TTC Routes and Schedules, and TTC Subway Station Usage. The City's 2021 Neighbourhood Profiles set the rough scale of the modeled demographics. Contains information licensed under the [Open Government Licence – Toronto](https://open.toronto.ca/open-data-license/).

The shoreline and contours come from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), which combine public elevation data, including data licensed under the Open Government Licence – Canada and data courtesy of the U.S. Geological Survey.

Business names, storefronts, rents, spending and forecasts are invented by the seed scripts. Addresses are illustrative.

Fraunces, Inter and IBM Plex Mono are used under the SIL Open Font License. The licence texts are in [licenses/](licenses).

## Known limitations

- The model uses planning assumptions, not measured behaviour. Treat results as a reason to look closer, not as a forecast.
- Distance is measured in a straight line. Rivers, rail corridors and highways do not slow anyone down.
- Each neighborhood spreads its people over about 48 sample points, so results within a block of a border are approximate.
- Online shopping is not modeled separately. It is part of the spending that leaves a neighborhood.
- An imported dataset lives in one browser. There are no accounts and no sharing yet.
