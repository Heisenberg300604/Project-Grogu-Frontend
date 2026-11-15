"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bug, ChevronDown, ExternalLink, Mail, Monitor, Sparkles, Tag } from "lucide-react";

import type { BugReport, BugStatus, Game } from "@/lib/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { BUG_CONFIRMED_STATUSES, BUG_SEVERITY_META, BUG_STATUS_META } from "@/lib/constants";
import { gameFeedbackService, ServiceError } from "@/lib/services";
import { useRemote } from "@/lib/hooks/use-remote";
import { useReputationRules } from "@/lib/hooks/use-grogu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/states";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/layout/page-header";
import { MediaGallery } from "@/components/uploads/media-gallery";

type Filter = "open" | "new" | "fixed" | "closed" | "all";

const FILTERS: Array<{ value: Filter; label: string; match: (s: BugStatus) => boolean }> = [
  { value: "open", label: "Open", match: (s) => s === "new" || s === "confirmed" || s === "in-progress" },
  { value: "new", label: "New", match: (s) => s === "new" },
  { value: "fixed", label: "Fixed", match: (s) => s === "fixed" },
  { value: "closed", label: "Won't fix / duplicate", match: (s) => s === "wont-fix" || s === "duplicate" },
  { value: "all", label: "All", match: () => true },
];

const STATUSES = Object.keys(BUG_STATUS_META) as BugStatus[];
const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

