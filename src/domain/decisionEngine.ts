import type {
  CommuteMode,
  CommuteOptionEvaluation,
  DailyPlanItem,
  DecisionRecommendation,
  IndoorCoachTip,
  NormalizedContext,
  PriorityLevel,
} from './types.ts';

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const CO2_KG_PER_KM: Record<CommuteMode, number> = {
  petrol_car: 0.192,
  diesel_car: 0.171,
  two_wheeler: 0.065,
  carpool: 0.064, // assuming 3 occupants in petrol car
  public_transit: 0.041, // urban metro / CNG bus passenger-km average
  ev: 0.072, // India grid-weighted electric car estimate
  cycling: 0,
  walking: 0,
  remote: 0,
};

function supportingDataString(ctx: NormalizedContext): string {
  const { environment } = ctx;
  if (environment.dataQuality === 'UNAVAILABLE' || environment.aqi === null) {
    return `Data status: ${environment.dataQuality} · Source: ${environment.source}`;
  }
  const parts: string[] = [
    `CPCB AQI ${environment.aqi} (${environment.category})`,
  ];
  if (environment.pm25 !== null) parts.push(`PM2.5 ${environment.pm25} µg/m³`);
  if (environment.pm10 !== null) parts.push(`PM10 ${environment.pm10} µg/m³`);
  if (environment.windSpeedKmh !== null) parts.push(`Wind ${environment.windSpeedKmh} km/h`);
  parts.push(`Status: ${environment.dataQuality}`);
  return parts.join(' · ');
}

/**
 * Deterministic Decision Engine (Section 7)
 * Evaluates all 6 required scenarios plus dynamic household constraints (budget, child, purifier, commute, exercise).
 */
