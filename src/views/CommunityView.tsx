import React, { useState } from 'react';
import type { CommunityChallenge } from '../domain/types';

interface CommunityViewProps {
  challenges: CommunityChallenge[];
  onToggleJoin: (challengeId: string) => void;
  onLogChallengeAction: (challengeId: string) => void;
}

export function CommunityView({
  challenges,
  onToggleJoin,
  onLogChallengeAction,
}: CommunityViewProps) {
  const [filter, setFilter] = useState<string>('All');
  const categories = ['All', 'Clean-Air Challenge', 'Sustainable Mobility', 'Community Awareness'];

  const visible =
    filter === 'All' ? challenges : challenges.filter((c) => c.category === filter);

  const totalActions = challenges.reduce(
    (sum, c) => sum + c.demoBaselineActions + c.userCompletedCount,
    0
  );
  const totalCo2Kg = Number(
    challenges
      .reduce(
        (sum, c) =>
          sum + (c.demoBaselineActions + c.userCompletedCount) * c.estimatedCo2PerActionKg,
        0
      )
      .toFixed(1)
  );

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="text-xs text-[#4B5B56]">
          Demo Community Aggregate + Your Local Recorded Actions · Privacy Protected
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
          Community Clean-Air Challenges
        </h2>
        <p className="mt-1.5 text-sm text-[#4B5B56] max-w-3xl leading-relaxed">
          Join neighbourhood-level clean-air habits, sustainable mobility campaigns, and local awareness drives. Individual household details and exact locations are never exposed in community totals.
        </p>

        <div className="mt-5 pt-4 border-t border-[#EDF2EF] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-[#11221C]">
              {totalActions}
            </div>
            <div className="text-xs text-[#5C6E68]">Aggregated community actions (demo + local)</div>
          </div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E]">
              {totalCo2Kg} kg
            </div>
            <div className="text-xs text-[#5C6E68]">Est. collective CO2e avoided</div>
          </div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-[#14532D]">
              {challenges.reduce((s, c) => s + c.userCompletedCount, 0)}
            </div>
            <div className="text-xs text-[#5C6E68]">Actions recorded by your household</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter community challenges">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filter === cat
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F0F4F2] text-[#33463F] hover:bg-[#E2EBE6]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visible.map((ch) => {
          const combinedActions = ch.demoBaselineActions + ch.userCompletedCount;
          const combinedParticipants = ch.demoBaselineParticipants + (ch.userJoined ? 1 : 0);
          const pct = Math.min(100, Math.round((combinedActions / ch.targetActions) * 100));

          return (
            <article
              key={ch.id}
              className="bg-white border border-[#E2E8E5] rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4B5B56]">
                  <span className="font-semibold text-[#0F766E]">{ch.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ch.localityScope}</span>
                </div>

                <h3 className="mt-2 font-display text-lg font-semibold text-[#11221C]">
                  {ch.title}
                </h3>

                <p className="mt-2 text-sm text-[#1F352D] leading-relaxed">{ch.description}</p>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-mono tabular-nums font-medium text-[#11221C]">
                      {combinedActions} / {ch.targetActions} actions ({pct}%)
                    </span>
                    <span className="font-mono tabular-nums text-[#5C6E68]">
                      {combinedParticipants} households
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2 w-full rounded-full bg-[#E8EFEC] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${ch.title} progress`}
                  >
                    <div
                      className="h-full bg-[#14532D] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-[11px] text-[#5C6E68]">
                    {ch.dataLabel} · Your household logged {ch.userCompletedCount} action(s)
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#EDF2EF] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggleJoin(ch.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    ch.userJoined
                      ? 'border border-[#CBD6D1] text-[#33463F] hover:bg-[#EFF4F1]'
                      : 'bg-[#14532D] text-white hover:bg-[#166534]'
                  }`}
                >
                  {ch.userJoined ? 'Leave Challenge' : 'Join Challenge'}
                </button>

                <button
                  type="button"
                  onClick={() => onLogChallengeAction(ch.id)}
                  className="px-3.5 py-2 rounded-lg bg-[#EFF4F1] text-[#14532D] hover:bg-[#E2EBE6] text-xs font-medium transition-colors whitespace-nowrap"
                >
                  + Record 1 Action
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
