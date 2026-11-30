import "server-only";
import type { AttrCondition } from "@sing365/rules";
import { data } from "./data";
import { CONDITION_OPS, hasTargets, MAX_CONDITIONS, validCondition, type Targeting } from "./targeting";

const MAX_TARGETS = 500;

export function submittedList(form: FormData, name: string): string[] {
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

export type TargetingProblem = "condition" | "empty_audience" | "group";

/**
 * Reads the TargetPicker fields of a form and checks them: complete conditions, someone chosen,
 * and group/person ids that belong to the tenant (ids in `saved` are allowed even if they left the directory).
 */
export async function submittedTargeting(form: FormData, tenantId: string, saved?: Targeting): Promise<{ targeting: Targeting } | { problem: TargetingProblem }> {
  const conditions = submittedConditions(form);
  const audienceIds = new Set(((await data.getTenant(tenantId))?.settings.audiences ?? []).map((a) => a.id));
  const targeting: Targeting = {
    all: form.get("audience") !== "some",
    groups: submittedList(form, "groups"),
    departments: submittedList(form, "departments"),
    offices: submittedList(form, "offices"),
    users: submittedList(form, "users"),
    audiences: submittedList(form, "audiences").filter((id) => audienceIds.has(id)),
    match: form.get("conditionMatch") === "any" ? "any" : "all",
    conditions: conditions ?? [],
    exceptUsers: submittedList(form, "exceptUsers"),
    exceptGroups: submittedList(form, "exceptGroups"),
  };
  if (!targeting.all && conditions === null) return { problem: "condition" };
  if (targeting.all) Object.assign(targeting, { groups: [], departments: [], offices: [], users: [], audiences: [], conditions: [] });
  if (!hasTargets(targeting)) return { problem: "empty_audience" };

  const [groups, people] = await Promise.all([data.listGroups(tenantId), data.listPeople(tenantId)]);
  const known = new Set([...groups.map((g) => g.id), ...people.map((p) => p.id)]);
  const savedIds = new Set(saved ? [...saved.groups, ...saved.users, ...saved.exceptGroups, ...saved.exceptUsers] : []);
  const unknown = [...targeting.groups, ...targeting.users, ...targeting.exceptGroups, ...targeting.exceptUsers].some((x) => !known.has(x) && !savedIds.has(x));
  if (unknown) return { problem: "group" };
  return { targeting };
}
