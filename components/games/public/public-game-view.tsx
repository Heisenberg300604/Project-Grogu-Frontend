"use client";

import { useCallback } from "react";
import Link from "next/link";
import {
  Bug,
  ExternalLink,
  Gamepad2,
  Globe,
  Download,
  MessageSquare,
  Settings2,
  Star,
  Wrench,
} from "lucide-react";

import type { GameLink, GameReview, PublicGamePage } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";
import { safeHttpUrl } from "@/lib/safe-url";
import {
  BUG_STATUS_META,
  GAME_LINK_META,
  GAME_STATUS_LABELS,
  GENRE_LABELS,
  PLATFORM_LABELS,
} from "@/lib/constants";
import { joinPlaytest } from "@/lib/domain";
import { publicGamesService } from "@/lib/services";
import { useRemote } from "@/lib/hooks/use-remote";
import { useSession } from "@/lib/hooks/use-session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { MetaStat, MetaStatGrid } from "@/components/ui/meta";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { GameCover } from "@/components/games/game-cover";
import { DeveloperCard } from "@/components/games/developer-card";
import { PlaytestCard } from "@/components/playtests/playtest-card";
import { GameReviews } from "@/components/games/public/game-reviews";
import { Markdown } from "@/components/ui/markdown";

function Section({
  id,
  title,
  icon: Icon,
  description,
  children,
}: {
  id?: string;
  title: string;
  icon?: typeof Star;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 space-y-4 border-t-2 border-dashed border-border pt-8 first:border-0 first:pt-0"
    >
      <div className="space-y-1.5">
        <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
          {Icon && <Icon className="size-4.5 text-secondary" aria-hidden />}
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function linkIcon(kind: GameLink["kind"]) {
  if (kind === "web-play") return Gamepad2;
  if (kind === "download") return Download;
  if (kind === "website") return Globe;
  return ExternalLink;
}

function GameLinks({ links }: { links: GameLink[] }) {
  const safe = links
    .map((l) => ({ ...l, href: safeHttpUrl(l.url) }))
    .filter((l): l is GameLink & { href: string } => Boolean(l.href));
  if (safe.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {safe.map((link, i) => {
        const Icon = linkIcon(link.kind);
        return (
          <Button
            key={`${link.kind}-${i}`}
            asChild
            size="sm"
            variant={i === 0 ? "primary" : "secondary"}
          >
            <a href={link.href} target="_blank" rel="noopener noreferrer nofollow">
              <Icon aria-hidden />
              {link.label || GAME_LINK_META[link.kind].label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Button>
        );
      })}
    </div>
  );
}

/**
 * The public page for one game: what it is, where to play it, open
 * playtests, reviews, and a way to report bugs. Server-rendered for anonymous
 * visitors, then re-read with the session (if any) so a signed-in visitor sees
 * their own review and reports.
 */
export function PublicGameView({
  slug,
  initialPage,
}: {
  slug: string;
  /** null: unknown slug. undefined: the server couldn't load it. */
  initialPage: PublicGamePage | null | undefined;
}) {
  const { isAuthenticated, loading: sessionLoading } = useSession();
  const remote = useRemote(
    sessionLoading ? null : `public-game:${slug}:${isAuthenticated ? "me" : "anon"}`,
    () => publicGamesService.getPublicGame(slug),
    "Couldn't load this game.",
  );
  const page = remote.data ?? initialPage ?? undefined;
  const { setData } = remote;

  const onReviewSaved = useCallback(
    (review: GameReview) => {
      // Show the new review straight away, then re-read for the new averages.
      setData((current) =>
        current
          ? {
              ...current,
              viewerReview: review.userId ? review : current.viewerReview,
              reviews: [review, ...current.reviews.filter((r) => r.id !== review.id)],
            }
          : current,
      );
      remote.reload();
    },
    [setData, remote],
  );

  if (initialPage === null && !remote.data) {
    if (remote.loading) {
      return (
        <Container className="py-12">
          <PageSkeleton />
        </Container>
      );
    }
    return (
      <Container className="py-16">
        <EmptyState
          icon={Gamepad2}
          title="Game not found"
          description="This link may be mistyped, or the studio removed the game."
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/discover">Browse playtests</Link>
            </Button>
          }
        />
      </Container>
    );
  }

  if (!page) {
    return (
      <Container className="py-12">
        {remote.error ? (
          <ErrorState title="Couldn't load this game" description={remote.error} onRetry={remote.reload} />
        ) : (
          <PageSkeleton />
        )}
      </Container>
    );
  }

  const { game } = page;
  const studioName = page.studio?.studioName ?? page.developer.name;
  const reportHref = `/games/${game.slug}/report`;
  const playtests = page.openPlaytests
    .map((p) => joinPlaytest(p, [game], [page.developer]))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div>
      {/* ---- Banner ------------------------------------------------------- */}
      <header className="relative border-b-2 border-line">
        <div className="absolute inset-0" aria-hidden>
          <GameCover game={game} />
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/75 to-transparent" />
        </div>

        <Container className="relative flex min-h-[22rem] flex-col justify-end pb-10 pt-8 sm:min-h-[26rem] sm:pb-12">
          <nav
            aria-label="Breadcrumb"
            className="mb-auto w-fit rounded-lg border-2 border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted-foreground shadow-sm"
          >
            <Link href={`/studios/${game.developerId}`} className="transition-colors hover:text-foreground">
              {studioName}
            </Link>
            <span className="mx-1.5 text-subtle-foreground">/</span>
            <span className="text-foreground">{game.title}</span>
          </nav>

          <div className="mt-10 max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{GAME_STATUS_LABELS[game.status]}</Badge>
              {game.genres.map((g) => (
                <Badge key={g} tone="muted">
                  {GENRE_LABELS[g]}
                </Badge>
              ))}
            </div>
            <h1 className="text-display-sm">{game.title}</h1>
            {game.tagline && <p className="text-lg leading-snug text-secondary">{game.tagline}</p>}
            <p className="text-sm text-muted-foreground">
              {studioName} · build {game.buildVersion}
              {game.platforms.length > 0 && ` · ${game.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")}`}
            </p>
            <GameLinks links={game.links} />
          </div>
        </Container>
      </header>

      {page.viewerIsOwner && (
        <div className="border-b-2 border-line bg-gold/30">
          <Container className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <p className="font-semibold">This is your game&apos;s public page.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="secondary">
                <Link href={`/developer/games/${game.id}/bugs`}>
                  <Bug aria-hidden /> Bug inbox
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={`/developer/games/${game.id}/edit#share`}>
                  <Settings2 aria-hidden /> Edit and share
                </Link>
              </Button>
            </div>
          </Container>
        </div>
      )}

      {/* ---- Key facts ---------------------------------------------------- */}
      <Container className="-mt-px py-8">
        <MetaStatGrid>
          <MetaStat
            label="Rating"
            value={game.rating.count ? `${game.rating.average.toFixed(1)} ★` : "No ratings"}
            hint={game.rating.count === 1 ? "1 review" : `${game.rating.count} reviews`}
          />
          <MetaStat label="Open playtests" value={page.openPlaytests.length} />
          <MetaStat label="Bugs fixed" value={page.bugsFixed} hint="Reported by players" />
          <MetaStat label="Status" value={GAME_STATUS_LABELS[game.status]} hint={`Build ${game.buildVersion}`} />
        </MetaStatGrid>
      </Container>

      {/* ---- Body --------------------------------------------------------- */}
      <Container className="grid gap-12 pb-20 lg:grid-cols-[1fr_21rem] lg:gap-14">
        <div className="min-w-0 space-y-8">
          <Section title="About the game">
            {game.description ? (
              <Markdown text={game.description} />
            ) : (
              <p className="text-muted-foreground">The studio hasn&apos;t written a description yet.</p>
            )}
          </Section>

          {playtests.length > 0 && (
            <Section
              title="Help test it"
              icon={Wrench}
              description="The studio is recruiting testers. Get accepted to play unreleased builds and earn rewards."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                {playtests.map((p) => (
                  <PlaytestCard key={p.id} playtest={p} />
                ))}
              </div>
            </Section>
          )}

          <Section id="reviews" title="Reviews" icon={MessageSquare}>
            <GameReviews page={page} signedIn={isAuthenticated} onReviewSaved={onReviewSaved} />
          </Section>

          <Section title="About the studio">
            <DeveloperCard user={page.developer} profile={page.studio ?? undefined} />
          </Section>
        </div>

        {/* ---- Bug rail --------------------------------------------------- */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:h-fit">
          <div className="space-y-3 rounded-xl border-2 border-line bg-surface p-5 shadow-md">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-lg border-2 border-line bg-coral text-ink">
                <Bug className="size-4.5" aria-hidden />
              </span>
              <h2 className="font-display text-lg font-bold">Found a bug?</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Tell {studioName} what went wrong. Reports go straight to the studio and aren&apos;t
              public. You can report anonymously, or sign in to follow the fix and earn reputation
              when it&apos;s confirmed.
            </p>
            <Button asChild className="w-full">
              <Link href={reportHref}>
                <Bug aria-hidden /> Report a bug
              </Link>
            </Button>
          </div>

          {page.viewerBugReports.length > 0 && (
            <div className="space-y-3 rounded-xl border-2 border-line bg-surface p-5">
              <h2 className="text-label text-subtle-foreground">Your reports</h2>
              <ul className="space-y-3">
                {page.viewerBugReports.map((bug) => (
                  <li key={bug.id} className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold leading-snug">{bug.title}</p>
                      <Badge tone={BUG_STATUS_META[bug.status].tone}>{BUG_STATUS_META[bug.status].label}</Badge>
                    </div>
                    <p className="text-xs text-subtle-foreground">
                      Sent {formatRelativeTime(bug.createdAt)}
                    </p>
                    {bug.developerNote && (
                      <p className="text-xs text-muted-foreground">Studio: {bug.developerNote}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </Container>
    </div>
  );
}
