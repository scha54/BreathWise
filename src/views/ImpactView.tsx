import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import {
  EMISSION_FACTOR_CATALOG,
  type AggregatedImpactSummary,
} from '../domain/impactCalculator';
import type { ImpactActionType, ImpactCalculationDetail } from '../domain/types';

interface ImpactViewProps {
  logs: ImpactCalculationDetail[];
  summary: AggregatedImpactSummary;
  onAddAction: (actionType: ImpactActionType, quantity: number) => void;
  onRemoveLog: (id: string) => void;
}

const ACTION_LIST = Object.values(EMISSION_FACTOR_CATALOG);

export function ImpactView({ logs, summary, onAddAction, onRemoveLog }: ImpactViewProps) {
  const [selectedAction, setSelectedAction] = useState<ImpactActionType>('switch_car_to_metro');
  const [quantity, setQuantity] = useState<number>(
    EMISSION_FACTOR_CATALOG.switch_car_to_metro.defaultQuantity
  );
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const selectedDef = EMISSION_FACTOR_CATALOG[selectedAction];

  const handleActionChange = (next: ImpactActionType) => {
    setSelectedAction(next);
    setQuantity(EMISSION_FACTOR_CATALOG[next].defaultQuantity);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddAction(selectedAction, quantity);
  };

  return (
    <div className="space-y-6">
      {/* Header & Honest Disclaimer */}
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="text-xs text-[#4B5B56]">
          Deterministic formulas · Documented India GHG / TERI / IPCC / DEFRA emission factors
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
          Environmental Impact Tracker
        </h2>
        <p className="mt-1.5 text-sm text-[#4B5B56] max-w-3xl leading-relaxed">
          {summary.methodologyDisclaimer}
        </p>
      </section>

      {/* Separated Indicators (Section 9 Feature 5) */}
      <section
        aria-label="Separated environmental and exposure indicators"
        className="grid grid-cols-2 lg:grid-cols-5 gap-4"
      >
        <div className="bg-white border border-[#E2E8E5] rounded-xl p-4">
          <div className="text-xs text-[#4B5B56]">Exposure-Reduction Actions</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#14532D]">
            {summary.exposureReductionActions}
          </div>
          <div className="mt-1 text-[11px] text-[#5C6E68]">Personal health protection</div>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-4">
          <div className="text-xs text-[#4B5B56]">Est. Fuel Saved</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0284C7]">
            {summary.estimatedFuelSavedLiters}
            <span className="text-xs font-normal text-[#5C6E68] ml-1">L</span>
          </div>
          <div className="mt-1 text-[11px] text-[#5C6E68]">Transport fuel avoided</div>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-4">
          <div className="text-xs text-[#4B5B56]">Est. CO2e Avoided</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F766E]">
            {summary.estimatedCo2AvoidedKg}
            <span className="text-xs font-normal text-[#5C6E68] ml-1">kg</span>
          </div>
          <div className="mt-1 text-[11px] text-[#5C6E68]">Net lifecycle estimate</div>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-4">
          <div className="text-xs text-[#4B5B56]">Est. Local PM Avoided</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#11221C]">
            {summary.estimatedLocalPmAvoidedGrams}
            <span className="text-xs font-normal text-[#5C6E68] ml-1">g</span>
          </div>
          <div className="mt-1 text-[11px] text-[#5C6E68]">Where reliable factors exist</div>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#4B5B56]">Community Actions</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#14532D]">
            {summary.communityActionsCompleted}
          </div>
          <div className="mt-1 text-[11px] text-[#5C6E68]">Neighbourhood participation</div>
        </div>
      </section>

      {/* Action Logger Form */}
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <h3 className="font-display text-lg font-semibold text-[#11221C]">
          Log a Completed Action
        </h3>
        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7">
            <label htmlFor="impact-action" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Action completed
            </label>
            <select
              id="impact-action"
              value={selectedAction}
              onChange={(e) => handleActionChange(e.target.value as ImpactActionType)}
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm text-[#11221C]"
            >
              {ACTION_LIST.map((def) => (
                <option key={def.actionType} value={def.actionType}>
                  {def.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="impact-qty" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Quantity ({selectedDef.unit})
            </label>
            <input
              id="impact-qty"
              type="number"
              min={1}
              max={500}
              step="1"
              value={quantity}
              onChange={(e) =>
                setQuantity(Math.max(1, Math.min(500, Number(e.target.value) || 1)))
              }
              className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Log Action</span>
            </button>
          </div>
        </form>

        {/* Live transparent preview of selected factor */}
        <div className="mt-4 pt-4 border-t border-[#EDF2EF] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#4B5B56]">
          <div>
            <strong className="text-[#11221C]">Baseline:</strong> {selectedDef.baseline}
          </div>
          <div>
            <strong className="text-[#11221C]">Formula:</strong> {selectedDef.calculationMethod}
          </div>
          <div>
            <strong className="text-[#11221C]">Source & uncertainty:</strong> {selectedDef.dataSource} ({selectedDef.uncertainty})
          </div>
        </div>
      </section>

      {/* Transparent Calculation Ledger */}
      <section aria-label="Logged impact actions" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-lg font-semibold text-[#11221C]">
            Transparent Calculation History
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#5C6E68]">
            {logs.length} record{logs.length === 1 ? '' : 's'}
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-[#11221C]">No actions logged yet</p>
            <p className="text-xs text-[#4B5B56] mt-1">
              Log your first commute switch, indoor protection habit, or community action above to inspect the exact emission math.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => {
              const isOpen = expandedLogId === log.id;
              return (
                <article key={log.id} className="bg-white border border-[#E2E8E5] rounded-xl p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4B5B56]">
                        <span className="font-medium text-[#0F766E]">
                          {log.indicatorGroup === 'exposure_reduction'
                            ? 'Exposure Reduction'
                            : log.indicatorGroup === 'community'
                              ? 'Community Action'
                              : 'Emissions & Fuel'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {log.quantity} {log.unit}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(log.timestamp).toLocaleDateString()}</span>
                      </div>
                      <h4 className="mt-1 font-display text-base font-semibold text-[#11221C]">
                        {log.label}
                      </h4>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="font-mono tabular-nums text-xs text-right text-[#11221C]">
                        {log.co2AvoidedKg > 0 && <div>{log.co2AvoidedKg} kg CO2e</div>}
                        {log.fuelSavedLiters > 0 && (
                          <div className="text-[#0284C7]">{log.fuelSavedLiters} L fuel</div>
                        )}
                        {log.localPmAvoidedGrams > 0 && (
                          <div className="text-[#4B5B56]">{log.localPmAvoidedGrams} g PM</div>
                        )}
                        {log.co2AvoidedKg === 0 && log.localPmAvoidedGrams === 0 && (
                          <div className="text-[#14532D]">Health protection logged</div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                        aria-expanded={isOpen}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap"
                      >
                        <span>{isOpen ? 'Hide math' : 'Inspect math'}</span>
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveLog(log.id)}
                        aria-label={`Remove logged action "${log.label}"`}
                        className="p-2 rounded-lg text-[#5C6E68] hover:text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <dl className="mt-4 pt-4 border-t border-[#EDF2EF] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#33463F]">
                      <div>
                        <dt className="font-semibold text-[#11221C]">Baseline</dt>
                        <dd className="mt-0.5">{log.baseline}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#11221C]">Alternative action</dt>
                        <dd className="mt-0.5">{log.alternativeAction}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#11221C]">Emission factor</dt>
                        <dd className="mt-0.5 font-mono tabular-nums">
                          {log.emissionFactor !== null ? `${log.emissionFactor} ` : ''}
                          {log.emissionFactorUnit}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#11221C]">Calculation method</dt>
                        <dd className="mt-0.5">{log.calculationMethod}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#11221C]">Data source</dt>
                        <dd className="mt-0.5">{log.dataSource}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#11221C]">Uncertainty range</dt>
                        <dd className="mt-0.5">{log.uncertainty}</dd>
                      </div>
                    </dl>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
