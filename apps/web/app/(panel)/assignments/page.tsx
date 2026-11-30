import Link from "next/link";
import { ArrowDown, ArrowUp, PenLine, Search, UserRound } from "lucide-react";
import { conditionsMatch, type Rule, type Sender } from "@sing365/rules";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import type { DirectoryUser, Template } from "@/lib/data/types";
import { assignmentCounts, describeConditions, describeTargeting, namesFrom, senderOf, toTargeting, OFFICE_KEY, type Names } from "@/lib/targeting";
import { moveSignatureAction, saveDefaultSignatureAction } from "../signatures/actions";
import { resolveWithDefault } from "@/lib/signature";

export const metadata = { title: "Atamalar" };

const recipientNote: Record<Rule["recipients"]["scope"], string> = {
  any: "",
  internal: "yalnızca şirket içine giden postalarda",
  external: "yalnızca şirket dışına giden postalarda",
};
const modeNote: Record<Rule["appliesTo"], string> = {
  both: "",
  new: "yalnızca yeni postalarda",
  reply: "yalnızca yanıt ve iletmelerde",
};

const n = (x: number) => x.toLocaleString("tr-TR");
const iconButton = "inline-flex size-8 items-center justify-center rounded-md border border-border text-text-muted hover:bg-surface hover:text-text disabled:pointer-events-none disabled:opacity-30";

/** Why this rule took the person, in the panel's own words. */
function reason(rule: Rule, sender: Sender, names: Names): string {
  const s = rule.senders;
  if (s.all) return "tüm çalışanlara uygulanıyor";
  if (s.users?.includes(sender.id)) return "kişi olarak seçilmiş";
  const group = s.groups?.find((g) => sender.groupIds.includes(g));
  if (group) return `${names.groups.get(group) ?? "bir"} grubunun üyesi`;
  const dept = (sender.department ?? "").trim().toLocaleLowerCase("tr");
  const d = s.departments?.find((x) => x.trim().toLocaleLowerCase("tr") === dept);
  if (d) return `${d} departmanında`;
  const office = (sender.attrs[OFFICE_KEY] ?? "").trim().toLocaleLowerCase("tr");
  const o = s.attr?.find((a) => a.key === OFFICE_KEY && (a.value ?? "").trim().toLocaleLowerCase("tr") === office);
  if (o) return `${o.value} ofisinde`;
  if (s.conditions && conditionsMatch(s.conditions, sender)) return `${describeConditions({ match: s.conditions.match, conditions: s.conditions.items })} koşuluna uyuyor`;
  return "imzanın koşullarına uyuyor";
}

