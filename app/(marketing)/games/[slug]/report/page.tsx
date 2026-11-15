import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicGamePage } from "@/data";
import { BugReportScreen } from "@/components/games/public/bug-report-screen";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicGamePage(slug);
  return {
    title: page ? `Report a bug in ${page.game.title}` : "Report a bug",
    robots: { index: false },
  };
}

/**
 * Studios link here from inside their game: `/games/{slug}/report?v=1.2.0&src=badge`.
 * `v` pre-fills the build version; `src=badge` records where the report came from.
 */
export default async function ReportBugPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string | string[]; src?: string | string[] }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = await getPublicGamePage(slug);
  // Unknown slug: a real 404. (undefined = API unreachable; the client retries.)
  if (page === null) notFound();
  const v = Array.isArray(query.v) ? query.v[0] : query.v;
  const src = Array.isArray(query.src) ? query.src[0] : query.src;

  return (
    <BugReportScreen
      slug={slug}
      initialPage={page}
      build={v?.slice(0, 64)}
      fromBadge={src === "badge"}
    />
  );
}
