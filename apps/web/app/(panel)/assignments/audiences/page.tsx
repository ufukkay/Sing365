import Link from "next/link";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { TargetPicker } from "@/components/target-picker";
import { Button, Card, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { assignmentCounts, describeTargeting, emptyTargeting, namesFrom, toTargeting } from "@/lib/targeting";
import { targetPickerProps } from "@/lib/target-picker-props";
import { deleteAudienceAction, saveAudienceAction } from "./actions";

export const metadata = { title: "Kayıtlı kitleler" };

const notices: Record<string, { text: string; error: boolean }> = {
  saved: { text: "Kaydedildi.", error: false },
  deleted: { text: "Kitle silindi.", error: false },
  name: { text: "Kitleye bir ad verin.", error: true },
  duplicate: { text: "Bu adda bir kitle zaten var.", error: true },
  limit: { text: "En fazla 200 kitle kaydedilebilir.", error: true },
  in_use: { text: "Bu kitle bir imzada veya kampanyada kullanılıyor. Önce oradan kaldırın.", error: true },
  condition: { text: "Koşullardan birinde değer eksik.", error: true },
  empty_audience: { text: "En az bir grup, departman, ofis, kişi veya koşul seçin.", error: true },
  group: { text: "Seçilen grup veya kişilerden biri dizinde bulunamadı.", error: true },
};

const n = (x: number) => x.toLocaleString("tr-TR");

export default async function AudiencesPage({ searchParams }: { searchParams: Promise<{ id?: string; yeni?: string; notice?: string }> }) {
  const [{ tenantId }, query] = await Promise.all([requirePanel(), searchParams]);
  const [tenant, templates, rules, groups, users] = await Promise.all([
    data.getTenant(tenantId), data.listTemplates(tenantId), data.listRules(tenantId), data.listGroups(tenantId), data.listUsers(tenantId, { limit: 5000 }),
  ]);
  const audiences = tenant?.settings.audiences ?? [];
  const names = namesFrom(groups, users, audiences);
  const editing = query.id ? audiences.find((a) => a.id === query.id) : undefined;
  const showForm = Boolean(editing) || query.yeni === "1";
  const notice = query.notice ? notices[query.notice] : undefined;
  const templateName = new Map(templates.map((t) => [t.id, t.name]));
  // Head count per audience: a rule per audience, counted like signatures.
  const reach = assignmentCounts(audiences.map((a) => ({ id: a.id, templateId: a.id, priority: 0, enabled: true, senders: a.senders, recipients: { scope: "any" as const }, appliesTo: "both" as const })), users, []);

  return (
    <>
      <PageHeader
        title="Kayıtlı kitleler"
        description="Sık kullandığınız kişi gruplarını bir kez tanımlayın (ör. İzmir Satış), sonra imzalarda ve kampanyalarda tek tıkla seçin. Kitleyi değiştirince onu kullanan her yer güncellenir."
        actions={<Link href="/assignments" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-semibold hover:bg-surface"><ArrowLeft aria-hidden className="size-4" /> Atamalar</Link>}
      />
      {notice && <p role={notice.error ? "alert" : "status"} className={`mb-4 rounded-md border px-3 py-2 text-sm ${notice.error ? "border-danger text-danger" : "border-border text-success"}`}>{notice.text}</p>}
      <div className="grid gap-5">
        <Card title="Kitleler" actions={!showForm && <Link href="/assignments/audiences?yeni=1" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-hover"><Plus aria-hidden className="size-4" /> Yeni kitle</Link>}>
          {audiences.length === 0 ? (
            <p className="text-sm text-text-muted">Henüz kayıtlı kitle yok.</p>
          ) : (
            <ul className="divide-y divide-border">
              {audiences.map((a) => {
                const usedBy = rules.filter((r) => r.senders.audiences?.includes(a.id)).map((r) => templateName.get(r.templateId)).filter(Boolean);
                const t = toTargeting({ senders: a.senders });
                return (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{a.name} <span className="text-sm font-normal text-text-muted">· {n(reach.get(a.id)?.targeted ?? 0)} kişi</span></p>
                      <p className="text-sm text-text-muted">{t ? describeTargeting(t, names) : "Gelişmiş"}{usedBy.length ? ` · Kullanıldığı yerler: ${usedBy.join(", ")}` : ""}</p>
                    </div>
                    <Link href={`/assignments/audiences?id=${a.id}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-sm font-semibold hover:bg-surface"><Pencil aria-hidden className="size-3.5" /> Düzenle</Link>
                    <form action={deleteAudienceAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <button type="submit" disabled={usedBy.length > 0} title={usedBy.length ? "Kullanımda olduğu için silinemez" : "Sil"} aria-label={`${a.name} kitlesini sil`} className="inline-flex size-8 items-center justify-center rounded-md border border-border text-text-muted hover:bg-surface hover:text-danger disabled:opacity-30">
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        {showForm && (
          <Card title={editing ? `${editing.name} kitlesini düzenle` : "Yeni kitle"}>
            <form action={saveAudienceAction} className="grid gap-4" key={editing?.id ?? "new"}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <label className="grid max-w-md gap-1 text-sm font-medium">
                Kitlenin adı
                <input name="name" required maxLength={80} defaultValue={editing?.name ?? ""} placeholder="Örn. İzmir Satış" className="h-9 rounded-md border border-border-input bg-bg px-3 text-sm text-text" />
              </label>
              <TargetPicker {...targetPickerProps(users, groups, (editing && toTargeting({ senders: editing.senders })) || { ...emptyTargeting(), all: false })} forAudience />
              <div className="flex gap-2">
                <Button type="submit">Kaydet</Button>
                <Link href="/assignments/audiences" className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm font-semibold hover:bg-surface">Vazgeç</Link>
              </div>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