function PersonCheck({ person, rules, templates, names, internalDomains, defaultTemplateId }: {
  person: DirectoryUser;
  rules: Rule[];
  templates: Map<string, Template>;
  names: Names;
  internalDomains: string[];
  defaultTemplateId: string | null;
}) {
  const sender = senderOf(person);
  const outside = "dis@ornek-alici.com";
  const inside = internalDomains[0] ? `ic@${internalDomains[0]}` : outside;
  const cases = [
    { label: "Şirket dışına yeni posta", mode: "new" as const, recipients: [outside] },
    { label: "Şirket dışına yanıt", mode: "reply" as const, recipients: [outside] },
    { label: "Şirket içine yeni posta", mode: "new" as const, recipients: [inside] },
  ];
  const now = new Date();

  return (
    <div className="mt-4 rounded-md border border-border">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <UserRound aria-hidden className="size-4 text-text-muted" />
        <span className="font-semibold">{person.displayName}</span>
        <span className="text-sm text-text-muted">{person.email}</span>
        {(person.overrides.department ?? person.department) && <Badge>{person.overrides.department ?? person.department}</Badge>}
        {(person.overrides.office_location ?? person.officeLocation) && <Badge>{person.overrides.office_location ?? person.officeLocation}</Badge>}
      </div>
      <ul className="divide-y divide-border">
        {cases.map((c) => {
          const res = resolveWithDefault(rules, { sender, mode: c.mode, recipients: c.recipients, internalDomains, now }, defaultTemplateId);
          const rule = rules.find((r) => r.id === res.ruleId);
          const template = res.templateId ? templates.get(res.templateId) : undefined;
          const why = res.viaDefault ? "hiçbir imzaya uymadığı için varsayılan imza" : rule ? reason(rule, sender, names) : "";
          return (
            <li key={c.label} className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-sm">
              <span className="text-text-muted">{c.label}</span>
              {template && why ? (
                <span>
                  <span className="font-semibold">{template.name}</span>
                  <span className="text-text-muted"> · {why}</span>
                </span>
              ) : (
                <span className="text-text-muted">İmza eklenmez</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default async function AssignmentsPage({ searchParams }: { searchParams: Promise<{ kisi?: string | string[] }> }) {
  const [{ tenantId }, query] = await Promise.all([requirePanel(), searchParams]);
  const [tenant, templates, rules, groups, users] = await Promise.all([
    data.getTenant(tenantId), data.listTemplates(tenantId), data.listRules(tenantId), data.listGroups(tenantId), data.listUsers(tenantId, { limit: 5000 }),
  ]);
  const internalDomains = tenant?.domains ?? [];
  const names = namesFrom(groups, users);
  const signatures = templates.filter((t) => t.kind === "signature" && t.status !== "archived");
  const byTemplate = new Map(signatures.map((t) => [t.id, t]));
  const ruleOf = new Map(rules.map((r) => [r.templateId, r]));
  const ordered = [...signatures].sort((a, b) => (ruleOf.get(a.id)?.priority ?? 999) - (ruleOf.get(b.id)?.priority ?? 999) || a.name.localeCompare(b.name, "tr"));
  const liveRules = rules.filter((r) => byTemplate.get(r.templateId)?.status === "published");
  const pilot = tenant?.settings.pilot?.enabled ? new Set(tenant.settings.pilot.userIds) : null;
  const reached = pilot ? users.filter((u) => pilot.has(u.id)) : users;
  const savedDefault = tenant?.settings.defaultTemplateId ?? null;
  const liveDefault = savedDefault && byTemplate.get(savedDefault)?.status === "published" ? savedDefault : null;
  const counts = assignmentCounts(liveRules, reached, internalDomains, liveDefault);
  const now = new Date();
  const unsigned = reached.filter((u) => !resolveWithDefault(liveRules, { sender: senderOf(u), mode: "new", recipients: [], internalDomains, now }, liveDefault).templateId);
  const targeted = assignmentCounts(rules.filter((r) => byTemplate.has(r.templateId)), users, internalDomains);
  const nobody = unsigned.length;

  const q = typeof query.kisi === "string" ? query.kisi.trim() : "";
  const needle = q.toLocaleLowerCase("tr");
  const person = q ? users.find((u) => u.email.toLowerCase() === needle || u.aliases.some((a) => a.toLowerCase() === needle))
    ?? users.find((u) => u.displayName.toLocaleLowerCase("tr").includes(needle) || u.email.toLowerCase().includes(needle)) : undefined;

  return (
    <>
      <PageHeader
        title="Atamalar"
        description="Hangi imzanın kimlerin postalarına eklendiğini görün ve sırasını belirleyin. Bir kişi birden fazla imzaya uyuyorsa listede üstte olan kullanılır."
      />
      {pilot && (
        <p role="status" className="mb-4 rounded-md border border-warning bg-surface-raised px-3 py-2 text-sm">
          <strong>Pilot modu açık.</strong> İmzalar yalnızca pilottaki {n(reached.length)} kişinin postalarına ekleniyor; sayılar da bu kişilere göre.{" "}
          <Link href="/settings#pilot" className="font-semibold text-accent hover:underline">Pilot ayarları</Link>
        </p>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <Card title="Kimler hangi imzayı alır">
          {ordered.length === 0 ? (
            <EmptyState title="Henüz imza yok" body="Önce İmzalar sayfasından bir imza oluşturun." action={<Link href="/signatures" className="text-sm font-semibold text-accent hover:underline">İmzalara git</Link>} />
          ) : (
            <>
              <ol className="divide-y divide-border rounded-md border border-border">
                {ordered.map((t, i) => {
                  const rule = ruleOf.get(t.id);
                  const targeting = rule ? toTargeting(rule) : undefined;
                  const advanced = rule && (!targeting || rule.activeFrom || rule.activeUntil || rule.recipients.domains?.length);
                  const notes = rule ? [recipientNote[rule.recipients.scope], modeNote[rule.appliesTo]].filter(Boolean) : [];
                  const c = counts.get(t.id);
                  const reach = targeted.get(t.id)?.targeted ?? 0;
                  return (
                    <li key={t.id} className="flex flex-wrap items-start gap-3 p-3">
                      <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-semibold text-text-muted">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{t.name}</span>
                          {t.status === "published" ? <Badge tone="success">Kullanımda</Badge> : <Badge>Taslak</Badge>}
                          {rule && !rule.enabled && <Badge tone="warning">Kural kapalı</Badge>}
                        </div>
                        <p className="mt-0.5 text-sm">
                          {!rule ? "Kimlere gideceği seçilmedi" : advanced ? "Gelişmiş kurallar" : describeTargeting(targeting!, names)}
                          {notes.length > 0 && <span className="text-text-muted"> · {notes.join(", ")}</span>}
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {t.status === "published"
                            ? `${n(reach)} kişi kapsamda · ${n(c?.receives ?? 0)} kişinin dışarıya giden yeni postalarında bu imza var`
                            : `${n(reach)} kişi kapsamda · kullanıma alınınca geçerli olur`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <form action={moveSignatureAction}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="direction" value="up" />
                          <button type="submit" className={iconButton} disabled={i === 0} aria-label={`${t.name} yukarı taşı`} title="Yukarı taşı"><ArrowUp aria-hidden className="size-4" /></button>
                        </form>
                        <form action={moveSignatureAction}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="direction" value="down" />
                          <button type="submit" className={iconButton} disabled={i === ordered.length - 1} aria-label={`${t.name} aşağı taşı`} title="Aşağı taşı"><ArrowDown aria-hidden className="size-4" /></button>
                        </form>
                        <Link href={`/signatures/apply?template=${t.id}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-sm font-semibold hover:bg-surface">
                          <PenLine aria-hidden className="size-3.5" /> Kimlere
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <form action={saveDefaultSignatureAction} className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border p-3">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-semibold text-text-muted">{ordered.length + 1}</span>
                <label htmlFor="defaultTemplateId" className="text-sm font-semibold">Diğer herkes</label>
                <span className="text-sm text-text-muted">(yukarıdakilerin hiçbirine uymayanlar):</span>
                <select id="defaultTemplateId" name="defaultTemplateId" defaultValue={savedDefault ?? ""} className="h-8 min-w-0 rounded-md border border-border-input bg-bg px-2 text-sm text-text">
                  <option value="">İmza eklenmesin</option>
                  {ordered.map((t) => <option key={t.id} value={t.id}>{t.name}{t.status === "published" ? "" : " (taslak)"}</option>)}
                </select>
                <Button type="submit" variant="secondary">Kaydet</Button>
                {savedDefault && !liveDefault && <span className="w-full text-xs text-warning">Seçilen imza taslak; kullanıma alınınca geçerli olur.</span>}
              </form>
              {nobody > 0 ? (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-text-muted">
                    <span className="font-semibold text-warning">{n(nobody)} kişinin</span> dışarıya giden yeni postalarına şu an hiçbir imza eklenmiyor. Kimler?
                  </summary>
                  <ul className="mt-2 max-h-64 overflow-y-auto rounded-md border border-border text-xs">
                    {unsigned.slice(0, 300).map((u) => (
                      <li key={u.id} className="flex justify-between gap-3 border-b border-border px-3 py-1 last:border-0">
                        <Link href={`/assignments?kisi=${encodeURIComponent(u.email)}`} className="hover:underline">{u.displayName}</Link>
                        <span className="text-text-muted">{[u.overrides.department ?? u.department, u.email].filter(Boolean).join(" · ")}</span>
                      </li>
                    ))}
                    {unsigned.length > 300 && <li className="px-3 py-1 text-text-muted">ve {n(unsigned.length - 300)} kişi daha</li>}
                  </ul>
                </details>
              ) : (
                <p className="mt-3 text-sm text-text-muted">
                  {pilot ? `Pilottaki ${n(reached.length)} kişinin hepsine bir imza ekleniyor.` : `Dizindeki ${n(users.length)} kişinin hepsine bir imza ekleniyor.`}
                </p>
              )}
            </>
          )}
        </Card>
        <Card title="Bir kişi hangi imzayı alıyor?" className="xl:sticky xl:top-4">
          <form method="get" role="search" className="flex gap-2">
            <label htmlFor="kisi" className="sr-only">Kişi ara</label>
            <input id="kisi" name="kisi" list="kisiler" defaultValue={q} placeholder="Ad veya e-posta" className="h-9 min-w-0 flex-1 rounded-md border border-border-input bg-bg px-3 text-sm text-text" />
            <datalist id="kisiler">
              {users.slice(0, 2000).map((u) => <option key={u.id} value={u.email}>{u.displayName}</option>)}
            </datalist>
            <Button type="submit" variant="secondary"><Search aria-hidden className="size-4" /> Bak</Button>
          </form>
          {q && !person && <p className="mt-3 text-sm text-text-muted">&quot;{q}&quot; ile eşleşen kişi yok.</p>}
          {person && pilot && !pilot.has(person.id) && <p className="mt-3 text-sm text-warning">{person.displayName} pilotta değil: pilot modu açıkken postalarına imza eklenmez. Aşağıda pilot kapanınca alacağı imzalar var.</p>}
          {person && <PersonCheck person={person} rules={liveRules} templates={byTemplate} names={names} internalDomains={internalDomains} defaultTemplateId={liveDefault} />}
          {!q && <p className="mt-3 text-xs text-text-muted">Yalnızca kullanımdaki imzalar hesaba katılır.</p>}
        </Card>
      </div>
    </>
  );
}
