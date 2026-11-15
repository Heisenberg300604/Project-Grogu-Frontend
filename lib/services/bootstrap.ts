/**
 * The one read the app makes.
 *
 * `GET /api/v1/bootstrap` returns every collection the store holds, scoped to
 * whoever the bearer token identifies. The UI joins across collections locally
 * (see `lib/hooks/use-grogu.ts`), so fetching them together is what lets those
 * hooks keep working unchanged now that the data is real.
 */

import type {
  Application,
  DeveloperProfile,
  Feedback,
  Game,
  GameActivity,
  GameKey,
  LedgerEntry,
  Notification,
  Playtest,
  ReputationEvent,
  ReputationLevel,
  ReputationRule,
  Session,
  TestProgress,
  TesterProfile,
  User,
  UserRole,
  Wallet,
} from "@/lib/types";

import { apiBaseUrl } from "@/lib/config";

import { apiFetch, ServiceError } from "./http";

/** What the server sends. `session` is null for an anonymous caller. */
export interface BootstrapSnapshot {
  session: { user: User; role: UserRole } | null;
  users: User[];
  testerProfiles: TesterProfile[];
  developerProfiles: DeveloperProfile[];
  games: Game[];
  playtests: Playtest[];
  applications: Application[];
  feedback: Feedback[];
  testProgress: TestProgress[];
  notifications: Notification[];
  /** Platform-wide totals for the marketing pages; always public. */
  stats: PlatformStats;
  /** The signed-in studio's key inventory. Empty for everyone else. */
  gameKeys: GameKey[];
  /** The viewer's own money ledger. */
  ledgerEntries: LedgerEntry[];
  /** The signed-in tester's balance and UPI id; null for anyone else. */
  wallet: Wallet | null;
  /** The viewer's own reputation history. */
  reputationEvents: ReputationEvent[];
  /** Public: how reputation is earned. */
  reputationRules: ReputationRule[];
  /** Public: the level thresholds. */
  reputationLevels: ReputationLevel[];
  /** Bug counts per game, for the signed-in studio. Empty for everyone else. */
  gameActivity: GameActivity[];
}

export interface PlatformStats {
  games: number;
  activePlaytests: number;
  testers: number;
  feedbackSubmitted: number;
}

export const EMPTY_SNAPSHOT: BootstrapSnapshot = {
  session: null,
  users: [],
  testerProfiles: [],
  developerProfiles: [],
  games: [],
  playtests: [],
  applications: [],
  feedback: [],
  testProgress: [],
  notifications: [],
  stats: { games: 0, activePlaytests: 0, testers: 0, feedbackSubmitted: 0 },
  gameKeys: [],
  ledgerEntries: [],
  wallet: null,
  reputationEvents: [],
  reputationRules: [],
  reputationLevels: [],
  gameActivity: [],
};

/**
 * Fills fields newer APIs add, so the UI doesn't crash against a backend that
 * hasn't run the latest migrations yet (e.g. the deployed API lagging a
 * frontend release). Without a slug there is no public page to link to; the
 * UI hides those links.
 */
export function normalizeGame(game: Game): Game {
  return {
    ...game,
    slug: game.slug ?? "",
    links: game.links ?? [],
    rating: game.rating ?? { average: 0, count: 0 },
  };
}

export function normalizePlaytest(playtest: Playtest): Playtest {
  return { ...playtest, cashFunded: playtest.cashFunded ?? false };
}

function normalizeSnapshot(snapshot: BootstrapSnapshot): BootstrapSnapshot {
  return {
    ...snapshot,
    games: (snapshot.games ?? []).map(normalizeGame),
    playtests: (snapshot.playtests ?? []).map(normalizePlaytest),
    gameActivity: snapshot.gameActivity ?? [],
  };
}

export async function fetchBootstrap(options?: {
  signal?: AbortSignal;
  cache?: RequestCache;
  revalidate?: number;
}): Promise<BootstrapSnapshot> {
  try {
    const snapshot = await apiFetch<BootstrapSnapshot>("/api/v1/bootstrap", {
      signal: options?.signal,
      cache: options?.cache,
      revalidate: options?.revalidate,
    });
    return normalizeSnapshot(snapshot);
  } catch (error) {
    // A 404 on this endpoint is never a missing record — the route itself is
    // absent, which means the configured API is an older build that predates
    // `/api/v1`. Say that, instead of the generic "we couldn't find that".
    if (error instanceof ServiceError && error.status === 404) {
      throw new ServiceError(
        `The API at ${apiBaseUrl()} has no /api/v1 endpoints. That backend is ` +
          "running a build from before the integration — deploy the current " +
          "grogu-backend, or point NEXT_PUBLIC_API_BASE_URL at one that has it.",
        "server-error",
        404,
      );
    }
    throw error;
  }
}

/** Turns the snapshot's session into the {@link Session} the store keeps. */
export function sessionFromSnapshot(snapshot: BootstrapSnapshot): Session | null {
  if (!snapshot.session) return null;

  return {
    user: snapshot.session.user,
    role: snapshot.session.role,
    issuedAt: Date.now(),
  };
}
