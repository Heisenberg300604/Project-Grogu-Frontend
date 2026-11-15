"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowDownLeft, ArrowUpRight, Banknote, FlaskConical, Info, Wallet } from "lucide-react";

import type { PlaytestWithRelations } from "@/lib/types";
import { formatRelativeTime, formatRupees } from "@/lib/utils";
import { paymentsService, ServiceError } from "@/lib/services";
import { useRemote } from "@/lib/hooks/use-remote";
import { useSession } from "@/lib/hooks/use-session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

/** Match grogu_payment_order_prepare. */
const MIN_FUNDING = 100;
const MAX_FUNDING = 500_000;

const schema = z.object({
  amount: z
    .number({ error: "Enter an amount in rupees." })
    .int("Use whole rupees.")
    .min(MIN_FUNDING, `Add at least ${formatRupees(MIN_FUNDING)}.`)
    .max(MAX_FUNDING, `Add at most ${formatRupees(MAX_FUNDING)} at a time.`),
});

type FormValues = z.infer<typeof schema>;

function suggestedAmount(playtest: PlaytestWithRelations): number {
  const perReview = playtest.cashReward ?? 0;
  const balance = playtest.rewardPool?.balance ?? 0;
  if (perReview <= 0) return 1000;
  const wanted = perReview * Math.max(1, playtest.maxTesters) - balance;
  return Math.min(MAX_FUNDING, Math.max(MIN_FUNDING, Math.ceil(wanted / 100) * 100));
}