export function evaluateDecisions(ctx: NormalizedContext): DecisionRecommendation[] {
  const recs: DecisionRecommendation[] = [];
  const { profile, environment, riskTier, saferOutdoorWindow } = ctx;
  const support = supportingDataString(ctx);
  const isHeavyPollution = riskTier === 'elevated' || riskTier === 'high' || riskTier === 'severe';
  const isVerySevere = riskTier === 'high' || riskTier === 'severe';

  // --- SCENARIO 5: Missing / Unavailable Environmental Data ---
  if (environment.dataQuality === 'UNAVAILABLE' || environment.aqi === null) {
    recs.push({
      id: 'rec-unavailable-data',
      title: 'Current air quality reading is unavailable — take balanced precautions',
      priority: 'high',
      category: 'Data & Preparedness',
      triggeringConditions: ['Monitoring data status is UNAVAILABLE', 'No verified AQI reading received'],
      action:
        'Check the official CPCB Sameer app or SAFAR India portal before planning prolonged outdoor play or heavy exercise. If visible haze or throat irritation is present, limit strenuous outdoor time.',
      rationale:
        'BreatheWise never guesses or fabricates air quality readings when station feeds are offline. Precautionary habits protect your household without relying on unverified numbers.',
      contextFactors: [
        `Location: ${profile.location.locality}, ${profile.location.city}`,
        ...(profile.household.hasSchoolChild ? ['School-going child in household'] : []),
        ...(profile.household.hasSeniors ? ['Senior citizen in household'] : []),
      ],
      recommendedTime: 'Before leaving home today',
      expectedBenefit: 'Prevents unintended heavy exposure during an unmonitored pollution spike.',
      costLevel: 'free',
      assumptions: ['Official government feeds (CPCB/SAFAR) may still have nearby station readings.'],
      limitations: [
        'Cannot quantify exact PM2.5 or PM10 exposure until a verified station feed reconnects.',
      ],
      supportingData: support,
    });
  }

  // --- Stale data warning ---
  if (environment.dataQuality === 'STALE') {
    recs.push({
      id: 'rec-stale-data',
      title: 'Air quality reading is over 2 hours old — verify before peak commute',
      priority: 'medium',
      category: 'Data & Preparedness',
      triggeringConditions: [
        `Observation freshness is ${environment.freshnessMinutes ?? 'unknown'} minutes (>120 min threshold)`,
      ],
      action:
        'Use this reading as directional context only and refresh or verify via CPCB Sameer before evening outdoor activity, since wind shifts can change PM2.5 rapidly.',
      rationale:
        'Stale observations can understate sudden evening winter inversions or dust storms.',
      contextFactors: [`Location: ${profile.location.locality}, ${profile.location.city}`],
      recommendedTime: 'Before afternoon or evening outings',
      expectedBenefit: 'Keeps daily decisions aligned with actual changing conditions.',
      costLevel: 'free',
      assumptions: ['Local pollution can shift within 1–2 hours around sunset or rush hour.'],
      limitations: ['Delayed feed cannot detect sudden hyper-local smoke events.'],
      supportingData: support,
    });
  }

  // --- SCENARIO 1: Severe / Very Poor pollution + school-going child ---
  if (isHeavyPollution && (profile.household.hasSchoolChild || profile.household.hasChildren)) {
    const isSevere = riskTier === 'severe';
    recs.push({
      id: 'rec-child-protection',
      title: isSevere
        ? 'Pause outdoor play and protect school commute during Severe smog'
        : `Reduce outdoor exposure for your ${profile.household.hasSchoolChild ? 'school-going child' : 'child'} today`,
      priority: isSevere ? 'critical' : 'high',
      category: 'School & Family',
      triggeringConditions: [
        `CPCB category is ${environment.category} (AQI ${environment.aqi})`,
        profile.household.hasSchoolChild ? 'School-going child in household' : 'Child in household',
      ],
      action: isSevere
        ? 'Skip outdoor sports and park visits today; shift play to indoor active games. For the school commute, use a well-fitting N95/KF94 child-sized mask if tolerated, keep vehicle windows closed with cabin air on recirculate, and check whether the school has moved assemblies indoors.'
        : 'Keep strenuous outdoor play short and move active play indoors during morning and evening peaks. For school travel, avoid waiting beside idling vehicles at the gate and consider a well-fitting mask on high-traffic stretches.',
      rationale:
        'Children breathe faster per kilogram of body weight than adults and their lungs are still developing, which makes heavy PM2.5 inhalation disproportionately stressful during winter smog.',
      contextFactors: [
        profile.household.hasSchoolChild
          ? `School schedule: ${profile.lifestyle.schoolSchedule.replace('_', ' ')}`
          : 'Young child at home',
        profile.resources.hasIndoorExerciseSpace
          ? 'Indoor space available for active play'
          : 'Compact indoor space — favor low-footprint stretching or indoor games',
      ],
      recommendedTime: 'Morning school run & afternoon/evening play hours',
      expectedBenefit:
        'Substantially lowers fine particulate intake during the highest-risk hours of the day.',
      costLevel: 'low',
      assumptions: ['Child is comfortable wearing a properly sized respirator mask during brief transit.'],
      limitations: [
        'Masks must fit snugly without gaps to help; do not force masks on very young children or anyone experiencing breathing difficulty.',
      ],
      supportingData: support,
    });
  }

  // --- Senior / Respiratory Sensitivity Protection ---
  if (isHeavyPollution && (profile.household.hasSeniors || profile.household.generalSensitivity)) {
    recs.push({
      id: 'rec-vulnerable-members',
      title: 'Protect older adults and sensitive household members from peak smog',
      priority: isVerySevere ? 'critical' : 'high',
      category: 'Outdoor Safety',
      triggeringConditions: [
        `CPCB category is ${environment.category}`,
        ...(profile.household.hasSeniors ? ['Senior citizen in household'] : []),
        ...(profile.household.generalSensitivity ? ['Respiratory sensitivity noted'] : []),
      ],
      action:
        'Postpone non-essential morning and late-evening errands for sensitive family members. Keep routine prescribed inhalers or medications handy and seek immediate medical care if wheezing, chest tightness, or shortness of breath occurs.',
      rationale:
        'Fine PM2.5 particles penetrate deep into airways and place extra cardiovascular and respiratory load on older adults and sensitive individuals.',
      contextFactors: ctx.vulnerabilityFactors,
      recommendedTime: 'All day, especially 06:00–10:00 and after 18:00',
      expectedBenefit: 'Reduces cumulative respiratory irritation during elevated smog.',
      costLevel: 'free',
      assumptions: ['Household errands can be shifted or handled by less vulnerable members when needed.'],
      limitations: [
        'BreatheWise provides exposure guidance only and is not a substitute for personal medical advice.',
      ],
      supportingData: support,
    });
  }

  // --- SCENARIO 2: Poor+ air quality + outdoor exercise ---
  const exercisesOutdoors =
    profile.lifestyle.exerciseHabit === 'outdoor_running' ||
    profile.lifestyle.exerciseHabit === 'outdoor_walking';

  if (isHeavyPollution && exercisesOutdoors) {
    const windowNote = saferOutdoorWindow
      ? `If you must step out briefly, hourly data suggests slightly lower levels around ${saferOutdoorWindow}, though indoor exercise remains the safer choice.`
      : 'Hourly readings stay elevated all day with no genuinely clean outdoor window today.';
    recs.push({
      id: 'rec-exercise-shift',
      title: `Move your ${profile.lifestyle.exerciseHabit === 'outdoor_running' ? 'morning run' : 'outdoor walk'} indoors today`,
      priority: isVerySevere ? 'critical' : 'high',
      category: 'Exercise',
      triggeringConditions: [
        `Outdoor exercise habit (${profile.lifestyle.exerciseHabit.replace('_', ' ')})`,
        `CPCB category is ${environment.category}`,
      ],
      action: profile.resources.hasIndoorExerciseSpace
        ? `Replace outdoor ${profile.lifestyle.exerciseHabit === 'outdoor_running' ? 'running' : 'walking'} with a 25–35 minute indoor bodyweight, yoga, or mobility session. ${windowNote}`
        : `Swap outdoor cardio for low-space indoor stretching, stair-step mobility, or light resistance bands away from open street-facing windows. ${windowNote}`,
      rationale:
        'Aerobic exercise increases breathing volume several-fold and encourages mouth breathing, bypassing nasal filtration. Slowing your pace outdoors reduces intake slightly, but lower intensity does not eliminate exposure risk when AQI is Poor or worse.',
      contextFactors: [
        `Usual workout time: ${profile.lifestyle.exerciseTime.replace('_', ' ')}`,
        profile.resources.hasIndoorExerciseSpace
          ? 'Indoor exercise space available'
          : 'Limited indoor space — low-footprint workout suggested',
      ],
      recommendedTime: 'During your planned workout slot',
      expectedBenefit: 'Avoids deep-lung particulate deposition while keeping your fitness streak intact.',
      costLevel: 'free',
      assumptions: ['Indoor air is kept free of cooking smoke or incense during the workout.'],
      limitations: [
        'Indoor spaces without filtration still share a portion of outdoor PM2.5, so keep intensity moderate during Severe episodes.',
      ],
      supportingData: support,
    });
  }

  // --- SCENARIO 3: Poor+ air quality + limited budget / no air purifier ---
  if (isHeavyPollution && !profile.resources.hasAirPurifier) {
    const isLimitedBudget = profile.resources.budgetLevel === 'limited';
    recs.push({
      id: 'rec-low-cost-indoor',
      title: isLimitedBudget
        ? 'Practical zero-cost indoor air protection without an air purifier'
        : 'Control indoor pollution sources and time ventilation carefully',
      priority: isVerySevere ? 'high' : 'medium',
      category: 'Indoor Air',
      triggeringConditions: [
        `CPCB category is ${environment.category}`,
        'No mechanical air purifier at home',
        ...(isLimitedBudget ? ['Limited household budget'] : []),
      ],
      action:
        'Eliminate indoor smoke first: skip incense sticks, dhoop, candles, and mosquito coils; always run the kitchen exhaust or open only the kitchen window while cooking with lids on pots. Wet-mop floors instead of dry sweeping, seal obvious door drafts with a rolled damp towel during peak smog, and do brief 10–15 minute cross-ventilation only during midday when traffic and inversion ease.',
      rationale:
        'Indoor combustion and dry dusting often spike bedroom PM2.5 far above outdoor levels. Stopping indoor sources and timing short ventilation windows deliver meaningful protection at zero cost—without pushing expensive hardware.',
      contextFactors: [
        `Household budget: ${profile.resources.budgetLevel}`,
        'No air purifier available',
        `Cooking fuel: ${profile.lifestyle.cookingFuel.toUpperCase()}`,
        profile.lifestyle.hasKitchenExhaust
          ? 'Kitchen exhaust available'
          : 'No kitchen exhaust — isolate kitchen doorway while cooking',
      ],
      recommendedTime: 'Cooking hours & midday (13:00–15:00) for brief ventilation',
      expectedBenefit:
        'Prevents indoor smoke traps and reduces settled dust re-suspension at zero added cost.',
      costLevel: 'free',
      assumptions: ['Outdoor midday dispersion is briefly better than dawn/night inversion.'],
      limitations: [
        'Without HEPA filtration, indoor PM2.5 will still track a fraction of outdoor smog during prolonged Severe episodes. Avoid hermetically sealing rooms while gas/LPG stoves are burning.',
      ],
      supportingData: support,
    });
  } else if (isHeavyPollution && profile.resources.hasAirPurifier) {
    recs.push({
      id: 'rec-purifier-optimization',
      title: 'Run your air purifier continuously in the main occupied room & bedroom',
      priority: isVerySevere ? 'high' : 'medium',
      category: 'Indoor Air',
      triggeringConditions: [
        `CPCB category is ${environment.category}`,
        'Air purifier available at home',
      ],
      action:
        'Keep doors and windows closed in the room where the purifier runs, place the unit at least 30 cm away from walls, run it on high for 30 minutes before bedtime, and check that the pre-filter is vacuumed clean so airflow stays effective.',
      rationale:
        'A HEPA purifier works best in a single closed room sized to its Clean Air Delivery Rate (CADR) rather than trying to filter an entire open apartment.',
      contextFactors: [
        'Air purifier available at home',
        ...(profile.household.hasSchoolChild ? ['Prioritize child bedroom overnight'] : []),
      ],
      recommendedTime: 'Evening & overnight sleeping hours',
      expectedBenefit: 'Creates a lower-PM2.5 clean-air recovery zone for 7–9 hours of sleep.',
      costLevel: 'low',
      assumptions: ['Purifier uses a true HEPA filter (not an ozone-generating ionizer) and filter is within service life.'],
      limitations: [
        'Still ventilate briefly (5–10 min) during the cleanest midday hour to prevent indoor CO2 and cooking fumes from accumulating.',
      ],
      supportingData: support,
    });
  }

  // --- SCENARIO 4: Pollution + daily commuting ---
  if (profile.lifestyle.commuteMode !== 'remote' && profile.lifestyle.commuteDistanceKm > 0) {
    const isPersonalMotorized =
      profile.lifestyle.commuteMode === 'petrol_car' ||
      profile.lifestyle.commuteMode === 'diesel_car' ||
      profile.lifestyle.commuteMode === 'two_wheeler';

    if (isHeavyPollution) {
      let commuteAction = '';
      if (profile.resources.hasRemoteWorkAccess && isVerySevere) {
        commuteAction =
          'Use your remote-work option today if your schedule permits to skip peak-smog road exposure and tailpipe emissions altogether. If travel is mandatory, take enclosed Metro/AC public transit or carpool with cabin air set to recirculate.';
      } else if (profile.resources.hasPublicTransitAccess && isPersonalMotorized) {
        commuteAction =
          'Switch from solo driving/riding to enclosed Metro or AC bus today, or coordinate a carpool. Avoid walking or cycling along busy arterial roads during elevated smog; keep a well-fitting N95 mask for station walks.';
      } else if (profile.lifestyle.commuteMode === 'two_wheeler' || profile.lifestyle.commuteMode === 'cycling' || profile.lifestyle.commuteMode === 'walking') {
        commuteAction =
          'Avoid open-air two-wheeler rides, cycling, or long walks along heavy traffic corridors today. Use enclosed public transport or a shared carpool with windows closed and cabin recirculation on.';
      } else {
        commuteAction =
          'Keep vehicle windows closed and switch cabin HVAC to recirculation mode on congested stretches; combine return errands into one trip to limit road exposure and fuel burn.';
      }

      recs.push({
        id: 'rec-smart-commute-polluted',
        title: profile.resources.hasRemoteWorkAccess && isVerySevere
          ? 'Work from home today or switch to enclosed shared transit'
          : 'Adjust your daily commute to cut traffic-corridor exposure and emissions',
        priority: isVerySevere ? 'high' : 'medium',
        category: 'Commute',
        triggeringConditions: [
          `Daily commute: ${profile.lifestyle.commuteDistanceKm} km one-way (${profile.lifestyle.commuteMode.replace('_', ' ')})`,
          `CPCB category is ${environment.category}`,
        ],
        action: commuteAction,
        rationale:
          'Roadside particulate concentrations are frequently higher than neighbourhood averages due to tailpipe exhaust and brake/road dust. Choosing remote work or enclosed shared transit protects your lungs while reducing per-person emissions.',
        contextFactors: [
          `Current mode: ${profile.lifestyle.commuteMode.replace('_', ' ')}`,
          `One-way distance: ${profile.lifestyle.commuteDistanceKm} km`,
          profile.resources.hasPublicTransitAccess ? 'Public transit accessible' : 'Limited transit access',
          profile.resources.hasRemoteWorkAccess ? 'Remote work available' : 'On-site attendance required',
        ],
        recommendedTime: 'Morning (08:00–10:30) and evening (17:30–20:30) rush hours',
        expectedBenefit:
          'Lowers peak kerbside PM2.5 exposure and cuts daily commute CO2e emissions.',
        costLevel: 'low',
        assumptions: ['Enclosed public transit or carpooling is reachable within safe walking distance.'],
        limitations: [
          'Recirculating car cabin air for over 30–40 minutes with multiple passengers can raise cabin CO2; briefly refresh air on lower-traffic segments.',
        ],
        supportingData: support,
      });
    } else if (riskTier === 'moderate') {
      recs.push({
        id: 'rec-commute-moderate',
        title: 'Choose public transit or carpooling to cut emissions on a Moderate day',
        priority: 'medium',
        category: 'Commute',
        triggeringConditions: [
          `CPCB category is Moderate (AQI ${environment.aqi})`,
          `Daily commute: ${profile.lifestyle.commuteDistanceKm} km`,
        ],
        action: profile.resources.hasPublicTransitAccess
          ? 'Take public transit or carpool at least 2–3 days this week. If cycling or walking, prefer tree-lined side streets over main highways during rush hour.'
          : 'Combine errands into one trip and explore carpooling with colleagues along the same route.',
        rationale:
          'Moderate air allows flexible commuting while shifting away from solo petrol/diesel rides measurably reduces fuel use and CO2e.',
        contextFactors: [
          `Commute mode: ${profile.lifestyle.commuteMode.replace('_', ' ')}`,
          profile.resources.hasPublicTransitAccess ? 'Public transit accessible' : 'Car-dependent corridor',
        ],
        recommendedTime: 'Daily commute hours',
        expectedBenefit: 'Cuts personal transport emissions and saves monthly fuel costs.',
        costLevel: 'free',
        assumptions: ['Transit schedule aligns with work/school timing.'],
        limitations: ['Busy intersections can still have localized exhaust spikes even on Moderate days.'],
        supportingData: support,
      });
    }
  }

  // --- Moderate outdoor exercise nuance ---
  if (riskTier === 'moderate' && exercisesOutdoors) {
    recs.push({
      id: 'rec-moderate-exercise',
      title: 'Time your outdoor workout for cleaner midday or quieter green routes',
      priority: 'medium',
      category: 'Exercise',
      triggeringConditions: [
        `CPCB category is Moderate (AQI ${environment.aqi})`,
        `Outdoor exercise habit (${profile.lifestyle.exerciseHabit.replace('_', ' ')})`,
      ],
      action: saferOutdoorWindow
        ? `Healthy adults can continue outdoor exercise, ideally shifting closer to ${saferOutdoorWindow} or picking a park away from main roads instead of early-morning kerbside traffic.`
        : 'Continue outdoor exercise in a park or quieter residential street away from idling traffic, and scale back duration if anyone feels throat dryness.',
      rationale:
        'During Moderate air quality, pollution tends to pool near roadways during early morning traffic; choosing cleaner routes and windows keeps exercise safe and enjoyable.',
      contextFactors: [
        `Exercise habit: ${profile.lifestyle.exerciseHabit.replace('_', ' ')}`,
        `Typical time: ${profile.lifestyle.exerciseTime.replace('_', ' ')}`,
      ],
      recommendedTime: saferOutdoorWindow ?? 'Away from rush-hour traffic',
      expectedBenefit: 'Preserves cardiovascular fitness while avoiding localized traffic exhaust.',
      costLevel: 'free',
      assumptions: ['No acute respiratory symptoms are present.'],
      limitations: ['Sensitive individuals or children may still prefer shorter strenuous intervals.'],
      supportingData: support,
    });
  }

  // --- SCENARIO 6: Good / Satisfactory air quality ---
  if (riskTier === 'low') {
    recs.push({
      id: 'rec-good-air-routine',
      title: 'Great day for outdoor routines, cross-ventilation, and active travel',
      priority: 'low',
      category: 'Outdoor Safety',
      triggeringConditions: [
        `CPCB category is ${environment.category} (AQI ${environment.aqi})`,
      ],
      action:
        'Open opposite windows for 20–30 minutes to flush out stale indoor air and cooking fumes. Enjoy regular outdoor exercise and children’s park time, while continuing to avoid lingering directly behind diesel buses or heavy traffic.',
      rationale:
        'Favorable dispersion makes today ideal for airing out your home and supporting active outdoor habits. Low risk is not zero risk next to tailpipes, so picking parks and side streets remains smart.',
      contextFactors: [
        profile.household.hasSchoolChild ? 'Great window for children’s outdoor play' : 'Ideal for outdoor routines',
        profile.resources.hasCrossVentilation ? 'Cross-ventilation available' : 'Open available windows for fresh airflow',
      ],
      recommendedTime: 'Morning and afternoon',
      expectedBenefit: 'Refreshes indoor air quality naturally and supports physical well-being.',
      costLevel: 'free',
      assumptions: ['No localized construction dust or waste burning right outside your windows.'],
      limitations: ['Low neighbourhood AQI does not eliminate exposure directly next to idling vehicles.'],
      supportingData: support,
    });

    recs.push({
      id: 'rec-good-sustainable-habit',
      title: 'Keep clean air going with sustainable commuting and no-idling habits',
      priority: 'low',
      category: 'Sustainability',
      triggeringConditions: [`CPCB category is ${environment.category}`],
      action: profile.resources.hasPublicTransitAccess
        ? 'Use public transit, carpool, walk, or cycle for shorter trips today, and switch off your engine at traffic lights longer than 30 seconds.'
        : 'Batch errands into a single route, check tyre pressure for fuel efficiency, and avoid idling outside schools or markets.',
      rationale:
        'Clean-air days are the easiest time to build low-emission travel habits that save fuel and reduce urban exhaust over the long run.',
      contextFactors: [
        `Commute mode: ${profile.lifestyle.commuteMode.replace('_', ' ')}`,
        `Budget: ${profile.resources.budgetLevel}`,
      ],
      recommendedTime: 'During daily errands and commute',
      expectedBenefit: 'Lowers household fuel spending and avoids preventable CO2e emissions.',
      costLevel: 'free',
      assumptions: ['Safe pedestrian/transit paths are available.'],
      limitations: ['Individual trips reduce personal emissions rather than single-handedly shifting city-wide AQI.'],
      supportingData: support,
    });
  }

  return recs.sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);
}

