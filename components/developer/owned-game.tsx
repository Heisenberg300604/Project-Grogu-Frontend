"use client";

import Link from "next/link";
import { Lock } from "lucide-react";

import type { Game } from "@/lib/types";
import { useGame } from "@/lib/hooks/use-grogu";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useSession } from "@/lib/hooks/use-session";
import { Button } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";

/** Renders `children` only for the studio that owns the game. */
export function OwnedGame({
  gameId,
  children,
}: {
  gameId: string;
  children: (game: Game) => React.ReactNode;
}) {
  const hydrated = useHydrated();
  const { user } = useSession();
  const game = useGame(gameId);

  if (!hydrated || !user) return <PageSkeleton />;

  if (!game || game.developerId !== user.id) {
    return (
      <EmptyState
        icon={Lock}
        title="Game not found"
        description="This game doesn't exist or belongs to another studio."
        action={
          <Button asChild size="sm" variant="secondary">
            <Link href="/developer/games">Back to games</Link>
          </Button>
        }
      />
    );
  }

  return <>{children(game)}</>;
}
