"use client";

import { useCallback, useEffect, useState } from "react";

import { ServiceError } from "@/lib/services";

export interface RemoteState<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
  /** Load again (after a mutation, or to retry). Keeps showing the old data meanwhile. */
  reload: () => void;
  /** Replace the data locally, e.g. with an entity a mutation returned. */
  setData: (update: (current: T | undefined) => T | undefined) => void;
}

/**
 * Loads data that is not part of the bootstrap (a game's bug inbox, a public
 * game page, a playtest's reward-pool history) for one screen. `key = null`
 * does nothing, e.g. before the session is known. The loader goes through
 * `lib/services/*`; this hook only holds the result.
 */
export function useRemote<T>(
  key: string | null,
  load: () => Promise<T>,
  fallbackError: string,
): RemoteState<T> {
  // `settled` records which (key, attempt) the current data/error answers, so
  // "still loading" is derived instead of being set inside the effect.
  const [state, setState] = useState<{
    key: string | null;
    attempt: number;
    data?: T;
    error: string | null;
  }>({ key: null, attempt: -1, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    load().then(
      (data) => {
        if (!cancelled) setState({ key, attempt, data, error: null });
      },
      (error: unknown) => {
        if (!cancelled) {
          setState((prev) => ({
            key,
            attempt,
            data: prev.key === key ? prev.data : undefined,
            error: error instanceof ServiceError ? error.message : fallbackError,
          }));
        }
      },
    );
    return () => {
      cancelled = true;
    };
    // `load` is a fresh closure each render; `key` and `attempt` decide when to load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback(
    (update: (current: T | undefined) => T | undefined) =>
      setState((prev) => ({ ...prev, data: update(prev.data) })),
    [],
  );

  const current = state.key === key;
  const settled = current && state.attempt === attempt;
  const data = current ? state.data : undefined;
  return {
    data,
    // First load only; a reload keeps showing the previous data.
    loading: key !== null && !settled && data === undefined,
    error: current ? state.error : null,
    reload,
    setData,
  };
}
