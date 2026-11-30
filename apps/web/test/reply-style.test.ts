import { describe, expect, it } from "vitest";
import { layoutForMessage, render, type Layout } from "@sing365/render";
import { hasShortReply, withShortReply } from "../lib/reply-style";

const design: Layout = {
  version: 1, fontStack: "Arial", colors: { text: "#111111", link: "#0f766e" },
  elements: [{ type: "text", text: "{{display_name}}" }, { type: "text", text: "Uzun adres ve yasal metin" }],
};

describe("short reply version", () => {
  it("adds and removes a short version for any design", () => {
    const short = withShortReply(design, true);
    expect(hasShortReply(short)).toBe(true);
    const out = render(layoutForMessage(short, { reply: true, external: true }), { display_name: "Ayşe Yılmaz", job_title: "Müdür", email: "ayse@ornekfirma.com" });
    expect(out.html).toContain("Ayşe Yılmaz");
    expect(out.html).not.toContain("Uzun adres");
    expect(out.text).not.toMatch(/·\s*$/m);
    expect(hasShortReply(withShortReply(short, false))).toBe(false);
    expect(withShortReply(design, false)).toBe(design);
  });
});
