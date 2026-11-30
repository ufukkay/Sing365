import type { SavedAudience } from "@sing365/rules";
import type { TargetPickerProps } from "@/components/target-picker";
import type { DirectoryGroup, DirectoryUser } from "./data/types";
import { fieldValues } from "./signature";
import { conditionFields, facet, OFFICE_KEY, senderOf, type Targeting } from "./targeting";

/** Everything the TargetPicker needs from the directory, for any screen that picks an audience. */
export function targetPickerProps(users: DirectoryUser[], groups: DirectoryGroup[], initial: Targeting, savedAudiences: SavedAudience[] = []): TargetPickerProps {
  const valuesOf = users.map(fieldValues);
  const memberCount = new Map<string, number>();
  for (const u of users) for (const g of u.groupIds) memberCount.set(g, (memberCount.get(g) ?? 0) + 1);
  const people = (n: number) => `${n} kişi`;
  return {
    initial,
    savedAudiences,
    groups: groups.map((g) => ({ value: g.id, label: g.displayName, hint: people(memberCount.get(g.id) ?? 0) })),
    departments: facet(users, (u) => u.overrides.department ?? u.department).map((f) => ({ value: f.value, label: f.value, hint: people(f.count) })),
    offices: facet(users, (u) => u.overrides.office_location ?? u.officeLocation).map((f) => ({ value: f.value, label: f.value, hint: people(f.count) })),
    people: users.map((u) => ({ value: u.id, label: u.displayName, hint: u.email })),
    fields: conditionFields,
    suggestions: Object.fromEntries(conditionFields.map((f) => [
      f.key,
      facet(users, (_, i) => valuesOf[i]?.[f.key] ?? undefined).slice(0, 200).map((x) => x.value),
    ])),
    directory: users.map((u) => {
      const s = senderOf(u);
      // Only what the engine can test here: condition fields and office, non-empty values.
      const attrs = Object.fromEntries([...conditionFields.map((f) => f.key), OFFICE_KEY]
        .map((k) => [k, s.attrs[k] ?? ""] as const).filter(([, v]) => v));
      return { ...s, attrs, name: u.displayName };
    }),
  };
}
