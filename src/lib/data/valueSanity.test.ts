// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dimensions } from './dimensions';
import { realCountyData } from './realCountyData';

// The join test proves every file lines up on FIPS codes. It says nothing
// about whether the values make sense, and bad values got through because of
// that. These checks look at the values themselves.
//
// Every dimension gets four checks:
//   range       every value sits inside a plausible real-world range
//   median      (where set) the middle county looks like a real one
//   distinct    at least this many different values (county-level data)
//   topShare    no single value covers more than this share of counties
//
// A dimension with a known problem lists it under `allowed` with the reason.
// An allowed check must still fail: when the data gets fixed, the test fails
// too, so the allowance gets removed instead of hiding a regression.

type CheckName = 'range' | 'median' | 'distinct' | 'topShare';

interface Spec {
  range: [number, number];
  median?: [number, number];
  distinct?: number;
  topShare?: number;
  allowed?: Partial<Record<CheckName, string>>;
}

const DEFAULT_DISTINCT = 50;
const DEFAULT_TOP_SHARE = 0.2;

const STATE_LEVEL = 'one value per state spread across its counties, so there are few distinct values';

const specs: Record<string, Spec> = {
  land_value: {
    range: [100, 100_000], // dollars per acre
    median: [1_000, 10_000],
    allowed: {
      range: 'values run 1 to 2,910 and do not look like dollars per acre; scoring uses percentile rank, so only the order matters',
      median: 'median is 21, same unit problem as the range',
    },
  },
  sunny_days: { range: [50, 330] },
  growing_season: {
    range: [20, 365], // frost-free days
    median: [120, 230],
    allowed: {
      median: 'median is 315 frost-free days, far too long for a typical US county; 540 counties sit at 365',
    },
  },
  fiber_coverage: { range: [0, 100] },
  crime_rate: { range: [0, 2_500] },
  four_seasons: { range: [0, 100] },
  scenery: {
    range: [0, 100],
    allowed: { topShare: '79% of counties score 0, so the score only separates the scenic 21%' },
  },
  population_density: {
    range: [0.01, 100_000], // people per square mile of land
    median: [20, 100],
  },
  property_tax_rate: {
    range: [0.1, 3], // percent of home value
    allowed: { distinct: STATE_LEVEL },
  },
  water_availability: {
    range: [0, 100],
    allowed: {
      distinct: 'only 7 values nationwide, mostly one per state',
      topShare: 'half of all counties share the value 50',
    },
  },
  hunting_fishing: {
    range: [0, 100],
    allowed: { distinct: STATE_LEVEL },
  },
  homesteading_freedom: { range: [0, 100] },
};

function valuesFor(id: string): number[] {
  return realCountyData
    .map((c) => c.values[id])
    .filter((v): v is number => v !== undefined)
    .sort((a, b) => a - b);
}

function runCheck(name: CheckName, spec: Spec, values: number[]): { ok: boolean; detail: string } {
  switch (name) {
    case 'range': {
      const [lo, hi] = spec.range;
      const min = values[0];
      const max = values[values.length - 1];
      return { ok: min >= lo && max <= hi, detail: `min ${min}, max ${max}, expected ${lo} to ${hi}` };
    }
    case 'median': {
      const [lo, hi] = spec.median!;
      const median = values[Math.floor(values.length / 2)];
      return { ok: median >= lo && median <= hi, detail: `median ${median}, expected ${lo} to ${hi}` };
    }
    case 'distinct': {
      const need = spec.distinct ?? DEFAULT_DISTINCT;
      const count = new Set(values).size;
      return { ok: count >= need, detail: `${count} distinct values, expected at least ${need}` };
    }
    case 'topShare': {
      const cap = spec.topShare ?? DEFAULT_TOP_SHARE;
      const counts = new Map<number, number>();
      for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
      const top = Math.max(...counts.values()) / values.length;
      return { ok: top <= cap, detail: `${(top * 100).toFixed(1)}% share one value, cap ${cap * 100}%` };
    }
  }
}

describe('county value sanity', () => {
  it('has a spec for every dimension', () => {
    expect(Object.keys(specs).sort()).toEqual(dimensions.map((d) => d.id).sort());
  });

  for (const dim of dimensions) {
    const spec = specs[dim.id];
    const values = valuesFor(dim.id);
    const checks: CheckName[] = ['range', 'distinct', 'topShare'];
    if (spec?.median) checks.push('median');

    describe(dim.id, () => {
      for (const name of checks) {
        const why = spec?.allowed?.[name];
        if (why) {
          it(`${name}: known issue, ${why}`, () => {
            const { ok, detail } = runCheck(name, spec, values);
            expect(ok, `${dim.id} ${name} now passes (${detail}); remove the allowance`).toBe(false);
          });
        } else {
          it(name, () => {
            const { ok, detail } = runCheck(name, spec, values);
            expect(ok, `${dim.id} ${name}: ${detail}`).toBe(true);
          });
        }
      }
    });
  }

  it('matches published Census density for reference counties', () => {
    const density = (fips: string) =>
      realCountyData.find((c) => c.fipsCode === fips)?.values.population_density ?? NaN;
    expect(density('36061')).toBeGreaterThan(70_000); // New York County, NY
    expect(density('36061')).toBeLessThan(75_000);
    expect(density('06037')).toBeGreaterThan(2_000); // Los Angeles County, CA
    expect(density('06037')).toBeLessThan(3_000);
  });
});
