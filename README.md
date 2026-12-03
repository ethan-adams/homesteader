# Homesteader

A map that scores every US county (3,221 of them, counting DC and Puerto Rico) on
twelve things that matter when you're picking a place to settle down, like land
value, climate, internet, crime and taxes. You rank what matters to you, and the
whole map recolors by how well each county fits.

Try it at https://homesteader.ethanadams.dev

## Why I built this

I wanted to compare every county in the country on the stuff I'd actually weigh
if I were picking somewhere to live long term. And I wanted the map to re-rank
right away as I changed my mind about what matters most, instead of filling out a
form and waiting.

## What I was trying to learn

How to join a pile of public datasets that were never meant to go together. They
all line up on one key, the 5 digit county FIPS code (2 digits for the state, 3
for the county), so the whole thing comes down to getting every source onto that
key.

How to make re-ranking feel instant with no backend. All the scoring runs in the
browser, and the map recolors all 3,221 counties with a single paint update
instead of one per county.

I'll be upfront about the data. Some of it is wrong. Land value doesn't look like
dollars per acre at all, growing season pins almost every county to the max score,
and a few dimensions are really one number per state spread across its counties.
My tests check that every file joins on the same FIPS codes, but they never checked
whether the values made sense, so bad numbers got through. That's the main thing I
took away from this one: a join test isn't enough, you need checks on the values
too (ranges, how many distinct values there are, how many hit the cap). Those
checks, and getting the scripts that pull the data into this repo, are what I'd do
next.

## Run it locally

You need Node 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173
```

```bash
npm test           # unit tests and the FIPS join check
npm run check      # svelte-check and tsc
npm run build      # production bundle in dist/
npm run verify     # check, test and build (what CI runs)
```

## How the data fits together

Three files share the FIPS key:

| File | What it holds |
| --- | --- |
| `public/geojson-counties-fips.json` | County boundaries from the Census 2010 cartographic file. |
| `src/lib/data/countyDatabase.ts` | Name, state and center point for each county, for search and tooltips. |
| `src/lib/data/realCountyData.ts` | One row per county with a raw value for each dimension. This is what gets scored. |

The two data files are snapshots from 2025-10-31. The scripts that built them
aren't in this repo yet, so the snapshots are the source of truth for now.
`src/lib/data/countyJoin.test.ts` checks that all three files have the same set of
valid, unique FIPS codes.

## Dimensions and sources

| Dimension | Source | Notes |
| --- | --- | --- |
| Land value | USDA NASS Census of Agriculture 2022 | Missing for 145 counties (78 in Puerto Rico, 36 in Virginia, 25 in Alaska, 6 elsewhere). Units look wrong. |
| Sunny days | Estimated from NOAA 1991 to 2020 climate normals by region | Estimate |
| Growing season | Estimated from USDA hardiness zones and latitude | Estimate, and most counties hit the cap |
| Fiber availability | Estimated from FCC state rankings and how urban a county is | Estimate |
| Crime rate | FBI UCR 2022 state rates, adjusted for urban or rural | About two values per state |
| Four seasons | Score from latitude and elevation | Rough score |
| Scenery | Score from nearby national parks, mountains, trails and coast | 0 for most counties |
| Privacy | 2020 Census population divided by 2020 land area | Rebuilt by `scripts/build-density.py`, see below |
| Property tax | Tax Foundation 2023 effective rate | One value per state |
| Water access | Score from precipitation and groundwater | Only seven distinct values nationwide |
| Hunting and fishing | Score for game, fish and public land | Inputs not documented |
| Homestead freedom | Score for building codes, livestock and off-grid rules | Inputs not documented |

## Rebuilding population density

Population density is the one dimension with its build script in the repo.
`scripts/build-density.py` downloads three Census files, divides 2020 population
by land area in square miles, and rewrites the density values in
`src/lib/data/realCountyData.ts`:

- [Vintage 2021 county population estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2021/counties/totals/co-est2021-alldata.csv),
  the April 1, 2020 estimates base, for the 50 states and DC.
- The [2020 Census redistricting file for Puerto Rico](https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/Puerto_Rico/),
  because the county estimates file leaves Puerto Rico out.
- The [2020 Gazetteer county file](https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/)
  for land area (`ALAND_SQMI`).

```bash
python3 scripts/build-density.py   # Python 3.9+, no packages needed
```

The map uses 2010 county codes, so the script maps four 2020 counties back:
Oglala Lakota (46102 to 46113), Kusilvak (02158 to 02270), Chugach plus Copper
River summed back into Valdez-Cordova (02261), and Bedford city (51515), which
merged into Bedford County in 2013 and gets the county's density. It prints a
match report and exits with an error if any map county is left without a value.
Downloads are cached in `.cache/census/`.

## How scoring works

It all runs in the browser on every change (`src/lib/utils/scoring.ts` and
`src/lib/stores/dimensions.ts`).

Each raw value gets mapped to 0 to 1 using that dimension's min and max from
`src/lib/data/dimensions.ts`, flipped when lower is better (cost, crime, density).
Then each dimension gets a weight from where you ranked it. The one in position
`r` gets `(1/r)^(bias/2)`, and the weights get scaled to add up to 1. The bias
slider goes from 1.0 (everything counts about the same) to 3.0 (your top picks
dominate).

If a county is missing a value, that dimension gets skipped for that county, the
other weights get rescaled, and the map draws stripes over it so the gap is
visible. Counties sort by score, and the top 5, 10, 25 or 50 get a gold outline.

The boundaries use 2010 FIPS codes, so counties that changed since then won't
match newer data without a crosswalk. Oglala Lakota County in South Dakota is
still `46113` here, and Connecticut still has its 8 old counties.

## Stack

Svelte 5, TypeScript and Vite. MapLibre GL draws the map on a CARTO basemap, which
is the only thing it fetches at runtime. There's no backend. Design tokens come
from [ea-design](https://github.com/ethan-adams/ea-design). Deployed on Vercel.

## License

MIT
