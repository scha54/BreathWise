import type { ImpactActionType, ImpactCalculationDetail } from './types.ts';

export interface EmissionFactorDefinition {
  actionType: ImpactActionType;
  label: string;
  indicatorGroup: ImpactCalculationDetail['indicatorGroup'];
  baseline: string;
  alternativeAction: string;
  defaultQuantity: number;
  unit: string;
  co2FactorPerUnitKg: number | null; // net CO2e avoided per unit
  fuelSavedPerUnitLiters: number; // fuel avoided per unit
  localPmAvoidedPerUnitGrams: number; // conservative tailpipe PM2.5/PM10 avoided per unit
  emissionFactorUnit: string;
  calculationMethod: string;
  dataSource: string;
  uncertainty: string;
}

/**
 * Documented, conservative emission factors grounded in:
 * - India GHG Program / TERI Urban Transport Emission Factors
 * - IPCC 2006 / 2019 Guidelines for National Greenhouse Gas Inventories
 * - UK DEFRA / DESNZ Conversion Factors (passenger vehicle averages)
 */
export const EMISSION_FACTOR_CATALOG: Record<ImpactActionType, EmissionFactorDefinition> = {
  switch_car_to_metro: {
    actionType: 'switch_car_to_metro',
    label: 'Switched solo petrol car commute to Metro / AC Bus',
    indicatorGroup: 'emissions_and_fuel',
    baseline: 'Solo petrol passenger car (0.192 kg CO2e/km, ~0.080 L petrol/km)',
    alternativeAction: 'Urban Metro / public bus transit (0.041 kg CO2e/passenger-km)',
    defaultQuantity: 28,
    unit: 'km round-trip',
    co2FactorPerUnitKg: 0.151, // 0.192 - 0.041
    fuelSavedPerUnitLiters: 0.08,
    localPmAvoidedPerUnitGrams: 0.012, // conservative exhaust + brake wear differential
    emissionFactorUnit: 'kg CO2e net avoided / km',
    calculationMethod: 'Distance (km) × (Car factor 0.192 − Transit factor 0.041 kg CO2e/km)',
    dataSource: 'India GHG Program (WRI/TERI) & DEFRA Passenger Transport Factors',
    uncertainty: '±20% (varies with car engine size, traffic congestion, and grid mix)',
  },
  switch_car_to_carpool: {
    actionType: 'switch_car_to_carpool',
    label: 'Carpooled (3 riders) instead of solo driving',
    indicatorGroup: 'emissions_and_fuel',
    baseline: 'Solo petrol passenger car (0.192 kg CO2e/km)',
    alternativeAction: '3-occupant shared carpool (0.064 kg CO2e/person-km)',
    defaultQuantity: 28,
    unit: 'km round-trip',
    co2FactorPerUnitKg: 0.128, // 0.192 * (2/3)
    fuelSavedPerUnitLiters: 0.053,
    localPmAvoidedPerUnitGrams: 0.009,
    emissionFactorUnit: 'kg CO2e net avoided / km',
    calculationMethod: 'Distance (km) × 0.192 kg CO2e/km × (2/3 occupancy share avoided)',
    dataSource: 'India GHG Program (WRI/TERI) passenger occupancy model',
    uncertainty: '±20% (depends on detour distance and vehicle fuel economy)',
  },
  work_from_home_day: {
    actionType: 'work_from_home_day',
    label: 'Worked remotely instead of commuting by car',
    indicatorGroup: 'emissions_and_fuel',
    baseline: 'Solo petrol car round-trip commute (0.192 kg CO2e/km)',
    alternativeAction: 'Remote workday (0 tailpipe km; modest home laptop electricity)',
    defaultQuantity: 28,
    unit: 'km commute avoided',
    co2FactorPerUnitKg: 0.175, // conservative net after ~0.5 kg home workstation electricity allowance
    fuelSavedPerUnitLiters: 0.08,
    localPmAvoidedPerUnitGrams: 0.014,
    emissionFactorUnit: 'kg CO2e net avoided / km',
    calculationMethod: 'Avoided round-trip km × 0.175 kg CO2e/km (net of home workstation power)',
    dataSource: 'IEA Teleworking Guidance & India GHG Program transport factors',
    uncertainty: '±25% (depends on home heating/cooling energy use)',
  },
  combine_car_errands: {
    actionType: 'combine_car_errands',
    label: 'Combined errands into one trip (cut extra driving)',
    indicatorGroup: 'emissions_and_fuel',
    baseline: 'Separate short cold-start car trips (0.210 kg CO2e/km)',
    alternativeAction: 'Single chained errand route',
    defaultQuantity: 8,
    unit: 'km avoided',
    co2FactorPerUnitKg: 0.21,
    fuelSavedPerUnitLiters: 0.09,
    localPmAvoidedPerUnitGrams: 0.015,
    emissionFactorUnit: 'kg CO2e avoided / km',
    calculationMethod: 'Avoided cold-start km × 0.210 kg CO2e/km',
    dataSource: 'IPCC Mobile Combustion & DEFRA urban short-trip adjustments',
    uncertainty: '±25% (cold-start fuel penalty varies with ambient temperature)',
  },
  switch_two_wheeler_to_bus: {
    actionType: 'switch_two_wheeler_to_bus',
    label: 'Switched petrol two-wheeler trip to public bus/Metro',
    indicatorGroup: 'emissions_and_fuel',
    baseline: 'Petrol two-wheeler (0.065 kg CO2e/km, ~0.025 L/km)',
    alternativeAction: 'Public Metro / CNG bus (0.041 kg CO2e/passenger-km)',
    defaultQuantity: 20,
    unit: 'km round-trip',
    co2FactorPerUnitKg: 0.024,
    fuelSavedPerUnitLiters: 0.025,
    localPmAvoidedPerUnitGrams: 0.018, // two-wheelers have higher exhaust PM per passenger-km
    emissionFactorUnit: 'kg CO2e net avoided / km',
    calculationMethod: 'Distance (km) × (Two-wheeler 0.065 − Transit 0.041 kg CO2e/km)',
    dataSource: 'ARAI India Automotive Emission Factors & TERI',
    uncertainty: '±30% (two-wheeler maintenance and BS-IV/BS-VI stage strongly affect PM)',
  },
  skip_incense_open_burn: {
    actionType: 'skip_incense_open_burn',
    label: 'Skipped indoor smoke sources (incense / coil) on high-smog evening',
    indicatorGroup: 'exposure_reduction',
    baseline: '1–2 hours of indoor mosquito coil or multiple incense sticks',
    alternativeAction: 'Non-combustion alternative (mesh screen / electric vaporizer)',
    defaultQuantity: 1,
    unit: 'evening protected',
    co2FactorPerUnitKg: null,
    fuelSavedPerUnitLiters: 0,
    localPmAvoidedPerUnitGrams: 0.35, // conservative indoor particulate emission avoided
    emissionFactorUnit: 'g indoor PM avoided / session (exposure metric)',
    calculationMethod: 'Sessions × 0.35 g indoor particulate matter avoided (not a CO2e climate metric)',
    dataSource: 'Published indoor aerosol chamber studies (Liu et al.; WHO IAQ guidelines)',
    uncertainty: '±40% (depends on brand, stick mass, and room ventilation rate)',
  },
  indoor_exercise_shift: {
    actionType: 'indoor_exercise_shift',
    label: 'Moved outdoor run/walk indoors during Poor–Severe AQI',
    indicatorGroup: 'exposure_reduction',
    baseline: '30–45 min aerobic exertion outdoors during elevated PM2.5',
    alternativeAction: 'Indoor low-smoke exercise session',
    defaultQuantity: 1,
    unit: 'session protected',
    co2FactorPerUnitKg: null,
    fuelSavedPerUnitLiters: 0,
    localPmAvoidedPerUnitGrams: 0,
    emissionFactorUnit: 'Personal exposure-reduction action (no CO2e claimed)',
    calculationMethod: 'Counted strictly as a personal health-protection action; 0 kg CO2e claimed',
    dataSource: 'WHO Personal Exposure Reduction Guidance',
    uncertainty: 'Indoor protection ratio varies (typically 20%–70% lower PM2.5 depending on building sealing/filtration)',
  },
  school_mask_precaution: {
    actionType: 'school_mask_precaution',
    label: 'Applied school commute smog precautions (fitted mask & no-idling)',
    indicatorGroup: 'exposure_reduction',
    baseline: 'Unprotected morning school commute during Poor–Severe smog',
    alternativeAction: 'Fitted N95/KF94 transit mask + engine-off gate waiting',
    defaultQuantity: 1,
    unit: 'school commute protected',
    co2FactorPerUnitKg: null,
    fuelSavedPerUnitLiters: 0,
    localPmAvoidedPerUnitGrams: 0,
    emissionFactorUnit: 'Family exposure-reduction action (no CO2e claimed)',
    calculationMethod: 'Counted strictly as a family exposure-reduction action; 0 kg CO2e claimed',
    dataSource: 'CPCB & Public Health Exposure Guidance',
    uncertainty: 'Actual protection depends heavily on proper mask seal around nose and cheeks',
  },
  community_clean_air_pledge: {
    actionType: 'community_clean_air_pledge',
    label: 'Completed neighbourhood clean-air challenge action',
    indicatorGroup: 'community',
    baseline: 'Routine solo habit without community coordination',
    alternativeAction: 'Shared neighbourhood no-idling / leaf-composting / awareness action',
    defaultQuantity: 1,
    unit: 'community action',
    co2FactorPerUnitKg: 0.45,
    fuelSavedPerUnitLiters: 0.19,
    localPmAvoidedPerUnitGrams: 0.01,
    emissionFactorUnit: 'kg CO2e conservative estimate / action',
    calculationMethod: 'Actions × 0.45 kg CO2e (e.g., ~10 min idling avoided or equivalent local habit)',
    dataSource: 'TERI Urban Idling Emission Benchmarks',
    uncertainty: '±35% (conservative lower-bound estimate)',
  },
};

