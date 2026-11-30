import { ExchangeSetup } from "@/components/exchange-setup";
import { Card, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { env } from "@/lib/env";

export const metadata = { title: "Ayarlar" };

export default async function SettingsPage() {
  const { tenantId } = await requirePanel();
  const tenant = await data.getTenant(tenantId);
  return (
    <>
      <PageHeader title="Ayarlar" description="Kuruluşunuzun bilgileri ve giden postalara imza ekleyen Exchange bağlantısı." />
      <Card title="Kuruluş" className="mb-6">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="text-text-muted">Ad</dt>
          <dd>{tenant?.name ?? "—"}</dd>
          <dt className="text-text-muted">Alan adları</dt>
          <dd>{tenant?.domains.length ? tenant.domains.join(", ") : "—"}</dd>
          <dt className="text-text-muted">Microsoft 365 kiracı kimliği</dt>
          <dd className="font-mono text-xs">{tenant?.entraTenantId ?? "—"}</dd>
        </dl>
      </Card>
      <section id="exchange" aria-labelledby="exchange-heading" className="scroll-mt-20">
        <h2 id="exchange-heading" className="mb-1 text-base font-bold">
          Exchange bağlantısı
        </h2>
        <p className="mb-3 max-w-2xl text-xs text-text-muted">Giden e-postalara sunucu tarafında otomatik imza eklemek için bağlantı ayarları.</p>
        <ExchangeSetup relayHost={env.relayHost} keySet={tenant?.relayKeySet ?? false} />
      </section>
    </>
  );
}
