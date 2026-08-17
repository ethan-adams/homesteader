# Homesteader

Homesteader is an interactive map of the United States that scores and ranks
every county by the things that matter when you are deciding where to put down
roots. Set your priorities, and the map recolors in real time and highlights the
counties that fit you best.

<!-- TODO: replace with a real screenshot at docs/hero.png -->
![Homesteader](docs/hero.png)

## What it does

Rank the dimensions you care about, from most important to least, and adjust how
strongly the top of your list should dominate. Homesteader recomputes a fit
score for every county and shades the map from that score, so the best matches
stand out immediately. You can also pin the top 5, 10, 25, or 50 counties and
search for a specific place.

The dimensions include:

- Land value (price per acre for farmland)
- Sunny days per year
- Growing season (frost-free days)
- Fiber internet availability
- Violent crime rate
- Four-season climate
- Scenery and outdoor recreation
- Privacy (population density)
- Property tax rate
- Water access
- Hunting and fishing
- Homestead freedom (building codes, livestock rules, off-grid friendliness)

Presets bundle these into ready-made profiles so you can start from a point of
view and tune from there. Light and dark themes are both supported.

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL that Vite prints. To build the production bundle:

```bash
npm run build
npm run preview
```

Run the tests with:

```bash
npm test
```

## How it is built

Homesteader is a single-page app built with Svelte 5 and Vite in TypeScript.
The map is rendered with MapLibre GL. All of the county data ships bundled with
the app and the scoring runs entirely in the browser, so ranking is instant and
there is no backend to stand up. County boundaries and the base map are loaded
from public tile and GeoJSON sources at runtime.
