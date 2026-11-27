import { DEFAULT_DEMO_HOUSEHOLD, INITIAL_COMMUNITY_CHALLENGES } from '../domain/demoData';
import { HouseholdProfileInputSchema } from '../domain/types';
import type {
  CommunityChallenge,
  DemoScenarioId,
  HouseholdProfile,
  ImpactCalculationDetail,
} from '../domain/types';

export interface PersistedAppState {
  schemaVersion: number;
  profile: HouseholdProfile;
  dataMode: 'demo' | 'live';
  demoScenarioId: DemoScenarioId;
  completedPlanIds: Record<string, boolean>;
  impactLogs: ImpactCalculationDetail[];
  communityChallenges: CommunityChallenge[];
}

export interface PersistenceAdapter {
  load(): PersistedAppState;
  save(state: PersistedAppState): void;
  clear(): void;
}

const STORAGE_KEY = 'breathewise_state_v1';
const SCHEMA_VERSION = 1;

export function createDefaultState(): PersistedAppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { ...DEFAULT_DEMO_HOUSEHOLD },
    dataMode: 'demo',
    demoScenarioId: 'severe',
    completedPlanIds: {},
    impactLogs: [],
    communityChallenges: INITIAL_COMMUNITY_CHALLENGES.map((c) => ({ ...c })),
  };
}

export class LocalStoragePersistenceAdapter implements PersistenceAdapter {
  load(): PersistedAppState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return createDefaultState();
      }
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      if (parsed.schemaVersion !== SCHEMA_VERSION) {
        return createDefaultState();
      }
      const profileCheck = HouseholdProfileInputSchema.safeParse(parsed.profile);
      const fallback = createDefaultState();
      return {
        schemaVersion: SCHEMA_VERSION,
        profile: profileCheck.success ? profileCheck.data : fallback.profile,
        dataMode: parsed.dataMode === 'live' ? 'live' : 'demo',
        demoScenarioId:
          parsed.demoScenarioId &&
          ['good', 'moderate', 'poor', 'very_poor', 'severe', 'unavailable'].includes(
            parsed.demoScenarioId
          )
            ? parsed.demoScenarioId
            : fallback.demoScenarioId,
        completedPlanIds:
          parsed.completedPlanIds && typeof parsed.completedPlanIds === 'object'
            ? parsed.completedPlanIds
            : {},
        impactLogs: Array.isArray(parsed.impactLogs) ? parsed.impactLogs.slice(0, 200) : [],
        communityChallenges:
          Array.isArray(parsed.communityChallenges) && parsed.communityChallenges.length > 0
            ? parsed.communityChallenges
            : fallback.communityChallenges,
      };
    } catch {
      return createDefaultState();
    }
  }

  save(state: PersistedAppState): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clear(): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}

export const defaultPersistence = new LocalStoragePersistenceAdapter();
