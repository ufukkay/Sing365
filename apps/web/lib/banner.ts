import { isSignatureImageUrl, type Layout } from "@sing365/render";

/** What the campaign editor stores; the layout is built from it. */
export interface BannerConfig {
  src: string;
  /** Shown width in pixels; the height follows the image's aspect ratio. */
  width: number;
  naturalWidth: number;
  naturalHeight: number;
  href: string;
  alt: string;
}

export const BANNER_MAX_WIDTH = 600;
export const BANNER_MIN_WIDTH = 120;

export function bannerLayout(c: BannerConfig): Layout {
  const width = Math.round(Math.min(BANNER_MAX_WIDTH, Math.max(BANNER_MIN_WIDTH, c.width)));
  const height = Math.max(1, Math.round((width * c.naturalHeight) / c.naturalWidth));
  return {
    version: 1,
    fontStack: "Arial, Helvetica, sans-serif",
    colors: { text: "#1f2937", link: "#0f766e" },
    elements: [
      { type: "spacer", height: 12 },
      { type: "image", src: c.src, alt: c.alt, width, height, ...(c.href ? { href: c.href } : {}) },
    ],
    builder: { kind: "banner", config: { ...c, width } },
  };
}

export function bannerConfig(layout: Layout): BannerConfig | null {
  const c = layout.builder?.kind === "banner" ? (layout.builder.config as Partial<BannerConfig>) : null;
  if (!c || typeof c.src !== "string" || !c.naturalWidth || !c.naturalHeight) return null;
  return { src: c.src, width: c.width ?? BANNER_MAX_WIDTH, naturalWidth: c.naturalWidth, naturalHeight: c.naturalHeight, href: c.href ?? "", alt: c.alt ?? "" };
}

/** Reads and checks the banner fields of the campaign form. */
export function submittedBanner(form: FormData): BannerConfig | null {
  const text = (k: string) => (typeof form.get(k) === "string" ? String(form.get(k)).trim() : "");
  const num = (k: string) => Number(text(k));
  const src = text("src");
  const href = text("href");
  const c: BannerConfig = { src, width: num("width"), naturalWidth: num("naturalWidth"), naturalHeight: num("naturalHeight"), href, alt: text("alt").slice(0, 200) };
  if (!isSignatureImageUrl(src)) return null;
  if (![c.width, c.naturalWidth, c.naturalHeight].every((v) => Number.isFinite(v) && v > 0 && v <= 4096)) return null;
  if (href && !/^https:\/\/[^\s]+$/i.test(href)) return null;
  return c;
}

export type BannerState = "draft" | "scheduled" | "live" | "ended";

export function bannerState(status: string, from: Date | string | null | undefined, until: Date | string | null | undefined, now = new Date()): BannerState {
  if (status !== "published") return "draft";
  if (from && new Date(from) > now) return "scheduled";
  if (until && new Date(until) <= now) return "ended";
  return "live";
}
