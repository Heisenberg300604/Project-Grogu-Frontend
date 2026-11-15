"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";

import type { Game } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

function CopyRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ title: "Couldn't copy", description: "Select the text and copy it manually.", tone: "info" });
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">{label}</p>
      <div className="flex gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-md border-2 border-line bg-elevated px-3 py-2 font-mono text-xs">
          {value}
        </code>
        <Button type="button" size="icon" variant="secondary" onClick={copy} aria-label={`Copy ${label}`}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        </Button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * Links and an embeddable badge that send players from the game itself to its
 * Grogu page, where they can report bugs and leave reviews.
 */
export function ShareGamePanel({ game }: { game: Game }) {
  // The deployed origin, so the snippets work on any environment.
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- window is only known after mount
    setOrigin(window.location.origin);
  }, []);

  const pageUrl = `${origin}/games/${game.slug}`;
  const version = encodeURIComponent(game.buildVersion);
  const reportUrl = `${origin}/games/${game.slug}/report?src=badge&v=${version}`;
  const badgeUrl = `${origin}/badges/report-bugs.svg`;
  const html = `<a href="${reportUrl}" target="_blank" rel="noopener"><img src="${badgeUrl}" alt="Report a bug on Grogu" width="214" height="44"></a>`;
  const markdown = `[![Report a bug on Grogu](${badgeUrl})](${reportUrl})`;

  return (
    <section id="share" className="scroll-mt-24 space-y-5 rounded-xl border-2 border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Share2 className="size-4 text-secondary" aria-hidden /> Share and collect bug reports
          </h2>
          <p className="text-sm text-muted-foreground">
            Put the badge or link in your game, website or itch.io page. Players land on {game.title}&apos;s
            Grogu page, where they can report bugs (anonymously or signed in) and leave a review.
          </p>
        </div>
        <Button asChild size="sm" variant="ghost">
          <a href={`/games/${game.slug}`} target="_blank" rel="noopener">
            <ExternalLink aria-hidden /> Open public page
          </a>
        </Button>
      </div>

      {origin && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed border-border p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG preview of the embed */}
            <img src="/badges/report-bugs.svg" alt="Report a bug on Grogu" width={214} height={44} />
            <p className="text-xs text-muted-foreground">Preview of the badge.</p>
          </div>
          <CopyRow label="Public page" value={pageUrl} />
          <CopyRow
            label="Report-a-bug link"
            value={reportUrl}
            hint={`Opens the bug form with the version (${game.buildVersion}) filled in. Change v= when you ship a new build.`}
          />
          <CopyRow label="Badge (HTML)" value={html} hint="For a browser game or website." />
          <CopyRow label="Badge (Markdown)" value={markdown} hint="For itch.io, GitHub or a devlog." />
        </div>
      )}
    </section>
  );
}
