import React, { useState } from 'react';
import { X } from 'lucide-react';
import { INDIAN_CITY_PRESETS } from '../domain/demoData';
import type {
  BudgetLevel,
  CommuteMode,
  CookingFuel,
  ExerciseHabit,
  HouseholdProfile,
} from '../domain/types';

interface OnboardingModalProps {
  profile: HouseholdProfile;
  onSave: (updated: HouseholdProfile) => void;
  onClose: () => void;
}

const STEPS = ['Location', 'Household', 'Daily Routine', 'Home Resources'] as const;

export function OnboardingModal({ profile, onSave, onClose }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<HouseholdProfile>(() => ({
    ...profile,
    location: { ...profile.location },
    household: { ...profile.household },
    lifestyle: { ...profile.lifestyle },
    resources: { ...profile.resources },
    preferences: { ...profile.preferences },
  }));

  const selectedCityPreset =
    INDIAN_CITY_PRESETS.find((c) => c.city === draft.location.city) ?? INDIAN_CITY_PRESETS[0];

  const handleCityChange = (city: string) => {
    const preset = INDIAN_CITY_PRESETS.find((c) => c.city === city);
    setDraft((prev) => ({
      ...prev,
      isDemoProfile: false,
      label: 'My Household Profile',
      location: {
        city,
        locality: preset?.localities[0] ?? prev.location.locality,
      },
    }));
  };

  const handleFinish = () => {
    onSave({
      ...draft,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11221C]/50 p-4"
    >
      <div className="bg-white border border-[#E2E8E5] rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8E5] flex items-center justify-between gap-4">
          <div>
            <h2 id="onboarding-title" className="font-display text-lg font-semibold text-[#11221C]">
              Personalize Your Household Context
            </h2>
            <p className="text-xs text-[#4B5B56] mt-0.5">
              Step {step + 1} of {STEPS.length} · {STEPS[step]} · Stored locally, never shared publicly
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close personalization dialog"
            className="p-2 rounded-lg text-[#4B5B56] hover:bg-[#EFF4F1] min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step selector */}
        <div className="px-6 pt-4 flex items-center gap-1.5">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`flex-1 py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate ${
                idx === step
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F0F4F2] text-[#33463F] hover:bg-[#E2EBE6]'
              }`}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-sm">
          {step === 0 && (
            <div className="space-y-4">
              <p className="text-xs text-[#4B5B56] leading-relaxed">
                We only need your city and general locality — never your exact street address or home GPS coordinates.
              </p>
              <div>
                <label htmlFor="onb-city" className="block text-xs font-medium text-[#11221C] mb-1.5">
                  City
                </label>
                <select
                  id="onb-city"
                  value={draft.location.city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm text-[#11221C]"
                >
                  {INDIAN_CITY_PRESETS.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="onb-locality" className="block text-xs font-medium text-[#11221C] mb-1.5">
                  Neighbourhood or Locality
                </label>
                <input
                  id="onb-locality"
                  type="text"
                  value={draft.location.locality}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      location: { ...p.location, locality: e.target.value },
                    }))
                  }
                  placeholder="e.g. Dwarka Sector 10"
                  className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm text-[#11221C]"
                />
                {selectedCityPreset && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedCityPreset.localities.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            location: { ...p.location, locality: loc },
                          }))
                        }
                        className="px-2.5 py-1 rounded-md border border-[#D4DFDA] text-xs text-[#33463F] hover:bg-[#EFF4F1]"
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-[#4B5B56] leading-relaxed">
                Household composition helps prioritize child-safe outdoor times and senior precautions without collecting medical records.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="onb-members" className="block text-xs font-medium text-[#11221C] mb-1.5">
                    Household members
                  </label>
                  <input
                    id="onb-members"
                    type="number"
                    min={1}
                    max={15}
                    value={draft.household.memberCount}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        household: {
                          ...p.household,
                          memberCount: Math.max(1, Math.min(15, Number(e.target.value) || 1)),
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="onb-outdoors" className="block text-xs font-medium text-[#11221C] mb-1.5">
                    Members regularly outdoors
                  </label>
                  <input
                    id="onb-outdoors"
                    type="number"
                    min={0}
                    max={15}
                    value={draft.household.regularlyOutdoorsCount}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        household: {
                          ...p.household,
                          regularlyOutdoorsCount: Math.max(0, Math.min(15, Number(e.target.value) || 0)),
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                {[
                  {
                    key: 'hasSchoolChild' as const,
                    label: 'School-going child in the household',
                  },
                  {
                    key: 'hasChildren' as const,
                    label: 'Young child (under 12) in the household',
                  },
                  {
                    key: 'hasSeniors' as const,
                    label: 'Senior citizen (60+) in the household',
                  },
                  {
                    key: 'generalSensitivity' as const,
                    label: 'Someone in the home is sensitive to dust or smoke (no diagnosis needed)',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-3 p-3 rounded-lg border border-[#E2E8E5] cursor-pointer hover:bg-[#FAFDFB]"
                  >
                    <input
                      type="checkbox"
                      checked={draft.household[item.key]}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          household: {
                            ...p.household,
                            [item.key]: e.target.checked,
                            ...(item.key === 'hasSchoolChild' && e.target.checked
                              ? { hasChildren: true }
                              : {}),
                          },
                        }))
                      }
                      className="h-4 w-4 accent-[#14532D]"
                    />
                    <span className="text-sm text-[#11221C]">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="onb-commute" className="block text-xs font-medium text-[#11221C] mb-1.5">
                    Typical commute mode
                  </label>
                  <select
                    id="onb-commute"
                    value={draft.lifestyle.commuteMode}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        lifestyle: { ...p.lifestyle, commuteMode: e.target.value as CommuteMode },
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="petrol_car">Petrol Car (Solo)</option>
                    <option value="diesel_car">Diesel Car (Solo)</option>
                    <option value="two_wheeler">Two-Wheeler / Scooter</option>
                    <option value="public_transit">Public Transit (Metro / Bus)</option>
                    <option value="carpool">Carpool</option>
                    <option value="ev">Electric Vehicle</option>
                    <option value="cycling">Cycling</option>
                    <option value="walking">Walking</option>
                    <option value="remote">Work From Home</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-dist" className="block text-xs font-medium text-[#11221C] mb-1.5">
                    One-way commute distance (km)
                  </label>
                  <input
                    id="onb-dist"
                    type="number"
                    min={0}
                    max={120}
                    value={draft.lifestyle.commuteDistanceKm}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        lifestyle: {
                          ...p.lifestyle,
                          commuteDistanceKm: Math.max(0, Math.min(120, Number(e.target.value) || 0)),
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="onb-exercise" className="block text-xs font-medium text-[#11221C] mb-1.5">
                    Exercise habit
                  </label>
                  <select
                    id="onb-exercise"
                    value={draft.lifestyle.exerciseHabit}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        lifestyle: { ...p.lifestyle, exerciseHabit: e.target.value as ExerciseHabit },
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="outdoor_running">Outdoor Running / Jogging</option>
                    <option value="outdoor_walking">Outdoor Walking</option>
                    <option value="indoor_workout">Indoor Workout</option>
                    <option value="none">No Regular Exercise</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-fuel" className="block text-xs font-medium text-[#11221C] mb-1.5">
                    Primary cooking fuel
                  </label>
                  <select
                    id="onb-fuel"
                    value={draft.lifestyle.cookingFuel}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        lifestyle: { ...p.lifestyle, cookingFuel: e.target.value as CookingFuel },
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="lpg">LPG Cylinder</option>
                    <option value="png">Piped Natural Gas (PNG)</option>
                    <option value="electric_induction">Electric / Induction</option>
                    <option value="biomass_solid">Solid / Biomass Fuel</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="onb-budget" className="block text-xs font-medium text-[#11221C] mb-1.5">
                  Budget for clean-air improvements
                </label>
                <select
                  id="onb-budget"
                  value={draft.resources.budgetLevel}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      resources: { ...p.resources, budgetLevel: e.target.value as BudgetLevel },
                    }))
                  }
                  className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2.5 text-sm"
                >
                  <option value="limited">Limited (prioritize free & zero-cost measures)</option>
                  <option value="moderate">Moderate (low-cost improvements okay)</option>
                  <option value="flexible">Flexible</option>
                </select>
              </div>

              <div className="space-y-2.5">
                {[
                  { key: 'hasAirPurifier' as const, label: 'We own a HEPA air purifier' },
                  { key: 'hasPublicTransitAccess' as const, label: 'Metro or bus transit is accessible nearby' },
                  { key: 'hasRemoteWorkAccess' as const, label: 'Work-from-home option is available on smog days' },
                  { key: 'hasIndoorExerciseSpace' as const, label: 'Indoor space available for light workouts' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-3 p-3 rounded-lg border border-[#E2E8E5] cursor-pointer hover:bg-[#FAFDFB]"
                  >
                    <input
                      type="checkbox"
                      checked={draft.resources[item.key]}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          resources: { ...p.resources, [item.key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#14532D]"
                    />
                    <span className="text-sm text-[#11221C]">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E2E8E5] bg-[#FAFDFB] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={step === 0 ? onClose : () => setStep((s) => s - 1)}
            className="px-4 py-2 rounded-lg border border-[#CBD6D1] text-sm font-medium text-[#33463F] hover:bg-[#EFF4F1] whitespace-nowrap"
          >
            {step === 0 ? 'Skip for now' : 'Back'}
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] whitespace-nowrap"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] whitespace-nowrap"
            >
              Save & Update Guidance
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
