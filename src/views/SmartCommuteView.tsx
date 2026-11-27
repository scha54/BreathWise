import React, { useState } from 'react';
import type {
  CommuteOptionEvaluation,
  ImpactActionType,
  NormalizedContext,
} from '../domain/types';

interface SmartCommuteViewProps {
  context: NormalizedContext;
  options: CommuteOptionEvaluation[];
  onLogCommuteImpact: (actionType: ImpactActionType, quantity: number) => void;
}

const SUITABILITY_COLOR: Record<CommuteOptionEvaluation['suitabilityLabel'], string> = {
  'Best Fit Today': 'text-[#15803D]',
  'Viable Alternative': 'text-[#0F766E]',
  'Use With Precautions': 'text-[#92400E]',
  'Not Advised Today': 'text-[#991B1B]',
};

export function SmartCommuteView({
  context,
  options,
  onLogCommuteImpact,
}: SmartCommuteViewProps) {
  const [loggedModeId, setLoggedModeId] = useState<string | null>(null);
  const roundTripKm = Math.max(2, context.profile.lifestyle.commuteDistanceKm * 2);

  const handleLog = (opt: CommuteOptionEvaluation) => {
    let actionType: ImpactActionType = 'switch_car_to_metro';
    if (opt.mode === 'remote') actionType = 'work_from_home_day';
    else if (opt.mode === 'carpool') actionType = 'switch_car_to_carpool';
    else if (opt.mode === 'combine_errands') actionType = 'combine_car_errands';
    else if (context.profile.lifestyle.commuteMode === 'two_wheeler') {
      actionType = 'switch_two_wheeler_to_bus';
    }
    onLogCommuteImpact(actionType, opt.mode === 'combine_errands' ? 8 : roundTripKm);
    setLoggedModeId(opt.id);
    setTimeout(() => setLoggedModeId(null), 2800);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="text-xs text-[#4B5B56]">
          Current commute: {context.profile.lifestyle.commuteMode.replace('_', ' ')} ·{' '}
          <span className="font-mono tabular-nums">{roundTripKm} km</span> round-trip · Today’s AQI:{' '}
          {context.environment.category} ({context.environment.aqi ?? 'N/A'})
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
          Smart Commute Assistant
        </h2>
        <p className="mt-1.5 text-sm text-[#4B5B56] max-w-3xl leading-relaxed">
          Compares personal pollution exposure, safety, cost, convenience, and emissions across realistic travel options—never recommending open-road cycling or long walks through heavy smog.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4">
        {options.map((opt) => {
          const canLog =
            opt.mode === 'remote' ||
            opt.mode === 'public_transit' ||
            opt.mode === 'carpool' ||
            opt.mode === 'combine_errands';

          return (
            <article
              key={opt.id}
              className="bg-white border border-[#E2E8E5] rounded-xl p-5"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5B56]">
                    <span className={`font-semibold ${SUITABILITY_COLOR[opt.suitabilityLabel]}`}>
                      {opt.suitabilityLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Exposure risk: {opt.personalExposureRisk}</span>
                    <span aria-hidden="true">·</span>
                    <span>Cost: {opt.relativeCost}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#11221C]">
                    {opt.label}
                  </h3>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="font-mono tabular-nums text-base font-semibold text-[#11221C]">
                      {opt.estimatedCo2PerRoundTripKg} kg CO2e
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#15803D]">
                      {opt.co2SavedVsCurrentKg > 0
                        ? `Saves ~${opt.co2SavedVsCurrentKg} kg vs current`
                        : 'Baseline / minimal change'}
                    </div>
                  </div>

                  {canLog && opt.suitabilityLabel !== 'Not Advised Today' && (
                    <button
                      type="button"
                      onClick={() => handleLog(opt)}
                      className="px-3.5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors whitespace-nowrap"
                    >
                      {loggedModeId === opt.id ? 'Logged to My Impact' : 'Log Trip Switch'}
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-[#EDF2EF] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#33463F]">
                <div>
                  <div className="font-semibold text-[#11221C]">Personal health dimension</div>
                  <p className="mt-1 leading-relaxed">{opt.healthDimension}</p>
                </div>
                <div>
                  <div className="font-semibold text-[#11221C]">Environmental dimension</div>
                  <p className="mt-1 leading-relaxed">{opt.environmentalDimension}</p>
                </div>
                <div>
                  <div className="font-semibold text-[#11221C]">Convenience & limitations</div>
                  <p className="mt-1 leading-relaxed">
                    {opt.convenienceNote} {opt.safetyLimitation}
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
