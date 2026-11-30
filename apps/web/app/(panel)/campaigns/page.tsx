import Link from "next/link";
import { CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import { CampaignPeriod } from "@/components/banner-fields";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { bannerConfig, bannerState, type BannerState } from "@/lib/banner";
import { assignmentCounts, describeTargeting, effectiveRules, namesFrom, toTargeting } from "@/lib/targeting";
import { deleteBannerAction } from "./actions";

export const metadata = { title: "Kampanyalar" };

const stateBadge: Record<BannerState, { tone: "success" | "warning" | "neutral" | "accent"; label: string }> = {
  live: { tone: "success", label: "Yayında" },
  scheduled: { tone: "accent", label: "Planlandı" },
  ended: { tone: "neutral", label: "Bitti" },
  draft: { tone: "neutral", label: "Taslak" },
};

const n = (x: number) => x.toLocaleString("tr-TR");
const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);

const linkButton = "inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-semibold hover:bg-surface";

export default async function CampaignsPage() {
  const { tenantId } = await requirePanel();
  const [tenant, templates, rules, groups, users] = await Promise.all([
    data.getTenant(tenantId), data.listTemplates(tenantId), data.listRules(tenantId), data.listGroups(tenantId), data.listUsers(tenantId, { limit: 5000 }),
  ]);
  const banners = templates.filter((t) => t.kind === "banner");
  const ruleOf = new Map(rules.map((r) => [r.templateId, r]));
  const names = namesFrom(groups, users, tenant?.settings.audiences);
  const reach = assignmentCounts(effectiveRules(rules, tenant?.settings.audiences).filter((r) => banners.some((b) => b.id === r.templateId)).map((r) => ({ ...r, activeFrom: null, activeUntil: null })), users, tenant?.domains ?? []);

  return (
    <>
      <PageHeader
        title="Kampanyalar"
        description="İmzanın altına belirli tarihlerde eklenen görseller: fuar, kampanya, bayram kutlaması. Bir postaya aynı anda en fazla bir kampanya görseli eklenir."
        actions={<Link href="/campaigns/edit" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-hover"><Plus aria-hidden className="size-4" /> Yeni kampanya</Link>}
      />
      <Card>
        {banners.length === 0 ? (
          <EmptyState title="Henüz kampanya yok" body="Bir görsel yükleyin, kimlere ve hangi tarihlerde ekleneceğini seçin." action={<Link href="/campaigns/edit" className={linkButton}><Plus aria-hidden className="size-4" /> Yeni kampanya</Link>} />
        ) : (
          <ul className="divide-y divide-border">
            {banners.map((b) => {
              const rule = ruleOf.get(b.id);
              const state = bannerState(b.status, rule?.activeFrom, rule?.activeUntil);
              const cfg = bannerConfig(b.layout);
              const t = rule ? toTargeting(rule) : undefined;
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-4 py-3">
                  <div className="flex h-16 w-48 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {cfg ? <img src={cfg.src} alt={cfg.alt} className="max-h-16 max-w-48 object-contain" /> : <span className="text-xs text-text-muted">Görsel yok</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{b.name}</span>
                      <Badge tone={stateBadge[state].tone}>{stateBadge[state].label}</Badge>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-text-muted"><CalendarRange aria-hidden className="size-3.5" /> <CampaignPeriod from={iso(rule?.activeFrom)} until={iso(rule?.activeUntil)} /></p>
                    <p className="mt-0.5 text-sm">
                      {t ? describeTargeting(t, names) : "Gelişmiş kurallar"}
                      <span className="text-text-muted"> · {n(reach.get(b.id)?.targeted ?? 0)} kişi kapsamda{rule?.recipients.scope === "external" ? " · yalnızca şirket dışına" : ""}{rule?.appliesTo === "new" ? " · yalnızca yeni postalarda" : ""}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link href={`/campaigns/edit?id=${b.id}`} className={linkButton}><Pencil aria-hidden className="size-3.5" /> Düzenle</Link>
                    <form action={deleteBannerAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <button type="submit" className="inline-flex size-9 items-center justify-center rounded-md border border-border text-text-muted hover:bg-surface hover:text-danger" aria-label={`${b.name} kampanyasını sil`} title="Sil">
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
