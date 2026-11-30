import { describe, expect, it } from "vitest";
import type { Rule } from "@sing365/rules";
import type { DirectoryUser } from "../lib/data/types";
import {
  assignmentCounts, describeTargeting, editableRule, facet, inAudience, namesFrom, senderOf, toExceptions, toSenders, toTargeting, type Targeting,
} from "../lib/targeting";

function person(id: string, extra: Partial<DirectoryUser> = {}): DirectoryUser {
  return {
    id, email: `${id}@ornekfirma.com`, aliases: [], displayName: id, groupIds: [], customAttrs: {}, overrides: {},
    accountEnabled: true, lastSyncedAt: null, ...extra,
  };
}

const none: Targeting = { all: false, groups: [], departments: [], offices: [], users: [], audiences: [], match: "all", conditions: [], exceptUsers: [], exceptGroups: [] };

function rule(id: string, priority: number, t: Targeting, extra: Partial<Rule> = {}): Rule {
  return { id, templateId: `t-${id}`, priority, enabled: true, appliesTo: "both", recipients: { scope: "any" }, senders: toSenders(t), exceptions: toExceptions(t), ...extra };
}

describe("targeting", () => {
  it("round-trips groups, departments, offices, people and exceptions through a rule", () => {
    const t: Targeting = { ...none, groups: ["g1"], departments: ["Satış"], offices: ["İstanbul"], users: ["u9"], exceptUsers: ["u2"], exceptGroups: ["g7"] };
    const r = rule("a", 10, t);
    expect(r.senders.attr).toEqual([{ key: "office_location", op: "equals", value: "İstanbul" }]);
    expect(toTargeting(r)).toEqual(t);
    expect(editableRule([r])).toBe(r);
  });

  it("targets by Entra field conditions joined with ve / veya", () => {
    const t: Targeting = {
      ...none,
      conditions: [
        { key: "department", op: "equals", value: "Satış" },
        { key: "city", op: "equals", value: "İzmir" },
      ],
    };
    const r = rule("a", 10, t);
    expect(toTargeting(r)).toEqual(t);
    expect(editableRule([r])).toBe(r);
    expect(inAudience(r, senderOf(person("ayse", { department: "satış", city: "İzmir" })))).toBe(true);
    expect(inAudience(r, senderOf(person("can", { department: "Satış", city: "Ankara" })))).toBe(false);
    const any = rule("b", 10, { ...t, match: "any" });
    expect(inAudience(any, senderOf(person("can", { department: "Satış", city: "Ankara" })))).toBe(true);
    expect(describeTargeting(t, namesFrom([], []))).toBe('Departman eşittir "Satış" ve Şehir eşittir "İzmir" olanlar');
    expect(toSenders({ ...t, conditions: [{ key: "job_title", op: "equals", value: " " }] }).conditions).toBeUndefined();
  });

  it("keeps saved audiences in a rule and applies them through effectiveRules", async () => {
    const { effectiveRules } = await import("../lib/targeting");
    const t: Targeting = { ...none, audiences: ["a1"] };
    const r = rule("a", 10, t);
    expect(toTargeting(r)).toEqual(t);
    const audiences = [{ id: "a1", name: "Ankara", senders: { attr: [{ key: "office_location", op: "equals" as const, value: "Ankara" }] } }];
    const [live] = effectiveRules([r], audiences);
    expect(inAudience(live!, senderOf(person("can", { officeLocation: "ankara" })))).toBe(true);
    expect(inAudience(r, senderOf(person("can", { officeLocation: "ankara" })))).toBe(false);
    expect(describeTargeting(t, namesFrom([], [], audiences))).toBe("Ankara kitlesi");
  });

  it("matches any chosen target and honours exceptions", () => {
    const r = rule("a", 10, { ...none, departments: ["satış"], offices: ["Ankara"], exceptUsers: ["ali"] });
    expect(inAudience(r, senderOf(person("ayse", { department: "Satış" })))).toBe(true);
    expect(inAudience(r, senderOf(person("can", { officeLocation: "ankara" })))).toBe(true);
    expect(inAudience(r, senderOf(person("ali", { department: "Satış" })))).toBe(false);
    expect(inAudience(r, senderOf(person("ece", { department: "Muhasebe" })))).toBe(false);
  });

  it("leaves rules it cannot show to the advanced view", () => {
    expect(editableRule([rule("a", 10, none, { activeFrom: "2026-01-01" })])).toBeUndefined();
    expect(editableRule([rule("a", 10, none, { senders: { attr: [{ key: "job_title", op: "contains", value: "Müdür" }] } })])).toBeUndefined();
    expect(editableRule([rule("a", 10, none, { senders: { all: true, groups: ["g1"] } })])).toBeUndefined();
    expect(editableRule([rule("a", 10, none), rule("b", 20, none)])).toBeUndefined();
  });

  it("describes targeting in plain Turkish", () => {
    const names = namesFrom([{ id: "g1", displayName: "Satış" }], [{ id: "u1", displayName: "Ayşe Yılmaz" }]);
    expect(describeTargeting({ ...none, all: true }, names)).toBe("Tüm çalışanlar");
    expect(describeTargeting({ ...none, groups: ["g1"], offices: ["İstanbul"], exceptUsers: ["u1"] }, names)).toBe("Satış grubu, İstanbul ofisi · Ayşe Yılmaz hariç");
  });

  it("counts who is targeted and who actually gets each signature, earlier signatures first", () => {
    const users = [person("a", { department: "Satış" }), person("b", { department: "Satış" }), person("c")];
    const sales = rule("sales", 10, { ...none, departments: ["Satış"] });
    const everyone = rule("all", 20, { ...none, all: true });
    const counts = assignmentCounts([everyone, sales], users, ["ornekfirma.com"]);
    expect(counts.get("t-sales")).toEqual({ targeted: 2, receives: 2 });
    expect(counts.get("t-all")).toEqual({ targeted: 3, receives: 1 });
  });

  it("gives the default signature to people no signature reaches", () => {
    const users = [person("a", { department: "Satış" }), person("c")];
    const sales = rule("sales", 10, { ...none, departments: ["Satış"] });
    const counts = assignmentCounts([sales], users, ["ornekfirma.com"], "t-default");
    expect(counts.get("t-sales")).toEqual({ targeted: 1, receives: 1 });
    expect(counts.get("t-default")).toEqual({ targeted: 0, receives: 1 });
    expect(assignmentCounts([sales], users, ["ornekfirma.com"]).get("t-default")).toBeUndefined();
  });

  it("lists departments and offices with head counts", () => {
    const users = [person("a", { officeLocation: "İstanbul" }), person("b", { officeLocation: "İSTANBUL" }), person("c", { officeLocation: "Ankara" }), person("d")];
    expect(facet(users, (u) => u.officeLocation)).toEqual([{ value: "İstanbul", count: 2 }, { value: "Ankara", count: 1 }]);
  });
});