/**
 * Feature 2: My Daily Breathe Plan (Morning, Afternoon, Evening, Night)
 */
export function generateDailyBreathePlan(
  ctx: NormalizedContext,
  completedIds: Record<string, boolean> = {}
): DailyPlanItem[] {
  const { profile, environment, riskTier, saferOutdoorWindow } = ctx;
  const isHeavy = riskTier === 'elevated' || riskTier === 'high' || riskTier === 'severe';
  const isSevere = riskTier === 'severe' || riskTier === 'high';
  const isUnavailable = environment.dataQuality === 'UNAVAILABLE';
  const items: DailyPlanItem[] = [];

  // 1. Morning
  if (isUnavailable) {
    items.push({
      id: 'plan-morning-verify',
      timeBlock: 'Morning',
      suggestedTime: '06:30 – 07:30',
      title: 'Verify local air reading before outdoor routine',
      action: 'Check CPCB Sameer or SAFAR India for the latest station update before outdoor workouts or school drop-off.',
      priority: 'high',
      category: 'Data & Preparedness',
      reason: 'Live station data is currently unavailable; confirming conditions avoids guessing.',
      expectedBenefit: 'Informed start to the day without relying on fabricated estimates.',
      costOrEffort: 'Free · 2 min',
      contextFactors: [`Location: ${profile.location.locality}`],
      limitations: 'Requires checking an external authoritative monitoring source.',
      completed: Boolean(completedIds['plan-morning-verify']),
    });
  } else if (isHeavy) {
    items.push({
      id: 'plan-morning-exercise',
      timeBlock: 'Morning',
      suggestedTime: '06:30 – 07:15',
      title:
        profile.lifestyle.exerciseHabit === 'outdoor_running' ||
        profile.lifestyle.exerciseHabit === 'outdoor_walking'
          ? 'Switch morning outdoor workout to indoor session'
          : 'Keep windows closed during dawn smog peak',
      action:
        profile.lifestyle.exerciseHabit === 'outdoor_running' ||
        profile.lifestyle.exerciseHabit === 'outdoor_walking'
          ? 'Do a 25-minute indoor yoga, mobility, or bodyweight circuit instead of heading out during morning inversion.'
          : 'Delay opening windows until midday; early morning traps overnight particulate matter close to the ground.',
      priority: isSevere ? 'critical' : 'high',
      category: 'Exercise',
      reason: `Morning AQI is ${environment.category} (${environment.aqi}); high breathing rates outdoors raise PM2.5 uptake.`,
      expectedBenefit: 'Cuts peak morning particulate inhalation while maintaining daily movement.',
      costOrEffort: 'Free · 25 min',
      contextFactors: [
        `Exercise habit: ${profile.lifestyle.exerciseHabit.replace('_', ' ')}`,
        `CPCB ${environment.category}`,
      ],
      limitations: 'Keep indoor intensity moderate if indoor rooms lack HEPA filtration.',
      completed: Boolean(completedIds['plan-morning-exercise']),
    });
  } else {
    items.push({
      id: 'plan-morning-fresh',
      timeBlock: 'Morning',
      suggestedTime: '06:30 – 07:30',
      title: riskTier === 'low' ? 'Enjoy outdoor routine & air out rooms' : 'Prefer park routes for morning activity',
      action:
        riskTier === 'low'
          ? 'Keep your regular outdoor walk or run and open windows for 20 minutes of fresh cross-ventilation.'
          : 'Take your morning walk or run in a green park away from main arterial traffic.',
      priority: 'low',
      category: 'Outdoor Safety',
      reason: `Air quality is ${environment.category} (${environment.aqi}), suitable for normal routines with traffic awareness.`,
      expectedBenefit: 'Supports physical fitness and refreshes indoor air naturally.',
      costOrEffort: 'Free · 30 min',
      contextFactors: [`CPCB ${environment.category}`],
      limitations: 'Low risk still does not mean zero risk right next to heavy diesel traffic.',
      completed: Boolean(completedIds['plan-morning-fresh']),
    });
  }

  if (profile.household.hasSchoolChild) {
    items.push({
      id: 'plan-morning-school',
      timeBlock: 'Morning',
      suggestedTime: '07:30 – 08:30',
      title: isHeavy ? 'School commute exposure checklist' : 'No-idling school drop-off',
      action: isHeavy
        ? 'Pack a well-fitting N95/KF94 child mask for transit, avoid idling near school gates, and confirm outdoor PT is moved indoors.'
        : 'Switch off vehicle engines while waiting at the school gate and encourage shaded, low-traffic walking paths.',
      priority: isSevere ? 'critical' : isHeavy ? 'high' : 'low',
      category: 'School & Family',
      reason: isHeavy
        ? 'Children inhale more air per kg of body weight and face elevated kerbside smog during morning drop-off.'
        : 'Reducing gate-side exhaust keeps school drop-off zones cleaner for all children.',
      expectedBenefit: 'Protects respiratory comfort during daily school transit.',
      costOrEffort: isHeavy ? 'Low cost · 5 min' : 'Free · 2 min',
      contextFactors: ['School-going child in household'],
      limitations: 'Check mask comfort and fit; never use poorly sealed masks.',
      completed: Boolean(completedIds['plan-morning-school']),
    });
  }

  // 2. Afternoon
  items.push({
    id: 'plan-afternoon-ventilation',
    timeBlock: 'Afternoon',
    suggestedTime: '13:00 – 15:00',
    title: isHeavy
      ? 'Brief midday air-refresh & wet-dust check'
      : 'Full cross-ventilation & outdoor break',
    action: isHeavy
      ? `Ventilate briefly for 10 minutes during the warmest midday hour${
          saferOutdoorWindow ? ` (near ${saferOutdoorWindow})` : ''
        } to clear indoor CO2 and kitchen fumes, then close street-facing windows. Use a damp mop rather than dry sweeping.`
      : 'Keep cross-ventilation open while cooking or cleaning, and enjoy a short midday outdoor walk.',
    priority: isHeavy ? 'medium' : 'low',
    category: 'Indoor Air',
    reason: isHeavy
      ? 'Afternoon solar warming typically lifts the boundary layer slightly compared to dawn/night, making it the least smoky window to refresh indoor air.'
      : 'Good atmospheric dispersion helps flush indoor CO2 and moisture efficiently.',
    expectedBenefit: 'Prevents indoor CO2 buildup without letting peak rush-hour smog inside.',
    costOrEffort: 'Free · 10 min',
    contextFactors: [
      profile.resources.hasCrossVentilation ? 'Cross-ventilation available' : 'Single-side ventilation',
      profile.resources.hasAirPurifier ? 'Air purifier available' : 'No air purifier',
    ],
    limitations: 'Skip even brief window opening if visible smoke or construction dust is right outside.',
    completed: Boolean(completedIds['plan-afternoon-ventilation']),
  });

  // 3. Evening
  items.push({
    id: 'plan-evening-commute-cook',
    timeBlock: 'Evening',
    suggestedTime: '17:30 – 20:00',
    title: isHeavy
      ? 'Low-exposure return commute & smoke-free cooking'
      : 'Sustainable return trip & kitchen exhaust habit',
    action: isHeavy
      ? `${
          profile.resources.hasPublicTransitAccess
            ? 'Take enclosed transit or carpool home with cabin air recirculating. '
            : 'Keep car windows closed on congested stretches and batch errands. '
        }While cooking dinner, turn on the kitchen exhaust fan (or open only the kitchen window with the kitchen door shut) and cover frying pans.`
      : 'Combine evening errands into one trip or walk/take transit for short local tasks. Run kitchen exhaust during high-heat tadka/frying.',
    priority: isHeavy ? 'high' : 'medium',
    category: 'Commute',
    reason:
      'Evening rush hour plus cooling temperatures trap exhaust quickly, while high-heat cooking is the single largest indoor PM2.5 source inside homes.',
    expectedBenefit: 'Cuts both roadside and indoor kitchen particulate spikes simultaneously.',
    costOrEffort: 'Free · Daily habit',
    contextFactors: [
      `Cooking fuel: ${profile.lifestyle.cookingFuel.toUpperCase()}`,
      profile.lifestyle.hasKitchenExhaust ? 'Kitchen exhaust available' : 'No kitchen exhaust fan',
    ],
    limitations: 'Ensure fresh makeup air reaches gas burners so combustion stays clean.',
    completed: Boolean(completedIds['plan-evening-commute-cook']),
  });

  // 4. Night
  items.push({
    id: 'plan-night-bedroom',
    timeBlock: 'Night',
    suggestedTime: '21:30 – 22:30',
    title: profile.resources.hasAirPurifier
      ? 'Prep bedroom clean-air sleep zone (HEPA)'
      : 'Prepare low-dust, smoke-free sleeping space',
    action: profile.resources.hasAirPurifier
      ? 'Close bedroom doors/windows, run the HEPA purifier on high for 30 minutes before sleep, then switch to quiet sleep mode overnight.'
      : 'Avoid burning mosquito coils or incense before bed, close street-facing window gaps with a rolled cotton cloth if smog is heavy, and keep bedding dust-free.',
    priority: isSevere ? 'high' : 'medium',
    category: 'Indoor Air',
    reason:
      'We spend 7–9 continuous hours breathing bedroom air; minimizing overnight PM2.5 gives lungs recovery time.',
    expectedBenefit: 'Improves overnight respiratory comfort without unnecessary cost.',
    costOrEffort: profile.resources.hasAirPurifier ? 'Low electricity · 5 min' : 'Free · 5 min',
    contextFactors: [
      profile.resources.hasAirPurifier ? 'Air purifier available' : 'No air purifier · budget-conscious plan',
    ],
    limitations:
      'Never seal a bedroom completely if any unvented heater or combustion appliance is running.',
    completed: Boolean(completedIds['plan-night-bedroom']),
  });

  return items;
}

