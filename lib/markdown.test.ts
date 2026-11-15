import { describe, expect, it } from "vitest";

import { looksLikeMarkdown, markdownToPlainText, parseInline, parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("reads headings, paragraphs and lists", () => {
    const blocks = parseMarkdown("# Bharat Rail\n\nDrive **India**.\n\n- Routes\n- Weather\n\n1. One\n2. Two");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "list", "list"]);
    expect(blocks[0]).toMatchObject({ type: "heading", level: 1 });
    expect(blocks[2]).toMatchObject({ ordered: false });
    expect(blocks[3]).toMatchObject({ ordered: true, start: 1 });
  });

  it("keeps single line breaks inside a paragraph", () => {
    const [p] = parseMarkdown("Drive India.\nFeel every mile.");
    expect(p).toMatchObject({ type: "paragraph" });
    expect(p.type === "paragraph" && p.children.some((n) => n.type === "br")).toBe(true);
  });

  it("reads quotes, code blocks and rules", () => {
    const types = parseMarkdown("> quoted\n\n```\nlet x = 1;\n```\n\n---").map((b) => b.type);
    expect(types).toEqual(["quote", "code", "rule"]);
  });

  it("does not treat a lone asterisk or hashtag word as formatting", () => {
    expect(parseMarkdown("#hashtag and 5 * 3")).toEqual([
      { type: "paragraph", children: [{ type: "text", text: "#hashtag and 5 * 3" }] },
    ]);
  });
});

describe("parseInline", () => {
  it("reads bold, italic, code and strike", () => {
    expect(parseInline("**b** *i* `c` ~~s~~").map((n) => n.type)).toEqual([
      "strong", "text", "em", "text", "code", "text", "del",
    ]);
  });

  it("keeps snake_case words intact", () => {
    expect(parseInline("use max_speed_kmh here")).toEqual([{ type: "text", text: "use max_speed_kmh here" }]);
  });

  it("only links http(s) and mailto", () => {
    expect(parseInline("[ok](https://x.test)")[0]).toMatchObject({ type: "link", href: "https://x.test" });
    expect(parseInline("[bad](javascript:alert(1))")[0]).toMatchObject({ type: "text" });
  });

  it("links bare URLs without the trailing full stop", () => {
    const nodes = parseInline("Play at https://rail.example.com/play.");
    expect(nodes[1]).toMatchObject({ type: "link", href: "https://rail.example.com/play" });
  });

  it("keeps HTML as text", () => {
    expect(parseInline("<script>alert(1)</script>")).toEqual([
      { type: "text", text: "<script>alert(1)</script>" },
    ]);
  });
});

describe("markdownToPlainText", () => {
  it("strips the symbols and joins blocks", () => {
    expect(markdownToPlainText("## Features\n\n- **Routes**\n- *Weather*")).toBe("Features Routes · Weather");
  });

  it("cuts at a word boundary", () => {
    expect(markdownToPlainText("one two three four five six", 15)).toBe("one two three…");
  });
});

describe("looksLikeMarkdown", () => {
  it("spots README-style text", () => {
    expect(looksLikeMarkdown("# Title\nText")).toBe(true);
    expect(looksLikeMarkdown("Some **bold** text")).toBe(true);
    expect(looksLikeMarkdown("- one\n- two")).toBe(true);
  });

  it("ignores ordinary prose", () => {
    expect(looksLikeMarkdown("Drive India. Feel every mile! 5 * 3 = 15 #trains")).toBe(false);
  });
});
