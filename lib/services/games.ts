/** Games service — developer side. Backed by `/api/v1/games`. */

import type { Game, NewGameInput, UpdateGameInput } from "@/lib/types";
import { useGroguStore } from "@/lib/store/grogu-store";

import { normalizeGame } from "./bootstrap";
import { apiFetch, ServiceError } from "./http";

/**
 * An API whose database predates public game pages (migration 013) accepts a
 * save but drops `links` and returns a game without the field. Say so instead
 * of letting the links vanish silently.
 */
function assertLinksStored(input: { links?: unknown[] }, raw: Game) {
  if ((input.links?.length ?? 0) > 0 && !("links" in raw)) {
    throw new ServiceError(
      "Your other changes were saved, but the links weren't: the server's database needs the latest update (migrations 013–015).",
      "server-error",
    );
  }
}

export async function createGame(input: NewGameInput): Promise<Game> {
  const raw = await apiFetch<Game>("/api/v1/games", {
    method: "POST",
    body: input,
  });
  const game = normalizeGame(raw);

  // Show the new row immediately, then re-read so server-derived values
  // (the developer's `gamesPublished` count, for one) stay correct.
  useGroguStore.getState().applyEntity("games", game);
  void useGroguStore.getState().refresh();
  assertLinksStored(input, raw);

  return game;
}

export async function updateGame(
  gameId: string,
  input: UpdateGameInput,
): Promise<Game> {
  const raw = await apiFetch<Game>(`/api/v1/games/${gameId}`, {
    method: "PATCH",
    body: input,
  });
  const game = normalizeGame(raw);

  useGroguStore.getState().applyEntity("games", game);
  void useGroguStore.getState().refresh();
  assertLinksStored(input, raw);

  return game;
}

/**
 * Adds reward keys to a game. Blank lines and duplicates are skipped by the
 * server, which reports how many were actually added.
 */
export async function addGameKeys(
  gameId: string,
  codes: string[],
): Promise<{ added: number; skipped: number }> {
  const result = await apiFetch<{ added: number; skipped: number }>(
    `/api/v1/games/${gameId}/keys`,
    { method: "POST", body: { codes } },
  );

  await useGroguStore.getState().refresh();

  return { added: result.added, skipped: result.skipped };
}

/** Removes a key that has not been given to a tester. */
export async function deleteGameKey(gameId: string, keyId: string): Promise<void> {
  await apiFetch(`/api/v1/games/${gameId}/keys/${keyId}`, { method: "DELETE" });

  useGroguStore.setState((state) => ({
    gameKeys: state.gameKeys.filter((key) => key.id !== keyId),
  }));
}
