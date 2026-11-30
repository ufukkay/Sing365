"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "./ui";

export interface BannerFieldsValue {
  src: string;
  width: number;
  naturalWidth: number;
  naturalHeight: number;
  href: string;
  alt: string;
}

const MAX = 600;
const MIN = 120;
const input = "h-9 w-full rounded-md border border-border-input bg-bg px-3 text-sm text-text";

/** Banner image (uploaded like a logo), its width, link and alt text, with a preview. Posts src, width, naturalWidth, naturalHeight, href and alt. */
export function BannerFields({ initial }: { initial: BannerFieldsValue | null }) {
  const [v, setV] = useState<BannerFieldsValue | null>(initial);
  const [href, setHref] = useState(initial?.href ?? "");
  const [alt, setAlt] = useState(initial?.alt ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setError("");
    if (file.size > 512 * 1024) return setError("Görsel en fazla 512 KB olabilir.");
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    try {
      const res = await fetch("/api/signature-assets", { method: "POST", body });
      const a = (await res.json().catch(() => ({}))) as { url?: string; width?: number; height?: number; error?: string };
      if (!res.ok || !a.url || !a.width || !a.height) throw new Error(a.error ?? "Görsel yüklenemedi.");
      setV({ src: a.url, naturalWidth: a.width, naturalHeight: a.height, width: Math.min(MAX, a.width), href, alt });
    } catch (e) {
      setError(e instanceof Error ? e.message.replace("Logo", "Görsel") : "Görsel yüklenemedi.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const height = v ? Math.round((v.width * v.naturalHeight) / v.naturalWidth) : 0;
  return (
    <div className="grid gap-3">
      {v && (
        <>
          <input type="hidden" name="src" value={v.src} />
          <input type="hidden" name="width" value={v.width} />
          <input type="hidden" name="naturalWidth" value={v.naturalWidth} />
          <input type="hidden" name="naturalHeight" value={v.naturalHeight} />
          <div className="overflow-x-auto rounded-md border border-border bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.src} alt={alt} width={v.width} height={height} style={{ width: v.width, height }} />
          </div>
          <label className="grid gap-1 text-sm font-medium">
            Genişlik: {v.width} px
            <input type="range" min={MIN} max={Math.min(MAX, Math.max(MIN, v.naturalWidth))} value={v.width} onChange={(e) => setV({ ...v, width: Number(e.target.value) })} className="accent-accent" />
          </label>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif" className="sr-only" id="banner-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
          <ImagePlus aria-hidden className="size-4" /> {busy ? "Yükleniyor..." : v ? "Görseli değiştir" : "Görsel yükle"}
        </Button>
        <span className="text-xs text-text-muted">PNG, JPEG veya GIF, en fazla 512 KB. 600 px genişlik çoğu e-postada iyi görünür.</span>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">
          Tıklanınca açılacak adres
          <input name="href" type="url" value={href} onChange={(e) => setHref(e.target.value)} placeholder="https://..." pattern="https://.+" className={input} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Görsel açıklaması (görsel açılmazsa görünür)
          <input name="alt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} placeholder="Örn. Fuarda standımıza bekleriz" className={input} />
        </label>
      </div>
    </div>
  );
}

/** Start and end dates in the admin's own time zone, posted as ISO instants (activeFrom/activeUntil). */
export function CampaignDates({ from, until }: { from: string | null; until: string | null }) {
  const day = (iso: string | null, end = false) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (end) d.setMilliseconds(d.getMilliseconds() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const [start, setStart] = useState(day(from));
  const [end, setEnd] = useState(day(until, true));
  // The end date is inclusive: the banner stops at the start of the next day.
  const startIso = start ? new Date(`${start}T00:00`).toISOString() : "";
  const endIso = end ? (() => { const d = new Date(`${end}T00:00`); d.setDate(d.getDate() + 1); return d.toISOString(); })() : "";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="activeFrom" value={startIso} />
      <input type="hidden" name="activeUntil" value={endIso} />
      <label className="grid gap-1 text-sm font-medium">
        Başlangıç (boşsa hemen)
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={input} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Bitiş (dahil; boşsa süresiz)
        <input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} className={input} />
      </label>
    </div>
  );
}

/** A campaign's period in the viewer's own time zone (dates were picked in the admin's browser). */
export function CampaignPeriod({ from, until }: { from: string | null; until: string | null }) {
  const fmt = (d: Date) => d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  // activeUntil is exclusive (start of the day after the last day).
  const start = from ? new Date(from) : null;
  const last = until ? new Date(new Date(until).getTime() - 1) : null;
  const text = start && last ? `${fmt(start)} – ${fmt(last)}` : start ? `${fmt(start)} tarihinden itibaren` : last ? `${fmt(last)} tarihine kadar` : "Süresiz";
  return <span suppressHydrationWarning>{text}</span>;
}