export function calculateActionImpact(
  actionType: ImpactActionType,
  quantity: number,
  timestamp: string = new Date().toISOString()
): ImpactCalculationDetail {
  const def = EMISSION_FACTOR_CATALOG[actionType];
  if (!def) {
    throw new Error(`Unsupported impact action type: ${String(actionType)}`);
  }
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? Math.min(quantity, 500) : def.defaultQuantity;

  const co2AvoidedKg =
    def.co2FactorPerUnitKg !== null
      ? Number((safeQty * def.co2FactorPerUnitKg).toFixed(2))
      : 0;
  const fuelSavedLiters = Number((safeQty * def.fuelSavedPerUnitLiters).toFixed(2));
  const localPmAvoidedGrams = Number((safeQty * def.localPmAvoidedPerUnitGrams).toFixed(3));

  return {
    id: `impact-${actionType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actionType,
    label: def.label,
    indicatorGroup: def.indicatorGroup,
    timestamp,
    baseline: def.baseline,
    alternativeAction: def.alternativeAction,
    quantity: safeQty,
    unit: def.unit,
    emissionFactor: def.co2FactorPerUnitKg,
    emissionFactorUnit: def.emissionFactorUnit,
    fuelSavedLiters,
    co2AvoidedKg,
    localPmAvoidedGrams,
    calculationMethod: def.calculationMethod,
    dataSource: def.dataSource,
    uncertainty: def.uncertainty,
  };
}

export interface AggregatedImpactSummary {
  exposureReductionActions: number;
  estimatedFuelSavedLiters: number;
  estimatedCo2AvoidedKg: number;
  estimatedLocalPmAvoidedGrams: number;
  communityActionsCompleted: number;
  totalLoggedActions: number;
  methodologyDisclaimer: string;
}

export function aggregateImpactLogs(logs: ImpactCalculationDetail[]): AggregatedImpactSummary {
  let exposureReductionActions = 0;
  let estimatedFuelSavedLiters = 0;
  let estimatedCo2AvoidedKg = 0;
  let estimatedLocalPmAvoidedGrams = 0;
  let communityActionsCompleted = 0;

  for (const log of logs) {
    if (log.indicatorGroup === 'exposure_reduction') {
      exposureReductionActions += 1;
    }
    if (log.indicatorGroup === 'community') {
      communityActionsCompleted += 1;
    }
    estimatedFuelSavedLiters += log.fuelSavedLiters;
    estimatedCo2AvoidedKg += log.co2AvoidedKg;
    estimatedLocalPmAvoidedGrams += log.localPmAvoidedGrams;
  }

  return {
    exposureReductionActions,
    estimatedFuelSavedLiters: Number(estimatedFuelSavedLiters.toFixed(2)),
    estimatedCo2AvoidedKg: Number(estimatedCo2AvoidedKg.toFixed(2)),
    estimatedLocalPmAvoidedGrams: Number(estimatedLocalPmAvoidedGrams.toFixed(3)),
    communityActionsCompleted,
    totalLoggedActions: logs.length,
    methodologyDisclaimer:
      'All figures are deterministic estimates based on documented emission factors. Individual actions measurably reduce personal exposure and tailpipe emissions, but no single household action directly changes neighbourhood-wide AQI on its own.',
  };
}
