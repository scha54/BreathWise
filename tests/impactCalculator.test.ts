import { describe, expect, it } from 'vitest';
import {
  EMISSION_FACTOR_CATALOG,
  aggregateImpactLogs,
  calculateActionImpact,
} from '../src/domain/impactCalculator';
import type { ImpactActionType } from '../src/domain/types';

describe('Deterministic Environmental Impact Calculator', () => {
  it('computes deterministic CO2e, fuel saved, and local PM for car-to-metro switch with full transparency', () => {
    const detail = calculateActionImpact('switch_car_to_metro', 28);
    expect(detail.co2AvoidedKg).toBeCloseTo(4.23, 2); // 28 * 0.151 = 4.228 -> 4.23
    expect(detail.fuelSavedLiters).toBeCloseTo(2.24, 2); // 28 * 0.08
    expect(detail.localPmAvoidedGrams).toBeCloseTo(0.336, 3);
    expect(detail.baseline).toContain('0.192');
    expect(detail.dataSource.length).toBeGreaterThan(5);
    expect(detail.uncertainty).toContain('±');
  });

  it('separates personal exposure-reduction actions from CO2e claims', () => {
    const indoorRun = calculateActionImpact('indoor_exercise_shift', 1);
    expect(indoorRun.indicatorGroup).toBe('exposure_reduction');
    expect(indoorRun.co2AvoidedKg).toBe(0);
    expect(indoorRun.fuelSavedLiters).toBe(0);

    const metro = calculateActionImpact('switch_car_to_metro', 20);
    const community = calculateActionImpact('community_clean_air_pledge', 2);

    const summary = aggregateImpactLogs([indoorRun, metro, community]);
    expect(summary.exposureReductionActions).toBe(1);
    expect(summary.communityActionsCompleted).toBe(1);
    expect(summary.estimatedCo2AvoidedKg).toBeCloseTo(3.92, 2); // 3.02 + 0.90
    expect(summary.methodologyDisclaimer).toMatch(/no single household action directly changes neighbourhood-wide AQI/i);
  });

  it('rejects unsupported action types cleanly instead of silently inventing factors', () => {
    expect(() =>
      calculateActionImpact('non_existent_factor' as ImpactActionType, 10)
    ).toThrow(/Unsupported impact action type/i);
    expect(Object.keys(EMISSION_FACTOR_CATALOG).length).toBeGreaterThanOrEqual(8);
  });
});
