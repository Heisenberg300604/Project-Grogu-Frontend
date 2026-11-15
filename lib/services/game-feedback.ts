/**
 * The studio side of a game's public page: the bug inbox and replies to
 * reviews. Ownership is checked by the server.
 */

import type { BugReport, BugReportUpdate, GameReview } from "@/lib/types";
import { useGroguStore } from "@/lib/store/grogu-store";

import { apiFetch } from "./http";

/** Every report for one of the studio's games, newest first. */
export function listBugs(gameId: string): Promise<BugReport[]> {
  return apiFetch<BugReport[]>(`/api/v1/games/${gameId}/bugs`);
}

export async function updateBug(bugId: string, update: BugReportUpdate): Promise<BugReport> {
  const bug = await apiFetch<BugReport>(`/api/v1/bugs/${bugId}`, { method: "PATCH", body: update });
  // The games list shows new/open counts from the bootstrap.
  void useGroguStore.getState().refresh();
  return bug;
}

/** The studio's public reply. An empty string removes it. */
export function replyToReview(reviewId: string, reply: string): Promise<GameReview> {
  return apiFetch<GameReview>(`/api/v1/reviews/${reviewId}/reply`, {
    method: "POST",
    body: { reply },
  });
}
