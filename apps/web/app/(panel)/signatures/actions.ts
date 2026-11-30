"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { layoutForMessage, render, type FieldValues, type Layout } from "@sing365/render";
import type { AttrCondition, Mode, Rule } from "@sing365/rules";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { htmlLayout, htmlProblems } from "@/lib/html-template";
import { fieldValues } from "@/lib/signature";
import { addStarterTemplates } from "@/lib/starter";
import { CONDITION_OPS, MAX_CONDITIONS, editableRule, hasTargets, toExceptions, validCondition, toSenders, toTargeting, type Targeting } from "@/lib/targeting";
import { hasSignatureContent, parseVisualLayout } from "@/lib/visual-signature";

/** Creates the starter signatures and opens the full one, previewed for the signed-in admin. */
export async function addStarterTemplatesAction() {
  const { tenantId, session } = await requirePanel();
  const id = await addStarterTemplates(data, tenantId);
  const me = session ? await data.findUserByEmail(tenantId, session.email) : null;
  revalidatePath("/signatures");
  revalidatePath("/");
  redirect(`/signatures/${id}${me ? `?user=${encodeURIComponent(me.id)}` : ""}`);
}

export interface HtmlFormState {
  errors: string[];
  /** What was sent, so the form shows it again after an error (React clears a form after its action). */
  values?: { name: string; html: string; appliesTo: string; priority: string };
}

const APPLIES: (Mode | "both")[] = ["both", "new", "reply"];
const RECIPIENTS: Rule["recipients"]["scope"][] = ["any", "internal", "external"];

export interface VisualFormState {
  errors: string[];
}

function refreshSignatures(id: string) {
  revalidatePath("/signatures");
  revalidatePath("/signatures/apply");
  revalidatePath("/assignments");
  revalidatePath(`/signatures/${id}`);
  revalidatePath(`/signatures/${id}/edit`);
  revalidatePath("/");
}

function applicationUrl(id: string, notice: string) {
  const query = new URLSearchParams({ notice });
  if (id) query.set("template", id);
  return `/signatures/apply?${query}`;
}

function submittedVersion(form: FormData) {
  const raw = form.get("version");
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
  const version = Number(raw);
  return Number.isSafeInteger(version) ? version : null;
}

function submittedLayout(form: FormData) {
  const raw = form.get("layout");
  if (typeof raw !== "string" || raw.length > 90_000) return parseVisualLayout(null);
  try {
    return parseVisualLayout(JSON.parse(raw));
  } catch {
    return parseVisualLayout(null);
  }
}

/** Finds employees by name or e-mail, to preview a signature with their own directory data. */
export async function previewPeopleAction(query: string): Promise<{ label: string; values: FieldValues }[]> {
  const { tenantId } = await requirePanel();
  const q = typeof query === "string" ? query.trim().slice(0, 100) : "";
  if (q.length < 2) return [];
  const users = await data.listUsers(tenantId, { q, limit: 8 });
  return users.map((u) => ({ label: `${u.displayName}${u.email ? ` · ${u.email}` : ""}`, values: fieldValues(u) }));
}

export async function previewVisualTemplateAction(layout: Layout, values: FieldValues, message?: { reply?: boolean; external?: boolean }) {
  await requirePanel();
  const parsed = parseVisualLayout(layout);
  if (!parsed.layout) return { html: "", text: "", missing: [] };
  const previewValues: FieldValues = {};
  for (const [key, value] of Object.entries(values ?? {}).slice(0, 100)) {
    if (/^[a-z][a-z0-9_.]{0,99}$/.test(key) && typeof value === "string") previewValues[key] = value.slice(0, 500);
  }
  const forMessage = layoutForMessage(parsed.layout, { reply: message?.reply === true, external: message?.external !== false });
  const { html, text, missing } = render(forMessage, previewValues);
  return { html, text, missing };
}

function normalizeSignatureName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
}

async function duplicateNameError(tenantId: string, name: string, excludeId?: string): Promise<string | null> {
  const target = normalizeSignatureName(name);
  const templates = await data.listTemplates(tenantId);
  const match = templates.find((t) => t.kind === "signature" && t.id !== excludeId && normalizeSignatureName(t.name) === target);
  if (!match) return null;
  return match.status === "archived"
    ? `“${name}” adında arşivlenmiş bir imza zaten var. Farklı bir ad girin veya arşivden geri alın.`
    : `“${name}” adında bir imza zaten var. Farklı bir ad girin.`;
}

