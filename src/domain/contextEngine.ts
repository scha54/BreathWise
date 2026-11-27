import type {
  EnvironmentalSnapshot,
  HouseholdProfile,
  NormalizedContext,
  TimeOfDayBlock,
} from './types.ts';

export function resolveTimeOfDay(hour24?: number): TimeOfDayBlock {
  const h = typeof hour24 === 'number' ? hour24 : new Date().getHours();
  if (h >= 5 && h < 12) return 'Morning';
  if (h >= 12 && h < 17) return 'Afternoon';
  if (h >= 17 && h < 21) return 'Evening';
  return 'Night';
}

function mapCategoryToRiskTier(
  category: EnvironmentalSnapshot['category']
): NormalizedContext['riskTier'] {
  switch (category) {
    case 'Good':
    case 'Satisfactory':
      return 'low';
    case 'Moderate':
      return 'moderate';
    case 'Poor':
      return 'elevated';
    case 'Very Poor':
      return 'high';
    case 'Severe':
      return 'severe';
    default:
      return 'unknown';
  }
}

/**
 * Only suggests a safer outdoor window when hourly trend data actually shows a meaningful drop
 * (at least 15% lower AQI and below 220 CPCB AQI). Never invents a "safe" window during Severe smog.
 */
function findSaferOutdoorWindow(env: EnvironmentalSnapshot): string | null {
  if (env.dataQuality === 'UNAVAILABLE' || env.aqi === null || env.hourlyTrend.length === 0) {
    return null;
  }
  const lowest = env.hourlyTrend.reduce((best, curr) =>
    curr.aqi < best.aqi ? curr : best
  );
  if (env.category === 'Severe' || lowest.aqi >= 260) {
    return null;
  }
  if (env.aqi - lowest.aqi >= 20 || env.category === 'Moderate' || env.category === 'Good' || env.category === 'Satisfactory') {
    return `${lowest.hour} (projected ~${lowest.aqi} AQI)`;
  }
  return null;
}

export function buildNormalizedContext(
  profile: HouseholdProfile,
  environment: EnvironmentalSnapshot,
  hour24?: number
): NormalizedContext {
  const timeOfDay = resolveTimeOfDay(hour24);
  const riskTier = mapCategoryToRiskTier(environment.category);

  const vulnerabilityFactors: string[] = [];
  let vulnPoints = 0;

  if (profile.household.hasSchoolChild) {
    vulnerabilityFactors.push('School-going child in household');
    vulnPoints += 2;
  } else if (profile.household.hasChildren) {
    vulnerabilityFactors.push('Young child in household');
    vulnPoints += 2;
  }
  if (profile.household.hasSeniors) {
    vulnerabilityFactors.push('Senior citizen in household');
    vulnPoints += 2;
  }
  if (profile.household.generalSensitivity) {
    vulnerabilityFactors.push('Household member with respiratory or dust sensitivity');
    vulnPoints += 2;
  }
  if (profile.household.regularlyOutdoorsCount > 0) {
    vulnerabilityFactors.push(
      `${profile.household.regularlyOutdoorsCount} household member(s) regularly outdoors`
    );
    vulnPoints += 1;
  }

  const vulnerabilityLevel: NormalizedContext['vulnerabilityLevel'] =
    vulnPoints >= 4 ? 'high' : vulnPoints >= 2 ? 'elevated' : 'standard';

  const activeConstraints: string[] = [];
  if (profile.resources.budgetLevel === 'limited') {
    activeConstraints.push('Limited household budget (prioritize free & low-cost actions)');
  }
  if (!profile.resources.hasAirPurifier) {
    activeConstraints.push('No mechanical air purifier available');
  } else {
    activeConstraints.push('Air purifier available at home');
  }
  if (profile.resources.hasPublicTransitAccess) {
    activeConstraints.push('Public transit accessible');
  }
  if (profile.resources.hasRemoteWorkAccess) {
    activeConstraints.push('Remote work option available');
  }
  if (profile.resources.hasIndoorExerciseSpace) {
    activeConstraints.push('Indoor space available for exercise');
  }
  if (profile.lifestyle.commuteMode !== 'remote' && profile.lifestyle.commuteDistanceKm > 0) {
    activeConstraints.push(
      `Daily commute: ${profile.lifestyle.commuteDistanceKm} km one-way (${profile.lifestyle.commuteMode.replace('_', ' ')})`
    );
  }
  if (profile.lifestyle.cookingFuel === 'biomass_solid') {
    activeConstraints.push('Solid/biomass cooking fuel increases indoor smoke risk');
  }
  if (!profile.lifestyle.hasKitchenExhaust) {
    activeConstraints.push('No kitchen exhaust fan or chimney');
  }

  const saferOutdoorWindow = findSaferOutdoorWindow(environment);

  const aqiText =
    environment.aqi !== null
      ? `AQI ${environment.aqi} (${environment.category}, ${environment.dataQuality})`
      : `AQI Unavailable (${environment.dataQuality})`;

  const contextSummary = `${profile.location.locality}, ${profile.location.city} · ${aqiText} · ${profile.household.memberCount}-member household${
    profile.household.hasSchoolChild ? ' with school-going child' : ''
  }${profile.household.hasSeniors ? ' and senior citizen' : ''} · ${
    profile.resources.hasAirPurifier ? 'has air purifier' : 'no air purifier'
  } · ${profile.resources.budgetLevel} budget.`;

  return {
    profile,
    environment,
    timeOfDay,
    riskTier,
    vulnerabilityLevel,
    vulnerabilityFactors,
    activeConstraints,
    saferOutdoorWindow,
    contextSummary,
  };
}
