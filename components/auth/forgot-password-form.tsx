"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { MailCheck } from "lucide-react";

import { authService, ServiceError } from "@/lib/services";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/components/auth/auth-card";

const schema = z.object({
  email: z.string().trim().email("Enter the email address you signed up with."),
});

type FormValues = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const [sent, setSent] = useState<{ email: string; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    try {
      setSent({ email, message: await authService.requestPasswordReset(email) });
    } catch (error) {
      setFormError(error instanceof ServiceError ? error.message : "Couldn't send the link. Please try again.");
    }
  });

  return (
    <AuthCard
      eyebrow="Lost your key?"
      title="Reset your password"
      description="Enter the email you signed up with and we'll send you a link to choose a new password."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-secondary underline-offset-2 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-4 rounded-xl border-2 border-line bg-surface p-5" role="status">
          <MailCheck className="size-8 text-success" aria-hidden />
          <p className="text-sm leading-relaxed">{sent.message}</p>
          <p className="text-xs text-muted-foreground">
            Sent to <span className="font-semibold text-foreground">{sent.email}</span>. Check your spam folder
            too. Nothing arrived?
          </p>
          <Button variant="secondary" size="sm" onClick={() => setSent(null)}>
            Try again
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <Field label="Email" htmlFor="forgot-email" error={errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              autoFocus
              aria-invalid={!!errors.email}
              {...register("email")}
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
            Send reset link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