async function uniqueCopyName(tenantId: string, baseName: string): Promise<string> {
  const templates = await data.listTemplates(tenantId);
  const used = new Set(templates.filter((t) => t.kind === "signature").map((t) => normalizeSignatureName(t.name)));
  const cleanBase = baseName.replace(/\s*·\s*Kopya(?:\s+\d+)?$/i, "").slice(0, 84).trim();
  for (let n = 1; n <= 999; n++) {
    const candidate = n === 1 ? `${cleanBase} · Kopya` : `${cleanBase} · Kopya ${n}`;
    if (!used.has(normalizeSignatureName(candidate))) return candidate;
  }
  return `${cleanBase.slice(0, 76)} · ${Date.now()}`;
}

export async function saveVisualTemplateAction(_prev: VisualFormState, form: FormData): Promise<VisualFormState> {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const parsed = submittedLayout(form);
  if (!parsed.layout) return { errors: parsed.errors };
  if (!name || name.length > 100) return { errors: ["İmza adı 1–100 karakter arasında olmalı."] };
  const duplicate = await duplicateNameError(tenantId, name, id || undefined);
  if (duplicate) return { errors: [duplicate] };
  if (id) {
    const existing = await data.getTemplate(tenantId, id);
    if (existing?.kind !== "signature" || existing.status === "archived" || !parseVisualLayout(existing.layout).layout) {
      return { errors: ["Görsel imza bulunamadı veya artık düzenlenemiyor."] };
    }
    if (existing.status === "published" && !hasSignatureContent(parsed.layout)) return { errors: ["Yayındaki imzada en az bir içerik bloğu olmalı."] };
    const version = submittedVersion(form);
    if (version === null) return { errors: ["İmzayı yeniden açıp değişikliklerinizi kaydedin."] };
    const updated = await data.updateVisualTemplate(tenantId, id, { name, layout: parsed.layout, version });
    if (!updated) return { errors: ["Bu şablon başka bir oturumda değiştirildi. İmzayı yeniden açıp tekrar deneyin."] };
    refreshSignatures(id);
    redirect(`/signatures/${id}`);
  }

  const savedId = await data.createTemplateWithRule(tenantId, {
    name, kind: "signature", status: "draft", layout: parsed.layout, priority: 50,
    rule: { senders: { all: true }, recipients: { scope: "any" }, appliesTo: "both" },
  });
  refreshSignatures(savedId);
  redirect(applicationUrl(savedId, "draft"));
}

const MAX_TARGETS = 500;

function submittedList(form: FormData, name: string): string[] {
  return [...new Set(form.getAll(name).filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean))].slice(0, MAX_TARGETS);
}

/**
 * Condition rows arrive as parallel conditionKey/conditionOp/conditionValue lists.
 * Rows without a field are ignored; null means a row is incomplete (e.g. "eşittir" with no value).
 */
function submittedConditions(form: FormData): AttrCondition[] | null {
  const text = (name: string) => form.getAll(name).map((v) => (typeof v === "string" ? v.trim() : ""));
  const keys = text("conditionKey");
  const ops = text("conditionOp");
  const values = text("conditionValue");
  const out: AttrCondition[] = [];
  for (let i = 0; i < keys.length && out.length < MAX_CONDITIONS; i++) {
    if (!keys[i]) continue;
    const op = CONDITION_OPS.find((o) => o.value === ops[i]);
    if (!op) return null;
    const c: AttrCondition = { key: keys[i]!, op: op.value, ...(op.needsValue ? { value: (values[i] ?? "").slice(0, 200) } : {}) };
    if (!validCondition(c)) return null;
    out.push(c);
  }
  return out;
}

