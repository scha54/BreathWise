import { describe, expect, it } from 'vitest';
import { buildNormalizedContext } from '../src/domain/contextEngine';
import {
  evaluateCommuteOptions,
  evaluateDecisions,
  generateDailyBreathePlan,
  generateIndoorCoachGuidance,
} from '../src/domain/decisionEngine';
import {
  DEFAULT_DEMO_HOUSEHOLD,
  buildDemoEnvironmentalSnapshot,
} from '../src/domain/demoData';
import type { HouseholdProfile } from '../src/domain/types';

function makeProfile(overrides: Partial<HouseholdProfile> = {}): HouseholdProfile {
  return {
    ...DEFAULT_DEMO_HOUSEHOLD,
    ...overrides,
    location: { ...DEFAULT_DEMO_HOUSEHOLD.location, ...(overrides.location ?? {}) },
    household: { ...DEFAULT_DEMO_HOUSEHOLD.household, ...(overrides.household ?? {}) },
    lifestyle: { ...DEFAULT_DEMO_HOUSEHOLD.lifestyle, ...(overrides.lifestyle ?? {}) },
    resources: { ...DEFAULT_DEMO_HOUSEHOLD.resources, ...(overrides.resources ?? {}) },
    preferences: { ...DEFAULT_DEMO_HOUSEHOLD.preferences, ...(overrides.preferences ?? {}) },
  };
}

