import { describe, expect, it } from 'vitest';
import {
  calcCarryOverPoints,
  calcComboPoints,
  getNextRank,
  getRank,
  RANKS
} from '@/lib/firebase/userService';

describe('Rank & Gamification Scoring', () => {
  it('resolves all 7 Rank tiers accurately across boundaries', () => {
    expect(RANKS).toHaveLength(7);
    expect(getRank(0).name).toBe('Iron');
    expect(getRank(99).name).toBe('Iron');
    expect(getRank(100).name).toBe('Titanium');
    expect(getRank(200).name).toBe('Tantalum');
    expect(getRank(300).name).toBe('Osmium');
    expect(getRank(500).name).toBe('Vanadium');
    expect(getRank(700).name).toBe('Tungsten');
    expect(getRank(1000).name).toBe('Chromium');
    expect(getRank(2500).name).toBe('Chromium');
  });

  it('returns next rank or null at Chromium', () => {
    expect(getNextRank(getRank(0))?.name).toBe('Titanium');
    expect(getNextRank(getRank(1000))).toBeNull();
  });

  it('calculates combo points using legacy formula 5 + (combo - 1) * 2', () => {
    expect(calcComboPoints(0)).toBe(0);
    expect(calcComboPoints(1)).toBe(5);
    expect(calcComboPoints(2)).toBe(7);
    expect(calcComboPoints(5)).toBe(13);
  });

  it('calculates 1/3 weekly carry-over points cleanly', () => {
    expect(calcCarryOverPoints(0)).toBe(0);
    expect(calcCarryOverPoints(100)).toBe(33);
    expect(calcCarryOverPoints(300)).toBe(100);
    expect(calcCarryOverPoints(1000)).toBe(333);
  });
});
