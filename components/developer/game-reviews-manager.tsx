"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, ExternalLink, MessageSquareReply, Star } from "lucide-react";

import type { Game, GameReview } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";
import { gameFeedbackService, publicGamesService, ServiceError } from "@/lib/services";
import { useRemote } from "@/lib/hooks/use-remote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/states";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/layout/page-header";
import { RatingStars } from "@/components/feedback/rating";
import { RatingSummary } from "@/components/games/public/game-reviews";

function ReplyBox({ review, onSaved }: { review: GameReview; onSaved: (r: GameReview) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.developerReply ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: string) {
    setError(null);
    setSaving(true);
    try {
      const saved = await gameFeedbackService.replyToReview(review.id, next.trim());
      onSaved(saved);
      setEditing(false);
      toast({ title: next.trim() ? "Reply posted" : "Reply removed", tone: "success" });
    } catch (e) {
      setError(e instanceof ServiceError ? e.message : "Couldn't save the reply.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return review.developerReply ? (
      <div className="ml-3 space-y-2 border-l-4 border-secondary pl-3">
        <p className="whitespace-pre-line text-sm text-muted-foreground">{review.developerReply}</p>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Edit reply
          </Button>
          <Button size="sm" variant="ghost" onClick={() => save("")} loading={saving}>
            Remove
          </Button>
        </div>
      </div>
    ) : (
      <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
        <MessageSquareReply aria-hidden /> Reply publicly
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <Textarea
        aria-label={`Reply to ${review.authorName}`}
        rows={3}
        maxLength={1500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Thank them, or say what you're changing."
      />
      {error && (
        <p className="text-sm font-semibold text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => save(text)} loading={saving} disabled={!text.trim()}>
          Post reply
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** A studio's view of its game's public reviews, with public replies. */
export function GameReviewsManager({ game }: { game: Game }) {
  const remote = useRemote(
    `reviews:${game.slug}`,
    () => publicGamesService.getPublicGame(game.slug),
    "Couldn't load reviews.",
  );
  const page = remote.data;

  function onSaved(saved: GameReview) {
    remote.setData((current) =>
      current ? { ...current, reviews: current.reviews.map((r) => (r.id === saved.id ? saved : r)) } : current,
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        breadcrumbs={[
          { label: "Games", href: "/developer/games" },
          { label: game.title, href: `/developer/games/${game.id}/edit` },
          { label: "Reviews" },
        ]}
        title="Reviews"
        description="What players say on your game's public page. Your replies are public."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href={`/games/${game.slug}#reviews`}>
              <ExternalLink aria-hidden /> View public page
            </Link>
          </Button>
        }
      />

      {remote.loading ? (
        <ListSkeleton count={3} />
      ) : !page ? (
        <ErrorState title="Couldn't load reviews" description={remote.error ?? undefined} onRetry={remote.reload} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <div className="min-w-0">
            {page.reviews.length === 0 ? (
              <EmptyState
                icon={Star}
                title="No reviews yet"
                description="Share your game's page with players to collect ratings and reviews."
              />
            ) : (
              <ul className="space-y-3">
                {page.reviews.map((review) => (
                  <li key={review.id} className="space-y-3 rounded-xl border-2 border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <RatingStars value={review.rating} />
                      <span className="text-sm font-bold">{review.authorName}</span>
                      {review.verified && (
                        <Badge tone="success">
                          <BadgeCheck aria-hidden className="size-3" /> Playtester
                        </Badge>
                      )}
                      {review.anonymous && <Badge tone="muted">Anonymous</Badge>}
                      <span className="text-xs text-subtle-foreground">{formatRelativeTime(review.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{review.body}</p>
                    <ReplyBox review={review} onSaved={onSaved} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <RatingSummary page={page} />
          </aside>
        </div>
      )}
    </div>
  );
}
