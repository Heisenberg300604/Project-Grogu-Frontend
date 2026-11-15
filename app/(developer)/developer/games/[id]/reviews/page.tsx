"use client";

import { useParams } from "next/navigation";

import { GameReviewsManager } from "@/components/developer/game-reviews-manager";
import { OwnedGame } from "@/components/developer/owned-game";

export default function GameReviewsPage() {
  const params = useParams<{ id: string }>();
  return <OwnedGame gameId={params.id}>{(game) => <GameReviewsManager game={game} />}</OwnedGame>;
}
