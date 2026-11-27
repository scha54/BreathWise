import React, { useState } from 'react';
import { AlertTriangle, Send } from 'lucide-react';
import type {
  ChatTurn,
  DecisionRecommendation,
  NormalizedContext,
  StructuredAssistantResponse,
} from '../domain/types';
import { RecommendationCard } from '../components/RecommendationCard';

interface AssistantViewProps {
  context: NormalizedContext;
  deterministicRecommendations: DecisionRecommendation[];
  history: ChatTurn[];
  onAppendTurn: (turn: ChatTurn) => void;
  onClearHistory: () => void;
}

const STARTER_QUESTIONS = [
  'What should my family do today given the current pollution levels?',
  'Is it advisable to take my child to the park today?',
  'What is the best time to exercise today?',
  'I have no air purifier. What affordable alternatives do I have?',
  'How can I reduce indoor cooking pollution at home?',
  'How can I cut my daily commute emissions safely?',
  'What can our neighbourhood do collectively about winter smog?',
];

export function AssistantView({
  context,
  deterministicRecommendations,
  history,
  onAppendTurn,
  onClearHistory,
}: AssistantViewProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (rawQ: string) => {
    const trimmed = rawQ.trim();
    if (trimmed.length < 2 || loading) return;

    const userTurn: ChatTurn = {
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    onAppendTurn(userTurn);
    setQuestion('');
    setLoading(true);

    try {
      const recentHistory = history.slice(-6).map((h) => ({
        role: h.role,
        content: h.content,
      }));

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          profile: context.profile,
          environment: context.environment,
          conversationHistory: recentHistory,
        }),
      });

      const payload = (await res.json()) as {
        response?: StructuredAssistantResponse;
        error?: { code: string; message: string };
      };

      if (!res.ok || !payload.response) {
        onAppendTurn({
          role: 'assistant',
          content:
            payload.error?.message ??
            'The Gemini advisor could not complete this request right now. Review the verified deterministic recommendations below.',
          error: payload.error?.code ?? 'ASSISTANT_ERROR',
          timestamp: new Date().toISOString(),
        });
      } else {
        onAppendTurn({
          role: 'assistant',
          content: payload.response.summary,
          structured: payload.response,
          timestamp: new Date().toISOString(),
        });
      }
    } catch {
      onAppendTurn({
        role: 'assistant',
        content:
          'Network error while reaching the BreatheWise advisor endpoint. Your verified deterministic recommendations remain available below.',
        error: 'NETWORK_ERROR',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  return (
    <div className="space-y-6">
      {/* Grounded Context Banner */}
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[#4B5B56]">
              Grounded in your household context & deterministic CPCB decision engine
            </div>
            <h2 className="font-display text-xl font-semibold text-[#11221C] mt-0.5">
              BreatheWise Environmental Advisor
            </h2>
            <p className="text-xs text-[#4B5B56] mt-1">{context.contextSummary}</p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="px-3 py-1.5 rounded-lg border border-[#CBD6D1] text-xs font-medium text-[#33463F] hover:bg-[#EFF4F1] self-start sm:self-center whitespace-nowrap"
            >
              New Conversation
            </button>
          )}
        </div>

        {/* Starter questions */}
        <div className="mt-4 pt-4 border-t border-[#EDF2EF]">
          <div className="text-xs text-[#4B5B56] mb-2">Suggested family questions:</div>
          <div className="flex flex-wrap gap-2">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="text-left px-3 py-1.5 rounded-lg bg-[#F0F4F2] hover:bg-[#E2EBE6] text-xs text-[#1F352D] transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Conversation History */}
      <section aria-label="Advisor conversation" className="space-y-4">
        {history.length === 0 ? (
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-8 text-center">
            <h3 className="font-display text-base font-semibold text-[#11221C]">
              Ask a practical question about today’s air quality
            </h3>
            <p className="mt-1.5 text-sm text-[#4B5B56] max-w-xl mx-auto">
              Every reply uses your household profile, verified environmental readings, and deterministic safety rules—never invented AQI numbers or generic advice.
            </p>
          </div>
        ) : (
          history.map((turn, idx) => (
            <div key={`${turn.timestamp}-${idx}`} className="space-y-3">
              {turn.role === 'user' ? (
                <div className="flex justify-end">
                  <div className="bg-[#14532D] text-white rounded-xl px-4 py-3 max-w-2xl text-sm leading-relaxed">
                    {turn.content}
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
                  {turn.structured?.emergencyNotice && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-4 flex items-start gap-3 text-sm text-[#7F1D1D]"
                    >
                      <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="font-semibold">Urgent Medical Guidance</div>
                        <p className="mt-1">{turn.structured.emergencyNotice}</p>
                      </div>
                    </div>
                  )}

                  {turn.error ? (
                    <div role="status" className="space-y-3">
                      <div className="text-xs font-semibold text-[#9A3412]">
                        Advisor Connection Notice ({turn.error})
                      </div>
                      <p className="text-sm text-[#1F352D]">{turn.content}</p>
                      <div className="pt-3 border-t border-[#EDF2EF] space-y-3">
                        <div className="text-xs font-medium text-[#4B5B56]">
                          Verified deterministic guidance for your current context:
                        </div>
                        {deterministicRecommendations.slice(0, 2).map((rec) => (
                          <RecommendationCard
                            key={rec.id}
                            title={rec.title}
                            priority={rec.priority}
                            category={rec.category}
                            action={rec.action}
                            rationale={rec.rationale}
                            contextFactors={rec.contextFactors}
                            recommendedTime={rec.recommendedTime}
                            expectedBenefit={rec.expectedBenefit}
                            costLevel={rec.costLevel}
                            limitations={rec.limitations}
                            supportingData={rec.supportingData}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="text-xs text-[#4B5B56]">
                        BreatheWise Advisor · Structured & Validated Response
                      </div>
                      <p className="text-sm text-[#11221C] leading-relaxed">{turn.content}</p>

                      {turn.structured && turn.structured.recommendations.length > 0 && (
                        <div className="space-y-3 pt-2">
                          {turn.structured.recommendations.map((rec, rIdx) => (
                            <RecommendationCard
                              key={rIdx}
                              title={rec.title}
                              priority={rec.priority}
                              category={rec.category}
                              action={rec.action}
                              rationale={rec.rationale}
                              contextFactors={rec.context_factors}
                              recommendedTime={rec.recommended_time}
                              expectedBenefit={rec.expected_benefit}
                              costLevel={rec.cost_level}
                              assumptions={rec.assumptions}
                              limitations={rec.limitations}
                              supportingData={rec.supporting_data}
                              defaultExpanded={rIdx === 0}
                            />
                          ))}
                        </div>
                      )}

                      {turn.structured && turn.structured.followUpSuggestions.length > 0 && (
                        <div className="pt-3 border-t border-[#EDF2EF]">
                          <div className="text-xs text-[#5C6E68] mb-2">Follow-up questions:</div>
                          <div className="flex flex-wrap gap-2">
                            {turn.structured.followUpSuggestions.map((fu) => (
                              <button
                                key={fu}
                                type="button"
                                disabled={loading}
                                onClick={() => void sendQuestion(fu)}
                                className="px-3 py-1.5 rounded-lg border border-[#D4DFDA] text-xs text-[#1F352D] hover:bg-[#EFF4F1] transition-colors text-left"
                              >
                                {fu}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 text-sm text-[#4B5B56]">
            Evaluating your household context and preparing a structured explanation...
          </div>
        )}
      </section>

      {/* Prompt Input Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E8E5] rounded-xl p-4 flex flex-col sm:flex-row gap-3"
      >
        <label htmlFor="assistant-question" className="sr-only">
          Ask BreatheWise about today’s air quality
        </label>
        <input
          id="assistant-question"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={800}
          placeholder="Ask about school outdoor play, bedroom air, cooking smoke, or commute choices..."
          className="flex-1 rounded-lg border border-[#CBD6D1] px-3.5 py-2.5 text-sm text-[#11221C] placeholder:text-[#788A84]"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 2}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Ask Advisor</span>
        </button>
      </form>
    </div>
  );
}
