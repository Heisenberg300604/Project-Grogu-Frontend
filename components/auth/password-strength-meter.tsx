"use client";

import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { PasswordChecks, PasswordStrength } from "@/lib/password-strength";

const SEGMENT_FILL: Record<number, string> = {
  0: "bg-destructive",
  1: "bg-destructive",
  2: "bg-warning",
  3: "bg-info",
  4: "bg-success",
};

const LABEL_TEXT: Record<number, string> = {
  0: "text-destructive",
  1: "text-destructive",
  2: "text-warning",
  3: "text-info",
  4: "text-success",
};

const CHECK_LABELS: { key: keyof PasswordChecks; label: string }[] = [
  { key: "length8", label: "8+ characters" },
  { key: "lowerUpper", label: "Upper & lower case" },
  { key: "number", label: "A number" },
  { key: "symbol", label: "A symbol" },
  { key: "notCommon", label: "Not a common password" },
  { key: "notPersonal", label: "Not your name or email" },
];

/** Four-segment strength bar, the rating, a checklist, and the top tip. */
export function PasswordStrengthMeter({
  strength,
  id,
}: {
  strength: PasswordStrength;
  id?: string;
}) {
  const { score, label, checks, feedback } = strength;
  // An empty field still shows the checklist, but no rating yet.
  const filled = score === 0 ? 1 : score;

  return (
    <div id={id} className="mt-1 space-y-2">
      <div className="flex items-center gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden>
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={cn(
                "h-2 rounded-sm border-2 border-line transition-colors duration-150",
                segment <= filled ? SEGMENT_FILL[score] : "bg-muted",
              )}
            />
          ))}
        </div>
        <p
          className={cn("min-w-16 text-right text-xs font-bold", LABEL_TEXT[score])}
          aria-live="polite"
        >
          <span className="sr-only">Password strength: </span>
          {label}
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {CHECK_LABELS.map(({ key, label: text }) => {
          const ok = checks[key];
          return (
            <li
              key={key}
              className={cn(
                "flex items-center gap-1.5",
                ok ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {ok ? (
                <Check className="size-3.5 shrink-0 text-success" aria-hidden />
              ) : (
                <X className="size-3.5 shrink-0" aria-hidden />
              )}
              <span>
                {text}
                <span className="sr-only">{ok ? " (done)" : " (missing)"}</span>
              </span>
            </li>
          );
        })}
      </ul>

      {feedback.length > 0 && (
        <p className="text-xs text-muted-foreground">{feedback[0]}</p>
      )}
    </div>
  );
}
