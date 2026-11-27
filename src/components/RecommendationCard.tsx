import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { CostLevel, PriorityLevel } from '../domain/types';

interface RecommendationCardProps {
  title: string;
  priority: PriorityLevel;
  category: string;
  action: string;
  rationale: string;
  contextFactors: string[];
  recommendedTime: string;
  expectedBenefit: string;
  costLevel: CostLevel;
  limitations: string[];
  supportingData: string;
  assumptions?: string[];
  defaultExpanded?: boolean;
}

const PRIORITY_TEXT: Record<PriorityLevel, { label: string; colorClass: string }> = {
  critical: { label: 'Critical Priority', colorClass: 'text-[#991B1B]' },
  high: { label: 'High Priority', colorClass: 'text-[#9A3412]' },
  medium: { label: 'Medium Priority', colorClass: 'text-[#92400E]' },
  low: { label: 'Routine Guidance', colorClass: 'text-[#15803D]' },
};

const COST_TEXT: Record<CostLevel, string> = {
  free: 'Free',
  low: 'Low Cost',
  medium: 'Moderate Cost',
  high: 'Higher Cost',
};

export function RecommendationCard({
  title,
  priority,
  category,
  action,
  rationale,
  contextFactors,
  recommendedTime,
  expectedBenefit,
  costLevel,
  limitations,
  supportingData,
  assumptions,
  defaultExpanded = false,
}: RecommendationCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const prio = PRIORITY_TEXT[priority];

  return (
    <article className="bg-white border border-[#E2E8E5] rounded-xl p-5 transition-colors">
      {/* Unboxed quiet metadata line (Zero-Pill discipline) */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5B56]">
        <span className={`font-semibold ${prio.colorClass}`}>{prio.label}</span>
        <span aria-hidden="true">·</span>
        <span>{category}</span>
        <span aria-hidden="true">·</span>
        <span>{COST_TEXT[costLevel]}</span>
        <span aria-hidden="true">·</span>
        <span>{recommendedTime}</span>
      </div>

      <h3 className="mt-2 font-display text-base sm:text-lg font-semibold text-[#11221C] leading-snug">
        {title}
      </h3>

      <p className="mt-2.5 text-sm text-[#1F352D] leading-relaxed">{action}</p>

      <div className="mt-4 pt-3 border-t border-[#EDF2EF] flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#4B5B56]">
          <strong className="font-medium text-[#11221C]">Expected benefit:</strong> {expectedBenefit}
        </span>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] py-1 whitespace-nowrap"
        >
          <span>{expanded ? 'Hide explanation' : 'Why this recommendation?'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-[#EDF2EF] space-y-3 text-xs text-[#33463F]">
          <div>
            <div className="font-semibold text-[#11221C]">Why it matters</div>
            <p className="mt-1 leading-relaxed">{rationale}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="font-semibold text-[#11221C]">Household & context factors used</div>
              <ul className="mt-1 space-y-1 list-disc list-inside">
                {contextFactors.map((factor, idx) => (
                  <li key={idx}>{factor}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="font-semibold text-[#11221C]">Limitations & important notes</div>
              <ul className="mt-1 space-y-1 list-disc list-inside">
                {limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>

          {assumptions && assumptions.length > 0 && (
            <div>
              <div className="font-semibold text-[#11221C]">Assumptions</div>
              <p className="mt-1">{assumptions.join(' ')}</p>
            </div>
          )}

          <div className="pt-2 border-t border-[#EDF2EF] font-mono tabular-nums text-[11px] text-[#5C6E68]">
            Supporting data: {supportingData}
          </div>
        </div>
      )}
    </article>
  );
}
