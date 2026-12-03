import type { Dimension, DimensionWeight, CountyData, CountyScore } from '../types';

/**
 * Where one county's value sits among every county that has a value for the
 * same dimension. Everything is already flipped so that higher means better.
 */
export interface Percentile {
  /** Mid-rank percentile from 0 (worst) to 1 (best). Tied values share it. */
  score: number;
  /** Share of the other counties with a strictly worse value, 0 to 1. */
  betterThan: number;
  /**
   * True when no county has a strictly better value and the top value is
   * shared by at most 1% of counties. A "best" shared by hundreds of counties
   * (say, everyone pinned at a cap) says nothing.
   */
  isBest: boolean;
}

/** dimensionId -> fipsCode -> percentile */
export type PercentileTable = Map<string, Map<string, Percentile>>;

/**
 * Rank one dimension's values. Scoring by rank instead of by raw value means a
 * bad unit or a wrong scale can't flatten a dimension: only the order matters.
 */
export function percentileRanks(
  entries: { fipsCode: string; value: number }[],
  higherIsBetter: boolean
): Map<string, Percentile> {
  const result = new Map<string, Percentile>();
  const n = entries.length;
  if (n === 0) return result;

  // Sort worst to best, then walk runs of equal values.
  const sorted = [...entries].sort((a, b) =>
    higherIsBetter ? a.value - b.value : b.value - a.value
  );

  let start = 0;
  while (start < n) {
    let end = start;
    while (end + 1 < n && sorted[end + 1].value === sorted[start].value) end++;

    // Average of the 0-based ranks start..end, so ties share one rank.
    const midRank = (start + end) / 2;
    const percentile: Percentile = {
      score: n === 1 ? 1 : midRank / (n - 1),
      betterThan: n === 1 ? 0 : start / (n - 1),
      isBest: end === n - 1 && end - start + 1 <= Math.max(1, Math.floor(n * 0.01)),
    };
    for (let i = start; i <= end; i++) result.set(sorted[i].fipsCode, percentile);
    start = end + 1;
  }

  return result;
}

/** Percentile ranks for every dimension. The data is static, so build this once. */
export function buildPercentileTable(
  countyDataList: CountyData[],
  dimensions: Dimension[]
): PercentileTable {
  const table: PercentileTable = new Map();
  for (const dimension of dimensions) {
    const entries: { fipsCode: string; value: number }[] = [];
    for (const county of countyDataList) {
      const value = county.values[dimension.id];
      if (value !== undefined && Number.isFinite(value)) {
        entries.push({ fipsCode: county.fipsCode, value });
      }
    }
    table.set(dimension.id, percentileRanks(entries, dimension.higherIsBetter));
  }
  return table;
}

/**
 * Weighted average of a county's percentiles. A dimension the county has no
 * value for is skipped, and the remaining weights are rescaled to sum to 1.
 */
export function calculateCountyScore(
  countyData: CountyData,
  dimensions: Dimension[],
  weights: DimensionWeight[],
  percentiles: PercentileTable
): CountyScore {
  const normalizedValues: Record<string, number> = {};
  let weightedSum = 0;
  let totalWeight = 0;

  for (const dimension of dimensions) {
    const weight = weights.find((w) => w.dimensionId === dimension.id)?.weight ?? 0;
    const percentile = percentiles.get(dimension.id)?.get(countyData.fipsCode);
    if (!percentile || weight <= 0) continue;

    normalizedValues[dimension.id] = percentile.score;
    weightedSum += percentile.score * weight;
    totalWeight += weight;
  }

  return {
    fipsCode: countyData.fipsCode,
    score: totalWeight > 0 ? weightedSum / totalWeight : 0,
    normalizedValues,
  };
}

/**
 * Calculate scores for multiple counties
 */
export function calculateAllCountyScores(
  countyDataList: CountyData[],
  dimensions: Dimension[],
  weights: DimensionWeight[],
  percentiles: PercentileTable = buildPercentileTable(countyDataList, dimensions)
): CountyScore[] {
  return countyDataList.map((countyData) =>
    calculateCountyScore(countyData, dimensions, weights, percentiles)
  );
}