describe('Deterministic Decision Engine — All 6 Scenarios & Context Reactivity', () => {
  it('Scenario 1: Severe pollution + school-going child triggers critical child & school commute protection', () => {
    const profile = makeProfile();
    const env = buildDemoEnvironmentalSnapshot('severe', profile.location);
    const ctx = buildNormalizedContext(profile, env, 8);
    const recs = evaluateDecisions(ctx);

    const childRec = recs.find((r) => r.id === 'rec-child-protection');
    expect(childRec).toBeDefined();
    expect(childRec?.priority).toBe('critical');
    expect(childRec?.action).toMatch(/school/i);
    expect(childRec?.action).toMatch(/indoor/i);
    expect(childRec?.limitations.length).toBeGreaterThan(0);
  });

  it('Scenario 2: Poor air quality + outdoor runner recommends shifting indoors and explains intensity caveat', () => {
    const profile = makeProfile({
      lifestyle: { ...DEFAULT_DEMO_HOUSEHOLD.lifestyle, exerciseHabit: 'outdoor_running' },
    });
    const env = buildDemoEnvironmentalSnapshot('poor', profile.location);
    const ctx = buildNormalizedContext(profile, env, 7);
    const recs = evaluateDecisions(ctx);

    const exRec = recs.find((r) => r.id === 'rec-exercise-shift');
    expect(exRec).toBeDefined();
    expect(exRec?.rationale).toMatch(/lower intensity does not eliminate exposure risk/i);
  });

  it('Scenario 3: Poor air quality + limited budget & no purifier prioritizes free measures, not expensive hardware', () => {
    const profile = makeProfile({
      resources: {
        ...DEFAULT_DEMO_HOUSEHOLD.resources,
        hasAirPurifier: false,
        budgetLevel: 'limited',
      },
    });
    const env = buildDemoEnvironmentalSnapshot('poor', profile.location);
    const ctx = buildNormalizedContext(profile, env, 18);
    const recs = evaluateDecisions(ctx);

    const lowCostRec = recs.find((r) => r.id === 'rec-low-cost-indoor');
    expect(lowCostRec).toBeDefined();
    expect(lowCostRec?.costLevel).toBe('free');
    expect(recs.find((r) => r.id === 'rec-purifier-optimization')).toBeUndefined();

    // Switching air purifier to available changes guidance dynamically
    const withPurifier = makeProfile({
      resources: {
        ...DEFAULT_DEMO_HOUSEHOLD.resources,
        hasAirPurifier: true,
        budgetLevel: 'flexible',
      },
    });
    const recsWithPurifier = evaluateDecisions(buildNormalizedContext(withPurifier, env, 18));
    expect(recsWithPurifier.find((r) => r.id === 'rec-purifier-optimization')).toBeDefined();
    expect(recsWithPurifier.find((r) => r.id === 'rec-low-cost-indoor')).toBeUndefined();
  });

  it('Scenario 4: Heavy pollution + daily commute avoids advising cycling and elevates remote/transit options', () => {
    const profile = makeProfile();
    const env = buildDemoEnvironmentalSnapshot('very_poor', profile.location);
    const ctx = buildNormalizedContext(profile, env, 9);
    const commuteOptions = evaluateCommuteOptions(ctx);

    const cycling = commuteOptions.find((o) => o.mode === 'cycling');
    const remote = commuteOptions.find((o) => o.mode === 'remote');
    expect(cycling?.suitabilityLabel).toBe('Not Advised Today');
    expect(remote?.suitabilityLabel).toBe('Best Fit Today');
  });

  it('Scenario 5: Missing AQI data refuses to fabricate readings and emits honest precautionary guidance', () => {
    const profile = makeProfile();
    const env = buildDemoEnvironmentalSnapshot('unavailable', profile.location);
    expect(env.aqi).toBeNull();
    expect(env.dataQuality).toBe('UNAVAILABLE');

    const ctx = buildNormalizedContext(profile, env, 10);
    const recs = evaluateDecisions(ctx);
    const unavailRec = recs.find((r) => r.id === 'rec-unavailable-data');
    expect(unavailRec).toBeDefined();
    expect(unavailRec?.action).toMatch(/CPCB|SAFAR/i);
  });

  it('Scenario 6: Good air quality avoids alarmist guidance and distinguishes low risk from zero risk', () => {
    const profile = makeProfile();
    const env = buildDemoEnvironmentalSnapshot('good', profile.location);
    const ctx = buildNormalizedContext(profile, env, 9);
    const recs = evaluateDecisions(ctx);

    expect(recs.every((r) => r.priority !== 'critical')).toBe(true);
    const goodRec = recs.find((r) => r.id === 'rec-good-air-routine');
    expect(goodRec).toBeDefined();
    expect(goodRec?.rationale).toMatch(/low risk is not zero risk/i);
  });

  it('Removing school child dynamically removes child-specific recommendation', () => {
    const noChild = makeProfile({
      household: {
        ...DEFAULT_DEMO_HOUSEHOLD.household,
        hasChildren: false,
        hasSchoolChild: false,
      },
    });
    const env = buildDemoEnvironmentalSnapshot('severe', noChild.location);
    const recs = evaluateDecisions(buildNormalizedContext(noChild, env, 8));
    expect(recs.find((r) => r.id === 'rec-child-protection')).toBeUndefined();
  });

  it('Generates complete 4-block Daily Breathe Plan and scientifically honest Indoor Coach tips', () => {
    const profile = makeProfile();
    const env = buildDemoEnvironmentalSnapshot('severe', profile.location);
    const ctx = buildNormalizedContext(profile, env, 8);

    const plan = generateDailyBreathePlan(ctx);
    const blocks = new Set(plan.map((p) => p.timeBlock));
    expect(blocks.has('Morning')).toBe(true);
    expect(blocks.has('Afternoon')).toBe(true);
    expect(blocks.has('Evening')).toBe(true);
    expect(blocks.has('Night')).toBe(true);

    const coachTips = generateIndoorCoachGuidance(ctx);
    const lowCostTip = coachTips.find((t) => t.id === 'indoor-low-cost');
    expect(lowCostTip).toBeDefined();
    // Explicitly does not claim indoor plants replace filtration
    expect(lowCostTip?.actionSteps.join(' ')).toMatch(/do NOT meaningfully remove PM2\.5/i);
    // Explicitly warns against sealing rooms with gas combustion
    const ventTip = coachTips.find((t) => t.id === 'indoor-ventilation');
    expect(ventTip?.safetyNote).toMatch(/carbon monoxide/i);
  });
});
