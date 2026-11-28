"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { compareMembers, toSearchKey } from "@/lib/ranks";
import { Notice, Button, Header, PhotoUpload, Label, CardTitle, api, styleField, styleCard } from "./ui";

export type Field =
  | { name: string; label: string; type: "text" | "date" | "hour"; required?: boolean; hint?: string; width?: "meia" | "inteira" }
  | { name: string; label: string; type: "area"; hint?: string; width?: "inteira" }
  | { name: string; label: string; type: "options"; options: { value: string; label: string }[]; width?: "meia" }
  | { name: string; label: string; type: "marcar"; width?: "meia" | "inteira" }
  | { name: string; label: string; type: "photo"; width?: "inteira" }
  | { name: string; label: string; type: "numero"; min?: number; max?: number; hint?: string; width?: "meia" | "inteira" }
  | { name: string; label: string; type: "member"; hint?: string; width?: "meia" | "inteira" };

type Entity = Record<string, unknown> & { id: number };
type Member = { id: number; rank: string; name: string };

/** Militares do efetivo agrupados por posto, na ordem da hierarquia. */
function useRoster(active: boolean) {
  const [list, setList] = useState<Member[] | null>(null);
  useEffect(() => {
    if (!active) return;
    api<Member[]>("/api/admin/members")
      .then((l) => setList([...l].sort(compareMembers)))
      .catch(() => setList([]));
  }, [active]);
  return useMemo(() => {
    const groups: { rank: string; members: Member[] }[] = [];
    for (const m of list ?? []) {
      const g = groups[groups.length - 1];
      if (g && g.rank === m.rank) g.members.push(m);
      else groups.push({ rank: m.rank, members: [m] });
    }
    return { loaded: list !== null, empty: list?.length === 0, groups };
  }, [list]);
}

