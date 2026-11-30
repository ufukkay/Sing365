import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BannerFields, CampaignDates } from "@/components/banner-fields";
import { TargetPicker } from "@/components/target-picker";
import { Button, Card, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { bannerConfig } from "@/lib/banner";
import { emptyTargeting, toTargeting } from "@/lib/targeting";
import { targetPickerProps } from "@/lib/target-picker-props";
import { saveBannerAction } from "../actions";

export const metadata = { title: "Kampanya" };

const notices: Record<string, string> = {
  name: "Kampanyaya bir ad verin.",
  image: "Bir görsel yükleyin. Bağlantı adresi https:// ile başlamalı.",
  dates: "Bitiş tarihi başlangıçtan sonra olmalı.",
  condition: "Koşullardan birinde değer eksik.",
  empty_audience: "En az bir grup, departman, ofis, kişi veya koşul seçin ya da \"Tüm çalışanlar\"ı işaretleyin.",
  group: "Seçilen grup veya kişilerden biri dizinde bulunamadı.",
};

const select = "h-9 w-full rounded-md border border-border-input bg-bg px-3 text-sm text-text";
const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);

export default async function CampaignEditPage({ searchParams }: { searchParams: Promise<{ id?: string; notice?: string }> }) {
  const [{ tenantId }, query] = await Promise.all([requirePanel(), searchParams]);
  const [tenant, templates, rules, groups, users] = await Promise.all([
    data.getTenant(tenantId), data.listTemplates(tenantId), data.listRules(tenantId), data.listGroups(tenantId), data.listUsers(tenantId, { limit: 5000 }),
  ]);
  const banner = query.id ? templates.find((t) => t.id === query.id && t.kind === "banner") : undefined;
  const rule = banner ? rules.find((r) => r.templateId === banner.id) : undefined;
  const cfg = banner ? bannerConfig(banner.layout) : null;
  const notice = query.notice ? notices[query.notice] : undefined;

  return (
    <>
      <PageHeader
        title={banner ? banner.name : "Yeni kampanya"}
        description="İmzanın altına eklenecek görsel, kimlere ve hangi tarihlerde ekleneceği."
        actions={<Link href="/campaigns" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-semibold hover:bg-surface"><ArrowLeft aria-hidden className="size-4" /> Tüm kampanyalar</Link>}
      />
      {notice && <p role="alert" className="mb-4 rounded-md border border-danger bg-surface-raised px-3 py-2 text-sm text-danger">{notice}</p>}
      <form action={saveBannerAction} className="grid gap-5" key={banner ? `${banner.id}:${banner.version}` : "new"}>
        {banner && <input type="hidden" name="id" value={banner.id} />}
        <Card title="1. Görsel">
          <label className="mb-3 grid max-w-md gap-1 text-sm font-medium">
            Kampanyanın adı (yalnızca panelde görünür)
            <input name="name" required maxLength={120} defaultValue={banner?.name ?? ""} placeholder="Örn. Logistics Fuarı 2027" className={select} />
          </label>
          <BannerFields initial={cfg} />
        </Card>
        <Card title="2. Tarihler">
          <CampaignDates from={iso(rule?.activeFrom)} until={iso(rule?.activeUntil)} />
        </Card>
        <Card title="3. Kimlere">
          <TargetPicker {...targetPickerProps(users, groups, (rule && toTargeting(rule)) ?? emptyTargeting(), tenant?.settings.audiences)} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              Hangi alıcılara giden postalarda?
              <select name="recipientScope" defaultValue={!rule || rule.recipients.scope === "external" ? "external" : "any"} className={select}>
                <option value="external">Sadece şirket dışına</option>
                <option value="any">Herkese (iç ve dış)</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Hangi postalarda?
              <select name="appliesTo" defaultValue={rule?.appliesTo === "both" ? "both" : "new"} className={select}>
                <option value="new">Sadece yeni postalar</option>
                <option value="both">Yeni postalar ve yanıtlar</option>
              </select>
            </label>
          </div>
        </Card>
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="publish" defaultChecked={banner ? banner.status === "published" : true} className="size-4 accent-accent" />
            Yayında (tarihler gelince postalara eklenir)
          </label>
          <Button type="submit">Kaydet</Button>
        </div>
      </form>
    </>
  );
}
