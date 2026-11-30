import { describe, expect, it } from "vitest";
import { seedData, SEED_TENANT_ID } from "../lib/data/seed";
import { buildSignature } from "../lib/signature";

const base = { tenantId: SEED_TENANT_ID, now: new Date("2026-12-01T10:00:00Z") };

describe("buildSignature on seed data", () => {
  it("gives sales a campaign signature for external new mail", async () => {
    const r = await buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "new", recipients: ["client@other.com"] });
    expect(r.ok && r.templateId).toBe("t-sales");
    expect(r.ok && r.html).toContain("Ayşe Yılmaz");
  });

  it("gives the full signature for internal new mail and the short one for replies", async () => {
    const internal = await buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "new", recipients: ["mehmet.demir@example.com"] });
    expect(internal.ok && internal.templateId).toBe("t-full");
    const reply = await buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "reply", recipients: [] });
    expect(reply.ok && reply.templateId).toBe("t-reply");
  });

  it("resolves aliases to the person", async () => {
    const r = await buildSignature(seedData, { ...base, from: "SATIS@example.com", mode: "new", recipients: [] });
    expect(r.ok && r.html).toContain("Ayşe Yılmaz");
  });

  it("hides the mobile line for someone without a mobile number", async () => {
    const r = await buildSignature(seedData, { ...base, from: "mehmet.demir@example.com", mode: "new", recipients: [] });
    expect(r.ok && r.html).not.toContain(">M ");
    expect(r.ok && r.missing).toContain("mobile_phone");
  });

  it("lets overrides win over synced values", async () => {
    const r = await buildSignature(seedData, { ...base, from: "zeynep.kaya@example.com", mode: "new", recipients: [] });
    expect(r.ok && r.html).toContain("İK Uzmanı");
  });

  it("refuses unknown senders and other tenants", async () => {
    expect((await buildSignature(seedData, { ...base, from: "nobody@example.com", mode: "new", recipients: [] })).ok).toBe(false);
    expect((await buildSignature(seedData, { ...base, tenantId: "other", from: "ayse.yilmaz@example.com", mode: "new", recipients: [] })).ok).toBe(false);
  });

  it("pilot mode signs only the people in the pilot", async () => {
    try {
      await seedData.updateTenantSettings(SEED_TENANT_ID, { pilot: { enabled: true, userIds: ["u-2"] } });
      const out = await buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "new", recipients: ["client@other.com"] });
      expect(out.ok && out.templateId).toBeNull();
      expect(out.ok && out.outsidePilot).toBe(true);
      const off = await seedData.updateTenantSettings(SEED_TENANT_ID, { pilot: { enabled: false, userIds: ["u-2"] } }).then(() =>
        buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "new", recipients: ["client@other.com"] }));
      expect(off.ok && off.templateId).toBe("t-sales");
    } finally {
      await seedData.updateTenantSettings(SEED_TENANT_ID, { pilot: undefined });
    }
  });

  it("adds a live campaign banner under the signature, only inside its dates", async () => {
    const { bannerLayout } = await import("../lib/banner");
    const id = await seedData.saveBanner(SEED_TENANT_ID, {
      name: "Fuar",
      layout: bannerLayout({ src: "https://cdn.example.com/fuar.png", width: 600, naturalWidth: 1200, naturalHeight: 200, href: "https://example.com/fuar", alt: "Fuar" }),
      status: "published",
      rule: { senders: { all: true }, exceptions: {}, recipients: { scope: "external" }, appliesTo: "new", activeFrom: "2026-11-30T00:00:00Z", activeUntil: "2026-12-05T00:00:00Z" },
    });
    try {
      const during = await buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "new", recipients: ["client@other.com"] });
      expect(during.ok && during.bannerId).toBe(id);
      expect(during.ok && during.html).toContain("fuar.png");
      expect(during.ok && during.html).toContain("Ayşe Yılmaz");
      const after = await buildSignature(seedData, { ...base, now: new Date("2026-12-06T10:00:00Z"), from: "ayse.yilmaz@example.com", mode: "new", recipients: ["client@other.com"] });
      expect(after.ok && after.bannerId).toBeNull();
      const reply = await buildSignature(seedData, { ...base, from: "ayse.yilmaz@example.com", mode: "reply", recipients: ["client@other.com"] });
      expect(reply.ok && reply.bannerId).toBeNull();
    } finally {
      await seedData.deleteBanner(SEED_TENANT_ID, id!);
    }
  });

  it("signs a sign-in-disabled account only once it is marked as a shared mailbox", async () => {
    const send = () => buildSignature(seedData, { ...base, from: "bilgi@example.com", mode: "new", recipients: ["client@other.com"] });
    expect((await send()).ok).toBe(false);
    try {
      await seedData.updateTenantSettings(SEED_TENANT_ID, { sharedMailboxIds: ["u-4"] });
      const r = await send();
      expect(r.ok && r.templateId).toBeTruthy();
      expect((await seedData.listPeople(SEED_TENANT_ID)).some((p) => p.id === "u-4")).toBe(true);
    } finally {
      await seedData.updateTenantSettings(SEED_TENANT_ID, { sharedMailboxIds: [] });
    }
  });
});
