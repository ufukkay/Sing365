import { resolve, senderMatches, type Rule, type Sender, type SenderCondition } from "@sing365/rules";
import type { DirectoryGroup, DirectoryUser } from "./data/types";
import { fieldValues } from "./signature";

/**
 * Who a signature goes to, in the terms the panel shows: everyone, or any of the chosen groups,
 * departments, offices and people; minus the excluded people and groups.
 * Stored as the rule's senders/exceptions; offices are `office_location equals` conditions.
 */
export interface Targeting {
  all: boolean;
  groups: string[];
  departments: string[];
  offices: string[];
  users: string[];
  exceptUsers: string[];
  exceptGroups: string[];
}

export const OFFICE_KEY = "office_location";

const uniq = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

/** The rule a signature's targeting is edited through, or undefined when it uses settings this screen cannot show. */
export function editableRule(rules: Rule[]): Rule | undefined {
  const [rule] = rules;
  if (rules.length !== 1 || !rule) return undefined;
  if (rule.activeFrom != null || rule.activeUntil != null) return undefined;
  if (rule.recipients.domains?.length || Object.keys(rule.recipients).some((key) => key !== "scope" && key !== "domains")) return undefined;
  return toTargeting(rule) ? rule : undefined;
}

export function toTargeting(rule: Pick<Rule, "senders" | "exceptions">): Targeting | undefined {
  const { senders } = rule;
  const exceptions = rule.exceptions ?? {};
  if (Object.keys(senders).some((key) => !["all", "groups", "departments", "users", "attr"].includes(key))) return undefined;
  if (Object.keys(exceptions).some((key) => !["users", "groups"].includes(key))) return undefined;
  const attrs = senders.attr ?? [];
  if (attrs.some((a) => a.key !== OFFICE_KEY || a.op !== "equals" || !a.value)) return undefined;
  const t: Targeting = {
    all: senders.all === true,
    groups: senders.groups ?? [],
    departments: senders.departments ?? [],
    offices: attrs.map((a) => a.value!),
    users: senders.users ?? [],
    exceptUsers: exceptions.users ?? [],
    exceptGroups: exceptions.groups ?? [],
  };
  // "Everyone" plus specific targets is not something this screen can show faithfully.
  if (t.all && (t.groups.length || t.departments.length || t.offices.length || t.users.length)) return undefined;
  return t;
}

export function hasTargets(t: Targeting): boolean {
  return t.all || t.groups.length + t.departments.length + t.offices.length + t.users.length > 0;
}

export function toSenders(t: Targeting): SenderCondition {
  if (t.all) return { all: true };
  const s: SenderCondition = {};
  if (t.groups.length) s.groups = uniq(t.groups);
  if (t.departments.length) s.departments = uniq(t.departments);
  if (t.offices.length) s.attr = uniq(t.offices).map((value) => ({ key: OFFICE_KEY, op: "equals" as const, value }));
  if (t.users.length) s.users = uniq(t.users);
  return s;
}

export function toExceptions(t: Targeting): SenderCondition {
  const e: SenderCondition = {};
  if (t.exceptUsers.length) e.users = uniq(t.exceptUsers);
  if (t.exceptGroups.length) e.groups = uniq(t.exceptGroups);
  return e;
}

export interface Names {
  groups: Map<string, string>;
  people: Map<string, string>;
}

export function namesFrom(groups: DirectoryGroup[], people: { id: string; displayName: string }[]): Names {
  return {
    groups: new Map(groups.map((g) => [g.id, g.displayName])),
    people: new Map(people.map((p) => [p.id, p.displayName])),
  };
}

function list(items: string[], max = 3): string {
  if (items.length <= max) return items.join(", ");
  return `${items.slice(0, max).join(", ")} ve ${items.length - max} diğer`;
}

/** One line in plain Turkish, e.g. "Satış grubu, İstanbul ofisi · 2 kişi hariç". */
export function describeTargeting(t: Targeting, names: Names): string {
  const parts: string[] = [];
  if (t.all) parts.push("Tüm çalışanlar");
  else {
    if (t.groups.length) parts.push(`${list(t.groups.map((id) => names.groups.get(id) ?? "silinmiş grup"))} ${t.groups.length > 1 ? "grupları" : "grubu"}`);
    if (t.departments.length) parts.push(`${list(t.departments)} ${t.departments.length > 1 ? "departmanları" : "departmanı"}`);
    if (t.offices.length) parts.push(`${list(t.offices)} ${t.offices.length > 1 ? "ofisleri" : "ofisi"}`);
    if (t.users.length) parts.push(t.users.length <= 2 ? list(t.users.map((id) => names.people.get(id) ?? "silinmiş kişi")) : `${t.users.length} kişi`);
  }
  if (!parts.length) parts.push("Henüz kimse seçilmedi");
  const except: string[] = [];
  if (t.exceptGroups.length) except.push(`${list(t.exceptGroups.map((id) => names.groups.get(id) ?? "silinmiş grup"))} ${t.exceptGroups.length > 1 ? "grupları" : "grubu"}`);
  if (t.exceptUsers.length) except.push(t.exceptUsers.length <= 2 ? list(t.exceptUsers.map((id) => names.people.get(id) ?? "silinmiş kişi")) : `${t.exceptUsers.length} kişi`);
  return except.length ? `${parts.join(", ")} · ${except.join(" ve ")} hariç` : parts.join(", ");
}

/** The engine's view of a directory person. Department overrides win, like at send time. */
export function senderOf(user: DirectoryUser): Sender {
  return {
    id: user.id,
    email: user.email,
    department: user.overrides.department ?? user.department,
    groupIds: user.groupIds,
    attrs: Object.fromEntries(Object.entries(fieldValues(user)).map(([k, v]) => [k, v ?? ""])),
  };
}

/** Whether a person is in a rule's audience (targeted and not excepted), ignoring priority. */
export function inAudience(rule: Pick<Rule, "senders" | "exceptions">, sender: Sender): boolean {
  return senderMatches(rule.senders, sender) !== null && senderMatches(rule.exceptions, sender) === null;
}

export interface AssignmentCounts {
  /** People the signature's rule reaches. */
  targeted: number;
  /** People who actually get it on a new mail to an outside address (earlier signatures win). */
  receives: number;
}

/**
 * Counts per signature over the given people. "receives" resolves each person the way the relay
 * does for a new message to an external recipient, among the given (published or to-be-published) rules.
 */
export function assignmentCounts(rules: Rule[], users: DirectoryUser[], internalDomains: string[]): Map<string, AssignmentCounts> {
  const counts = new Map<string, AssignmentCounts>();
  for (const rule of rules) counts.set(rule.templateId, { targeted: 0, receives: 0 });
  const now = new Date();
  for (const user of users) {
    const sender = senderOf(user);
    for (const rule of rules) if (rule.enabled && inAudience(rule, sender)) counts.get(rule.templateId)!.targeted++;
    const res = resolve(rules, { sender, mode: "new", recipients: [], internalDomains, now });
    if (res.templateId) counts.get(res.templateId)!.receives++;
  }
  return counts;
}

/** Distinct non-empty values with how many people have each, most common first. */
export function facet(users: DirectoryUser[], pick: (u: DirectoryUser) => string | undefined): { value: string; count: number }[] {
  const m = new Map<string, { value: string; count: number }>();
  for (const u of users) {
    const v = pick(u)?.trim();
    if (!v) continue;
    // Same folding as the rule engine (toLowerCase), so one entry always matches the people it counts.
    const key = v.toLowerCase();
    const entry = m.get(key) ?? { value: v, count: 0 };
    entry.count++;
    m.set(key, entry);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "tr"));
}
