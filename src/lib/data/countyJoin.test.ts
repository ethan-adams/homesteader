// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { countyDatabase } from './countyDatabase';
import { dimensions } from './dimensions';
import { realCountyData } from './realCountyData';
import geojsonFile from '../../../public/geojson-counties-fips.json';

// The app joins three files on the 5-digit county FIPS code: the boundary
// GeoJSON (STATE + COUNTY properties), the county name/centroid table, and
// the per-county dimension values. A key that is missing from any one of
// them shows up as a county with no color, no tooltip, or no name.

type Feature = { id?: string; properties: { STATE: string; COUNTY: string } };
const geojson = geojsonFile as unknown as { features: Feature[] };

const geoFips = geojson.features.map((f) => f.properties.STATE + f.properties.COUNTY);
const baseFips = countyDatabase.map((c) => c.fipsCode);
const valueFips = realCountyData.map((c) => c.fipsCode);

describe('county FIPS join', () => {
  it('uses well-formed, unique 5-digit keys in every source', () => {
    for (const keys of [geoFips, baseFips, valueFips]) {
      expect(keys.length).toBeGreaterThan(3000);
      expect(keys.every((k) => /^\d{5}$/.test(k))).toBe(true);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('matches the GeoJSON feature id to STATE + COUNTY', () => {
    const mismatched = geojson.features.filter(
      (f) => f.id !== undefined && f.id !== f.properties.STATE + f.properties.COUNTY,
    );
    expect(mismatched).toEqual([]);
  });

  it('has the same county set in boundaries, names, and values', () => {
    const geo = new Set(geoFips);
    const base = new Set(baseFips);
    const values = new Set(valueFips);
    expect([...geo].filter((k) => !values.has(k))).toEqual([]);
    expect([...values].filter((k) => !geo.has(k))).toEqual([]);
    expect([...geo].filter((k) => !base.has(k))).toEqual([]);
    expect([...base].filter((k) => !geo.has(k))).toEqual([]);
  });

  it('only stores finite numbers for known dimensions', () => {
    const known = new Set(dimensions.map((d) => d.id));
    const bad = realCountyData.flatMap((c) =>
      Object.entries(c.values)
        .filter(([id, v]) => !known.has(id) || !Number.isFinite(v))
        .map(([id, v]) => `${c.fipsCode}:${id}=${v}`),
    );
    expect(bad).toEqual([]);
  });
});
