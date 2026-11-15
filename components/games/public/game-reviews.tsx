"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { BadgeCheck, MessageSquareReply, PenLine } from "lucide-react";

import type { GameReview, PublicGamePage } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";
import { publicGamesService, ServiceError } from "@/lib/services";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Turnstile, turnstileEnabled } from "@/components/ui/turnstile";
import { useToast } from "@/components/ui/toast";
import { RatingInput, RatingStars } from "@/components/feedback/rating";

const schema = z.object({
  rating: z.number().int().min(1, "Pick a rating from 1 to 5 stars.").max(5),
  body: z
    .string()
    .trim()
    .min(10, "Write at least a sentence (10 characters).")
    .max(2000, "Keep it under 2000 characters."),
  authorName: z.string().trim().max(40, "Keep your name under 40 characters."),
  website: z.string(),
});

type FormValues = z.infer<typeof schema>;

/** Average, count and the 5-to-1 star breakdown. */
export function RatingSummary({ page }: { page: PublicGamePage }) {
  const { rating } = page.game;
  const stars = ["5", "4", "3", "2", "1"] as const;

  return (
    <div className="grid gap-6 rounded-xl border-2 border-line bg-surface p-5 shadow-sm sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="text-center sm:pr-4">
        <p className="font-display text-5xl font-extrabold tabular-nums">
          {rating.count ? rating.average.toFixed(1) : "–"}
        </p>
        <RatingStars value={rating.average} size="md" className="mt-1" />
        <p className="mt-1 text-xs text-muted-foreground">
          {rating.count === 1 ? "1 review" : `${rating.count} reviews`}
        </p>
        {page.verifiedRating.count > 0 && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-success">
            <BadgeCheck className="size-3.5" aria-hidden />
            {page.verifiedRating.average.toFixed(1)} from playtesters
          </p>
        )}
      </div>
      <ul className="space-y-1.5" aria-label="Rating breakdown">
        {stars.map((star) => {
          const count = page.ratingBreakdown[star] ?? 0;
          const pct = rating.count ? (count / rating.count) * 100 : 0;
          return (
            <li key={star} className="flex items-center gap-2 text-xs">
              <span className="w-8 tabular-nums text-muted-foreground">{star}★</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-line bg-elevated">
                <span className="block h-full bg-gold" style={{ width: `${pct}%` }} />
              </span>
              <span className="w-6 text-right tabular-nums text-muted-foreground">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReviewItem({ review, studioName }: { review: GameReview; studioName: string }) {
  return (
    <li className="space-y-3 rounded-xl border-2 border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <RatingStars value={review.rating} />
        <span className="text-sm font-bold">{review.authorName}</span>
        {review.verified && (
          <Badge tone="success">
            <BadgeCheck aria-hidden className="size-3" /> Playtester
          </Badge>
        )}
        {review.anonymous && <Badge tone="muted">Anonymous</Badge>}
        <span className="text-xs text-subtle-foreground">
          {formatRelativeTime(review.createdAt)}
          {review.updatedAt !== review.createdAt && " · edited"}
        </span>
      </div>
      <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{review.body}</p>
      {review.developerReply && (
        <div className="ml-3 border-l-4 border-secondary pl-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-secondary">
            <MessageSquareReply className="size-3.5" aria-hidden /> {studioName} replied
          </p>
          <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{review.developerReply}</p>
        </div>
      )}
    </li>
  );
}

/**
 * Write or edit a review. Signed-in visitors have one review they can edit;
 * anonymous visitors can post once (the server rate-limits by network).
 */
function ReviewForm({
  page,
  signedIn,
  onSaved,
}: {
  page: PublicGamePage;
  signedIn: boolean;
  onSaved: (review: GameReview) => void;
}) {
  const toast = useToast();
  const existing = page.viewerReview;
  const [formError, setFormError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      rating: existing?.rating ?? 0,
      body: existing?.body ?? "",
      authorName: "",
      website: "",
    },
  });

  const needsCaptcha = !signedIn && turnstileEnabled;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (needsCaptcha && !captcha) {
      setFormError("Please complete the human check first.");
      return;
    }
    try {
      const review = await publicGamesService.saveReview(page.game.slug, {
        rating: values.rating,
        body: values.body,
        authorName: signedIn ? undefined : values.authorName || undefined,
        captchaToken: needsCaptcha ? (captcha ?? undefined) : undefined,
        website: values.website,
      });
      toast({
        title: existing ? "Review updated" : "Thanks for your review!",
        tone: "success",
      });
      if (!signedIn) reset({ rating: 0, body: "", authorName: "", website: "" });
      onSaved(review);
    } catch (error) {
      setFormError(
        error instanceof ServiceError ? error.message : "Couldn't post your review. Please try again.",
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-xl border-2 border-line bg-surface p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <PenLine className="size-4 text-secondary" aria-hidden />
        <h3 className="font-display text-lg font-bold">
          {existing ? "Edit your review" : "Review this game"}
        </h3>
      </div>

      <div className="space-y-1.5">
        <p id="review-rating-label" className="text-sm font-semibold">
          Your rating
        </p>
        <Controller
          control={control}
          name="rating"
          render={({ field }) => (
            <RatingInput value={field.value} onChange={field.onChange} labelledBy="review-rating-label" />
          )}
        />
        {errors.rating && (
          <p className="text-xs font-semibold text-destructive" role="alert">
            {errors.rating.message}
          </p>
        )}
      </div>

      <Field label="Your review" htmlFor="review-body" error={errors.body?.message}>
        <Textarea
          id="review-body"
          rows={4}
          placeholder="What did you enjoy? What would make it better?"
          aria-invalid={!!errors.body}
          {...register("body")}
        />
      </Field>

      {!signedIn && (
        <Field
          label="Name (optional)"
          htmlFor="review-name"
          hint="Shown with your review. Leave empty to post as Anonymous player."
          error={errors.authorName?.message}
        >
          <Input id="review-name" autoComplete="nickname" {...register("authorName")} />
        </Field>
      )}

      {/* Honeypot: hidden from people and screen readers, filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="review-website">Website</label>
        <input id="review-website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      {needsCaptcha && <Turnstile onToken={setCaptcha} />}

      {formError && (
        <p
          className="rounded-md border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {formError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={isSubmitting}>
          {existing ? "Save changes" : "Post review"}
        </Button>
        {!signedIn && (
          <p className="text-xs text-muted-foreground">
            <Link
              href={`/login?next=/games/${page.game.slug}`}
              className="font-semibold text-secondary underline-offset-2 hover:underline"
            >
              Sign in
            </Link>{" "}
            to edit your review later and show a Playtester badge if you tested this game.
          </p>
        )}
      </div>
    </form>
  );
}

export function GameReviews({
  page,
  signedIn,
  onReviewSaved,
}: {
  page: PublicGamePage;
  signedIn: boolean;
  onReviewSaved: (review: GameReview) => void;
}) {
  const studioName = page.studio?.studioName ?? page.developer.name;

  return (
    <div className="space-y-6">
      <RatingSummary page={page} />

      {page.viewerIsOwner ? (
        <p className="rounded-lg border-2 border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          This is your game, so you can&apos;t review it. Reply to reviews from{" "}
          <Link
            href={`/developer/games/${page.game.id}/reviews`}
            className="font-semibold text-secondary underline-offset-2 hover:underline"
          >
            your studio dashboard
          </Link>
          .
        </p>
      ) : (
        <ReviewForm
          // Re-mount when the viewer's own review arrives, so the form shows it.
          key={page.viewerReview?.id ?? "new"}
          page={page}
          signedIn={signedIn}
          onSaved={onReviewSaved}
        />
      )}

      {page.reviews.length === 0 ? (
        <p className="rounded-lg border-2 border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No reviews yet. Be the first to say what you think.
        </p>
      ) : (
        <ul className="space-y-3">
          {page.reviews.map((review) => (
            <ReviewItem key={review.id} review={review} studioName={studioName} />
          ))}
        </ul>
      )}
    </div>
  );
}
