"use client";

import Link from "next/link";
import { Bug, Gamepad2 } from "lucide-react";

import type { PublicGamePage } from "@/lib/types";
import { publicGamesService } from "@/lib/services";
import { useRemote } from "@/lib/hooks/use-remote";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { GameArt } from "@/components/games/game-cover";
import { BugReportForm } from "@/components/games/public/bug-report-form";

/** `/games/{slug}/report`: the game's header and the bug form. */
export function BugReportScreen({
  slug,
  initialPage,
  build,
  fromBadge,
}: {
  slug: string;
  initialPage: PublicGamePage | null | undefined;
  build?: string;
  fromBadge: boolean;
}) {
  // Only fetched client-side when the server couldn't reach the API.
  const remote = useRemote(
    initialPage === undefined ? `bug-report:${slug}` : null,
    () => publicGamesService.getPublicGame(slug),
    "Couldn't load this game.",
  );
  const page = initialPage ?? remote.data;

  if (initialPage === null) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={Gamepad2}
          title="Game not found"
          description="The link may be mistyped, or the studio removed the game."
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

  const studioName = page.studio?.studioName ?? page.developer.name;

  return (
    <Container className="max-w-3xl space-y-8 py-10 sm:py-14">
      <header className="flex items-center gap-4">
        <div className="w-24 shrink-0 overflow-hidden rounded-lg border-2 border-line sm:w-32">
          <GameArt game={page.game} ratio="16/10" />
        </div>
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-1.5 text-label text-subtle-foreground">
            <Bug className="size-3.5" aria-hidden /> Bug report
          </p>
          <h1 className="truncate font-display text-3xl font-extrabold">{page.game.title}</h1>
          <p className="text-sm text-muted-foreground">
            Goes straight to {studioName}. Reports aren&apos;t public.
          </p>
        </div>
      </header>

      <BugReportForm game={page.game} studioName={studioName} initialBuild={build} fromBadge={fromBadge} />
    </Container>
  );
}
