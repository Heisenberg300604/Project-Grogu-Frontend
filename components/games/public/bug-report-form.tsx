"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, Bug, CheckCircle2, UserRound } from "lucide-react";

import type { BugReport, BugSeverity, FeedbackMedia, Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { describeDevice } from "@/lib/device";
import { BUG_SEVERITY_META } from "@/lib/constants";
import { publicGamesService, ServiceError } from "@/lib/services";
import { useSession } from "@/lib/hooks/use-session";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Turnstile, turnstileEnabled } from "@/components/ui/turnstile";
import { MediaUploader } from "@/components/uploads/media-uploader";

const SEVERITIES = Object.keys(BUG_SEVERITY_META) as BugSeverity[];

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Sum it up in at least 5 characters.")
    .max(140, "Keep the title under 140 characters."),
  description: z
    .string()
    .trim()
    .min(15, "Describe what happened (at least 15 characters).")
    .max(4000, "Keep it under 4000 characters."),
  steps: z.string().trim().max(4000, "Keep it under 4000 characters."),
  severity: z.enum(SEVERITIES as [BugSeverity, ...BugSeverity[]]),
  platform: z.string().trim().max(160, "Keep it under 160 characters."),
  buildVersion: z.string().trim().max(64, "Keep it under 64 characters."),
  reporterName: z.string().trim().max(60, "Keep it under 60 characters."),
  contactEmail: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Enter a valid email, or leave it empty."),
  website: z.string(),
});

type FormValues = z.infer<typeof schema>;

/**
 * The bug form a game's players reach from its public page or from the
 * "Report a bug" link inside the game (`?v=<build>&src=badge`). Works signed
 * in (screenshots, status updates, reputation when confirmed) or anonymously.
 */
