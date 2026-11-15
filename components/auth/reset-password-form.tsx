"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { CheckCircle2, Eye, EyeOff, LinkIcon } from "lucide-react";

import { MIN_ACCEPTED_SCORE, scorePassword } from "@/lib/password-strength";
import { authService, ServiceError } from "@/lib/services";
import { useGroguStore } from "@/lib/store/grogu-store";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";

const schema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters.").max(128, "Use at most 128 characters."),
    confirm: z.string(),
  })
  .superRefine((value, ctx) => {
    if (value.password.length >= 8 && scorePassword(value.password, []).score < MIN_ACCEPTED_SCORE) {
      ctx.addIssue({ code: "custom", path: ["password"], message: "Choose a stronger password — see the tips below." });
    }
    if (value.confirm !== value.password) {
      ctx.addIssue({ code: "custom", path: ["confirm"], message: "The passwords don't match." });
    }
  });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordForm({ token }: { token: string | undefined }) {
  const [show, setShow] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });
  const password = useWatch({ control, name: "password" }) ?? "";

  const onSubmit = handleSubmit(async (values) => {
    if (!token) return;
    setFormError(null);
    try {
      const message = await authService.resetPassword(token, values.password);
      // Every session was signed out on the server, including this browser's.
      useGroguStore.getState().setSession(null);
      setDone(message);
    } catch (error) {
      setFormError(error instanceof ServiceError ? error.message : "Couldn't change the password. Please try again.");
    }
  });

  const footer = (
    <>
      Need a new link?{" "}
      <Link href="/forgot-password" className="font-semibold text-secondary underline-offset-2 hover:underline">
        Request one
      </Link>
    </>
  );

  if (!token) {
    return (
      <AuthCard eyebrow="Reset password" title="This link isn't complete" description="Open the link from your email again, or ask for a new one." footer={footer}>
        <p className="flex items-center gap-2 rounded-xl border-2 border-line bg-surface p-4 text-sm">
          <LinkIcon className="size-4 shrink-0" aria-hidden /> The reset code is missing from the address.
        </p>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard eyebrow="All set" title="Password changed" description={done} footer={footer}>
        <div className="space-y-4 rounded-xl border-2 border-line bg-surface p-5" role="status">
          <CheckCircle2 className="size-8 text-success" aria-hidden />
          <p className="text-sm text-muted-foreground">You&apos;ve been signed out everywhere else, for safety.</p>
          <Button asChild className="w-full">
            <Link href="/login">Log in</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      eyebrow="Reset password"
      title="Choose a new password"
      description="The link works once, for 30 minutes after you asked for it."
      footer={footer}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="New password" htmlFor="reset-password" error={errors.password?.message}>
          <div className="relative">
            <Input
              id="reset-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              autoFocus
              className="pr-11"
              aria-invalid={!!errors.password}
              aria-describedby="reset-strength"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
            >
              {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          <PasswordStrengthMeter id="reset-strength" strength={scorePassword(password, [])} />
        </Field>
        <Field label="Confirm new password" htmlFor="reset-confirm" error={errors.confirm?.message}>
          <Input
            id="reset-confirm"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...register("confirm")}
          />
        </Field>
        {formError && (
          <p
            className="rounded-lg border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive"
            role="alert"
          >
            {formError}
          </p>
        )}
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Change password
        </Button>
      </form>
    </AuthCard>
  );
}
