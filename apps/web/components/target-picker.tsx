"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { expandAudiences, senderMatches, type AttrCondition, type SavedAudience, type Sender, type SenderCondition } from "@sing365/rules";
import { Plus, Search, X } from "lucide-react";

export interface PickOption {
  value: string;
  label: string;
  hint?: string;
}

const SHOWN = 40;

/** Searchable multi-select: chosen items as removable chips, a filter box and a short result list. */
export function MultiPick({ name, label, help, options, initial, placeholder, onChange }: {
  name: string;
  label: string;
  help?: string;
  options: PickOption[];
  initial: string[];
  placeholder: string;
  onChange?: (values: string[]) => void;
}) {
  const id = useId();
  const [selected, setSelected] = useState<string[]>(initial);
  const report = useRef(onChange);
  report.current = onChange;
  useEffect(() => { report.current?.(selected); }, [selected]);
  const [q, setQ] = useState("");
  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  const needle = q.trim().toLocaleLowerCase("tr");
  const matches = options.filter((o) => !selected.includes(o.value) && (!needle || `${o.label} ${o.hint ?? ""}`.toLocaleLowerCase("tr").includes(needle)));

  return (
    <fieldset className="min-w-0 rounded-md border border-border p-3">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      {help && <p className="mb-2 text-xs text-text-muted">{help}</p>}
      {selected.map((value) => <input key={value} type="hidden" name={name} value={value} />)}
      {selected.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label={`Seçilen ${label.toLocaleLowerCase("tr")}`}>
          {selected.map((value) => (
            <li key={value} className="inline-flex items-center gap-1 rounded-full bg-accent-subtle py-0.5 pl-2.5 pr-1 text-xs font-medium text-accent">
              {byValue.get(value)?.label ?? "Dizinde bulunamadı"}
              <button
                type="button"
                onClick={() => setSelected((s) => s.filter((v) => v !== value))}
                className="rounded-full p-0.5 hover:bg-accent/15"
                aria-label={`${byValue.get(value)?.label ?? "Öğe"} kaldır`}
              >
                <X aria-hidden className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {options.length === 0 ? (
        <p className="text-xs text-text-muted">Dizinde seçilecek bir şey yok.</p>
      ) : (
        <>
          <label htmlFor={id} className="sr-only">{placeholder}</label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
            <input
              id={id}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={placeholder}
              className="h-9 w-full rounded-md border border-border-input bg-bg pl-8 pr-3 text-sm text-text"
            />
          </div>
          <ul className="mt-1.5 max-h-44 overflow-y-auto rounded-md border border-border bg-bg text-sm" role="list">
            {matches.slice(0, SHOWN).map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  onClick={() => { setSelected((s) => [...s, o.value]); setQ(""); }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left hover:bg-surface"
                >
                  <span className="truncate">{o.label}</span>
                  {o.hint && <span className="shrink-0 text-xs text-text-muted">{o.hint}</span>}
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="px-3 py-2 text-xs text-text-muted">Eşleşen yok.</li>}
            {matches.length > SHOWN && <li className="px-3 py-2 text-xs text-text-muted">{matches.length - SHOWN} sonuç daha var, aramayı daraltın.</li>}
          </ul>
        </>
      )}
    </fieldset>
  );
}

export interface ConditionRow {
  key: string;
  op: string;
  value?: string;
}

const OPS = [
  { value: "equals", label: "eşittir", needsValue: true },
  { value: "not_equals", label: "eşit değildir", needsValue: true },
  { value: "contains", label: "içerir", needsValue: true },
  { value: "is_not_empty", label: "dolu", needsValue: false },
  { value: "is_empty", label: "boş", needsValue: false },
];

const control = "h-9 min-w-0 rounded-md border border-border-input bg-bg px-2 text-sm text-text";

/** "Entra alanı [işlem] değer" rows joined with ve/veya. Posts conditionKey/Op/Value lists and conditionMatch. */
function ConditionBuilder({ fields, suggestions, initial, initialMatch, onChange }: {
  fields: { key: string; label: string; group: string }[];
  suggestions: Record<string, string[]>;
  initial: ConditionRow[];
  initialMatch: "all" | "any";
  onChange?: (rows: ConditionRow[], match: "all" | "any") => void;
}) {
  const id = useId();
  const [rows, setRows] = useState<ConditionRow[]>(initial);
  const [match, setMatch] = useState(initialMatch);
  const report = useRef(onChange);
  report.current = onChange;
  useEffect(() => { report.current?.(rows, match); }, [rows, match]);
  const groups = useMemo(() => [...new Set(fields.map((f) => f.group))], [fields]);
  const update = (i: number, patch: Partial<ConditionRow>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const used = [...new Set(rows.map((r) => r.key))].filter((k) => suggestions[k]?.length);

  return (
    <fieldset className="min-w-0 rounded-md border border-border p-3 md:col-span-2">
      <legend className="px-1 text-sm font-semibold">Entra bilgilerine göre koşullar</legend>
      <p className="mb-2 text-xs text-text-muted">Örnek: Departman eşittir Satış ve Şehir eşittir İzmir. Değerler Entra ID&apos;den eşitlenen bilgilerle karşılaştırılır, büyük/küçük harf fark etmez.</p>
      <input type="hidden" name="conditionMatch" value={match} />
      {rows.length > 1 && (
        <div role="radiogroup" aria-label="Koşullar nasıl birleşsin?" className="mb-2 flex flex-wrap gap-3 text-sm">
          {([["all", "Hepsi sağlansın (ve)"], ["any", "Biri yeterli (veya)"]] as const).map(([value, label]) => (
            <label key={value} className="inline-flex items-center gap-1.5">
              <input type="radio" checked={match === value} onChange={() => setMatch(value)} className="size-4 accent-accent" />
              {label}
            </label>
          ))}
        </div>
      )}
      <ul className="grid gap-2">
        {rows.map((row, i) => {
          const op = OPS.find((o) => o.value === row.op) ?? OPS[0]!;
          return (
            <li key={i} className="flex flex-wrap items-center gap-2">
              {rows.length > 1 && <span className="w-9 shrink-0 text-xs font-semibold text-text-muted">{i > 0 ? (match === "all" ? "ve" : "veya") : ""}</span>}
              <select name="conditionKey" value={row.key} onChange={(e) => update(i, { key: e.target.value })} aria-label="Alan" className={`${control} flex-1 basis-36`}>
                {groups.map((g) => (
                  <optgroup key={g} label={g}>
                    {fields.filter((f) => f.group === g).map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </optgroup>
                ))}
              </select>
              <select name="conditionOp" value={op.value} onChange={(e) => update(i, { op: e.target.value })} aria-label="İşlem" className={`${control} basis-32`}>
                {OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              {op.needsValue ? (
                <input
                  name="conditionValue"
                  value={row.value ?? ""}
                  onChange={(e) => update(i, { value: e.target.value })}
                  list={`${id}-${row.key}`}
                  placeholder="Değer"
                  aria-label="Değer"
                  maxLength={200}
                  className={`${control} flex-1 basis-40`}
                />
              ) : (
                <input type="hidden" name="conditionValue" value="" />
              )}
              <button type="button" onClick={() => setRows((r) => r.filter((_, j) => j !== i))} className="inline-flex size-9 items-center justify-center rounded-md text-text-muted hover:bg-surface hover:text-text" aria-label="Koşulu kaldır">
                <X aria-hidden className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
      {used.map((k) => (
        <datalist key={k} id={`${id}-${k}`}>
          {suggestions[k]!.map((v) => <option key={v} value={v} />)}
        </datalist>
      ))}
      {rows.length < 20 && (
        <button
          type="button"
          onClick={() => setRows((r) => [...r, { key: r.at(-1)?.key ?? "department", op: "equals", value: "" }])}
          className="mt-2 inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-sm font-semibold hover:bg-surface"
        >
          <Plus aria-hidden className="size-3.5" /> Koşul ekle
        </button>
      )}
    </fieldset>
  );
}

export interface TargetPickerProps {
  initial: {
    all: boolean;
    groups: string[];
    departments: string[];
    offices: string[];
    users: string[];
    audiences: string[];
    match: "all" | "any";
    conditions: ConditionRow[];
    exceptUsers: string[];
    exceptGroups: string[];
  };
  groups: PickOption[];
  departments: PickOption[];
  offices: PickOption[];
  people: PickOption[];
  fields: { key: string; label: string; group: string }[];
  suggestions: Record<string, string[]>;
  /** Everyone in the directory, in the rule engine's terms, for the live audience count. */
  directory: AudiencePerson[];
  /** The tenant's saved audiences (chosen by id; their conditions feed the live count). */
  savedAudiences: SavedAudience[];
  /** Defining a saved audience: no "everyone" choice and no exceptions. */
  forAudience?: boolean;
}

export interface AudiencePerson extends Sender {
  name: string;
}

/** "Who gets this signature": everyone, or any of the chosen groups, departments, offices and people; minus exceptions. */
const OFFICE = "office_location";

/** "N kişi kapsamda" with names, recomputed with the same rule engine the relay uses. */
function AudiencePreview({ directory, senders, exceptions, total }: {
  directory: AudiencePerson[];
  senders: SenderCondition;
  exceptions: SenderCondition;
  total: number;
}) {
  const matched = useMemo(
    () => directory.filter((p) => senderMatches(senders, p) !== null && senderMatches(exceptions, p) === null),
    [directory, senders, exceptions],
  );
  const SHOW = 200;
  return (
    <div role="status" aria-live="polite" className="rounded-md border border-accent/40 bg-accent-subtle px-3 py-2 text-sm">
      <p>
        <strong>{matched.length.toLocaleString("tr-TR")} kişi</strong> kapsamda
        <span className="text-text-muted"> (dizindeki {total.toLocaleString("tr-TR")} kişiden)</span>
        {matched.length > 0 && <span className="text-text-muted">: {matched.slice(0, 5).map((p) => p.name).join(", ")}{matched.length > 5 ? ` ve ${matched.length - 5} kişi daha` : ""}</span>}
      </p>
      {matched.length > 5 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs font-semibold text-accent">Listeyi göster</summary>
          <ul className="mt-1 max-h-56 overflow-y-auto text-xs">
            {matched.slice(0, SHOW).map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-0.5"><span>{p.name}</span><span className="text-text-muted">{p.email}</span></li>
            ))}
            {matched.length > SHOW && <li className="py-0.5 text-text-muted">ve {matched.length - SHOW} kişi daha</li>}
          </ul>
        </details>
      )}
    </div>
  );
}

const clean = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

export function TargetPicker({ initial, groups, departments, offices, people, fields, suggestions, directory, savedAudiences, forAudience }: TargetPickerProps) {
  const [all, setAll] = useState(forAudience ? false : initial.all);
  const hasExceptions = initial.exceptUsers.length + initial.exceptGroups.length > 0;
  const [picked, setPicked] = useState({
    audiences: initial.audiences,
    groups: initial.groups, departments: initial.departments, offices: initial.offices, users: initial.users,
    exceptGroups: initial.exceptGroups, exceptUsers: initial.exceptUsers,
  });
  const [conds, setConds] = useState<{ rows: ConditionRow[]; match: "all" | "any" }>({ rows: initial.conditions, match: initial.match });
  const pick = (key: keyof typeof picked) => (values: string[]) => setPicked((p) => (p[key] === values ? p : { ...p, [key]: values }));
  const opNeedsValue = (op: string) => OPS.find((o) => o.value === op)?.needsValue ?? true;

  const senders = useMemo<SenderCondition>(() => {
    if (all) return { all: true };
    const items: AttrCondition[] = conds.rows
      .filter((r) => r.key && (!opNeedsValue(r.op) || r.value?.trim()))
      .map((r) => ({ key: r.key, op: r.op as AttrCondition["op"], value: r.value?.trim() }));
    return expandAudiences({
      audiences: clean(picked.audiences),
      groups: clean(picked.groups),
      departments: clean(picked.departments),
      users: clean(picked.users),
      attr: clean(picked.offices).map((value) => ({ key: OFFICE, op: "equals" as const, value })),
      ...(items.length ? { conditions: { match: conds.match, items } } : {}),
    }, savedAudiences)!;
  }, [all, picked, conds, savedAudiences]);
  const exceptions = useMemo<SenderCondition>(() => ({ groups: clean(picked.exceptGroups), users: clean(picked.exceptUsers) }), [picked]);

  return (
    <div className="grid gap-3">
      {forAudience ? <input type="hidden" name="audience" value="some" /> : (
      <div role="radiogroup" aria-label="Kimlerin postalarına eklensin?" className="grid gap-2 sm:grid-cols-2">
        {[
          { value: true, title: "Tüm çalışanlar", body: "Dizindeki herkesin postalarına eklenir." },
          { value: false, title: "Seçtiklerim", body: "Gruplar, departmanlar, ofisler, kişiler veya Entra bilgilerine göre koşullar." },
        ].map((o) => (
          <label key={String(o.value)} className={`flex cursor-pointer items-start gap-2 rounded-md border p-3 ${all === o.value ? "border-accent bg-accent-subtle" : "border-border"}`}>
            <input type="radio" name="audience" value={o.value ? "all" : "some"} checked={all === o.value} onChange={() => setAll(o.value)} className="mt-0.5 size-4 accent-accent" />
            <span>
              <span className="block text-sm font-semibold">{o.title}</span>
              <span className="block text-xs text-text-muted">{o.body}</span>
            </span>
          </label>
        ))}
      </div>
      )}
      {!all && (
        <>
          <p className="text-xs text-text-muted">{forAudience ? "Seçtiklerinizden herhangi birine uyan herkes bu kitleye girer." : "Seçtiklerinizden herhangi birine uyan herkes bu imzayı alır."}</p>
          <div className="grid gap-3 md:grid-cols-2">
            {!forAudience && savedAudiences.length > 0 && (
              <MultiPick name="audiences" label="Kayıtlı kitleler" options={savedAudiences.map((a) => ({ value: a.id, label: a.name }))} initial={initial.audiences} placeholder="Kitle ara" onChange={pick("audiences")} />
            )}
            <MultiPick name="groups" label="Gruplar" options={groups} initial={initial.groups} placeholder="Grup ara" onChange={pick("groups")} />
            <MultiPick name="departments" label="Departmanlar" options={departments} initial={initial.departments} placeholder="Departman ara" onChange={pick("departments")} />
            <MultiPick name="offices" label="Ofisler" options={offices} initial={initial.offices} placeholder="Ofis ara" onChange={pick("offices")} />
            <MultiPick name="users" label="Kişiler" options={people} initial={initial.users} placeholder="Ad veya e-posta ara" onChange={pick("users")} />
            <ConditionBuilder fields={fields} suggestions={suggestions} initial={initial.conditions} initialMatch={initial.match} onChange={(rows, match) => setConds({ rows, match })} />
          </div>
        </>
      )}
      {!forAudience && (
      <details open={hasExceptions} className="rounded-md border border-border bg-surface px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">Hariç tutulanlar{hasExceptions ? ` (${initial.exceptUsers.length + initial.exceptGroups.length})` : ""}</summary>
        <div className="mt-3 grid gap-3 pb-1 md:grid-cols-2">
          <MultiPick name="exceptGroups" label="Hariç gruplar" options={groups} initial={initial.exceptGroups} placeholder="Grup ara" onChange={pick("exceptGroups")} />
          <MultiPick name="exceptUsers" label="Hariç kişiler" options={people} initial={initial.exceptUsers} placeholder="Ad veya e-posta ara" onChange={pick("exceptUsers")} />
        </div>
      </details>
      )}
      <AudiencePreview directory={directory} senders={senders} exceptions={exceptions} total={directory.length} />
    </div>
  );
}