export async function configureTemplateApplicationAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const [template, rules] = await Promise.all([data.getTemplate(tenantId, id), data.listRules(tenantId)]);
  if (template?.kind !== "signature" || template.status === "archived") redirect(applicationUrl("", "invalid"));

  const version = submittedVersion(form);
  const templateRules = rules.filter((entry) => entry.templateId === id);
  const rule = editableRule(templateRules);
  if (templateRules.length && !rule) redirect(applicationUrl(id, "advanced"));

  const appliesTo = APPLIES.find((option) => option === form.get("appliesTo"));
  const scope = RECIPIENTS.find((option) => option === form.get("recipientScope"));
  const priority = Number(form.get("priority"));
  const enabled = form.get("enabled") === "on";
  const validPriority = priority === rule?.priority || (Number.isInteger(priority) && priority >= 1 && priority <= 999);
  if (version === null || !appliesTo || !scope || !validPriority) redirect(applicationUrl(id, "invalid"));

  const targeting: Targeting = {
    all: form.get("audience") !== "some",
    groups: submittedList(form, "groups"),
    departments: submittedList(form, "departments"),
    offices: submittedList(form, "offices"),
    users: submittedList(form, "users"),
    match: form.get("conditionMatch") === "any" ? "any" : "all",
    conditions: submittedConditions(form) ?? [],
    exceptUsers: submittedList(form, "exceptUsers"),
    exceptGroups: submittedList(form, "exceptGroups"),
  };
  if (!targeting.all && submittedConditions(form) === null) redirect(applicationUrl(id, "condition"));
  if (targeting.all) Object.assign(targeting, { groups: [], departments: [], offices: [], users: [], conditions: [] });
  if (!hasTargets(targeting)) redirect(applicationUrl(id, "empty_audience"));

  // Ids must be the tenant's own; keep ones already saved even if they have left the directory since.
  const [groups, people] = await Promise.all([data.listGroups(tenantId), data.listPeople(tenantId)]);
  const known = new Set([...groups.map((g) => g.id), ...people.map((p) => p.id)]);
  const saved = rule ? toTargeting(rule) : undefined;
  const savedIds = new Set(saved ? [...saved.groups, ...saved.users, ...saved.exceptGroups, ...saved.exceptUsers] : []);
  const unknown = [...targeting.groups, ...targeting.users, ...targeting.exceptGroups, ...targeting.exceptUsers].some((x) => !known.has(x) && !savedIds.has(x));
  if (unknown) redirect(applicationUrl(id, "group"));

  const updated = await data.updateTemplateApplication(tenantId, id, {
    ruleId: rule?.id, version, priority, appliesTo, enabled,
    senders: toSenders(targeting),
    exceptions: toExceptions(targeting),
    recipients: { scope },
  });
  if (!updated) redirect(applicationUrl(id, "conflict"));
  refreshSignatures(id);
  redirect(applicationUrl(id, "saved"));
}

/** Moves a signature one place up or down in the order (earlier signatures win when a person matches several). */
export async function moveSignatureAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const direction = form.get("direction");
  const [templates, rules] = await Promise.all([data.listTemplates(tenantId), data.listRules(tenantId)]);
  const priorityOf = new Map(rules.map((r) => [r.templateId, r.priority]));
  const ordered = templates
    .filter((t) => t.kind === "signature" && t.status !== "archived")
    .sort((a, b) => (priorityOf.get(a.id) ?? 999) - (priorityOf.get(b.id) ?? 999) || a.name.localeCompare(b.name, "tr"))
    .map((t) => t.id);
  const at = ordered.indexOf(id);
  const to = direction === "up" ? at - 1 : direction === "down" ? at + 1 : -1;
  if (at >= 0 && to >= 0 && to < ordered.length) {
    [ordered[at], ordered[to]] = [ordered[to]!, ordered[at]!];
    await data.setSignatureOrder(tenantId, ordered);
  }
  revalidatePath("/assignments");
  refreshSignatures(id);
  redirect("/assignments");
}

export async function changeVisualTemplateStatusAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const status = form.get("status");
  const version = submittedVersion(form);
  if ((status !== "draft" && status !== "published") || version === null) redirect(applicationUrl(id, "invalid"));
  const template = await data.getTemplate(tenantId, id);
  if (template?.kind !== "signature" || template.status === "archived") redirect(applicationUrl("", "invalid"));
  if (status === "published") {
    if (!hasSignatureContent(template.layout)) redirect(applicationUrl(id, "empty"));
    if (!(await data.listRules(tenantId)).some((rule) => rule.templateId === id && rule.enabled)) redirect(applicationUrl(id, "rule"));
  }
  const previous = status === "draft" ? "published" : "draft";
  if (!(await data.setVisualTemplateStatus(tenantId, id, version, status, previous))) redirect(applicationUrl(id, "conflict"));
  refreshSignatures(id);
  redirect(applicationUrl(id, status === "published" ? "published" : "unpublished"));
}