export function BugReportForm({
  game,
  studioName,
  initialBuild,
  fromBadge,
}: {
  game: Game;
  studioName: string;
  initialBuild?: string;
  fromBadge: boolean;
}) {
  const { isAuthenticated, role, loading } = useSession();
  const [media, setMedia] = useState<FeedbackMedia[]>([]);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<BugReport | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      description: "",
      steps: "",
      severity: "medium",
      platform: "",
      buildVersion: (initialBuild ?? game.buildVersion).slice(0, 64),
      reporterName: "",
      contactEmail: "",
      website: "",
    },
  });

  // Fill the device in once on the client (the user agent isn't known on the server).
  useEffect(() => {
    if (!getValues("platform")) {
      setValue("platform", describeDevice(navigator.userAgent).slice(0, 160));
    }
  }, [getValues, setValue]);

  const signedIn = isAuthenticated;
  const needsCaptcha = !signedIn && turnstileEnabled;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (needsCaptcha && !captcha) {
      setFormError("Please complete the human check first.");
      return;
    }
    try {
      const report = await publicGamesService.reportBug(game.slug, {
        title: values.title,
        description: values.description,
        steps: values.steps,
        severity: values.severity,
        platform: values.platform,
        buildVersion: values.buildVersion,
        source: fromBadge ? "badge" : "page",
        media: signedIn ? media : undefined,
        reporterName: signedIn ? undefined : values.reporterName || undefined,
        contactEmail: signedIn ? undefined : values.contactEmail || undefined,
        captchaToken: needsCaptcha ? (captcha ?? undefined) : undefined,
        website: values.website,
      });
      setSent(report);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setFormError(
        error instanceof ServiceError ? error.message : "Couldn't send your report. Please try again.",
      );
    }
  });

  if (sent) {
    return (
      <div className="space-y-5 rounded-xl border-2 border-line bg-surface p-6 text-center shadow-md" role="status">
        <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden />
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-extrabold">Thanks, {studioName} has your report</h2>
          <p className="text-sm text-muted-foreground">
            &ldquo;{sent.title}&rdquo; is in the studio&apos;s bug inbox.
            {signedIn
              ? role === "tester"
                ? " You'll get a notification when its status changes, and earn reputation if it's confirmed."
                : " You'll get a notification when its status changes."
              : " Sign in next time to follow the fix and earn reputation for confirmed bugs."}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              reset({ ...getValues(), title: "", description: "", steps: "", severity: "medium" });
              setMedia([]);
              setSent(null);
            }}
          >
            Report another bug
          </Button>
          <Button asChild variant="ghost">
            <Link href={`/games/${game.slug}`}>Back to {game.title}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {!loading && !signedIn && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-line bg-azure/20 px-4 py-3 text-sm">
          <p className="flex items-center gap-2">
            <UserRound className="size-4 shrink-0" aria-hidden />
            You&apos;re reporting anonymously. Sign in to attach screenshots, follow the fix, and earn
            reputation when the studio confirms it.
          </p>
          <Button asChild size="sm" variant="secondary">
            <Link href={`/login?next=${encodeURIComponent(`/games/${game.slug}/report${fromBadge ? "?src=badge" : ""}`)}`}>
              Sign in
            </Link>
          </Button>
        </div>
      )}

      <Field label="What went wrong?" htmlFor="bug-title" error={errors.title?.message} required>
        <Input
          id="bug-title"
          placeholder="e.g. Game freezes when opening the map"
          aria-invalid={!!errors.title}
          {...register("title")}
        />
      </Field>

      <Field
        label="Details"
        htmlFor="bug-description"
        hint="What did you expect, and what happened instead?"
        error={errors.description?.message}
        required
      >
        <Textarea id="bug-description" rows={5} aria-invalid={!!errors.description} {...register("description")} />
      </Field>

      <Field
        label="Steps to reproduce (optional)"
        htmlFor="bug-steps"
        hint="One step per line helps the studio find it fast."
        error={errors.steps?.message}
      >
        <Textarea
          id="bug-steps"
          rows={4}
          placeholder={"1. Start a new game\n2. Open the map\n3. …"}
          {...register("steps")}
        />
      </Field>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">How bad is it?</legend>
        <Controller
          control={control}
          name="severity"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Severity" className="grid gap-2 sm:grid-cols-2">
              {SEVERITIES.map((severity) => {
                const meta = BUG_SEVERITY_META[severity];
                const active = field.value === severity;
                return (
                  <button
                    key={severity}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => field.onChange(severity)}
                    className={cn(
                      "rounded-lg border-2 px-3 py-2.5 text-left transition-colors duration-[120ms]",
                      active ? "border-line bg-grape text-white shadow-sm" : "border-border bg-surface hover:border-line",
                    )}
                  >
                    <span className="block text-sm font-bold">{meta.label}</span>
                    <span className={cn("block text-xs", active ? "text-white/85" : "text-muted-foreground")}>
                      {meta.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Device / browser"
          htmlFor="bug-platform"
          hint="Detected automatically. Edit if it's wrong."
          error={errors.platform?.message}
        >
          <Input id="bug-platform" {...register("platform")} />
        </Field>
        <Field label="Game version" htmlFor="bug-build" error={errors.buildVersion?.message}>
          <Input id="bug-build" {...register("buildVersion")} />
        </Field>
      </div>

      {signedIn ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Screenshots (optional)</p>
          <MediaUploader kind="bug-media" value={media} onChange={setMedia} max={4} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Your name (optional)"
            htmlFor="bug-name"
            error={errors.reporterName?.message}
          >
            <Input id="bug-name" autoComplete="nickname" {...register("reporterName")} />
          </Field>
          <Field
            label="Email (optional)"
            htmlFor="bug-email"
            hint="Only the studio sees it, in case they need more detail."
            error={errors.contactEmail?.message}
          >
            <Input id="bug-email" type="email" autoComplete="email" {...register("contactEmail")} />
          </Field>
        </div>
      )}

      {/* Honeypot: hidden from people and screen readers, filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="bug-website">Website</label>
        <input id="bug-website" tabIndex={-1} autoComplete="off" {...register("website")} />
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

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={isSubmitting}>
          <Bug aria-hidden /> Send report
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/games/${game.slug}`}>
            <ArrowLeft aria-hidden /> Back to {game.title}
          </Link>
        </Button>
      </div>
    </form>
  );
}
