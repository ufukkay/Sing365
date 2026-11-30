import type { Element, Layout } from "@sing365/render";
import { parseVisualLayout } from "./visual-signature";

/** Whether replies and forwards get the shorter version of this signature. */
export function hasShortReply(layout: Layout): boolean {
  if (layout.builder?.kind === "quick") return (layout.builder.config as { replyStyle?: string })?.replyStyle === "short";
  return Boolean(layout.reply?.length);
}

/** A short version for any design: name, title and company, one phone and the address. Empty parts drop out. */
function autoShortReply(layout: Layout): Element[] {
  const accent = layout.colors.link;
  return [
    { type: "text", text: "{{display_name}}", style: { size: 13, bold: true, color: accent } },
    { type: "text", text: "{{job_title}} · {{company_name}}", style: { size: 12 } },
    { type: "text", text: "{{business_phone}} · {{email}}", style: { size: 12, color: layout.colors.muted ?? layout.colors.text } },
  ];
}

/** The layout with the short reply version switched on or off. Quick-editor designs are rebuilt from their own choices. */
export function withShortReply(layout: Layout, short: boolean): Layout {
  if (hasShortReply(layout) === short) return layout;
  if (layout.builder?.kind === "quick") {
    const config = { ...(layout.builder.config as object), replyStyle: short ? "short" : "full" };
    const parsed = parseVisualLayout({ ...layout, builder: { kind: "quick", config } });
    return parsed.layout ?? layout;
  }
  const { reply: _drop, ...rest } = layout;
  return short ? { ...rest, reply: autoShortReply(layout) } : rest;
}
