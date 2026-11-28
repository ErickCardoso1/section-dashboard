"use client";
import { useRef, useState } from "react";
import type { VacationPlan } from "@/lib/types";
import { List } from "./RosterImport";
import { Notice, Button, Label, CardTitle, styleField, styleCard } from "./ui";

type ApiResponse = { applied: boolean; plan: VacationPlan };

/** Ano de referência escrito no nome do arquivo ("Plano de Ferias 2025.xlsx"). */
const yearFromFile = (name: string) => /(?:^|\D)(20\d{2})(?:\D|$)/.exec(name)?.[1] ?? "";

export function VacationImport({ onApply }: { onApply: () => void }) {
  const entry = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [year, setYear] = useState("");
  const [preview, setPreview] = useState<VacationPlan | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (file: File, refYear: string, apply: boolean) => {
    setMsg(null);
    if (!/^\d{4}$/.test(refYear)) {
      setPreview(null);
      setMsg({ type: "error", text: "Informe o ano de referência do plano (por exemplo 2026)." });
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("year", refYear);
      body.set("apply", apply ? "1" : "0");
      const r = await fetch("/api/admin/vacations/import", { method: "POST", body: body, cache: "no-store" });
      const j = (await r.json().catch(() => ({}))) as Partial<ApiResponse> & { error?: string };
      if (!r.ok || !j.plan) throw new Error(j.error ?? `Erro ${r.status}`);
      if (j.applied) {
        setPreview(null);
        setFile(null);
        if (entry.current) entry.current.value = "";
        setMsg({
          type: "ok",
          text: `Plano de férias ${j.plan.year} importado: ${j.plan.include.length} militar(es) incluído(s) e ${j.plan.update.length} atualizado(s).`,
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
    if (!file) return;
    const a = yearFromFile(file.name) || year;
    setYear(a);
    if (a) void run(file, a, false);
  };

  const withoutChanges = preview && !preview.include.length && !preview.update.length && !preview.yearSet;

  return (
    <section className={`${styleCard} space-y-5`}>
      <CardTitle>Importar planilha do plano de férias</CardTitle>

      <ol className="space-y-2 text-sm leading-relaxed text-fog">
        <li>
          <span className="mr-2 font-mono text-[11px] text-indigo">1</span>
          Use a planilha do Plano de Férias da Seção (.xlsx, .xls ou .csv), com as colunas{" "}
          <strong className="font-medium text-paper">P/Grad</strong>, <strong className="font-medium text-paper">nome completo</strong> (pode estar como N
          GUERRA), <strong className="font-medium text-paper">Parcela</strong>, <strong className="font-medium text-paper">Data Ini</strong> e{" "}
          <strong className="font-medium text-paper">Data Fim</strong>. As parcelas seguintes de um militar podem vir nas linhas de baixo, sem repetir o nome.
        </li>
        <li>
          <span className="mr-2 font-mono text-[11px] text-indigo">2</span>
          Cada militar é encontrado pelo <strong className="font-medium text-paper">nome completo</strong> cadastrado no Efetivo. Por isso, importe antes a
          relação do efetivo com Nome completo e Nome de Guerra; o nome de guerra mostrado no painel vem de lá.
        </li>
        <li>
          <span className="mr-2 font-mono text-[11px] text-indigo">3</span>
          Para quem está na planilha, as férias do ano de referência informado são substituídas pelas da planilha. Quem não está nela não muda.
        </li>
      </ol>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-end">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <input
            ref={entry}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            aria-label="Planilha do plano de férias"
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
          />
          <Button variant="secondary" onClick={() => entry.current?.click()} disabled={busy}>
            {file ? "Escolher outra planilha" : "Escolher planilha"}
          </Button>
          {file && <span className="min-w-0 truncate text-sm text-fog">{file.name}</span>}
        </div>
        <Label text="Ano de referência">
          <input
            className={styleField}
            inputMode="numeric"
            maxLength={4}
            placeholder="2026"
            value={year}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "");
              setYear(v);
              setPreview(null);
              if (file && v.length === 4) void run(file, v, false);
            }}
          />
        </Label>
      </div>

      {busy && <p className="text-sm text-fog">Lendo a planilha…</p>}
      {msg && <Notice type={msg.type}>{msg.text}</Notice>}

      {preview && (
        <div className="space-y-3">
          <p className="text-sm text-paper">
            A planilha tem <strong className="font-semibold">{preview.people}</strong> militares no plano de {preview.year}. Ao importar:{" "}
            <span className="text-fog">
              {preview.equal} sem mudança · {preview.yearSet > 0 && `${preview.yearSet} só recebem o ano de referência · `}
              {preview.update.length} atualizado(s) · {preview.include.length} incluído(s) · {preview.notFound.length} não
              encontrado(s) no efetivo
            </span>
          </p>
          <List title="Férias incluídas" items={preview.include.map((p) => `${p.member} — ${p.periods.join("; ")}`)} />
          <List title="Férias atualizadas" items={preview.update.map((p) => `${p.member} — de ${p.from.join("; ")} para ${p.to.join("; ")}`)} />
          <List title="Não encontrados no efetivo (ficam de fora)" open items={preview.notFound} />
          <List title="Avisos" open items={preview.notices} />
          {withoutChanges ? (
            <Notice type="ok">O plano de férias já está igual à planilha. Não há nada para importar.</Notice>
          ) : (
            <Button disabled={busy || !file} onClick={() => file && void run(file, year, true)}>
              Importar plano de férias {preview.year}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
