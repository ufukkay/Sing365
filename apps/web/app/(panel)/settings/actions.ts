"use server";
import { revalidatePath } from "next/cache";
import { requirePanel } from "@/lib/context";
import { redirect } from "next/navigation";
import { data } from "@/lib/data";

export interface RelayKeyState {
  /** The new key. Shown once: only its hash is stored. */
  key?: string;
}

/** Makes a new relay key for the tenant. Any earlier key stops working at once. */
export async function createRelayKeyAction(_prev: RelayKeyState): Promise<RelayKeyState> {
  const { tenantId } = await requirePanel();
  const key = await data.createRelayKey(tenantId);
  revalidatePath("/settings");
  revalidatePath("/");
  return { key };
}

/** Turns pilot mode on or off and sets who is in the pilot. Ids must be the tenant's own people. */
export async function savePilotAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const enabled = form.get("pilot") === "on";
  const wanted = [...new Set(form.getAll("pilotUsers").filter((v): v is string => typeof v === "string" && v.length > 0))].slice(0, 500);
  const people = new Set((await data.listPeople(tenantId)).map((p) => p.id));
  const userIds = wanted.filter((id) => people.has(id));
  if (enabled && userIds.length === 0) redirect("/settings?pilot=empty#pilot");
  await data.updateTenantSettings(tenantId, { pilot: { enabled, userIds } });
  revalidatePath("/settings");
  revalidatePath("/assignments");
  revalidatePath("/");
  redirect("/settings?pilot=saved#pilot");
}

/** Marks which sign-in-disabled accounts are shared mailboxes, so they get signatures like everyone else. */
export async function saveSharedMailboxesAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const disabled = new Set((await data.listDisabledPeople(tenantId)).map((p) => p.id));
  const ids = [...new Set(form.getAll("sharedMailboxes").filter((v): v is string => typeof v === "string" && disabled.has(v)))].slice(0, 1000);
  await data.updateTenantSettings(tenantId, { sharedMailboxIds: ids });
  revalidatePath("/settings");
  revalidatePath("/assignments");
  redirect("/settings?shared=saved#shared");
}