/**
 * Feature 3: Indoor Air Quality Coach
 */
export function generateIndoorCoachGuidance(ctx: NormalizedContext): IndoorCoachTip[] {
  const { profile, environment, riskTier } = ctx;
  const isHeavy = riskTier === 'elevated' || riskTier === 'high' || riskTier === 'severe';
  const tips: IndoorCoachTip[] = [];

  tips.push({
    id: 'indoor-ventilation',
    topic: 'Ventilation',
    title: isHeavy
      ? 'Timed midday ventilation instead of dawn or night airing'
      : 'Daily cross-ventilation to clear stale indoor air',
    priority: isHeavy ? 'high' : 'low',
    actionSteps: isHeavy
      ? [
          'Keep street-facing windows shut between 06:00–10:00 and after 18:00 when winter inversions trap smog.',
          'Open opposite windows for a brief 10–15 minutes between 13:00 and 15:00 to flush indoor CO2 and humidity.',
          'Use a simple door sweep or rolled cloth along large outer door gaps during Severe smog.',
        ]
      : [
          'Open windows on opposite sides of the home for 20–30 minutes in the morning and afternoon.',
          'Prefer windows facing courtyards or parks rather than busy road junctions.',
        ],
    whyItMatters:
      'Complete airtight sealing without filtration traps CO2, moisture, and cooking pollutants; smart timing balances fresh air against outdoor smog.',
    tailoredFor: [
      `Current ventilation habit: ${profile.lifestyle.ventilationPractice.replace(/_/g, ' ')}`,
      profile.resources.hasCrossVentilation ? 'Cross-ventilation available' : 'Single-side airflow',
    ],
    costLevel: 'free',
    safetyNote:
      'Never seal rooms tightly while using gas stoves, kerosene heaters, or any indoor flame — adequate oxygen and exhaust are essential to prevent carbon monoxide buildup.',
  });

  tips.push({
    id: 'indoor-kitchen',
    topic: 'Kitchen Smoke',
    title: profile.lifestyle.hasKitchenExhaust
      ? 'Run kitchen exhaust early & keep lids on during high-heat cooking'
      : 'Contain cooking smoke without a chimney or exhaust fan',
    priority: profile.lifestyle.cookingFuel === 'biomass_solid' || !profile.lifestyle.hasKitchenExhaust ? 'high' : 'medium',
    actionSteps: [
      profile.lifestyle.hasKitchenExhaust
        ? 'Switch on your exhaust fan or chimney 2 minutes before heating oil and leave it running 10 minutes after finishing.'
        : 'Close the door between the kitchen and living/sleeping rooms while cooking, and open only the kitchen window with a table fan pointed outward.',
      'Use lids on pots, prefer pressure cooking/steaming over deep frying on Poor-to-Severe AQI days, and keep burners clean so flames burn blue.',
      ...(profile.lifestyle.cookingFuel === 'biomass_solid'
        ? ['Where feasible, transition to LPG, PNG, or electric induction—solid fuel smoke creates extreme indoor PM2.5.']
        : []),
    ],
    whyItMatters:
      'Tempering (tadka), frying, and gas combustion release ultrafine particles and NO2 that linger indoors for hours if not vented at the source.',
    tailoredFor: [
      `Fuel: ${profile.lifestyle.cookingFuel.replace('_', ' ').toUpperCase()}`,
      profile.lifestyle.hasKitchenExhaust ? 'Exhaust fan present' : 'No exhaust fan',
    ],
    costLevel: 'free',
    safetyNote: 'Crack a nearby window slightly when running a strong chimney so fresh makeup air enters safely.',
  });

  tips.push({
    id: 'indoor-combustion',
    topic: 'Indoor Combustion',
    title: 'Pause indoor incense, mosquito coils, and candles on hazy days',
    priority: isHeavy ? 'high' : 'medium',
    actionSteps: [
      'Skip agarbatti, dhoop, scented candles, and burning mosquito coils inside closed rooms.',
      'Use window mesh screens, mosquito nets, or electric liquid vaporizers in ventilated areas instead of smoky coils.',
      'Keep tobacco smoking strictly outdoors and away from doorways and windows.',
    ],
    whyItMatters:
      'A single burning mosquito coil or multiple incense sticks in a closed room can release fine particulate matter comparable to heavy urban traffic.',
    tailoredFor: [
      ...(profile.household.hasChildren ? ['Protects developing children’s lungs'] : ['Protects household air']),
      `AQI status: ${environment.category}`,
    ],
    costLevel: 'free',
    safetyNote: 'Eliminating indoor smoke is one of the highest-impact, zero-cost steps any family can take.',
  });

  tips.push({
    id: 'indoor-dust',
    topic: 'Dust Management',
    title: 'Wet-mopping and shoe-free entryways prevent re-suspended dust',
    priority: 'medium',
    actionSteps: [
      'Leave outdoor footwear at the entrance mat so road dust and heavy metals stay out of living areas.',
      'Wipe surfaces with a damp microfiber cloth and wet-mop floors instead of dry broom sweeping, which kicks PM10 back into breathing height.',
      'Wash pillowcases and curtains regularly to reduce trapped particulate dust.',
    ],
    whyItMatters:
      'Settled outdoor dust gets re-aerosolized every time someone sweeps dry floors or walks across dusty rugs.',
    tailoredFor: [`${profile.household.memberCount}-member household`],
    costLevel: 'free',
    safetyNote: 'Avoid harsh scented aerosol sprays or bleach mixes indoors, as VOCs irritate airways.',
  });

  if (profile.resources.hasAirPurifier) {
    tips.push({
      id: 'indoor-purifier',
      topic: 'Air Purifier & Filters',
      title: 'Maximize your HEPA purifier efficiency and filter lifespan',
      priority: isHeavy ? 'high' : 'low',
      actionSteps: [
        'Match the purifier to one closed room (ideally the bedroom or children’s room) rather than an open hallway.',
        'Vacuum the washable mesh pre-filter every 2 weeks during winter smog so the main HEPA filter lasts longer.',
        'Keep ozone/ionizer modes turned OFF; rely purely on mechanical HEPA + activated carbon filtration.',
      ],
      whyItMatters:
        'A clogged pre-filter drops Clean Air Delivery Rate (CADR) dramatically, while ionizers can generate unwanted indoor ozone.',
      tailoredFor: ['Air purifier available at home'],
      costLevel: 'low',
      safetyNote: 'Replace the HEPA cartridge according to hours used and visible darkening, not just a calendar date.',
    });
  } else {
    tips.push({
      id: 'indoor-low-cost',
      topic: 'Low-Cost Protection',
      title: 'Affordable indoor air protection without buying a commercial purifier',
      priority: isHeavy ? 'high' : 'medium',
      actionSteps: [
        'Focus first on zero-cost source elimination (kitchen exhaust, wet mopping, zero indoor smoke) — this prevents spikes before they happen.',
        'Designate one interior room with fewer outer leaks as your family evening/sleep room during Severe smog episodes.',
        'Note on houseplants: while indoor plants add greenery and calm, peer-reviewed chamber studies show they do NOT meaningfully remove PM2.5 or replace air filtration at residential room scales.',
      ],
      whyItMatters:
        'Honest, practical guidance saves families from spending scarce money on myths or unaffordable gadgets while still lowering daily exposure.',
      tailoredFor: [
        `Budget: ${profile.resources.budgetLevel}`,
        'No air purifier at home',
      ],
      costLevel: 'free',
      safetyNote:
        'Do not rely on indoor plants as a substitute for source control, ventilation timing, or HEPA filtration during severe smog.',
    });
  }

  tips.push({
    id: 'indoor-bedroom',
    topic: 'Bedroom Air Quality',
    title: 'Build a cleaner overnight recovery space for 7–9 hours of sleep',
    priority: isHeavy ? 'high' : 'medium',
    actionSteps: [
      'Close bedroom windows before sunset when evening smog builds up.',
      'Avoid storing dusty cardboard boxes, open shoe racks, or chemical cleaners inside sleeping quarters.',
      profile.resources.hasAirPurifier
        ? 'Run your HEPA purifier on high 30 minutes before bed, then low/sleep speed overnight.'
        : 'Shower or wash face/hands and change out of outdoor commute clothes before sitting on the bed to leave trapped outdoor particles out of bedding.',
    ],
    whyItMatters:
      'Lower overnight exposure gives airways uninterrupted recovery time, especially for school-going children and older adults.',
    tailoredFor: [
      ...(profile.household.hasSchoolChild ? ['School-going child bedroom priority'] : ['Household sleep recovery']),
    ],
    costLevel: 'free',
    safetyNote: 'Keep bedroom airflow comfortable; if a room feels stuffy, briefly open an interior door toward a cleaner hallway.',
  });

  return tips;
}

