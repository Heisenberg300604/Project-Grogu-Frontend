import * as React from "react";

import { cn } from "@/lib/utils";
import { type Block, type Inline, parseMarkdown } from "@/lib/markdown";

function renderInline(nodes: Inline[], keyPrefix = ""): React.ReactNode[] {
  return nodes.map((node, i) => {
    const key = `${keyPrefix}${i}`;
    switch (node.type) {
      case "text":
        return <React.Fragment key={key}>{node.text}</React.Fragment>;
      case "br":
        return <br key={key} />;
      case "strong":
        return (
          <strong key={key} className="font-bold text-foreground">
            {renderInline(node.children, `${key}-`)}
          </strong>
        );
      case "em":
        return <em key={key}>{renderInline(node.children, `${key}-`)}</em>;
      case "del":
        return <del key={key}>{renderInline(node.children, `${key}-`)}</del>;
      case "code":
        return (
          <code key={key} className="rounded border border-border bg-elevated px-1 py-0.5 font-mono text-[0.85em]">
            {node.text}
          </code>
        );
      case "link":
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="font-semibold text-secondary underline underline-offset-2 hover:no-underline"
          >
            {renderInline(node.children, `${key}-`)}
          </a>
        );
    }
  });
}

const HEADING_CLASS: Record<number, string> = {
  1: "font-display text-2xl font-extrabold text-foreground",
  2: "font-display text-xl font-extrabold text-foreground",
  3: "font-display text-lg font-bold text-foreground",
  4: "text-base font-bold text-foreground",
  5: "text-sm font-bold text-foreground",
  6: "text-sm font-bold uppercase tracking-wide text-foreground",
};

/**
 * Page headings already use h1/h2, so Markdown headings start at h3 to keep
 * the document outline sensible; the visual size still follows the # count.
 */
function headingTag(level: number): "h3" | "h4" | "h5" | "h6" {
  return (["h3", "h3", "h4", "h5", "h6", "h6"] as const)[level - 1];
}

function renderBlocks(blocks: Block[], keyPrefix = ""): React.ReactNode[] {
  return blocks.map((block, i) => {
    const key = `${keyPrefix}${i}`;
    switch (block.type) {
      case "heading": {
        const Tag = headingTag(block.level);
        return (
          <Tag key={key} className={cn(HEADING_CLASS[block.level], "mt-5 first:mt-0")}>
            {renderInline(block.children, `${key}-`)}
          </Tag>
        );
      }
      case "paragraph":
        return <p key={key}>{renderInline(block.children, `${key}-`)}</p>;
      case "list": {
        const items = block.items.map((item, j) => <li key={j}>{renderInline(item, `${key}-${j}-`)}</li>);
        return block.ordered ? (
          <ol key={key} start={block.start} className="list-decimal space-y-1 pl-6 marker:font-bold marker:text-secondary">
            {items}
          </ol>
        ) : (
          <ul key={key} className="list-disc space-y-1 pl-6 marker:text-secondary">
            {items}
          </ul>
        );
      }
      case "quote":
        return (
          <blockquote key={key} className="space-y-2 border-l-4 border-secondary pl-4 italic">
            {renderBlocks(block.children, `${key}-`)}
          </blockquote>
        );
      case "code":
        return (
          <pre key={key} className="overflow-x-auto rounded-lg border-2 border-line bg-elevated p-3 font-mono text-xs leading-relaxed text-foreground">
            <code>{block.text}</code>
          </pre>
        );
      case "rule":
        return <hr key={key} className="border-t-2 border-dashed border-border" />;
    }
  });
}

/**
 * Renders a studio's text (a pasted README, a playtest description) with its
 * Markdown formatting. Plain text renders as plain paragraphs, so it is safe to
 * use for any long free text. Builds React elements only: HTML in the text is
 * shown as text, and only http(s)/mailto links are made clickable.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = React.useMemo(() => parseMarkdown(text), [text]);
  if (blocks.length === 0) return null;
  return (
    <div className={cn("space-y-3 break-words text-base leading-relaxed text-muted-foreground", className)}>
      {renderBlocks(blocks)}
    </div>
  );
}
