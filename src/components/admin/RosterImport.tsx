"use client";
import { useRef, useState } from "react";
import type { RosterPlan } from "@/lib/types";
import { Notice, Button, CardTitle, styleCard } from "./ui";

type ApiResponse = { applied: boolean; plan: RosterPlan };

const fullName = (m: { rank: string; name: string }) => `${m.rank} ${m.name}`;

export function List({ title, items, open = false }: { title: string; items: string[]; open?: boolean }) {
  if (!items.length) return null;
  return (
    <details open={open} className="group rounded-lg border border-line bg-canvas/60">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm text-paper">
        <span>{title}</span>
        <span className="font-mono text-[11px] tracking-[0.06em] text-fog">{items.length}</span>
      </summary>
      <ul className="max-h-64 space-y-1 overflow-y-auto border-t border-line px-3 py-2.5 text-sm text-fog">
        {items.map((t, i) => (
          <li key={i} className="break-words">
            {t}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function RosterImport({ onApply }: { onApply: () => void }) {
  const entry = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [keepCivilians, setKeepCivilians] = useState(true);
  const [preview, setPreview] = useState<RosterPlan | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (file: File, civilians: boolean, apply: boolean) => {
    const body = new FormData();
    body.set("file", file);
    body.set("keepCivilians", civilians ? "1" : "0");
    body.set("apply", apply ? "1" : "0");
    const r = await fetch("/api/admin/roster/import", { method: "POST", body: body, cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? `Erro ${r.status}`);
    return j as ApiResponse;
  };

  const run = async (file: File, civilians: boolean, apply: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      const j = await send(file, civilians, apply);
      if (j.applied) {
        setPreview(null);
        setFile(null);
        if (entry.current) entry.current.value = "";
        const p = j.plan;
        setMsg({
          type: "ok",
          text: `Efetivo substituído: ${p.add.length} incluído(s), ${p.change.length} atualizado(s), ${p.remove.length} retirado(s), ${p.completed.length} com nome completo preenchido.`,
        });
        onApply();
      } else setPreview(j.plan);
    } catch (e) {
      setPreview(null);
      setMsg({ type: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const choose = (file: File | null) => {
    setFile(file);
    setPreview(null);
    setMsg(null);
    if (file) void run(file, keepCivilians, false);
  };

  const toggleCivilians = (v: boolean) => {
    setKeepCivilians(v);
    if (file) void run(file, v, false);
  };

  const withoutChanges = preview && !preview.add.length && !preview.change.length && !preview.remove.length && !preview.completed.length;
  const losing = preview?.remove.filter((r) => r.records > 0) ?? [];

  return (
    <section className={`${styleCard} space-y-5`}>
      <CardTitle>Importar relação do efetivo</CardTitle>

      <ol className="space-y-2 text-sm leading-relaxed text-fog">
        <li>
          <span className="mr-2 font-mono text-[11px] text-indigo">1</span>
          Use uma relação do efetivo exportada do sistema de pessoal (.xls, .xlsx ou .csv).
        </li>
        <li>
          <span className="mr-2 font-mono text-[11px] text-indigo">2</span>
          Ela precisa ter as colunas <strong className="font-medium text-paper">Posto/Graduação</strong>,{" "}
          <strong className="font-medium text-paper">Nome completo</strong> e <strong className="font-medium text-paper">Nome de Guerra</strong> (como PGRAD,
          NOME e NOME_GUERRA), com os títulos na primeira linha da tabela. O nome completo é obrigatório: é por ele que a planilha do plano de férias
          encontra cada militar.
        </li>
        <li>
          <span className="mr-2 font-mono text-[11px] text-indigo">3</span>
          A importação <strong className="font-medium text-paper">substitui</strong> a relação abaixo: quem não está na planilha sai do efetivo, e o histórico de
          férias e afastamentos de quem sai é mantido.
        </li>
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={entry}
          type="file"
          accept=".xls,.xlsx,.csv,.htm,.html,.txt"
          className="sr-only"
          aria-label="Planilha do efetivo"
          onChange={(e) => choose(e.target.files?.[0] ?? null)}
        />
        <Button variant="secondary" onClick={() => entry.current?.click()} disabled={busy}>
          {file ? "Escolher outra planilha" : "Escolher planilha"}
        </Button>
        {file && <span className="min-w-0 truncate text-sm text-fog">{file.name}</span>}
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-paper">
        <input
          type="checkbox"
          checked={keepCivilians}
          onChange={(e) => toggleCivilians(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-indigo)]"
        />
        <span>
          Manter os servidores civis (SC) que não estão na planilha
          <span className="block text-xs text-mist">O sistema de pessoal lista só militares; marcado, os SC cadastrados aqui continuam no efetivo.</span>
        </span>
      </label>

      {busy && <p className="text-sm text-fog">Lendo a planilha…</p>}
      {msg && <Notice type={msg.type}>{msg.text}</Notice>}

      {preview && (
        <div className="space-y-3">
          <p className="text-sm text-paper">
            A planilha tem <strong className="font-semibold">{preview.rows}</strong> militares. Ao importar:{" "}
            <span className="text-fog">
              {preview.equal} sem mudança · {preview.change.length} atualizado(s) · {preview.add.length} novo(s) · {preview.remove.length} retirado(s)
              {preview.completed.length > 0 && ` · ${preview.completed.length} com nome completo preenchido`}
              {preview.kept.length > 0 && ` · ${preview.kept.length} SC mantido(s)`}
            </span>
          </p>
          <List title="Serão incluídos" open items={preview.add.map(fullName)} />
          <List
            title="Serão atualizados"
            open
            items={preview.change.map((a) => `${fullName(a.from)} → ${fullName(a.to)} (${a.reason})`)}
          />
          <List
            title="Serão retirados do efetivo"
            open
            items={preview.remove.map((r) => `${fullName(r)}${r.records ? ` — ${r.records} registro(s) de férias/afastamentos ficam sem vínculo` : ""}`)}
          />
          <List title="Avisos" open items={preview.notices} />
          {losing.length > 0 && (
            <Notice type="error">
              {losing.length} militar(es) retirado(s) têm férias ou afastamentos lançados. Eles continuam no histórico, mas deixam de contar no efetivo pronto.
            </Notice>
          )}
          {withoutChanges ? (
            <Notice type="ok">O efetivo já está igual à planilha. Não há nada para importar.</Notice>
          ) : (
            <Button disabled={busy || !file} onClick={() => file && void run(file, keepCivilians, true)}>
              Substituir o efetivo pela planilha
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