function BugRow({
  bug,
  others,
  rewardAmount,
  onSaved,
}: {
  bug: BugReport;
  others: BugReport[];
  rewardAmount: number;
  onSaved: (bug: BugReport) => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(bug.status === "new");
  const [status, setStatus] = useState<BugStatus>(bug.status);
  const [note, setNote] = useState(bug.developerNote);
  const [duplicateOf, setDuplicateOf] = useState<string>(bug.duplicateOf ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const severity = BUG_SEVERITY_META[bug.severity];
  const dirty =
    status !== bug.status || note !== bug.developerNote || (status === "duplicate" && duplicateOf !== (bug.duplicateOf ?? ""));
  const willAward =
    !bug.anonymous &&
    rewardAmount > 0 &&
    !bug.reputationAwarded &&
    BUG_CONFIRMED_STATUSES.includes(status) &&
    !BUG_CONFIRMED_STATUSES.includes(bug.status);

  async function save() {
    setError(null);
    if (status === "duplicate" && !duplicateOf) {
      setError("Pick the original report.");
      return;
    }
    setSaving(true);
    try {
      const saved = await gameFeedbackService.updateBug(bug.id, {
        status,
        developerNote: note,
        ...(status === "duplicate" ? { duplicateOf } : {}),
      });
      onSaved(saved);
      toast({
        title: `Marked ${BUG_STATUS_META[saved.status].label.toLowerCase()}`,
        description:
          saved.reputationAwarded && !bug.reputationAwarded
            ? `${saved.reporterName} earned +${saved.reputationAwarded} reputation.`
            : saved.anonymous
              ? undefined
              : `${saved.reporterName} has been notified.`,
        tone: "success",
      });
    } catch (e) {
      setError(e instanceof ServiceError ? e.message : "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="overflow-hidden rounded-xl border-2 border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-elevated"
      >
        <span
          className={cn(
            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border-2 border-line",
            bug.severity === "critical" ? "bg-coral" : bug.severity === "high" ? "bg-gold" : "bg-elevated",
          )}
          aria-hidden
        >
          <Bug className="size-4 text-ink" />
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block font-semibold leading-snug">{bug.title}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge tone={BUG_STATUS_META[bug.status].tone}>{BUG_STATUS_META[bug.status].label}</Badge>
            <Badge tone={severity.tone}>{severity.label}</Badge>
            {bug.source === "badge" && <Badge tone="outline">From in-game link</Badge>}
            <span>
              {bug.reporterName}
              {bug.anonymous && " (anonymous)"} · {formatRelativeTime(bug.createdAt)}
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn("mt-1 size-4 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div className="space-y-5 border-t-2 border-dashed border-border p-4">
          <div className="space-y-3 text-sm">
            <p className="whitespace-pre-line leading-relaxed">{bug.description}</p>
            {bug.steps && (
              <div>
                <p className="text-label mb-1 text-subtle-foreground">Steps to reproduce</p>
                <p className="whitespace-pre-line text-muted-foreground">{bug.steps}</p>
              </div>
            )}
            <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
              {bug.platform && (
                <div className="flex items-center gap-1.5">
                  <Monitor className="size-3.5" aria-hidden />
                  <dt className="sr-only">Device</dt>
                  <dd>{bug.platform}</dd>
                </div>
              )}
              {bug.buildVersion && (
                <div className="flex items-center gap-1.5">
                  <Tag className="size-3.5" aria-hidden />
                  <dt className="sr-only">Build</dt>
                  <dd>Build {bug.buildVersion}</dd>
                </div>
              )}
              {bug.contactEmail && (
                <div className="flex items-center gap-1.5">
                  <Mail className="size-3.5" aria-hidden />
                  <dt className="sr-only">Contact</dt>
                  <dd>
                    <a
                      href={`mailto:${bug.contactEmail}?subject=${encodeURIComponent(`Your bug report: ${bug.title}`)}`}
                      className="text-secondary underline-offset-2 hover:underline"
                    >
                      {bug.contactEmail}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            {bug.media.length > 0 && <MediaGallery media={bug.media} />}
          </div>

          <div className="grid gap-4 rounded-lg border-2 border-line bg-elevated p-4 sm:grid-cols-2">
            <Field label="Status" htmlFor={`bug-status-${bug.id}`}>
              <Select value={status} onValueChange={(v) => setStatus(v as BugStatus)}>
                <SelectTrigger id={`bug-status-${bug.id}`}>
                  <SelectValue>{BUG_STATUS_META[status].label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {BUG_STATUS_META[s].label}: {BUG_STATUS_META[s].description.toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {status === "duplicate" && (
              <Field label="Duplicate of" htmlFor={`bug-dup-${bug.id}`}>
                <Select value={duplicateOf} onValueChange={setDuplicateOf}>
                  <SelectTrigger id={`bug-dup-${bug.id}`}>
                    <SelectValue placeholder="Pick the original report">
                      {others.find((o) => o.id === duplicateOf)?.title}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {others.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        #{o.id} {o.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <div className="sm:col-span-2">
              <Field
                label="Note to the reporter (optional)"
                htmlFor={`bug-note-${bug.id}`}
                hint={bug.anonymous ? "Anonymous reporters aren't notified." : "Sent with the status update."}
              >
                <Textarea
                  id={`bug-note-${bug.id}`}
                  rows={2}
                  value={note}
                  maxLength={2000}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Fixed in 0.6.1, thanks!"
                />
              </Field>
            </div>

            {willAward && (
              <p className="flex items-center gap-2 text-xs font-semibold text-success sm:col-span-2">
                <Sparkles className="size-3.5" aria-hidden />
                {bug.reporterName} earns +{rewardAmount} reputation for a confirmed bug.
              </p>
            )}
            {bug.reputationAwarded ? (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {bug.reporterName} earned +{bug.reputationAwarded} reputation for this report.
              </p>
            ) : null}

            {error && (
              <p className="text-sm font-semibold text-destructive sm:col-span-2" role="alert">
                {error}
              </p>
            )}

            <div className="sm:col-span-2">
              <Button size="sm" onClick={save} loading={saving} disabled={!dirty}>
                Save
              </Button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

/** The studio's inbox of bugs players reported from the game's public page. */
export function BugInbox({ game }: { game: Game }) {
  const [filter, setFilter] = useState<Filter>("open");
  const rules = useReputationRules();
  const rewardAmount = rules.find((r) => r.reason === "bug-confirmed")?.amount ?? 0;
  const remote = useRemote(
    `bugs:${game.id}`,
    () => gameFeedbackService.listBugs(game.id),
    "Couldn't load bug reports.",
  );
  const bugs = useMemo(() => remote.data ?? [], [remote.data]);

  const shown = useMemo(() => {
    const match = FILTERS.find((f) => f.value === filter)!.match;
    return bugs
      .filter((b) => match(b.status))
      .sort((a, b) =>
        a.status === "new" && b.status !== "new"
          ? -1
          : b.status === "new" && a.status !== "new"
            ? 1
            : SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
              b.createdAt.localeCompare(a.createdAt),
      );
  }, [bugs, filter]);

  function onSaved(saved: BugReport) {
    remote.setData((current) => current?.map((b) => (b.id === saved.id ? saved : b)));
  }

  return (
    <div className="space-y-8">
      <PageHeader
        breadcrumbs={[
          { label: "Games", href: "/developer/games" },
          { label: game.title, href: `/developer/games/${game.id}/edit` },
          { label: "Bug reports" },
        ]}
        title="Bug reports"
        description={`Bugs players reported for ${game.title} from its public page or your in-game link. Only you see them.`}
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href={`/developer/games/${game.id}/edit#share`}>
              <ExternalLink aria-hidden /> Get the report link
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter reports">
        {FILTERS.map((f) => {
          const count = bugs.filter((b) => f.match(b.status)).length;
          return (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors duration-[120ms]",
                filter === f.value ? "border-line bg-grape text-white" : "border-border hover:border-line",
              )}
            >
              {f.label} <span className="tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {remote.loading ? (
        <ListSkeleton count={3} />
      ) : remote.error && !remote.data ? (
        <ErrorState title="Couldn't load bug reports" description={remote.error} onRetry={remote.reload} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Bug}
          title={bugs.length === 0 ? "No bug reports yet" : "Nothing here"}
          description={
            bugs.length === 0
              ? "Share your game's report link or add the badge to your game, and reports will land here."
              : "No reports match this filter."
          }
          action={
            bugs.length === 0 ? (
              <Button asChild size="sm">
                <Link href={`/developer/games/${game.id}/edit#share`}>Share the report link</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {shown.map((bug) => (
            <BugRow
              key={bug.id}
              bug={bug}
              others={bugs.filter((b) => b.id !== bug.id && b.status !== "duplicate")}
              rewardAmount={rewardAmount}
              onSaved={onSaved}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
