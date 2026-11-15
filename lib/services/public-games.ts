/**
 * Public game pages — `/games/{slug}`. Backed by `/api/v1/public/games/{slug}`.
 *
 * Anyone can read a page, report a bug and post a review, signed in or not.
 * When there is a session the token is still sent, so a signed-in visitor's
 * report is linked to their account and their review is the one they edit.
 */

import type {
  BugReport,
  BugReportInput,
  GameReview,
  GameReviewInput,
  PublicGamePage,
} from "@/lib/types";

import { apiFetch, type RequestOptions } from "./http";

function path(slug: string, rest = "") {
  return `/api/v1/public/games/${encodeURIComponent(slug)}${rest}`;
}

/** The page as the current viewer may see it. Throws `not-found` for an unknown slug. */
export function getPublicGame(
  slug: string,
  options: Pick<RequestOptions, "auth" | "cache" | "revalidate" | "signal"> = {},
): Promise<PublicGamePage> {
  return apiFetch<PublicGamePage>(path(slug), options);
}

export function reportBug(slug: string, input: BugReportInput): Promise<BugReport> {
  return apiFetch<BugReport>(path(slug, "/bugs"), { method: "POST", body: input });
}

/** Creates the review, or (signed in) updates the viewer's existing one. */
export function saveReview(slug: string, input: GameReviewInput): Promise<GameReview> {
  return apiFetch<GameReview>(path(slug, "/reviews"), { method: "POST", body: input });
}
