# Homesteader

Homesteader is an interactive map that scores 3,221 US counties and county
equivalents (including DC and Puerto Rico) on twelve things that matter when choosing where to settle, such as
land value, climate, internet, crime, and taxes. You rank what matters to you, and
the map recolors every county by how well it fits.

Live: https://homesteader.ethanadams.dev

## Run it locally

Needs Node 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm test           # unit tests and the FIPS join check (Vitest)
npm run check      # svelte-check and tsc
npm run build      # production bundle in dist/
npm run preview    # serve dist/ locally
npm run verify     # check, test, and build (what CI runs)
```

## How the data fits together

Everything is keyed on the 5-digit county FIPS code: 2 digits for the state plus 3
for the county (Autauga County, Alabama is `01` + `001` = `01001`). Three files
share that key:

| File | What it holds |
| --- | --- |
| `public/geojson-counties-fips.json` | County boundaries (Census 2010 cartographic file, as published in Plotly's datasets). FIPS is `STATE` + `COUNTY` on each feature. |
| `src/lib/data/countyDatabase.ts` | Name, state, and centroid for each FIPS code. Used for search and tooltips. |
| `src/lib/data/realCountyData.ts` | One row per FIPS code with a raw value for each dimension. This is what gets scored. |

The two data files are generated snapshots from 2025-10-31. The scripts that pulled
and merged the sources are not in this repo, so the snapshots are the source of
truth here. `src/lib/data/countyJoin.test.ts` checks that all three files contain
the same set of well-formed, unique FIPS codes and that every value is a number for
a known dimension.

At runtime the map builds a MapLibre `match` expression from FIPS code to color, so
recoloring 3,221 counties is one paint update, not one per county.

## Dimensions and sources

The source column is what the generator recorded. Several dimensions are estimates
or state-level figures spread across counties, not county measurements.

| Dimension | Source | Notes |
| --- | --- | --- |
| Land value | USDA NASS Census of Agriculture 2022 | Missing for 145 counties: 78 in Puerto Rico, 36 in Virginia, 25 in Alaska, 6 elsewhere. |
| Sunny days | Estimated from NOAA 1991 to 2020 climate normals by region | Estimate |
| Growing season | Estimated from USDA hardiness zones and latitude | Estimate |
| Fiber availability | Estimated from FCC state rankings and urbanization | Estimate |
| Crime rate | FBI UCR 2022 state rates with an urban or rural adjustment | About two values per state |
| Four seasons | Score from latitude and elevation patterns | Heuristic |
| Scenery | Score from proximity to national parks, mountains, trails, and coast | 0 for most counties |
| Privacy | 2020 Census population density | |
| Property tax | Tax Foundation 2023 effective rate | One value per state |
| Water access | Score from precipitation and groundwater | Seven distinct values nationwide |
| Hunting and fishing | Score for game, fish, and public land access | Inputs not documented |
| Homestead freedom | Score for building codes, livestock rules, and off-grid rules | Inputs not documented |

## How scoring works

All of it runs in the browser on every change (`src/lib/utils/scoring.ts`,
`src/lib/stores/dimensions.ts`).

1. **Normalize.** Each raw value maps to 0 to 1 against the dimension's fixed `min`
   and `max` in `src/lib/data/dimensions.ts`, flipped when lower is better (cost,
   crime, density), and clamped.
2. **Weight by rank.** The dimension in position `r` gets weight `(1/r)^(bias/2)`,
   then all weights are scaled to sum to 1. The bias slider runs from 1.0 (flatter)
   to 3.0 (top priorities dominate) and starts at 2.0. Presets set the order and
   bias in one click.
3. **Handle gaps.** If a county has no value for a dimension, that dimension is
   skipped for that county and the remaining weights are rescaled to sum to 1. The
   map draws stripes over counties with missing data so the gap stays visible.
4. **Rank.** Counties sort by score. The top 5, 10, 25, or 50 get a gold outline.

## Known data gaps

- **Land value units.** Values run from 1 to 2,910 with a median of 21, which does
  not look like dollars per acre, and the scoring range is 0 to 50,000. In practice
  this dimension barely separates counties.
- **Growing season range.** The median is 315 frost-free days and 3,183 counties sit
  above the 240-day scoring max, so nearly every county clamps to the top score.
- **Boundary vintage.** The boundaries use 2010 FIPS codes. Counties renamed or
  split since then (for example Oglala Lakota County, SD is still `46113`, and
  Connecticut still has its 8 old counties instead of the 2022 planning regions)
  will not join to newer sources without a crosswalk. Land value already lost one
  county this way.
- **State-level values.** Property tax, water access, and most of crime rate vary
  by state, not by county.
- **No refresh path.** The generator scripts are not in the repo, so the snapshots
  cannot be rebuilt from here yet.

## Stack

Svelte 5, TypeScript, and Vite. MapLibre GL draws the map on a CARTO basemap,
the only runtime network dependency. County boundaries ship with the app.
There is no backend. Design tokens come from
[`ea-design`](https://github.com/ethan-adams/ea-design). Deployed on Vercel.

## License

MIT
