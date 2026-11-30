import { ExchangeSetup } from "@/components/exchange-setup";
import { MultiPick } from "@/components/target-picker";
import { Button, Card, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { env } from "@/lib/env";
import { savePilotAction, saveSharedMailboxesAction } from "./actions";

export const metadata = { title: "Ayarlar" };

const pilotNotices: Record<string, { text: string; error: boolean }> = {
  saved: { text: "Kaydedildi.", error: false },
  empty: { text: "Pilot modunu açmak için en az bir kişi seçin.", error: true },
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ pilot?: string; shared?: string }> }) {
  const [{ tenantId }, query] = await Promise.all([requirePanel(), searchParams]);
  const [tenant, people, disabled] = await Promise.all([data.getTenant(tenantId), data.listPeople(tenantId), data.listDisabledPeople(tenantId)]);
  const shared = tenant?.settings.sharedMailboxIds ?? [];
  const pilot = tenant?.settings.pilot ?? { enabled: false, userIds: [] };
  const notice = query.pilot ? pilotNotices[query.pilot] : undefined;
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
      <Card title="Pilot modu" className="mb-6 scroll-mt-20" id="pilot">
        <form action={savePilotAction} className="grid gap-3">
          <p className="max-w-2xl text-sm text-text-muted">
            Açıkken imzalar yalnızca aşağıda seçtiğiniz kişilerin postalarına eklenir; diğer herkesin postaları dokunulmadan gider.
            Yeni imzaları ve ayarları önce birkaç kişiyle denemek için kullanın, hazır olunca kapatın.
          </p>
          {notice && <p role="status" className={`text-sm ${notice.error ? "text-danger" : "text-success"}`}>{notice.text}</p>}
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="pilot" defaultChecked={pilot.enabled} className="size-4 accent-accent" />
            Pilot modu açık
          </label>
          <MultiPick
            name="pilotUsers"
            label="Pilottaki kişiler"
            options={people.map((p) => ({ value: p.id, label: p.displayName, hint: p.email }))}
            initial={pilot.userIds}
            placeholder="Ad veya e-posta ara"
          />
          <div><Button type="submit">Kaydet</Button></div>
        </form>
      </Card>
      <Card title="Paylaşılan posta kutuları" className="mb-6 scroll-mt-20" id="shared">
        <form action={saveSharedMailboxesAction} className="grid gap-3">
          <p className="max-w-2xl text-sm text-text-muted">
            bilgi@, satis@ gibi paylaşılan kutular Microsoft 365&apos;te oturum açması kapalı hesap olarak görünür; Sigwide bu yüzden onları
            varsayılan olarak atlar. İmza almasını istediklerinizi seçin: seçilenler kişi listelerinde, sayılarda ve atamalarda herkes gibi yer alır.
          </p>
          {query.shared === "saved" && <p role="status" className="text-sm text-success">Kaydedildi.</p>}
          <MultiPick
            name="sharedMailboxes"
            label="İmza alacak paylaşılan kutular"
            options={disabled.map((p) => ({ value: p.id, label: p.displayName, hint: p.email }))}
            initial={shared.filter((id) => disabled.some((p) => p.id === id))}
            placeholder="Ad veya e-posta ara"
          />
          <div><Button type="submit">Kaydet</Button></div>
        </form>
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