export function Crud({
  resource,
  title,
  description,
  fields,
  initial,
  row,
  sort,
  newLabel = "Adicionar",
  top,
}: {
  resource: string;
  title: string;
  description: string;
  fields: Field[];
  initial: Record<string, unknown>;
  row: (r: Entity) => React.ReactNode;
  sort?: (a: Entity, b: Entity) => number;
  newLabel?: string;
  /** Conteúdo extra logo abaixo do cabeçalho; recebe a função que recarrega a lista. */
  top?: (reload: () => void) => React.ReactNode;
}) {
  const [items, setItems] = useState<Entity[]>([]);
  const [form, setForm] = useState<Record<string, unknown>>(initial);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const roster = useRoster(fields.some((c) => c.type === "member"));

  const load = useCallback(async () => {
    try {
      setItems(await api<Entity[]>(`/api/admin/${resource}`));
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    }
  }, [resource]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const clear = () => {
    setForm(initial);
    setEditing(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      if (editing) await api(`/api/admin/${resource}/${editing}`, "PUT", form);
      else await api(`/api/admin/${resource}`, "POST", form);
      setMsg({ type: "ok", text: editing ? "Alterações salvas." : "Adicionado. Já aparece no painel." });
      clear();
      await load();
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const deleteRow = async (id: number) => {
    try {
      await api(`/api/admin/${resource}/${id}`, "DELETE");
      setDeleting(null);
      if (editing === id) clear();
      await load();
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    }
  };

  const edit = (r: Entity) => {
    const f: Record<string, unknown> = { ...initial };
    for (const c of fields) f[c.name] = r[c.name] ?? initial[c.name];
    setForm(f);
    setEditing(r.id);
    setMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const value = (n: string) => form[n];
  const setField = (n: string, v: unknown) => setForm((f) => ({ ...f, [n]: v }));
  const sorted = sort ? [...items].sort(sort) : items;
  const term = toSearchKey(search);
  const list = term ? sorted.filter((r) => toSearchKey(Object.values(r).join(" ")).includes(term)) : sorted;

  return (
    <div className="space-y-8">
      <Header label={title} title={title} description={description} />

      {top?.(() => void load())}

      <form onSubmit={save} className={`${styleCard} space-y-5 ${editing ? "border-indigo/50" : ""}`}>
        <CardTitle
          extra={
            editing && (
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-indigo">Editando registro #{editing}</span>
            )
          }
        >
          {editing ? "Editar registro" : newLabel}
        </CardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((c) => {
            const width = c.width === "meia" ? "" : "sm:col-span-2";
            if (c.type === "marcar")
              return (
                <label
                  key={c.name}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 self-end rounded-lg border border-line bg-canvas px-3 text-sm transition-colors hover:border-smoke ${width}`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--color-indigo)]"
                    checked={Boolean(value(c.name))}
                    onChange={(e) => setField(c.name, e.target.checked)}
                  />
                  {c.label}
                </label>
              );
            if (c.type === "photo")
              return (
                <div key={c.name} className={`flex flex-col gap-2 text-sm ${width}`}>
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-fog">{c.label}</span>
                  <PhotoUpload value={(value(c.name) as string) ?? null} onChange={(n) => setField(c.name, n)} />
                </div>
              );
            return (
              <div key={c.name} className={`min-w-0 ${width}`}>
                <Label text={c.label} hint={"hint" in c ? c.hint : undefined}>
                  {c.type === "area" ? (
                    <textarea
                      rows={4}
                      className={styleField}
                      value={(value(c.name) as string) ?? ""}
                      onChange={(e) => setField(c.name, e.target.value)}
                    />
                  ) : c.type === "member" ? (
                    <select
                      required
                      className={styleField}
                      value={(value(c.name) as number | string) ?? ""}
                      onChange={(e) => setField(c.name, e.target.value ? Number(e.target.value) : "")}
                      disabled={!roster.loaded}
                    >
                      <option value="">{roster.loaded ? (roster.empty ? "Nenhum militar no efetivo" : "Selecione o militar…") : "Carregando efetivo…"}</option>
                      {roster.groups.map((g) => (
                        <optgroup key={g.rank} label={g.rank || "Sem posto"}>
                          {g.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.rank} {m.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  ) : c.type === "numero" ? (
                    <input
                      type="number"
                      min={c.min}
                      max={c.max}
                      className={styleField}
                      value={(value(c.name) as number | string) ?? ""}
                      onChange={(e) => setField(c.name, e.target.value === "" ? "" : Number(e.target.value))}
                    />
                  ) : c.type === "options" ? (
                    <select className={styleField} value={(value(c.name) as string) ?? ""} onChange={(e) => setField(c.name, e.target.value)}>
                      {c.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={c.type === "date" ? "date" : c.type === "hour" ? "time" : "text"}
                      required={c.required}
                      className={styleField}
                      value={(value(c.name) as string) ?? ""}
                      onChange={(e) => setField(c.name, e.target.value)}
                    />
                  )}
                </Label>
              </div>
            );
          })}
        </div>
        {msg && <Notice type={msg.type}>{msg.text}</Notice>}
        <div className="flex flex-wrap gap-2 border-t border-line pt-5">
          <Button type="submit" disabled={saving}>
            {saving ? "Salvando…" : editing ? "Salvar alterações" : newLabel}
          </Button>
          {editing && (
            <Button variant="secondary" onClick={clear}>
              Cancelar edição
            </Button>
          )}
        </div>
      </form>

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-snow">Cadastrados</h2>
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-fog">
            {term ? `${list.length} de ${items.length}` : `${items.length} ${items.length === 1 ? "registro" : "registros"}`}
          </span>
        </div>
        {items.length > 8 && (
          <input
            type="search"
            className={`${styleField} mb-3`}
            placeholder="Buscar por nome, posto, data…"
            aria-label="Buscar nos cadastrados"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
        {list.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-2 px-5 py-8 text-center text-fog">
            {term ? "Nada encontrado para essa busca." : "Nada cadastrado ainda. Use o formulário acima."}
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface/90">
            {list.map((r) => (
              <li
                key={r.id}
                className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors sm:px-5 ${editing === r.id ? "bg-indigo/[0.07] shadow-[inset_2px_0_0_var(--color-indigo)]" : "hover:bg-white/[0.02]"}`}
              >
                <div className="min-w-0 flex-1 basis-56">{row(r)}</div>
                {deleting === r.id ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="danger" onClick={() => deleteRow(r.id)}>
                      Confirmar exclusão
                    </Button>
                    <Button variant="text" onClick={() => setDeleting(null)}>
                      Manter
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <Button variant="text" onClick={() => edit(r)}>
                      Editar
                    </Button>
                    <Button variant="text" onClick={() => setDeleting(r.id)}>
                      Excluir
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
