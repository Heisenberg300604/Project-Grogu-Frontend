import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicGamePage } from "@/data";
import { PublicGameView } from "@/components/games/public/public-game-view";
import { markdownToPlainText } from "@/lib/markdown";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicGamePage(slug);
  if (!page) return { title: "Game" };
  return {
    title: page.game.title,
    description: page.game.tagline || markdownToPlainText(page.game.description, 160),
  };
}

export default async function PublicGamePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPublicGamePage(slug);
  // Unknown slug: a real 404. (undefined = API unreachable; the client retries.)
  if (page === null) notFound();
  return <PublicGameView slug={slug} initialPage={page} />;
}
