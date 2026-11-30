import { layoutForMessage, render, type FieldValues } from "@sing365/render";
import { domainOf, resolve, type Mode, type ResolveContext, type Rule, type TraceEntry } from "@sing365/rules";
import type { DataLayer, DirectoryUser, TenantSettings } from "./data/types";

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

/** Whether pilot mode lets this person get signatures (always true when pilot mode is off). */
export function inPilot(settings: TenantSettings | undefined, userId: string): boolean {
  const pilot = settings?.pilot;
  return !pilot?.enabled || pilot.userIds.includes(userId);
}

export async function buildSignature(db: DataLayer, req: SignatureRequest): Promise<SignatureResult> {
  const tenant = await db.getTenant(req.tenantId);
  if (!tenant) return { ok: false, reason: "tenant_not_found", trace: [] };
  const user = await db.findUserByEmail(tenant.id, req.from);
  if (!user || !user.accountEnabled) return { ok: false, reason: "unknown_sender", trace: [] };
  if (!inPilot(tenant.settings, user.id)) return { ok: true, templateId: null, version: null, html: "", text: "", missing: [], trace: [], outsidePilot: true };

  const rules = await db.listRules(tenant.id);
  const templates = await db.listTemplates(tenant.id);
  const published = new Set(templates.filter((t) => t.status === "published").map((t) => t.id));
  const defaultId = tenant.settings.defaultTemplateId && published.has(tenant.settings.defaultTemplateId) ? tenant.settings.defaultTemplateId : null;
  const res = resolveWithDefault(
    rules.filter((r) => published.has(r.templateId)),
    {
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
    },
    defaultId,
  );
  if (!res.templateId) return { ok: true, templateId: null, version: null, html: "", text: "", missing: [], trace: res.trace };
  const template = templates.find((t) => t.id === res.templateId)!;
  const internal = new Set(tenant.domains.map((d) => d.toLowerCase()));
  const external = req.recipients.length === 0 || req.recipients.some((r) => !internal.has(domainOf(r)));
  const out = render(layoutForMessage(template.layout, { reply: req.mode === "reply", external }), fieldValues(user));
  return { ok: true, templateId: template.id, version: template.version, html: out.html, text: out.text, missing: out.missing, trace: res.trace };
}
