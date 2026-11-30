import { layoutForMessage, render, type FieldValues } from "@sing365/render";
import { domainOf, expandAudiences, resolve, type Mode, type ResolveContext, type Rule, type SavedAudience, type TraceEntry } from "@sing365/rules";
import type { DataLayer, DirectoryUser, Template, TenantSettings } from "./data/types";

/** Directory values for placeholders. Overrides (self-service, admin edits) win over synced values. */
export function fieldValues(u: DirectoryUser): FieldValues {
  const base: FieldValues = {
    display_name: u.displayName,
    given_name: u.givenName,
    surname: u.surname,
    job_title: u.jobTitle,
    department: u.department,
    company_name: u.companyName,
    office_location: u.officeLocation,
    email: u.email,
    business_phone: u.businessPhone,
    mobile_phone: u.mobilePhone,
    street_address: u.streetAddress,
    city: u.city,
    state: u.state,
    postal_code: u.postalCode,
    country: u.country,
    fax_number: u.faxNumber,
    usage_location: u.usageLocation,
    preferred_language: u.preferredLanguage,
    photo_url: u.photoUrl,
  };
  for (const [k, v] of Object.entries(u.extAttrs ?? {})) base[`ext.${k.toLowerCase()}`] = v;
  for (const [k, v] of Object.entries(u.customAttrs)) base[`custom.${k}`] = v;
  return { ...base, ...u.overrides };
}

export interface SignatureRequest {
  tenantId: string;
  /** The From address of the message being composed (primary or alias). */
  from: string;
  mode: Mode;
  recipients: string[];
  now?: Date;
}

export type SignatureResult =
  | { ok: false; reason: "unknown_sender" | "tenant_not_found"; trace: TraceEntry[] }
  | {
      ok: true;
      templateId: string | null;
      version: number | null;
      html: string;
      text: string;
      missing: string[];
      trace: TraceEntry[];
      /** The campaign banner added under the signature, if any. */
      bannerId?: string | null;
      /** True when pilot mode is on and this person is not in the pilot. */
      outsidePilot?: boolean;
    };

export interface Resolved {
  templateId: string | null;
  ruleId: string | null;
  /** The person matched no signature and got the default one. */
  viaDefault: boolean;
  trace: TraceEntry[];
}

/** The engine's answer, falling back to the default signature ("diğer herkes") when nothing matched. */
export function resolveWithDefault(rules: Rule[], ctx: ResolveContext, defaultTemplateId?: string | null): Resolved {
  const res = resolve(rules, ctx);
  if (res.templateId) return { templateId: res.templateId, ruleId: res.ruleId, viaDefault: false, trace: res.trace };
  return { templateId: defaultTemplateId ?? null, ruleId: null, viaDefault: Boolean(defaultTemplateId), trace: res.trace };
}

/** Rules as the engine needs them: saved-audience references replaced by the audiences' conditions. */
export function effectiveRules(rules: Rule[], audiences: SavedAudience[] | undefined): Rule[] {
  if (!audiences?.length) return rules;
  return rules.map((r) => (r.senders.audiences?.length || r.exceptions?.audiences?.length
    ? { ...r, senders: expandAudiences(r.senders, audiences)!, exceptions: expandAudiences(r.exceptions, audiences) }
    : r));
}

/** Whether pilot mode lets this person get signatures (always true when pilot mode is off). */
export function inPilot(settings: TenantSettings | undefined, userId: string): boolean {
  const pilot = settings?.pilot;
  return !pilot?.enabled || pilot.userIds.includes(userId);
}

export async function buildSignature(db: DataLayer, req: SignatureRequest): Promise<SignatureResult> {
  const tenant = await db.getTenant(req.tenantId);
  if (!tenant) return { ok: false, reason: "tenant_not_found", trace: [] };
  const user = await db.findUserByEmail(tenant.id, req.from);
  if (!user || (!user.accountEnabled && !tenant.settings.sharedMailboxIds?.includes(user.id))) return { ok: false, reason: "unknown_sender", trace: [] };
  if (!inPilot(tenant.settings, user.id)) return { ok: true, templateId: null, version: null, html: "", text: "", missing: [], trace: [], outsidePilot: true };

  const rules = effectiveRules(await db.listRules(tenant.id), tenant.settings.audiences);
  const templates = await db.listTemplates(tenant.id);
  const live = (kind: Template["kind"]) => new Set(templates.filter((t) => t.kind === kind && t.status === "published").map((t) => t.id));
  const published = live("signature");
  const banners = live("banner");
  const defaultId = tenant.settings.defaultTemplateId && published.has(tenant.settings.defaultTemplateId) ? tenant.settings.defaultTemplateId : null;
  const ctx = {
    sender: {
      id: user.id,
      email: user.email,
      department: user.overrides.department ?? user.department,
      groupIds: user.groupIds,
      attrs: Object.fromEntries(Object.entries(fieldValues(user)).map(([k, v]) => [k, v ?? ""])),
    },
    mode: req.mode,
    recipients: req.recipients,
    internalDomains: tenant.domains,
    now: req.now ?? new Date(),
  };
  const res = resolveWithDefault(rules.filter((r) => published.has(r.templateId)), ctx, defaultId);
  // Campaign banners are a separate layer: the first live banner whose audience, dates and mail type match goes under the signature.
  const bannerRes = resolve(rules.filter((r) => banners.has(r.templateId)), ctx);
  const banner = bannerRes.templateId ? templates.find((t) => t.id === bannerRes.templateId) : undefined;
  if (!res.templateId && !banner) return { ok: true, templateId: null, version: null, html: "", text: "", missing: [], trace: res.trace };

  const internal = new Set(tenant.domains.map((d) => d.toLowerCase()));
  const external = req.recipients.length === 0 || req.recipients.some((r) => !internal.has(domainOf(r)));
  const values = fieldValues(user);
  const template = res.templateId ? templates.find((t) => t.id === res.templateId)! : undefined;
  const out = template ? render(layoutForMessage(template.layout, { reply: req.mode === "reply", external }), values) : { html: "", text: "", missing: [] as string[] };
  const extra = banner ? render(banner.layout, values) : undefined;
  return {
    ok: true,
    templateId: template?.id ?? null,
    version: template?.version ?? null,
    html: extra ? out.html + extra.html : out.html,
    text: extra?.text.trim() ? [out.text, extra.text].filter(Boolean).join("\n\n") : out.text,
    missing: out.missing,
    trace: res.trace,
    bannerId: banner?.id ?? null,
  };
}
