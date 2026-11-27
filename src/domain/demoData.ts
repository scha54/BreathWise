import { classifyCpcbAqi, computeCpcbAqiFromPollutants } from './aqi.ts';
import type {
  CommunityChallenge,
  DemoScenarioId,
  EnvironmentalSnapshot,
  HouseholdProfile,
  HourlyAqiPoint,
} from './types.ts';

export interface CityPreset {
  city: string;
  localities: string[];
  latitude: number;
  longitude: number;
}

export const INDIAN_CITY_PRESETS: CityPreset[] = [
  {
    city: 'New Delhi',
    localities: ['Dwarka Sector 10', 'Rohini', 'Lajpat Nagar', 'Mayur Vihar'],
    latitude: 28.5921,
    longitude: 77.046,
  },
  {
    city: 'Gurugram',
    localities: ['Sector 56', 'DLF Phase 3', 'Sohna Road'],
    latitude: 28.4595,
    longitude: 77.0266,
  },
  {
    city: 'Noida',
    localities: ['Sector 62', 'Sector 137', 'Indirapuram'],
    latitude: 28.5355,
    longitude: 77.391,
  },
  {
    city: 'Mumbai',
    localities: ['Andheri West', 'Bandra East', 'Powai'],
    latitude: 19.076,
    longitude: 72.8777,
  },
  {
    city: 'Bengaluru',
    localities: ['Indiranagar', 'Whitefield', 'Jayanagar'],
    latitude: 12.9716,
    longitude: 77.5946,
  },
  {
    city: 'Kolkata',
    localities: ['Salt Lake', 'Ballygunge', 'New Town'],
    latitude: 22.5726,
    longitude: 88.3639,
  },
];

/**
 * Fictional hackathon demo household matching Section 18:
 * - Two working adults, one school-going child
 * - Daily commuting requirements (14 km each way by petrol car)
 * - Limited household budget, no air purifier
 * - Regular early-morning outdoor running habit
 */
export const DEFAULT_DEMO_HOUSEHOLD: HouseholdProfile = {
  id: 'demo-sharma-household',
  label: 'Sharma Household (Fictional Demo Profile)',
  isDemoProfile: true,
  location: {
    city: 'New Delhi',
    locality: 'Dwarka Sector 10',
  },
  household: {
    memberCount: 3,
    hasChildren: true,
    hasSchoolChild: true,
    hasSeniors: false,
    generalSensitivity: false,
    regularlyOutdoorsCount: 3,
  },
  lifestyle: {
    workSchedule: 'standard_day',
    schoolSchedule: 'morning_shift',
    commuteMode: 'petrol_car',
    commuteDistanceKm: 14,
    exerciseHabit: 'outdoor_running',
    exerciseTime: 'early_morning',
    cookingFuel: 'lpg',
    hasKitchenExhaust: true,
    ventilationPractice: 'morning_open',
  },
  resources: {
    hasAirPurifier: false,
    budgetLevel: 'limited',
    hasCrossVentilation: true,
    hasPublicTransitAccess: true,
    hasRemoteWorkAccess: true,
    hasIndoorExerciseSpace: true,
  },
  preferences: {
    costSensitivity: 'high',
    environmentalPriority: 'balanced',
    language: 'English',
    notificationFrequency: 'daily_digest',
  },
  onboardingCompleted: true,
  updatedAt: '2026-11-27T08:00:00.000Z',
};

interface ScenarioConfig {
  id: DemoScenarioId;
  shortLabel: string;
  description: string;
  pm25: number | null;
  pm10: number | null;
  temperatureC: number | null;
  humidityPercent: number | null;
  windSpeedKmh: number | null;
  windDirection: string | null;
  hourlyMultipliers: number[];
  advisoryNote: string;
}

const HOURS = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'];

