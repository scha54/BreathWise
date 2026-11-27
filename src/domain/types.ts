import { z } from 'zod';

export type AqiCategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe'
  | 'Unavailable';

export type DataQualityStatus = 'LIVE' | 'STALE' | 'DEMO' | 'UNAVAILABLE';

export type PriorityLevel = 'critical' | 'high' | 'medium' | 'low';

export type CostLevel = 'free' | 'low' | 'medium' | 'high';

export type BudgetLevel = 'limited' | 'moderate' | 'flexible';

export type TimeOfDayBlock = 'Morning' | 'Afternoon' | 'Evening' | 'Night';

export type CommuteMode =
  | 'petrol_car'
  | 'diesel_car'
  | 'two_wheeler'
  | 'public_transit'
  | 'carpool'
  | 'ev'
  | 'cycling'
  | 'walking'
  | 'remote';

export type CookingFuel = 'lpg' | 'electric_induction' | 'png' | 'biomass_solid';

export type ExerciseHabit = 'outdoor_running' | 'outdoor_walking' | 'indoor_workout' | 'none';

export type DemoScenarioId =
  | 'good'
  | 'moderate'
  | 'poor'
  | 'very_poor'
  | 'severe'
  | 'unavailable';

export type NavSectionId =
  | 'dashboard'
  | 'daily_plan'
  | 'assistant'
  | 'indoor_coach'
  | 'smart_commute'
  | 'impact'
  | 'community'
  | 'visual_watch'
  | 'settings';

export interface HourlyAqiPoint {
  hour: string;
  aqi: number;
  pm25: number;
  pm10: number;
}

export interface EnvironmentalSnapshot {
  location: {
    city: string;
    locality: string;
    latitude?: number;
    longitude?: number;
  };
  aqi: number | null;
  category: AqiCategory;
  dominantPollutant: 'PM2.5' | 'PM10' | 'Unknown';
  pm25: number | null; // 24-hr avg or equivalent µg/m³
  pm10: number | null; // 24-hr avg or equivalent µg/m³
  temperatureC: number | null;
  humidityPercent: number | null;
  windSpeedKmh: number | null;
  windDirection: string | null;
  source: string;
  averagingPeriod: string;
  observationTimestamp: string | null;
  retrievalTimestamp: string;
  freshnessMinutes: number | null;
  dataQuality: DataQualityStatus;
  isDemo: boolean;
  scenarioId?: DemoScenarioId;
  hourlyTrend: HourlyAqiPoint[];
  advisoryNote?: string;
}

