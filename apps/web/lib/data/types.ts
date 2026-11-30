import type { Layout } from "@sing365/render";
import type { Rule, SavedAudience } from "@sing365/rules";

/**
 * The data layer contract. The seed implementation (seed.ts) and the Postgres
 * implementation (replica-backend) both satisfy it, so swapping one for the
 * other changes no screen code. Every call is scoped to one tenant.
 */

export type DeploymentMode = "client" | "server" | "both";

export interface Tenant {
  id: string;
  entraTenantId: string;
  name: string;
  domains: string[];
  deploymentMode: DeploymentMode;
  consentStatus: "pending" | "granted" | "revoked";
  /** Whether a relay key exists (the key itself is stored only as a hash). */
  relayKeySet: boolean;
  settings: TenantSettings;
}

/** Panel settings kept per tenant (tenants.settings). Every field is optional so old rows read as defaults. */
export interface TenantSettings {
  /** Pilot mode: only these people get signatures, whatever the signatures' own audiences say. */
  pilot?: { enabled: boolean; userIds: string[] };
  /** Signature for people no signature's audience reaches ("else"). Only used while it is published. */
  defaultTemplateId?: string | null;
  /** Disabled accounts that are shared mailboxes: treated like everyone else (pickers, counts, signatures). */
  sharedMailboxIds?: string[];
  /** Named audiences defined once and chosen in any signature or campaign ("İzmir Satış"). */
  audiences?: SavedAudience[];
}

export interface DirectoryUser {
  id: string;
  email: string;
  aliases: string[];
  displayName: string;
  givenName?: string;
  surname?: string;
  jobTitle?: string;
  department?: string;
  companyName?: string;
  officeLocation?: string;
  businessPhone?: string;
  mobilePhone?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  faxNumber?: string;
  /** Two-letter country of use, e.g. TR. */
  usageLocation?: string;
  /** e.g. tr-TR */
  preferredLanguage?: string;
  photoUrl?: string;
  groupIds: string[];
  customAttrs: Record<string, string>;
  /** On-premises extension attributes (extensionAttribute1..15), as {{ext.extensionAttribute1}}. */
  extAttrs?: Record<string, string>;
  overrides: Record<string, string>;
  accountEnabled: boolean;
  lastSyncedAt: string | null;
}

export interface DirectoryGroup {
  id: string;
  displayName: string;
}

export interface Template {
  id: string;
  name: string;
  kind: "signature" | "disclaimer" | "banner";
  status: "draft" | "published" | "archived";
  version: number;
  layout: Layout;
  updatedAt: string;
}

export interface SyncStatus {
  state: "never" | "running" | "succeeded" | "failed";
  finishedAt: string | null;
  usersChanged: number;
  error?: string;
}

/** A new template together with the one rule that decides who gets it. */
export interface NewTemplate {
  name: string;
  kind: Template["kind"];
  status: Template["status"];
  layout: Layout;
  /** Lower runs first. Stored as the template's sort order. */
  priority: number;
  rule: Pick<Rule, "senders" | "recipients" | "appliesTo"> & Partial<Pick<Rule, "exceptions" | "enabled">>;
}

export interface PersonRef {
  id: string;
  email: string;
  displayName: string;
}

export interface VisualTemplateUpdate {
  name: string;
  layout: Layout;
  version: number;
}

export interface TemplateApplicationUpdate extends Pick<Rule, "senders" | "recipients" | "appliesTo" | "priority" | "enabled"> {
  /** People and groups left out even when the senders match. Omitted: unchanged. */
  exceptions?: Rule["exceptions"];
  ruleId?: string;
  version: number;
  /** New design (e.g. with the short reply version switched); omitted: unchanged. */
  layout?: Layout;
}

/** A campaign banner: a "banner" template with exactly one rule (audience, dates, which mail). */
export interface BannerInput {
  /** Omitted: create. */
  id?: string;
  name: string;
  layout: Layout;
  status: "draft" | "published";
  rule: Pick<Rule, "senders" | "exceptions" | "recipients" | "appliesTo"> & { activeFrom: string | null; activeUntil: string | null };
}

export interface DataLayer {
  getTenant(tenantId: string): Promise<Tenant | null>;
  getTenantByEntraId(entraTenantId: string): Promise<Tenant | null>;
  /** The tenant whose Exchange rule stamps this relay key (stored only as a SHA-256 hash). */
  getTenantByRelayKey(key: string): Promise<Tenant | null>;
  /** Makes a new relay key for the tenant, replacing any earlier one, and returns it (shown once). */
  createRelayKey(tenantId: string): Promise<string>;
  /** Merges the given top-level keys into the tenant's settings. */
  updateTenantSettings(tenantId: string, patch: Partial<TenantSettings>): Promise<void>;
  /** People by display name; `q` searches name and address. At most `limit` (default 500). */
  /** Active (enabled) accounts only. */
  listUsers(tenantId: string, opts?: { q?: string; limit?: number }): Promise<DirectoryUser[]>;
  countUsers(tenantId: string): Promise<{ total: number; enabled: number }>;
  /** Name and address of every enabled person (up to 5,000), for pickers. */
  listPeople(tenantId: string): Promise<PersonRef[]>;
  /** Accounts with sign-in turned off (shared mailboxes are among them), for marking shared mailboxes. */
  listDisabledPeople(tenantId: string): Promise<PersonRef[]>;
  getUser(tenantId: string, userId: string): Promise<DirectoryUser | null>;
  /** Matches the primary address or any alias, case-insensitively. */
  findUserByEmail(tenantId: string, email: string): Promise<DirectoryUser | null>;
  listGroups(tenantId: string): Promise<DirectoryGroup[]>;
  listTemplates(tenantId: string): Promise<Template[]>;
  getTemplate(tenantId: string, templateId: string): Promise<Template | null>;
  listRules(tenantId: string): Promise<Rule[]>;
  getSyncStatus(tenantId: string): Promise<SyncStatus>;
  /** Saves a template and its rule together. Returns the new template id. */
  createTemplateWithRule(tenantId: string, input: NewTemplate): Promise<string>;
  /** Replaces a template's name and layout and bumps its version (the add-in re-fetches on a new version). */
  updateTemplate(tenantId: string, templateId: string, input: { name: string; layout: Layout }): Promise<void>;
  updateVisualTemplate(tenantId: string, templateId: string, input: VisualTemplateUpdate): Promise<boolean>;
  updateTemplateApplication(tenantId: string, templateId: string, input: TemplateApplicationUpdate): Promise<boolean>;
  setVisualTemplateStatus(tenantId: string, templateId: string, version: number, status: Template["status"], previous: Template["status"]): Promise<boolean>;
  /** Sets signature priorities to the given order (10, 20, 30...). Ids that are not the tenant's signatures are ignored. */
  setSignatureOrder(tenantId: string, templateIds: string[]): Promise<void>;
  deleteArchivedTemplate(tenantId: string, templateId: string, version: number): Promise<boolean>;
  /** Creates or replaces a campaign banner and its rule. Returns its id, or null when the id is not one of the tenant's banners. */
  saveBanner(tenantId: string, input: BannerInput): Promise<string | null>;
  deleteBanner(tenantId: string, bannerId: string): Promise<void>;
}