export const DEMO_SCENARIOS: Record<DemoScenarioId, ScenarioConfig> = {
  good: {
    id: 'good',
    shortLabel: 'Good (38 AQI)',
    description: 'Post-monsoon clear breeze with strong atmospheric dispersion.',
    pm25: 23,
    pm10: 38,
    temperatureC: 24,
    humidityPercent: 52,
    windSpeedKmh: 16,
    windDirection: 'NW',
    hourlyMultipliers: [0.95, 1.0, 0.85, 0.82, 0.92, 0.96],
    advisoryNote:
      'Demo Scenario: Post-rain clean air day. Good baseline for healthy outdoor routines and sustainable mobility.',
  },
  moderate: {
    id: 'moderate',
    shortLabel: 'Moderate (148 AQI)',
    description: 'Typical autumn urban haze with morning traffic build-up and midday clearing.',
    pm25: 74,
    pm10: 132,
    temperatureC: 22,
    humidityPercent: 58,
    windSpeedKmh: 9,
    windDirection: 'W',
    hourlyMultipliers: [1.18, 1.1, 0.82, 0.78, 1.05, 1.15],
    advisoryNote:
      'Demo Scenario: Moderate urban haze. Midday dispersion offers a noticeably cleaner outdoor window than early morning.',
  },
  poor: {
    id: 'poor',
    shortLabel: 'Poor (248 AQI)',
    description: 'Early winter inversion trapping particulate matter during morning and evening peaks.',
    pm25: 104,
    pm10: 215,
    temperatureC: 17,
    humidityPercent: 66,
    windSpeedKmh: 5,
    windDirection: 'NW',
    hourlyMultipliers: [1.22, 1.12, 0.84, 0.8, 1.14, 1.25],
    advisoryNote:
      'Demo Scenario: Poor winter air quality. Early morning runners and school commuters face elevated exposure.',
  },
  very_poor: {
    id: 'very_poor',
    shortLabel: 'Very Poor (346 AQI)',
    description: 'Dense urban smog with stagnant surface winds and high fine particulate load.',
    pm25: 180,
    pm10: 325,
    temperatureC: 14,
    humidityPercent: 74,
    windSpeedKmh: 3,
    windDirection: 'Calm / NW',
    hourlyMultipliers: [1.15, 1.08, 0.9, 0.88, 1.1, 1.18],
    advisoryNote:
      'Demo Scenario: Very Poor smog episode. Outdoor exertion should be shifted indoors and indoor smoke minimized.',
  },
  severe: {
    id: 'severe',
    shortLabel: 'Severe (448 AQI)',
    description: 'Severe winter smog inversion with stagnant air and hazardous PM2.5 levels.',
    pm25: 368,
    pm10: 492,
    temperatureC: 11,
    humidityPercent: 81,
    windSpeedKmh: 2,
    windDirection: 'Calm',
    hourlyMultipliers: [1.08, 1.05, 0.94, 0.92, 1.06, 1.1],
    advisoryNote:
      'Demo Scenario: Severe Delhi-NCR winter smog episode. Immediate exposure reduction for children and families is priority.',
  },
  unavailable: {
    id: 'unavailable',
    shortLabel: 'Data Unavailable',
    description: 'Simulates monitoring station outage to demonstrate honest degradation.',
    pm25: null,
    pm10: null,
    temperatureC: 19,
    humidityPercent: 62,
    windSpeedKmh: 6,
    windDirection: 'W',
    hourlyMultipliers: [],
    advisoryNote:
      'Demo Edge Case: Monitoring feed offline. BreatheWise refuses to fabricate AQI readings and switches to precautionary guidance.',
  },
};