function AddFundsDialog({
  playtest,
  open,
  testMode,
  onOpenChange,
  onPaid,
}: {
  playtest: PlaytestWithRelations;
  open: boolean;
  testMode: boolean;
  onOpenChange: (open: boolean) => void;
  onPaid: () => void;
}) {
  const toast = useToast();
  const { user } = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: suggestedAmount(playtest) },
  });

  const perReview = playtest.cashReward ?? 0;
  const presets = perReview > 0 ? [1, 5, playtest.maxTesters].map((n) => n * perReview) : [500, 1000, 5000];

  const onSubmit = handleSubmit(async ({ amount }) => {
    if (!user) return;
    setFormError(null);
    try {
      const order = await paymentsService.createOrder(playtest.id, amount);
      // Hand the screen to Razorpay; our dialog would sit on top of it otherwise.
      onOpenChange(false);
      const outcome = await paymentsService.openCheckout(order, user);
      if (outcome.status === "paid") {
        toast({
          title: `${formatRupees(order.amount)} added to the pool`,
          description: `Balance: ${formatRupees(outcome.capture.rewardPool.balance)}.`,
          tone: "success",
        });
        onPaid();
      } else if (outcome.status === "failed") {
        toast({ title: "Payment didn't go through", description: outcome.message, tone: "info" });
      }
    } catch (error) {
      const message =
        error instanceof ServiceError ? error.message : "Couldn't start the payment. Please try again.";
      setFormError(message);
      // The dialog may already be closed if Checkout failed after opening.
      toast({ title: "Payment problem", description: message, tone: "info" });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add funds to the reward pool</DialogTitle>
            <DialogDescription>
              Cash rewards for approved reviews of {playtest.title} are paid from this pool. You pay
              securely with Razorpay (UPI, cards, netbanking).
            </DialogDescription>
          </DialogHeader>

          {testMode && (
            <p className="flex items-start gap-2 rounded-lg border-2 border-line bg-azure/20 p-3 text-xs">
              <FlaskConical className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Test mode: no real money moves. Use Razorpay&apos;s test card or the UPI id success@razorpay.
            </p>
          )}

          <Field
            label="Amount (₹)"
            htmlFor="pool-amount"
            hint={perReview > 0 ? `${formatRupees(perReview)} per approved review` : undefined}
            error={errors.amount?.message}
          >
            <Input
              id="pool-amount"
              type="number"
              inputMode="numeric"
              min={MIN_FUNDING}
              step={100}
              aria-invalid={!!errors.amount}
              {...register("amount", { valueAsNumber: true })}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            {[...new Set(presets)]
              .filter((v) => v >= MIN_FUNDING && v <= MAX_FUNDING)
              .map((value) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setValue("amount", value, { shouldValidate: true })}
                >
                  {formatRupees(value)}
                </Button>
              ))}
          </div>

          {formError && (
            <p
              className="rounded-md border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {formError}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              <Banknote aria-hidden /> Continue to payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The playtest's cash reward pool: what's been paid in, paid out and what
 * approvals can still spend, with a button to top it up through Razorpay.
 */
export function RewardPoolPanel({ playtest }: { playtest: PlaytestWithRelations }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const config = useRemote("payments-config", () => paymentsService.getPaymentsConfig(), "");
  const history = useRemote(
    `reward-pool:${playtest.id}`,
    () => paymentsService.getRewardPool(playtest.id),
    "Couldn't load the pool history.",
  );

  const pool = history.data?.pool ?? playtest.rewardPool ?? { funded: 0, paidOut: 0, balance: 0 };
  const perReview = playtest.cashReward ?? 0;
  const covers = perReview > 0 ? Math.floor(pool.balance / perReview) : null;
  const enabled = config.data?.enabled ?? false;
  const locked = playtest.status === "closed" || playtest.status === "archived";

  return (
    <section className="space-y-5 rounded-xl border-2 border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <Wallet className="size-4 text-secondary" aria-hidden /> Cash reward pool
            {config.data?.testMode && <Badge tone="info">Test mode</Badge>}
          </h3>
          <p className="text-sm text-muted-foreground">
            Approving a review with cash takes it from here. Testers see whether your listed cash reward is funded.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setDialogOpen(true)}
          disabled={!enabled || locked}
          title={!enabled ? "Payments aren't set up on this server yet." : undefined}
        >
          <Banknote aria-hidden /> Add funds
        </Button>
      </div>

      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border-2 border-line bg-border text-center [&>*]:bg-elevated [&>*]:px-2 [&>*]:py-3">
        <div>
          <dd className="font-display text-lg font-bold tabular-nums">{formatRupees(pool.balance)}</dd>
          <dt className="text-label mt-1 text-subtle-foreground">Available</dt>
        </div>
        <div>
          <dd className="font-display text-lg font-bold tabular-nums">{formatRupees(pool.funded)}</dd>
          <dt className="text-label mt-1 text-subtle-foreground">Paid in</dt>
        </div>
        <div>
          <dd className="font-display text-lg font-bold tabular-nums">{formatRupees(pool.paidOut)}</dd>
          <dt className="text-label mt-1 text-subtle-foreground">Paid to testers</dt>
        </div>
      </dl>

      {covers !== null && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Info className="size-4 shrink-0" aria-hidden />
          {covers === 0
            ? `Not enough for one ${formatRupees(perReview)} reward yet.`
            : `Covers ${covers} more ${covers === 1 ? "review" : "reviews"} at ${formatRupees(perReview)} each.`}
        </p>
      )}
      {!config.loading && !enabled && (
        <p className="text-xs text-muted-foreground">
          Payments aren&apos;t set up on this server yet, so the pool can&apos;t be topped up.
        </p>
      )}

      {history.data && history.data.entries.length > 0 && (
        <div className="space-y-2">
          <p className="text-label text-subtle-foreground">History</p>
          <ul className="divide-y-2 divide-dashed divide-border text-sm">
            {history.data.entries.slice(0, 8).map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 py-2">
                {entry.amount > 0 ? (
                  <ArrowDownLeft className="size-4 shrink-0 text-success" aria-hidden />
                ) : (
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {entry.kind === "funding"
                    ? "Added with Razorpay"
                    : entry.kind === "review-reward"
                      ? "Paid for an approved review"
                      : entry.note || "Adjustment"}
                </span>
                <span className="tabular-nums font-semibold">
                  {entry.amount > 0 ? "+" : "−"}
                  {formatRupees(Math.abs(entry.amount))}
                </span>
                <span className="hidden w-24 text-right text-xs text-subtle-foreground sm:block">
                  {formatRelativeTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dialogOpen && (
        <AddFundsDialog
          playtest={playtest}
          open={dialogOpen}
          testMode={config.data?.testMode ?? false}
          onOpenChange={setDialogOpen}
          onPaid={history.reload}
        />
      )}
    </section>
  );
}
