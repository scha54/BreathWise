import React, { useState } from 'react';
import type { IndoorCoachTip, NormalizedContext } from '../domain/types';

interface IndoorCoachViewProps {
  context: NormalizedContext;
  tips: IndoorCoachTip[];
}

export function IndoorCoachView({ context, tips }: IndoorCoachViewProps) {
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const topics = ['All', ...Array.from(new Set(tips.map((t) => t.topic)))];

  const visibleTips =
    selectedTopic === 'All' ? tips : tips.filter((t) => t.topic === selectedTopic);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="text-xs text-[#4B5B56]">
          Tailored to: {context.profile.resources.hasAirPurifier ? 'HEPA purifier available' : 'No air purifier'} · Budget: {context.profile.resources.budgetLevel} · Cooking: {context.profile.lifestyle.cookingFuel.replace('_', ' ').toUpperCase()}
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
          Indoor Air Quality Coach
        </h2>
        <p className="mt-1.5 text-sm text-[#4B5B56] max-w-3xl leading-relaxed">
          Practical, evidence-based ways to keep indoor air cleaner without unsafe airtight sealing or unrealistic hardware purchases.
        </p>

        {/* Functional filter controls */}
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter indoor topics">
          {topics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setSelectedTopic(topic)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedTopic === topic
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F0F4F2] text-[#33463F] hover:bg-[#E2EBE6]'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleTips.map((tip) => (
          <article
            key={tip.id}
            className="bg-white border border-[#E2E8E5] rounded-xl p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5B56]">
                <span className="font-semibold text-[#0F766E]">{tip.topic}</span>
                <span aria-hidden="true">·</span>
                <span>Cost: {tip.costLevel}</span>
                <span aria-hidden="true">·</span>
                <span>Priority: {tip.priority}</span>
              </div>

              <h3 className="mt-2 font-display text-base font-semibold text-[#11221C]">
                {tip.title}
              </h3>

              <ul className="mt-3 space-y-2 text-sm text-[#1F352D] list-disc list-inside leading-relaxed">
                {tip.actionSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>

              <p className="mt-3 text-xs text-[#4B5B56] leading-relaxed">
                <strong className="font-medium text-[#11221C]">Why it works: </strong>
                {tip.whyItMatters}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-[#EDF2EF] space-y-1.5 text-xs">
              <div className="text-[#4B5B56]">
                Tailored for: {tip.tailoredFor.join(' · ')}
              </div>
              <div className="text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                <strong>Safety & evidence note:</strong> {tip.safetyNote}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
