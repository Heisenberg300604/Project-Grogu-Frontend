"use client";

import { Eye } from "lucide-react";

import { looksLikeMarkdown } from "@/lib/markdown";
import { Markdown } from "@/components/ui/markdown";

/**
 * Shown under a description box once the text contains Markdown (a pasted
 * README, say), so the author sees how it will look on the page.
 */
export function MarkdownPreview({ text }: { text: string }) {
  if (!looksLikeMarkdown(text)) return null;
  return (
    <div className="mt-2 rounded-lg border-2 border-dashed border-border bg-surface p-4">
      <p className="text-label mb-2 flex items-center gap-1.5 text-subtle-foreground">
        <Eye className="size-3.5" aria-hidden /> Preview: how it appears on the page
      </p>
      <Markdown text={text} className="text-sm" />
    </div>
  );
}
