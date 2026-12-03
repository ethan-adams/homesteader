import { describe, it, expect } from 'vitest';
import { percentileRanks, buildPercentileTable, calculateCountyScore } from './scoring';
import type { Dimension, CountyData, DimensionWeight } from '../types';

const entries = (values: number[]) =>
  values.map((value, i) => ({ fipsCode: String(i).padStart(5, '0'), value }));

describe('percentileRanks', () => {
  it('spreads distinct values evenly from 0 (worst) to 1 (best)', () => {
    const p = percentileRanks(entries([10, 30, 20, 40, 50]), true);
    expect(p.get('00000')?.score).toBe(0);
    expect(p.get('00002')?.score).toBe(0.25);
    expect(p.get('00001')?.score).toBe(0.5);
    expect(p.get('00004')?.score).toBe(1);
    expect(p.get('00004')?.isBest).toBe(true);
    expect(p.get('00000')?.isBest).toBe(false);
  });

  it('flips the order when lower is better', () => {
    const p = percentileRanks(entries([10, 20, 30]), false);
    expect(p.get('00000')?.score).toBe(1);
    expect(p.get('00002')?.score).toBe(0);
  });

  it('gives tied values one shared rank', () => {
    // Ranks 0..4; the three 5s hold ranks 1, 2, 3 and share their mean, 2.
    const p = percentileRanks(entries([1, 5, 5, 5, 9]), true);
    for (const fips of ['00001', '00002', '00003']) {
      expect(p.get(fips)?.score).toBe(0.5);
      expect(p.get(fips)?.betterThan).toBe(0.25); // only the 1 is worse
    }
    expect(p.get('00004')?.betterThan).toBe(1);
  });

  it('does not call a value "best" when many counties share it', () => {
    const p = percentileRanks(entries([1, 2, 9, 9, 9]), true);
    expect(p.get('00002')?.score).toBe(0.75);
    expect(p.get('00002')?.isBest).toBe(false);
  });

  it('ignores units and scale: only the order matters', () => {
    const dollars = percentileRanks(entries([1000, 2000, 3000]), false);
    const thousands = percentileRanks(entries([1, 2, 3]), false);
    for (const fips of ['00000', '00001', '00002']) {
      expect(dollars.get(fips)).toEqual(thousands.get(fips));
    }
  });
});

describe('calculateCountyScore', () => {
  const dims: Dimension[] = [
    { id: 'a', name: 'A', description: '', unit: '', higherIsBetter: true },
    { id: 'b', name: 'B', description: '', unit: '', higherIsBetter: true },
  ];
  const counties: CountyData[] = [
    { fipsCode: '00001', values: { a: 100, b: 0 } },
    { fipsCode: '00002', values: { a: 0, b: 100 } },
    { fipsCode: '00003', values: { a: 50 } }, // no value for b
  ];
  const table = buildPercentileTable(counties, dims);
  const weights = (a: number, b: number): DimensionWeight[] => [
    { dimensionId: 'a', weight: a },
    { dimensionId: 'b', weight: b },
  ];

  it('averages percentiles by weight', () => {
    expect(calculateCountyScore(counties[0], dims, weights(0.5, 0.5), table).score).toBe(0.5);
    expect(calculateCountyScore(counties[0], dims, weights(0.8, 0.2), table).score).toBeCloseTo(0.8, 10);
  });

  it('ignores dimensions with zero weight', () => {
    expect(calculateCountyScore(counties[0], dims, weights(1, 0), table).score).toBe(1);
  });

  it('skips a missing value and rescales the other weights', () => {
    const result = calculateCountyScore(counties[2], dims, weights(0.5, 0.5), table);
    expect(result.score).toBe(0.5); // a = 50 is the middle of 0, 50, 100
    expect(result.normalizedValues).toEqual({ a: 0.5 });
  });

  it('returns 0 when every weight is zero', () => {
    expect(calculateCountyScore(counties[0], dims, weights(0, 0), table).score).toBe(0);
  });
});
