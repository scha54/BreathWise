/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { OnboardingModal } from './components/OnboardingModal';
import { buildNormalizedContext } from './domain/contextEngine';
import {
  evaluateCommuteOptions,
  evaluateDecisions,
  generateDailyBreathePlan,
  generateIndoorCoachGuidance,
} from './domain/decisionEngine';
import { buildDemoEnvironmentalSnapshot } from './domain/demoData';
import { aggregateImpactLogs, calculateActionImpact } from './domain/impactCalculator';
import type {
  ChatTurn,
  DemoScenarioId,
  EnvironmentalSnapshot,
  HouseholdProfile,
  ImpactActionType,
  NavSectionId,
} from './domain/types';
import { createDefaultState, defaultPersistence, type PersistedAppState } from './services/persistence';
import { AssistantView } from './views/AssistantView';
import { CommunityView } from './views/CommunityView';
import { DailyPlanView } from './views/DailyPlanView';
import { DashboardView } from './views/DashboardView';
import { ImpactView } from './views/ImpactView';
import { IndoorCoachView } from './views/IndoorCoachView';
import { SettingsView } from './views/SettingsView';
import { SmartCommuteView } from './views/SmartCommuteView';
import { VisualWatchView } from './views/VisualWatchView';

export default function App() {
  const [appState, setAppState] = useState<PersistedAppState>(() => defaultPersistence.load());
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [liveSnapshot, setLiveSnapshot] = useState<EnvironmentalSnapshot | null>(null);
  const [loadingEnv, setLoadingEnv] = useState(false);

  // Persist user preferences, completed plan items, impact logs, and community participation
  useEffect(() => {
    defaultPersistence.save(appState);
  }, [appState]);

  const fetchLiveEnvironment = useCallback(async (city: string, locality: string) => {
    setLoadingEnv(true);
    try {
      const url = new URL('/api/air-quality', window.location.origin);
      url.searchParams.set('mode', 'live');
      url.searchParams.set('city', city);
      url.searchParams.set('locality', locality);

      const res = await fetch(url.toString());
      if (res.ok) {
        const data = (await res.json()) as { snapshot: EnvironmentalSnapshot };
        setLiveSnapshot(data.snapshot);
      } else {
        setLiveSnapshot(
          buildDemoEnvironmentalSnapshot('unavailable', { city, locality })
        );
      }
    } catch {
      setLiveSnapshot({
        location: { city, locality },
        aqi: null,
        category: 'Unavailable',
        dominantPollutant: 'Unknown',
        pm25: null,
        pm10: null,
        temperatureC: null,
        humidityPercent: null,
        windSpeedKmh: null,
        windDirection: null,
        source: 'Live Provider Unreachable (No Data Fabricated)',
        averagingPeriod: 'N/A',
        observationTimestamp: null,
        retrievalTimestamp: new Date().toISOString(),
        freshnessMinutes: null,
        dataQuality: 'UNAVAILABLE',
        isDemo: false,
        hourlyTrend: [],
        advisoryNote:
          'Could not connect to the BreatheWise API for live data. Switch explicitly to Demo Mode or verify via CPCB Sameer.',
      });
    } finally {
      setLoadingEnv(false);
    }
  }, []);

  useEffect(() => {
    if (appState.dataMode === 'live') {
      void fetchLiveEnvironment(
        appState.profile.location.city,
        appState.profile.location.locality
      );
    }
  }, [
    appState.dataMode,
    appState.profile.location.city,
    appState.profile.location.locality,
    fetchLiveEnvironment,
  ]);

  const currentEnvironment: EnvironmentalSnapshot = useMemo(() => {
    if (appState.dataMode === 'live' && liveSnapshot) {
      return liveSnapshot;
    }
    return buildDemoEnvironmentalSnapshot(
      appState.demoScenarioId,
      appState.profile.location
    );
  }, [appState.dataMode, appState.demoScenarioId, appState.profile.location, liveSnapshot]);

  // Context Intelligence Engine + Deterministic Decision Engine outputs
  const normalizedContext = useMemo(
    () => buildNormalizedContext(appState.profile, currentEnvironment),
    [appState.profile, currentEnvironment]
  );

  const recommendations = useMemo(
    () => evaluateDecisions(normalizedContext),
    [normalizedContext]
  );

  const dailyPlan = useMemo(
    () => generateDailyBreathePlan(normalizedContext, appState.completedPlanIds),
    [normalizedContext, appState.completedPlanIds]
  );

  const indoorCoachTips = useMemo(
    () => generateIndoorCoachGuidance(normalizedContext),
    [normalizedContext]
  );

  const commuteOptions = useMemo(
    () => evaluateCommuteOptions(normalizedContext),
    [normalizedContext]
  );

  const impactSummary = useMemo(
    () => aggregateImpactLogs(appState.impactLogs),
    [appState.impactLogs]
  );

  const handleSaveProfile = (updated: HouseholdProfile) => {
    setAppState((prev) => ({
      ...prev,
      profile: updated,
    }));
  };

  const handleQuickToggleProfile = (patch: Partial<HouseholdProfile>) => {
    setAppState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleChangeDataMode = (mode: 'demo' | 'live') => {
    setAppState((prev) => ({ ...prev, dataMode: mode }));
  };

  const handleChangeDemoScenario = (scenarioId: DemoScenarioId) => {
    setAppState((prev) => ({ ...prev, dataMode: 'demo', demoScenarioId: scenarioId }));
  };

  const handleTogglePlanItem = (id: string) => {
    setAppState((prev) => {
      const nextCompleted = !prev.completedPlanIds[id];
      const nextCompletedMap = {
        ...prev.completedPlanIds,
        [id]: nextCompleted,
      };
      // Automatically record an exposure-reduction log when completing key protective plan steps
      let nextLogs = prev.impactLogs;
      if (nextCompleted && id === 'plan-morning-exercise') {
        nextLogs = [calculateActionImpact('indoor_exercise_shift', 1), ...prev.impactLogs];
      } else if (nextCompleted && id === 'plan-morning-school') {
        nextLogs = [calculateActionImpact('school_mask_precaution', 1), ...prev.impactLogs];
      }
      return {
        ...prev,
        completedPlanIds: nextCompletedMap,
        impactLogs: nextLogs,
      };
    });
  };

  const handleResetPlan = () => {
    setAppState((prev) => ({ ...prev, completedPlanIds: {} }));
  };

  const handleAddImpactAction = (actionType: ImpactActionType, quantity: number) => {
    const entry = calculateActionImpact(actionType, quantity);
    setAppState((prev) => ({
      ...prev,
      impactLogs: [entry, ...prev.impactLogs],
    }));
  };

  const handleRemoveImpactLog = (id: string) => {
    setAppState((prev) => ({
      ...prev,
      impactLogs: prev.impactLogs.filter((l) => l.id !== id),
    }));
  };

  const handleToggleCommunityJoin = (challengeId: string) => {
    setAppState((prev) => ({
      ...prev,
      communityChallenges: prev.communityChallenges.map((ch) =>
        ch.id === challengeId ? { ...ch, userJoined: !ch.userJoined } : ch
      ),
    }));
  };

  const handleLogCommunityAction = (challengeId: string) => {
    const impactEntry = calculateActionImpact('community_clean_air_pledge', 1);
    setAppState((prev) => ({
      ...prev,
      communityChallenges: prev.communityChallenges.map((ch) =>
        ch.id === challengeId
          ? { ...ch, userJoined: true, userCompletedCount: ch.userCompletedCount + 1 }
          : ch
      ),
      impactLogs: [impactEntry, ...prev.impactLogs],
    }));
  };

  const handleResetToDemo = () => {
    const fresh = createDefaultState();
    setAppState(fresh);
    setChatHistory([]);
  };

  const handleDeleteAllData = () => {
    defaultPersistence.clear();
    const blank = createDefaultState();
    blank.profile = {
      ...blank.profile,
      id: 'local-user-profile',
      label: 'My Household',
      isDemoProfile: false,
      onboardingCompleted: false,
    };
    blank.impactLogs = [];
    blank.completedPlanIds = {};
    setAppState(blank);
    setChatHistory([]);
  };

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        locationLabel={`${currentEnvironment.location.locality}, ${currentEnvironment.location.city}`}
        aqi={currentEnvironment.aqi}
        category={currentEnvironment.category}
        dataQuality={currentEnvironment.dataQuality}
        onOpenOnboarding={() => setOnboardingOpen(true)}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            context={normalizedContext}
            recommendations={recommendations}
            dailyPlan={dailyPlan}
            impactSummary={impactSummary}
            challenges={appState.communityChallenges}
            dataMode={appState.dataMode}
            demoScenarioId={appState.demoScenarioId}
            loadingEnv={loadingEnv}
            onChangeDataMode={handleChangeDataMode}
            onChangeDemoScenario={handleChangeDemoScenario}
            onRefreshLive={() =>
              void fetchLiveEnvironment(
                appState.profile.location.city,
                appState.profile.location.locality
              )
            }
            onQuickToggleProfile={handleQuickToggleProfile}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'daily_plan' && (
          <DailyPlanView
            context={normalizedContext}
            items={dailyPlan}
            onToggleComplete={handleTogglePlanItem}
            onResetPlan={handleResetPlan}
          />
        )}

        {activeSection === 'assistant' && (
          <AssistantView
            context={normalizedContext}
            deterministicRecommendations={recommendations}
            history={chatHistory}
            onAppendTurn={(turn) => setChatHistory((prev) => [...prev, turn])}
            onClearHistory={() => setChatHistory([])}
          />
        )}

        {activeSection === 'indoor_coach' && (
          <IndoorCoachView context={normalizedContext} tips={indoorCoachTips} />
        )}

        {activeSection === 'smart_commute' && (
          <SmartCommuteView
            context={normalizedContext}
            options={commuteOptions}
            onLogCommuteImpact={handleAddImpactAction}
          />
        )}

        {activeSection === 'impact' && (
          <ImpactView
            logs={appState.impactLogs}
            summary={impactSummary}
            onAddAction={handleAddImpactAction}
            onRemoveLog={handleRemoveImpactLog}
          />
        )}

        {activeSection === 'community' && (
          <CommunityView
            challenges={appState.communityChallenges}
            onToggleJoin={handleToggleCommunityJoin}
            onLogChallengeAction={handleLogCommunityAction}
          />
        )}

        {activeSection === 'visual_watch' && <VisualWatchView />}

        {activeSection === 'settings' && (
          <SettingsView
            profile={appState.profile}
            dataMode={appState.dataMode}
            onSaveProfile={handleSaveProfile}
            onChangeDataMode={handleChangeDataMode}
            onResetToDemo={handleResetToDemo}
            onDeleteAllData={handleDeleteAllData}
          />
        )}
      </AppShell>

      {onboardingOpen && (
        <OnboardingModal
          profile={appState.profile}
          onSave={handleSaveProfile}
          onClose={() => setOnboardingOpen(false)}
        />
      )}
    </>
  );
}