export async function changeTemplateArchiveAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const status = form.get("status");
  const version = submittedVersion(form);
  if (version === null || (status !== "archived" && status !== "draft")) redirect("/signatures?notice=conflict");

  const template = await data.getTemplate(tenantId, id);
  if (template?.kind !== "signature" || (status === "archived") === (template.status === "archived")) {
    redirect("/signatures?notice=conflict");
  }
  if (!(await data.setVisualTemplateStatus(tenantId, id, version, status, template.status))) redirect("/signatures?notice=conflict");
  refreshSignatures(id);
  redirect(status === "archived" ? "/signatures?notice=archived" : "/signatures?notice=restored");
}

export async function deleteArchivedSignatureAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const version = submittedVersion(form);
  const template = await data.getTemplate(tenantId, id);
  if (version === null || template?.status !== "archived" || template.kind !== "signature" || form.get("confirm") !== "yes") {
    redirect("/signatures?notice=delete-blocked");
  }
  if (!(await data.deleteArchivedTemplate(tenantId, id, version))) redirect("/signatures?notice=delete-blocked");
  refreshSignatures(id);
  redirect("/signatures?notice=deleted");
}

export async function duplicateVisualTemplateAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const template = await data.getTemplate(tenantId, id);
  const parsed = parseVisualLayout(template?.layout);
  if (template?.kind !== "signature" || !parsed.layout) redirect("/signatures");
  const rule = editableRule((await data.listRules(tenantId)).filter((entry) => entry.templateId === id));
  const copyName = await uniqueCopyName(tenantId, template.name);
  const newId = await data.createTemplateWithRule(tenantId, {
    name: copyName,
    kind: "signature",
    status: "draft",
    layout: parsed.layout,
    priority: rule?.priority ?? 50,
    rule: { senders: rule?.senders ?? { all: true }, exceptions: rule?.exceptions ?? {}, recipients: rule?.recipients ?? { scope: "any" }, appliesTo: rule?.appliesTo ?? "both" },
  });
  refreshSignatures(newId);
  redirect(`/signatures/${newId}/edit`);
}

/** Saves a signature written in HTML: creates it (with its rule) or updates an existing one. */
export async function saveHtmlTemplateAction(_prev: HtmlFormState, form: FormData): Promise<HtmlFormState> {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const html = String(form.get("html") ?? "");
  const values = { name, html, appliesTo: String(form.get("appliesTo") ?? "both"), priority: String(form.get("priority") ?? "50") };
  const errors = htmlProblems(name, html);
  const duplicate = await duplicateNameError(tenantId, name, id || undefined);
  if (duplicate) errors.push(duplicate);
  if (errors.length > 0) return { errors, values };

  let templateId = id;
  if (id) {
    const existing = await data.getTemplate(tenantId, id);
    if (!existing) return { errors: ["İmza bulunamadı; silinmiş olabilir."], values };
    await data.updateTemplate(tenantId, id, { name, layout: htmlLayout(html) });
  } else {
    const appliesTo = APPLIES.find((a) => a === form.get("appliesTo")) ?? "both";
    const priority = Math.max(1, Math.min(999, Math.round(Number(form.get("priority")) || 50)));
    templateId = await data.createTemplateWithRule(tenantId, {
      name,
      kind: "signature",
      status: "published",
      layout: htmlLayout(html),
      priority,
      rule: { senders: { all: true }, recipients: { scope: "any" }, appliesTo },
    });
  }
  revalidatePath("/signatures");
  revalidatePath(`/signatures/${templateId}`);
  revalidatePath("/");
  redirect(`/signatures/${templateId}`);
}

/** Sets the signature for people no other signature reaches ("Diğer herkes"); empty means none. */
export async function saveDefaultSignatureAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("defaultTemplateId") ?? "");
  const templates = await data.listTemplates(tenantId);
  const ok = !id || templates.some((t) => t.id === id && t.kind === "signature" && t.status !== "archived");
  if (ok) await data.updateTenantSettings(tenantId, { defaultTemplateId: id || null });
  revalidatePath("/assignments");
  revalidatePath("/");
  redirect("/assignments");
}
