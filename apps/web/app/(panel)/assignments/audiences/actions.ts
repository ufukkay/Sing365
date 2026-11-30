"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { toSenders } from "@/lib/targeting";
import { submittedTargeting } from "@/lib/targeting-form";

const MAX_AUDIENCES = 200;
const url = (params: Record<string, string>) => `/assignments/audiences?${new URLSearchParams(params)}`;

function refresh() {
  revalidatePath("/assignments");
  revalidatePath("/assignments/audiences");
  revalidatePath("/campaigns");
  revalidatePath("/signatures/apply");
}

/** Creates or updates a saved audience: a name plus groups, departments, offices, people and conditions. */
export async function saveAudienceAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const tenant = await data.getTenant(tenantId);
  const audiences = tenant?.settings.audiences ?? [];
  const id = String(form.get("id") ?? "");
  const existing = id ? audiences.find((a) => a.id === id) : undefined;
  if (id && !existing) redirect("/assignments/audiences");
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) redirect(url({ ...(id ? { id } : {}), notice: "name" }));
  if (audiences.some((a) => a.id !== id && a.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"))) redirect(url({ ...(id ? { id } : {}), notice: "duplicate" }));
  if (!existing && audiences.length >= MAX_AUDIENCES) redirect(url({ notice: "limit" }));

  const parsed = await submittedTargeting(form, tenantId);
  if ("problem" in parsed) redirect(url({ ...(id ? { id } : {}), notice: parsed.problem }));
  // An audience is never "everyone" and never refers to other audiences.
  const senders = toSenders({ ...parsed.targeting, all: false, audiences: [] });
  const saved = { id: existing?.id ?? randomUUID(), name, senders };
  await data.updateTenantSettings(tenantId, { audiences: existing ? audiences.map((a) => (a.id === id ? saved : a)) : [...audiences, saved] });
  refresh();
  redirect(url({ notice: "saved" }));
}

export async function deleteAudienceAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const [tenant, rules] = await Promise.all([data.getTenant(tenantId), data.listRules(tenantId)]);
  if (rules.some((r) => r.senders.audiences?.includes(id) || r.exceptions?.audiences?.includes(id))) redirect(url({ notice: "in_use" }));
  await data.updateTenantSettings(tenantId, { audiences: (tenant?.settings.audiences ?? []).filter((a) => a.id !== id) });
  refresh();
  redirect(url({ notice: "deleted" }));
}
