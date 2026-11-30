"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Rule } from "@sing365/rules";
import { requirePanel } from "@/lib/context";
import { data } from "@/lib/data";
import { bannerLayout, submittedBanner } from "@/lib/banner";
import { toExceptions, toSenders, toTargeting } from "@/lib/targeting";
import { submittedTargeting } from "@/lib/targeting-form";

const editUrl = (id: string, notice: string) => `/campaigns/edit?${new URLSearchParams({ ...(id ? { id } : {}), notice })}`;

function isoOrNull(v: FormDataEntryValue | null): string | null | undefined {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function refresh() {
  revalidatePath("/campaigns");
  revalidatePath("/assignments");
  revalidatePath("/");
}

/** Creates or updates a campaign banner: image, audience, dates and which mail it goes on. */
export async function saveBannerAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  const [templates, rules] = await Promise.all([data.listTemplates(tenantId), data.listRules(tenantId)]);
  const existing = id ? templates.find((t) => t.id === id && t.kind === "banner") : undefined;
  if (id && !existing) redirect("/campaigns");

  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const banner = submittedBanner(form);
  const activeFrom = isoOrNull(form.get("activeFrom"));
  const activeUntil = isoOrNull(form.get("activeUntil"));
  const scope = form.get("recipientScope") === "external" ? "external" : "any";
  const appliesTo: Rule["appliesTo"] = form.get("appliesTo") === "new" ? "new" : "both";
  if (!name) redirect(editUrl(id, "name"));
  if (!banner) redirect(editUrl(id, "image"));
  if (activeFrom === undefined || activeUntil === undefined || (activeFrom && activeUntil && activeUntil <= activeFrom)) redirect(editUrl(id, "dates"));

  const saved = rules.find((r) => r.templateId === id);
  const parsed = await submittedTargeting(form, tenantId, saved ? toTargeting(saved) : undefined);
  if ("problem" in parsed) redirect(editUrl(id, parsed.problem));

  const savedId = await data.saveBanner(tenantId, {
    id: existing?.id,
    name,
    layout: bannerLayout(banner),
    status: form.get("publish") === "on" ? "published" : "draft",
    rule: {
      senders: toSenders(parsed.targeting),
      exceptions: toExceptions(parsed.targeting),
      recipients: { scope },
      appliesTo,
      activeFrom: activeFrom ?? null,
      activeUntil: activeUntil ?? null,
    },
  });
  if (!savedId) redirect("/campaigns");
  refresh();
  redirect(`/campaigns?saved=${savedId}`);
}

export async function deleteBannerAction(form: FormData) {
  const { tenantId } = await requirePanel();
  const id = String(form.get("id") ?? "");
  if (id) await data.deleteBanner(tenantId, id);
  refresh();
  redirect("/campaigns");
}