/**
 * Feature 4: Smart Commute Assistant
 */
export function evaluateCommuteOptions(ctx: NormalizedContext): CommuteOptionEvaluation[] {
  const { profile, environment, riskTier } = ctx;
  const roundTripKm = Math.max(2, profile.lifestyle.commuteDistanceKm * 2);
  const currentCo2 = Number((roundTripKm * CO2_KG_PER_KM[profile.lifestyle.commuteMode]).toFixed(2));
  const isHeavy = riskTier === 'elevated' || riskTier === 'high' || riskTier === 'severe';
  const isSevere = riskTier === 'high' || riskTier === 'severe';

  const makeSaved = (optCo2: number) => Number(Math.max(0, currentCo2 - optCo2).toFixed(2));

  const options: CommuteOptionEvaluation[] = [
    {
      id: 'commute-remote',
      mode: 'remote',
      label: 'Remote Work / Work From Home',
      recommended: profile.resources.hasRemoteWorkAccess && isHeavy,
      suitabilityLabel: !profile.resources.hasRemoteWorkAccess
        ? 'Not Advised Today'
        : isHeavy
          ? 'Best Fit Today'
          : 'Viable Alternative',
      personalExposureRisk: 'Low',
      estimatedCo2PerRoundTripKg: 0,
      co2SavedVsCurrentKg: makeSaved(0),
      relativeCost: 'Free',
      convenienceNote: profile.resources.hasRemoteWorkAccess
        ? 'Available per your household profile — saves full commute time.'
        : 'Marked unavailable in your profile; check if occasional hybrid flexibility is possible.',
      healthDimension: 'Eliminates peak rush-hour roadside PM2.5 and diesel exhaust exposure.',
      environmentalDimension: `Avoids ~${currentCo2} kg CO2e per round trip compared with your current commute.`,
      safetyLimitation: 'Requires maintaining clean indoor air at home during work hours.',
    },
    {
      id: 'commute-transit',
      mode: 'public_transit',
      label: 'Enclosed Public Transit (Metro / AC Bus)',
      recommended: profile.resources.hasPublicTransitAccess && (!profile.resources.hasRemoteWorkAccess || !isSevere),
      suitabilityLabel: !profile.resources.hasPublicTransitAccess
        ? 'Use With Precautions'
        : isHeavy
          ? 'Best Fit Today'
          : 'Best Fit Today',
      personalExposureRisk: isHeavy ? 'Moderate' : 'Low',
      estimatedCo2PerRoundTripKg: Number((roundTripKm * CO2_KG_PER_KM.public_transit).toFixed(2)),
      co2SavedVsCurrentKg: makeSaved(roundTripKm * CO2_KG_PER_KM.public_transit),
      relativeCost: 'Low',
      convenienceNote: profile.resources.hasPublicTransitAccess
        ? 'Accessible near your locality; avoids parking stress and traffic fatigue.'
        : 'Transit access is limited in your profile — consider park-and-ride to the nearest Metro station.',
      healthDimension: isHeavy
        ? 'Enclosed air-conditioned coaches buffer kerbside exhaust; wear a fitted N95 mask during first/last-mile walks.'
        : 'Adds light daily walking while keeping exhaust exposure low.',
      environmentalDimension: 'Roughly 75–80% lower CO2e per passenger-km than a solo petrol car.',
      safetyLimitation: 'Crowded platforms and open-air bus stops still carry roadside pollution on Severe days.',
    },
    {
      id: 'commute-carpool',
      mode: 'carpool',
      label: 'Shared Carpool (3 Occupants)',
      recommended: !profile.resources.hasPublicTransitAccess && isHeavy,
      suitabilityLabel: isHeavy ? 'Viable Alternative' : 'Viable Alternative',
      personalExposureRisk: isHeavy ? 'Moderate' : 'Low',
      estimatedCo2PerRoundTripKg: Number((roundTripKm * CO2_KG_PER_KM.carpool).toFixed(2)),
      co2SavedVsCurrentKg: makeSaved(roundTripKm * CO2_KG_PER_KM.carpool),
      relativeCost: 'Low',
      convenienceNote: 'Splits fuel costs across riders and keeps door-to-door convenience.',
      healthDimension:
        'Keep windows shut and HVAC on recirculate through congested junctions to lower cabin PM2.5.',
      environmentalDimension: 'Cuts per-commuter emissions and road congestion by ~67% vs solo driving.',
      safetyLimitation: 'Briefly vent cabin air on cleaner stretches so interior CO2 does not build up with multiple riders.',
    },
    {
      id: 'commute-ev',
      mode: 'ev',
      label: 'Electric Cab / E-Auto / Electric Vehicle',
      recommended: false,
      suitabilityLabel: 'Viable Alternative',
      personalExposureRisk: isHeavy ? 'Moderate' : 'Low',
      estimatedCo2PerRoundTripKg: Number((roundTripKm * CO2_KG_PER_KM.ev).toFixed(2)),
      co2SavedVsCurrentKg: makeSaved(roundTripKm * CO2_KG_PER_KM.ev),
      relativeCost: profile.resources.budgetLevel === 'limited' ? 'Higher' : 'Moderate',
      convenienceNote: 'Zero tailpipe smoke locally; enclosed EV cabs protect better than open e-rickshaws during smog.',
      healthDimension: 'Removes tailpipe exhaust along neighbourhood streets; enclosed cabin reduces personal intake.',
      environmentalDimension: 'Lower lifecycle emissions than petrol/diesel even on India’s current power grid.',
      safetyLimitation: 'Open-sided e-autos offer no protection against surrounding traffic smog.',
    },
    {
      id: 'commute-errands',
      mode: 'combine_errands',
      label: 'Trip Chaining (Combine School, Office & Market Errands)',
      recommended: true,
      suitabilityLabel: 'Viable Alternative',
      personalExposureRisk: isHeavy ? 'Moderate' : 'Low',
      estimatedCo2PerRoundTripKg: Number((currentCo2 * 0.7).toFixed(2)),
      co2SavedVsCurrentKg: makeSaved(currentCo2 * 0.7),
      relativeCost: 'Free',
      convenienceNote: 'Works with any vehicle or transit mode by cutting redundant cold-start trips.',
      healthDimension: 'Shorter total time spent on busy roads lowers cumulative smog exposure.',
      environmentalDimension: 'Eliminating cold engine starts cuts both fuel use and per-km exhaust by ~25–30%.',
      safetyLimitation: 'Still requires closed windows or mask precautions when outdoor AQI is Poor or worse.',
    },
    {
      id: 'commute-cycling',
      mode: 'cycling',
      label: 'Cycling',
      recommended: !isHeavy && profile.lifestyle.commuteDistanceKm <= 8,
      suitabilityLabel: isHeavy
        ? 'Not Advised Today'
        : profile.lifestyle.commuteDistanceKm <= 8
          ? 'Best Fit Today'
          : 'Use With Precautions',
      personalExposureRisk: isHeavy ? 'Very High' : riskTier === 'moderate' ? 'Moderate' : 'Low',
      estimatedCo2PerRoundTripKg: 0,
      co2SavedVsCurrentKg: makeSaved(0),
      relativeCost: 'Free',
      convenienceNote:
        profile.lifestyle.commuteDistanceKm > 8
          ? `Your ${profile.lifestyle.commuteDistanceKm} km one-way distance is long for daily cycling; best for feeder trips.`
          : 'Fast and zero-cost for short neighbourhood commutes on clean-air days.',
      healthDimension: isHeavy
        ? `Avoid cycling today (${environment.category} AQI): heavy breathing next to traffic multiplies PM2.5 inhalation.`
        : 'Great cardiovascular benefit when air quality is Good or Satisfactory on quieter streets.',
      environmentalDimension: 'Zero tailpipe emissions and zero fuel burn.',
      safetyLimitation: isHeavy
        ? 'Not recommended during Poor, Very Poor, or Severe air quality or on high-speed roads without bike lanes.'
        : 'Use helmet, lights, and low-traffic side streets.',
    },
    {
      id: 'commute-walking',
      mode: 'walking',
      label: 'Walking (Short Errands / Transit Feeder)',
      recommended: !isHeavy && profile.lifestyle.commuteDistanceKm <= 3,
      suitabilityLabel: isSevere
        ? 'Not Advised Today'
        : isHeavy
          ? 'Use With Precautions'
          : profile.lifestyle.commuteDistanceKm <= 3
            ? 'Best Fit Today'
            : 'Viable Alternative',
      personalExposureRisk: isSevere ? 'Very High' : isHeavy ? 'High' : 'Low',
      estimatedCo2PerRoundTripKg: 0,
      co2SavedVsCurrentKg: makeSaved(0),
      relativeCost: 'Free',
      convenienceNote: 'Practical for trips under 2–3 km or first/last-mile Metro access.',
      healthDimension: isHeavy
        ? 'Keep walks brief, avoid congested main roads, and wear a fitted N95 mask if stepping out in Poor–Severe smog.'
        : 'Healthy zero-cost habit on clean-air days.',
      environmentalDimension: 'Zero fuel and zero emissions.',
      safetyLimitation: isHeavy
        ? 'Do not walk along high-traffic corridors during Very Poor or Severe smog.'
        : 'Prefer shaded sidewalks away from bus stops and idling queues.',
    },
  ];

  // Rank best fit first, not advised last
  const rankMap: Record<CommuteOptionEvaluation['suitabilityLabel'], number> = {
    'Best Fit Today': 4,
    'Viable Alternative': 3,
    'Use With Precautions': 2,
    'Not Advised Today': 1,
  };

  return options.sort((a, b) => rankMap[b.suitabilityLabel] - rankMap[a.suitabilityLabel]);
}