export function buildDemoEnvironmentalSnapshot(
  scenarioId: DemoScenarioId,
  location: { city: string; locality: string },
  nowIso: string = new Date().toISOString()
): EnvironmentalSnapshot {
  const cfg = DEMO_SCENARIOS[scenarioId];
  const { aqi, dominantPollutant } = computeCpcbAqiFromPollutants(cfg.pm25, cfg.pm10);
  const category = classifyCpcbAqi(aqi);

  const hourlyTrend: HourlyAqiPoint[] =
    cfg.pm25 !== null && cfg.pm10 !== null
      ? HOURS.map((hour, idx) => {
          const factor = cfg.hourlyMultipliers[idx] ?? 1;
          const hPm25 = Math.round((cfg.pm25 as number) * factor);
          const hPm10 = Math.round((cfg.pm10 as number) * factor);
          const computed = computeCpcbAqiFromPollutants(hPm25, hPm10);
          return {
            hour,
            pm25: hPm25,
            pm10: hPm10,
            aqi: computed.aqi ?? 0,
          };
        })
      : [];

  return {
    location: {
      city: location.city,
      locality: location.locality,
    },
    aqi,
    category,
    dominantPollutant,
    pm25: cfg.pm25,
    pm10: cfg.pm10,
    temperatureC: cfg.temperatureC,
    humidityPercent: cfg.humidityPercent,
    windSpeedKmh: cfg.windSpeedKmh,
    windDirection: cfg.windDirection,
    source:
      scenarioId === 'unavailable'
        ? 'Demo Outage Simulation (No Station Data)'
        : 'BreatheWise Demo Dataset (CPCB NAQI Breakpoints)',
    averagingPeriod: '24-hr rolling equivalent (CPCB NAQI)',
    observationTimestamp: scenarioId === 'unavailable' ? null : nowIso,
    retrievalTimestamp: nowIso,
    freshnessMinutes: scenarioId === 'unavailable' ? null : 0,
    dataQuality: scenarioId === 'unavailable' ? 'UNAVAILABLE' : 'DEMO',
    isDemo: true,
    scenarioId,
    hourlyTrend,
    advisoryNote: cfg.advisoryNote,
  };
}

export const INITIAL_COMMUNITY_CHALLENGES: CommunityChallenge[] = [
  {
    id: 'challenge-carfree-wednesday',
    title: 'Car-Free Midweek Commute',
    category: 'Sustainable Mobility',
    localityScope: 'City-wide neighbourhood groups',
    description:
      'Replace one solo car or motorbike commute each week with Metro, bus, carpool, or approved remote work.',
    targetActions: 250,
    demoBaselineParticipants: 68,
    demoBaselineActions: 174,
    userJoined: false,
    userCompletedCount: 0,
    estimatedCo2PerActionKg: 3.4,
    dataLabel: 'Demo Community Aggregate + Your Local Actions',
  },
  {
    id: 'challenge-zero-idle-school',
    title: 'No-Idling School Drop-Off Zone',
    category: 'Clean-Air Challenge',
    localityScope: 'Local parent & RWA circles',
    description:
      'Switch off vehicle engines while waiting outside school gates for more than 30 seconds to reduce kerbside exhaust near children.',
    targetActions: 200,
    demoBaselineParticipants: 54,
    demoBaselineActions: 142,
    userJoined: true,
    userCompletedCount: 1,
    estimatedCo2PerActionKg: 0.45,
    dataLabel: 'Demo Community Aggregate + Your Local Actions',
  },
  {
    id: 'challenge-clean-indoor-evening',
    title: 'Smoke-Free Indoor Evenings',
    category: 'Clean-Air Challenge',
    localityScope: 'Apartment & household clusters',
    description:
      'Skip indoor incense, mosquito coils, and open trash burning on Poor-to-Severe air days; share wet-mopping and kitchen-exhaust habits.',
    targetActions: 300,
    demoBaselineParticipants: 89,
    demoBaselineActions: 218,
    userJoined: false,
    userCompletedCount: 0,
    estimatedCo2PerActionKg: 0.2,
    dataLabel: 'Demo Community Aggregate + Your Local Actions',
  },
  {
    id: 'challenge-rwa-leaf-compost',
    title: 'Stop Open Leaf & Waste Burning',
    category: 'Community Awareness',
    localityScope: 'Ward & park volunteer groups',
    description:
      'Report open biomass burning to municipal sanitation helplines and support neighbourhood dry-leaf composting.',
    targetActions: 150,
    demoBaselineParticipants: 41,
    demoBaselineActions: 97,
    userJoined: false,
    userCompletedCount: 0,
    estimatedCo2PerActionKg: 1.8,
    dataLabel: 'Demo Community Aggregate + Your Local Actions',
  },
];
