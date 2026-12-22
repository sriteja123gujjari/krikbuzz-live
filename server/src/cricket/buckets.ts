import type { PredictionBucket } from '../types.js';

export const PREDICTION_BUCKETS: PredictionBucket[] = ['0-5', '6-10', '11+'];

export function isValidBucket(value: unknown): value is PredictionBucket {
  return value === '0-5' || value === '6-10' || value === '11+';
}

export function runsToBucket(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Scoring rules (M4):
 * - 10 points for exact bucket match
 * - 3 points for the adjacent bucket (0-5 <-> 6-10, 6-10 <-> 11+)
 * - 0 points otherwise (0-5 <-> 11+)
 */
export function scorePrediction(predicted: PredictionBucket, actualRuns: number): {
  actualBucket: PredictionBucket;
  points: number;
} {
  const actualBucket = runsToBucket(actualRuns);
  if (predicted === actualBucket) {
    return { actualBucket, points: 10 };
  }
  const pIdx = PREDICTION_BUCKETS.indexOf(predicted);
  const aIdx = PREDICTION_BUCKETS.indexOf(actualBucket);
  if (Math.abs(pIdx - aIdx) === 1) {
    return { actualBucket, points: 3 };
  }
  return { actualBucket, points: 0 };
}
