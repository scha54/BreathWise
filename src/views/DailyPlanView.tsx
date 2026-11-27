import React from 'react';
import { CheckCircle2, Circle, RotateCcw } from 'lucide-react';
import type { DailyPlanItem, NormalizedContext, TimeOfDayBlock } from '../domain/types';

interface DailyPlanViewProps {
  context: NormalizedContext;
  items: DailyPlanItem[];
  onToggleComplete: (id: string) => void;
  onResetPlan: () => void;
}

const TIME_BLOCKS: TimeOfDayBlock[] = ['Morning', 'Afternoon', 'Evening', 'Night'];

const PRIORITY_LABEL: Record<DailyPlanItem['priority'], { label: string; color: string }> = {
  critical: { label: 'Critical', color: 'text-[#991B1B]' },
  high: { label: 'High Priority', color: 'text-[#9A3412]' },
  medium: { label: 'Medium', color: 'text-[#92400E]' },
  low: { label: 'Routine', color: 'text-[#15803D]' },
};

export function DailyPlanView({
  context,
  items,
  onToggleComplete,
  onResetPlan,
}: DailyPlanViewProps) {
  const completedCount = items.filter((i) => i.completed).length;
  const percent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#4B5B56]">
              Regenerated automatically for {context.environment.category} AQI ({context.environment.dataQuality})
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
              My Daily Breathe Plan
            </h2>
            <p className="text-sm text-[#4B5B56] mt-1">{context.contextSummary}</p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <div className="font-mono tabular-nums text-2xl font-semibold text-[#14532D]">
                {completedCount}/{items.length}
              </div>
              <div className="text-xs text-[#5C6E68]">{percent}% completed</div>
            </div>
            <button
              type="button"
              onClick={onResetPlan}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD6D1] text-xs font-medium text-[#33463F] hover:bg-[#EFF4F1] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Checkmarks</span>
            </button>
          </div>
        </div>

        {/* Accessible progress bar */}
        <div className="mt-4 h-2 w-full rounded-full bg-[#E8EFEC] overflow-hidden" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Daily Breathe Plan completion">
          <div
            className="h-full bg-[#14532D] transition-all duration-200"
            style={{ width: `${percent}%` }}
          />
        </div>
      </section>

      <div className="space-y-6">
        {TIME_BLOCKS.map((block) => {
          const blockItems = items.filter((item) => item.timeBlock === block);
          if (blockItems.length === 0) return null;

          return (
            <section key={block} aria-labelledby={`heading-${block}`} className="space-y-3">
              <div className="flex items-baseline justify-between border-b border-[#E2E8E5] pb-2">
                <h3
                  id={`heading-${block}`}
                  className="font-display text-lg font-semibold text-[#11221C]"
                >
                  {block}
                </h3>
                <span className="text-xs font-mono tabular-nums text-[#5C6E68]">
                  {blockItems.filter((i) => i.completed).length}/{blockItems.length} done
                </span>
              </div>

              <div className="space-y-3">
                {blockItems.map((item) => {
                  const prio = PRIORITY_LABEL[item.priority];
                  return (
                    <article
                      key={item.id}
                      className={`bg-white border rounded-xl p-5 transition-colors ${
                        item.completed ? 'border-[#BBF7D0] bg-[#FAFDFB]' : 'border-[#E2E8E5]'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(item.id)}
                          aria-pressed={item.completed}
                          aria-label={
                            item.completed
                              ? `Mark "${item.title}" as not completed`
                              : `Mark "${item.title}" as completed`
                          }
                          className="mt-0.5 text-[#14532D] hover:text-[#166534] shrink-0 min-h-[40px] min-w-[40px] -m-2 flex items-center justify-center"
                        >
                          {item.completed ? (
                            <CheckCircle2 className="h-6 w-6" />
                          ) : (
                            <Circle className="h-6 w-6 text-[#94A8A0]" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5B56]">
                            <span className={`font-semibold ${prio.color}`}>{prio.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{item.suggestedTime}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.costOrEffort}</span>
                          </div>

                          <h4
                            className={`mt-1.5 font-display text-base font-semibold ${
                              item.completed ? 'line-through text-[#5C6E68]' : 'text-[#11221C]'
                            }`}
                          >
                            {item.title}
                          </h4>

                          <p className="mt-2 text-sm text-[#1F352D] leading-relaxed">{item.action}</p>

                          <div className="mt-3 pt-3 border-t border-[#EDF2EF] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#4B5B56]">
                            <div>
                              <strong className="font-medium text-[#11221C]">Why: </strong>
                              {item.reason}
                            </div>
                            <div>
                              <strong className="font-medium text-[#11221C]">Expected benefit: </strong>
                              {item.expectedBenefit}
                            </div>
                          </div>

                          <div className="mt-2 text-[11px] text-[#5C6E68]">
                            Limitation: {item.limitations}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
