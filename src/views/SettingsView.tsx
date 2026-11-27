import React, { useState } from 'react';
import { INDIAN_CITY_PRESETS } from '../domain/demoData';
import type {
  BudgetLevel,
  CommuteMode,
  CookingFuel,
  ExerciseHabit,
  HouseholdProfile,
} from '../domain/types';

interface SettingsViewProps {
  profile: HouseholdProfile;
  dataMode: 'demo' | 'live';
  onSaveProfile: (updated: HouseholdProfile) => void;
  onChangeDataMode: (mode: 'demo' | 'live') => void;
  onResetToDemo: () => void;
  onDeleteAllData: () => void;
}

export function SettingsView({
  profile,
  dataMode,
  onSaveProfile,
  onChangeDataMode,
  onResetToDemo,
  onDeleteAllData,
}: SettingsViewProps) {
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const update = (next: HouseholdProfile) => {
    onSaveProfile({
      ...next,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('Household profile saved and recommendations updated.');
    setTimeout(() => setSavedNotice(null), 2500);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[#4B5B56]">
              Privacy by Design · Stored locally on your device · No exact address required
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
              Household Context & Privacy Settings
            </h2>
          </div>
          {savedNotice && (
            <span role="status" className="text-xs font-medium text-[#15803D]">
              {savedNotice}
            </span>
          )}
        </div>
      </section>

      {/* Location & Data Feed */}
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#11221C]">
          Location & Environmental Data Source
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-city" className="block text-xs font-medium text-[#11221C] mb-1.5">
              City
            </label>
            <select
              id="set-city"
              value={profile.location.city}
              onChange={(e) => {
                const preset = INDIAN_CITY_PRESETS.find((c) => c.city === e.target.value);
                update({
                  ...profile,
                  location: {
                    city: e.target.value,
                    locality: preset?.localities[0] ?? profile.location.locality,
                  },
                });
              }}
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2 text-sm"
            >
              {INDIAN_CITY_PRESETS.map((c) => (
                <option key={c.city} value={c.city}>
                  {c.city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-locality" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Neighbourhood / Locality
            </label>
            <input
              id="set-locality"
              type="text"
              value={profile.location.locality}
              onChange={(e) =>
                update({
                  ...profile,
                  location: { ...profile.location, locality: e.target.value },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-datamode" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Environmental Data Mode
            </label>
            <select
              id="set-datamode"
              value={dataMode}
              onChange={(e) => onChangeDataMode(e.target.value as 'demo' | 'live')}
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2 text-sm"
            >
              <option value="demo">Demo Mode (Repeatable CPCB Scenarios)</option>
              <option value="live">Live Mode (Open-Meteo Air Quality & Weather)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Household Composition & Resources */}
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6 space-y-5">
        <h3 className="font-display text-lg font-semibold text-[#11221C]">
          Household Composition, Lifestyle & Resources
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-members" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Household members
            </label>
            <input
              id="set-members"
              type="number"
              min={1}
              max={20}
              value={profile.household.memberCount}
              onChange={(e) =>
                update({
                  ...profile,
                  household: {
                    ...profile.household,
                    memberCount: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                  },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="set-commute" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Commute mode
            </label>
            <select
              id="set-commute"
              value={profile.lifestyle.commuteMode}
              onChange={(e) =>
                update({
                  ...profile,
                  lifestyle: { ...profile.lifestyle, commuteMode: e.target.value as CommuteMode },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2 text-sm"
            >
              <option value="petrol_car">Petrol Car</option>
              <option value="diesel_car">Diesel Car</option>
              <option value="two_wheeler">Two-Wheeler</option>
              <option value="public_transit">Public Transit</option>
              <option value="carpool">Carpool</option>
              <option value="ev">Electric Vehicle</option>
              <option value="cycling">Cycling</option>
              <option value="walking">Walking</option>
              <option value="remote">Remote / WFH</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-dist" className="block text-xs font-medium text-[#11221C] mb-1.5">
              One-way commute (km)
            </label>
            <input
              id="set-dist"
              type="number"
              min={0}
              max={150}
              value={profile.lifestyle.commuteDistanceKm}
              onChange={(e) =>
                update({
                  ...profile,
                  lifestyle: {
                    ...profile.lifestyle,
                    commuteDistanceKm: Math.max(0, Math.min(150, Number(e.target.value) || 0)),
                  },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="set-exercise" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Exercise habit
            </label>
            <select
              id="set-exercise"
              value={profile.lifestyle.exerciseHabit}
              onChange={(e) =>
                update({
                  ...profile,
                  lifestyle: { ...profile.lifestyle, exerciseHabit: e.target.value as ExerciseHabit },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2 text-sm"
            >
              <option value="outdoor_running">Outdoor Running</option>
              <option value="outdoor_walking">Outdoor Walking</option>
              <option value="indoor_workout">Indoor Workout</option>
              <option value="none">None</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-budget" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Improvement budget
            </label>
            <select
              id="set-budget"
              value={profile.resources.budgetLevel}
              onChange={(e) =>
                update({
                  ...profile,
                  resources: { ...profile.resources, budgetLevel: e.target.value as BudgetLevel },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2 text-sm"
            >
              <option value="limited">Limited (Free & low-cost first)</option>
              <option value="moderate">Moderate</option>
              <option value="flexible">Flexible</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-fuel" className="block text-xs font-medium text-[#11221C] mb-1.5">
              Cooking fuel
            </label>
            <select
              id="set-fuel"
              value={profile.lifestyle.cookingFuel}
              onChange={(e) =>
                update({
                  ...profile,
                  lifestyle: { ...profile.lifestyle, cookingFuel: e.target.value as CookingFuel },
                })
              }
              className="w-full rounded-lg border border-[#CBD6D1] bg-white px-3 py-2 text-sm"
            >
              <option value="lpg">LPG</option>
              <option value="png">Piped Natural Gas (PNG)</option>
              <option value="electric_induction">Electric / Induction</option>
              <option value="biomass_solid">Solid / Biomass Fuel</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {[
            {
              label: 'School-going child',
              checked: profile.household.hasSchoolChild,
              onChange: (v: boolean) =>
                update({
                  ...profile,
                  household: { ...profile.household, hasSchoolChild: v, hasChildren: v || profile.household.hasChildren },
                }),
            },
            {
              label: 'Senior citizen (60+)',
              checked: profile.household.hasSeniors,
              onChange: (v: boolean) =>
                update({ ...profile, household: { ...profile.household, hasSeniors: v } }),
            },
            {
              label: 'Dust / smoke sensitivity',
              checked: profile.household.generalSensitivity,
              onChange: (v: boolean) =>
                update({ ...profile, household: { ...profile.household, generalSensitivity: v } }),
            },
            {
              label: 'HEPA air purifier available',
              checked: profile.resources.hasAirPurifier,
              onChange: (v: boolean) =>
                update({ ...profile, resources: { ...profile.resources, hasAirPurifier: v } }),
            },
            {
              label: 'Public transit accessible',
              checked: profile.resources.hasPublicTransitAccess,
              onChange: (v: boolean) =>
                update({
                  ...profile,
                  resources: { ...profile.resources, hasPublicTransitAccess: v },
                }),
            },
            {
              label: 'Remote work option',
              checked: profile.resources.hasRemoteWorkAccess,
              onChange: (v: boolean) =>
                update({
                  ...profile,
                  resources: { ...profile.resources, hasRemoteWorkAccess: v },
                }),
            },
            {
              label: 'Kitchen exhaust / chimney',
              checked: profile.lifestyle.hasKitchenExhaust,
              onChange: (v: boolean) =>
                update({
                  ...profile,
                  lifestyle: { ...profile.lifestyle, hasKitchenExhaust: v },
                }),
            },
            {
              label: 'Cross-ventilation available',
              checked: profile.resources.hasCrossVentilation,
              onChange: (v: boolean) =>
                update({
                  ...profile,
                  resources: { ...profile.resources, hasCrossVentilation: v },
                }),
            },
            {
              label: 'Indoor exercise space',
              checked: profile.resources.hasIndoorExerciseSpace,
              onChange: (v: boolean) =>
                update({
                  ...profile,
                  resources: { ...profile.resources, hasIndoorExerciseSpace: v },
                }),
            },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center gap-2.5 p-3 rounded-lg border border-[#E2E8E5] cursor-pointer hover:bg-[#FAFDFB] text-sm"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="h-4 w-4 accent-[#14532D]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Privacy & Data Deletion Controls */}
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#11221C]">
          Privacy & Local Data Controls
        </h3>
        <p className="text-xs text-[#4B5B56] max-w-2xl leading-relaxed">
          BreatheWise collects only the minimum context needed to personalize exposure guidance. You can restore the fictional demo household at any time or permanently erase all locally stored preferences, plan checkmarks, and impact logs.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onResetToDemo}
            className="px-4 py-2 rounded-lg border border-[#CBD6D1] text-xs font-medium text-[#11221C] hover:bg-[#EFF4F1] whitespace-nowrap"
          >
            Restore Fictional Demo Household (Sharma Family)
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2 rounded-lg border border-[#FCA5A5] text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] whitespace-nowrap"
            >
              Delete All Local Profile Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#991B1B] font-medium">Confirm erase?</span>
              <button
                type="button"
                onClick={() => {
                  onDeleteAllData();
                  setConfirmDelete(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-medium"
              >
                Yes, Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 rounded-lg border border-[#CBD6D1] text-xs text-[#33463F]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
