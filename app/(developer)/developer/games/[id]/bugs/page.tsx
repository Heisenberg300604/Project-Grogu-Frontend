"use client";

import { useParams } from "next/navigation";

import { BugInbox } from "@/components/developer/bug-inbox";
import { OwnedGame } from "@/components/developer/owned-game";

export default function GameBugsPage() {
  const params = useParams<{ id: string }>();
  return <OwnedGame gameId={params.id}>{(game) => <BugInbox game={game} />}</OwnedGame>;
}