export interface HouseholdProfile {
  id: string;
  label: string;
  isDemoProfile: boolean;
  location: {
    city: string;
    locality: string;
  };
  household: {
    memberCount: number;
    hasChildren: boolean;
    hasSchoolChild: boolean;
    hasSeniors: boolean;
    generalSensitivity: boolean;
    regularlyOutdoorsCount: number;
  };
  lifestyle: {
    workSchedule: 'standard_day' | 'flexible' | 'shift_work' | 'remote';
    schoolSchedule: 'morning_shift' | 'day_school' | 'none';
    commuteMode: CommuteMode;
    commuteDistanceKm: number; // one-way km
    exerciseHabit: ExerciseHabit;
    exerciseTime: 'early_morning' | 'late_morning' | 'evening' | 'flexible';
    cookingFuel: CookingFuel;
    hasKitchenExhaust: boolean;
    ventilationPractice: 'morning_open' | 'midday_open' | 'always_closed' | 'all_day_open';
  };
  resources: {
    hasAirPurifier: boolean;
    budgetLevel: BudgetLevel;
    hasCrossVentilation: boolean;
    hasPublicTransitAccess: boolean;
    hasRemoteWorkAccess: boolean;
    hasIndoorExerciseSpace: boolean;
  };
  preferences: {
    costSensitivity: 'high' | 'medium' | 'low';
    environmentalPriority: 'health_first' | 'balanced' | 'climate_first';
    language: 'English' | 'Hindi (Plain)' | 'Regional Simple';
    notificationFrequency: 'essential_only' | 'daily_digest' | 'hourly_alerts';
  };
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface NormalizedContext {
  profile: HouseholdProfile;
  environment: EnvironmentalSnapshot;
  timeOfDay: TimeOfDayBlock;
  riskTier: 'unknown' | 'low' | 'moderate' | 'elevated' | 'high' | 'severe';
  vulnerabilityLevel: 'standard' | 'elevated' | 'high';
  vulnerabilityFactors: string[];
  activeConstraints: string[];
  saferOutdoorWindow: string | null;
  contextSummary: string;
}

export interface DecisionRecommendation {
  id: string;
  title: string;
  priority: PriorityLevel;
  category: 'Outdoor Safety' | 'School & Family' | 'Exercise' | 'Indoor Air' | 'Commute' | 'Data & Preparedness' | 'Sustainability';
  triggeringConditions: string[];
  action: string;
  rationale: string;
  contextFactors: string[];
  recommendedTime: string;
  expectedBenefit: string;
  costLevel: CostLevel;
  assumptions: string[];
  limitations: string[];
  supportingData: string;
}

export interface DailyPlanItem {
  id: string;
  timeBlock: TimeOfDayBlock;
  suggestedTime: string;
  title: string;
  action: string;
  priority: PriorityLevel;
  category: DecisionRecommendation['category'];
  reason: string;
  expectedBenefit: string;
  costOrEffort: string;
  contextFactors: string[];
  limitations: string;
  completed: boolean;
}

export interface IndoorCoachTip {
  id: string;
  topic:
    | 'Ventilation'
    | 'Kitchen Smoke'
    | 'Dust Management'
    | 'Indoor Combustion'
    | 'Air Purifier & Filters'
    | 'Bedroom Air Quality'
    | 'Low-Cost Protection';
  title: string;
  priority: PriorityLevel;
  actionSteps: string[];
  whyItMatters: string;
  tailoredFor: string[];
  costLevel: CostLevel;
  safetyNote: string;
}

export interface CommuteOptionEvaluation {
  id: string;
  mode: CommuteMode | 'combine_errands';
  label: string;
  recommended: boolean;
  suitabilityLabel: 'Best Fit Today' | 'Viable Alternative' | 'Use With Precautions' | 'Not Advised Today';
  personalExposureRisk: 'Low' | 'Moderate' | 'High' | 'Very High';
  estimatedCo2PerRoundTripKg: number;
  co2SavedVsCurrentKg: number;
  relativeCost: 'Free' | 'Low' | 'Moderate' | 'Higher';
  convenienceNote: string;
  healthDimension: string;
  environmentalDimension: string;
  safetyLimitation: string;
}

export type ImpactActionType =
  | 'switch_car_to_metro'
  | 'switch_car_to_carpool'
  | 'work_from_home_day'
  | 'combine_car_errands'
  | 'switch_two_wheeler_to_bus'
  | 'skip_incense_open_burn'
  | 'indoor_exercise_shift'
  | 'school_mask_precaution'
  | 'community_clean_air_pledge';

export interface ImpactCalculationDetail {
  id: string;
  actionType: ImpactActionType;
  label: string;
  indicatorGroup: 'exposure_reduction' | 'emissions_and_fuel' | 'community';
  timestamp: string;
  baseline: string;
  alternativeAction: string;
  quantity: number;
  unit: string;
  emissionFactor: number | null;
  emissionFactorUnit: string;
  fuelSavedLiters: number;
  co2AvoidedKg: number;
  localPmAvoidedGrams: number;
  calculationMethod: string;
  dataSource: string;
  uncertainty: string;
}

export interface CommunityChallenge {
  id: string;
  title: string;
  category: 'Clean-Air Challenge' | 'Sustainable Mobility' | 'Community Awareness';
  localityScope: string;
  description: string;
  targetActions: number;
  demoBaselineParticipants: number;
  demoBaselineActions: number;
  userJoined: boolean;
  userCompletedCount: number;
  estimatedCo2PerActionKg: number;
  dataLabel: 'Demo Community Aggregate + Your Local Actions';
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  structured?: StructuredAssistantResponse;
  error?: string;
  timestamp: string;
}

// --- Zod Schemas for Strict Runtime Validation (Section 11 & 12) ---

export const StructuredRecommendationSchema = z.object({
  title: z.string().min(3).max(160),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
  category: z.string().min(2).max(60),
  action: z.string().min(5).max(500),
  rationale: z.string().min(5).max(500),
  context_factors: z.array(z.string().min(1).max(160)).min(1).max(8),
  recommended_time: z.string().min(2).max(120),
  expected_benefit: z.string().min(5).max(300),
  cost_level: z.enum(['free', 'low', 'medium', 'high']),
  assumptions: z.array(z.string().min(1).max(220)).max(6),
  limitations: z.array(z.string().min(1).max(260)).min(1).max(6),
  supporting_data: z.string().min(3).max(300),
});

export const StructuredAssistantResponseSchema = z.object({
  summary: z.string().min(10).max(800),
  emergencyNotice: z.string().max(350).nullable().optional(),
  recommendations: z.array(StructuredRecommendationSchema).min(1).max(4),
  followUpSuggestions: z.array(z.string().min(4).max(140)).max(4),
});

export type StructuredRecommendation = z.infer<typeof StructuredRecommendationSchema>;
export type StructuredAssistantResponse = z.infer<typeof StructuredAssistantResponseSchema>;

export const HouseholdProfileInputSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  isDemoProfile: z.boolean(),
  location: z.object({
    city: z.string().min(1).max(80),
    locality: z.string().min(1).max(100),
  }),
  household: z.object({
    memberCount: z.number().int().min(1).max(20),
    hasChildren: z.boolean(),
    hasSchoolChild: z.boolean(),
    hasSeniors: z.boolean(),
    generalSensitivity: z.boolean(),
    regularlyOutdoorsCount: z.number().int().min(0).max(20),
  }),
  lifestyle: z.object({
    workSchedule: z.enum(['standard_day', 'flexible', 'shift_work', 'remote']),
    schoolSchedule: z.enum(['morning_shift', 'day_school', 'none']),
    commuteMode: z.enum([
      'petrol_car',
      'diesel_car',
      'two_wheeler',
      'public_transit',
      'carpool',
      'ev',
      'cycling',
      'walking',
      'remote',
    ]),
    commuteDistanceKm: z.number().min(0).max(150),
    exerciseHabit: z.enum(['outdoor_running', 'outdoor_walking', 'indoor_workout', 'none']),
    exerciseTime: z.enum(['early_morning', 'late_morning', 'evening', 'flexible']),
    cookingFuel: z.enum(['lpg', 'electric_induction', 'png', 'biomass_solid']),
    hasKitchenExhaust: z.boolean(),
    ventilationPractice: z.enum(['morning_open', 'midday_open', 'always_closed', 'all_day_open']),
  }),
  resources: z.object({
    hasAirPurifier: z.boolean(),
    budgetLevel: z.enum(['limited', 'moderate', 'flexible']),
    hasCrossVentilation: z.boolean(),
    hasPublicTransitAccess: z.boolean(),
    hasRemoteWorkAccess: z.boolean(),
    hasIndoorExerciseSpace: z.boolean(),
  }),
  preferences: z.object({
    costSensitivity: z.enum(['high', 'medium', 'low']),
    environmentalPriority: z.enum(['health_first', 'balanced', 'climate_first']),
    language: z.enum(['English', 'Hindi (Plain)', 'Regional Simple']),
    notificationFrequency: z.enum(['essential_only', 'daily_digest', 'hourly_alerts']),
  }),
  onboardingCompleted: z.boolean(),
  updatedAt: z.string(),
});
