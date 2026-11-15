/**
 * A small Markdown reader for text studios paste in (a game's README, a
 * playtest description). It turns the text into plain data that
 * `components/ui/markdown.tsx` renders as React elements, so no HTML from the
 * text is ever injected into the page.
 *
 * Supported: headings (#), paragraphs, line breaks, **bold**, *italic*,
 * `code`, ~~strike~~, [links](https://…), bullet and numbered lists,
 * > quotes, ``` code blocks ``` and --- rules. Images are shown as links
 * (studios' text never embeds remote images). Raw HTML stays literal text.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "del"; children: Inline[] }
  | { type: "code"; text: string }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "br" };

export type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: Inline[][] }
  | { type: "quote"; children: Block[] }
  | { type: "code"; text: string }
  | { type: "rule" };

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const ORDERED = /^\s*(\d{1,9})[.)]\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const FENCE = /^\s*(```|~~~)/;
const QUOTE = /^\s*>\s?(.*)$/;

/** Only http(s) and mailto links become links; anything else stays text. */
function safeHref(raw: string): string | null {
  const href = raw.trim();
  return /^(https?:\/\/|mailto:)\S+$/i.test(href) ? href : null;
}

/* -------------------------------------------------------------------------- */
/*  Inline                                                                     */
/* -------------------------------------------------------------------------- */

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ type: "text", text });
    text = "";
  };

  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);

    // Backslash escape: \* shows a literal asterisk.
    if (rest[0] === "\\" && rest.length > 1 && /[\\`*_{}[\]()#+\-.!~>]/.test(rest[1])) {
      text += rest[1];
      i += 2;
      continue;
    }

    // Hard line break inside a paragraph.
    if (rest[0] === "\n") {
      flush();
      out.push({ type: "br" });
      i += 1;
      continue;
    }

    const code = /^(`+)([\s\S]*?[^`])\1(?!`)/.exec(rest);
    if (code) {
      flush();
      out.push({ type: "code", text: code[2].trim() });
      i += code[0].length;
      continue;
    }

    // [text](url) and ![alt](url). Images are shown as links to the image.
    const link = /^!?\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/.exec(rest);
    if (link) {
      const href = safeHref(link[2]);
      const label = link[1] || link[2];
      flush();
      if (href) out.push({ type: "link", href, children: parseInline(label) });
      else out.push(...parseInline(label));
      i += link[0].length;
      continue;
    }

    // Bare URL.
    const url = /^https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/.exec(rest);
    if (url && (i === 0 || /[\s(]/.test(source[i - 1]))) {
      flush();
      out.push({ type: "link", href: url[0], children: [{ type: "text", text: url[0] }] });
      i += url[0].length;
      continue;
    }

    const strong = /^(\*\*|__)(?=\S)([\s\S]*?\S)\1(?![*_])/.exec(rest);
    if (strong) {
      flush();
      out.push({ type: "strong", children: parseInline(strong[2]) });
      i += strong[0].length;
      continue;
    }

    const del = /^~~(?=\S)([\s\S]*?\S)~~/.exec(rest);
    if (del) {
      flush();
      out.push({ type: "del", children: parseInline(del[1]) });
      i += del[0].length;
      continue;
    }

    // *em* anywhere; _em_ only at word boundaries, so snake_case stays intact.
    const em =
      /^\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/.exec(rest) ??
      (i === 0 || !/\w/.test(source[i - 1]) ? /^_(?=\S)([\s\S]*?\S)_(?!\w)/.exec(rest) : null);
    if (em) {
      flush();
      out.push({ type: "em", children: parseInline(em[1]) });
      i += em[0].length;
      continue;
    }

    text += rest[0];
    i += 1;
  }

  flush();
  return out;
}

/* -------------------------------------------------------------------------- */
/*  Blocks                                                                     */
/* -------------------------------------------------------------------------- */

export function parseMarkdown(source: string): Block[] {
  const lines = (source ?? "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  const isBlank = (line: string | undefined) => line === undefined || line.trim() === "";
  const startsBlock = (line: string) =>
    HEADING.test(line) || BULLET.test(line) || ORDERED.test(line) || RULE.test(line) ||
    FENCE.test(line) || QUOTE.test(line);

  while (i < lines.length) {
    const line = lines[i];

    if (isBlank(line)) {
      i++;
      continue;
    }

    if (FENCE.test(line)) {
      const fence = FENCE.exec(line)![1];
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) body.push(lines[i++]);
      i++; // closing fence (or end of text)
      blocks.push({ type: "code", text: body.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        children: parseInline(heading[2]),
      });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) body.push(QUOTE.exec(lines[i++])![1]);
      blocks.push({ type: "quote", children: parseMarkdown(body.join("\n")) });
      continue;
    }

    if (BULLET.test(line) || ORDERED.test(line)) {
      const ordered = ORDERED.test(line) && !BULLET.test(line);
      const pattern = ordered ? ORDERED : BULLET;
      const start = ordered ? Number(ORDERED.exec(line)![1]) : 1;
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const match = pattern.exec(current);
        if (match) {
          items.push(ordered ? match[2] : match[1]);
          i++;
        } else if (!isBlank(current) && /^\s{2,}\S/.test(current) && items.length) {
          // An indented continuation line belongs to the previous item.
          items[items.length - 1] += "\n" + current.trim();
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: "list", ordered, start, items: items.map(parseInline) });
      continue;
    }

    // Paragraph: consecutive lines until a blank line or another block starts.
    const body: string[] = [line.trim()];
    i++;
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines[i])) body.push(lines[i++].trim());
    blocks.push({ type: "paragraph", children: parseInline(body.join("\n")) });
  }

  return blocks;
}

/* -------------------------------------------------------------------------- */
/*  Plain text                                                                 */
/* -------------------------------------------------------------------------- */

function inlineText(nodes: Inline[]): string {
  return nodes
    .map((n) => (n.type === "text" || n.type === "code" ? n.text : n.type === "br" ? " " : inlineText(n.children)))
    .join("");
}

function blockText(block: Block): string {
  switch (block.type) {
    case "heading":
    case "paragraph":
      return inlineText(block.children);
    case "list":
      return block.items.map(inlineText).join(" · ");
    case "quote":
      return block.children.map(blockText).join(" ");
    case "code":
      return block.text;
    case "rule":
      return "";
  }
}

/**
 * The text without Markdown symbols, on one line, for cards, page headers and
 * link previews. `maxLength` cuts at a word boundary and adds an ellipsis.
 */
export function markdownToPlainText(source: string, maxLength?: number): string {
  const text = parseMarkdown(source)
    .map(blockText)
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!maxLength || text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > maxLength * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Whether text uses Markdown syntax, so a form can offer a formatted preview. */
export function looksLikeMarkdown(source: string): boolean {
  return /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s|```)|\*\*[^*\n]+\*\*|__[^_\n]+__|\[[^\]]+\]\([^)]+\)|`[^`\n]+`/.test(
    source ?? "",
  );
}
