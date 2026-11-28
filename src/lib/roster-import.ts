import "server-only";
import * as XLSX from "xlsx";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { absences, vacations, members } from "@/db/schema";
import { normalizeRank, toSearchKey, standardRank, stripAccents } from "@/lib/ranks";
import type { RosterPlan } from "@/lib/types";

export type RosterRow = { rank: string; name: string; fullName: string };
type Current = { id: number; rank: string; name: string; fullName: string };

export const collapse = (t: unknown) => String(t ?? "").replace(/\s+/g, " ").trim();
export const header = (t: unknown) =>
  collapse(t)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

const ENTIDADES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', after: "'" };
const decodeText = (t: string) =>
  t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });

function text(buf: Buffer, charset?: string): string {
  if (charset) {
    try {
      return new TextDecoder(charset).decode(buf);
    } catch {
      /* charset desconhecido: tenta abaixo */
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

/** Planilhas "xls" exportadas pelo Excel costumam ser uma página HTML com uma tabela. */
function tableHtml(buf: Buffer): string[][] | { error: string } {
  const preview = buf.subarray(0, 4096).toString("latin1");
  const charset = /charset=["']?([\w-]+)/i.exec(preview)?.[1];
  const html = text(buf, charset);
  if (/Workbook Frameset/i.test(html))
    return {
      error: "Este arquivo é só o índice de uma “Página da Web” do Excel; a relação em si fica na pasta ao lado. Abra no Excel e salve como Pasta de Trabalho (.xlsx), ou envie o arquivo sheet001.htm da pasta.",
    };
  if (!/<table/i.test(html)) return { error: "Não encontrei nenhuma tabela neste arquivo." };
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((tr) =>
    [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((td) => collapse(decodeText(td[1].replace(/<[^>]+>/g, " ")))),
  );
}

/** Todas as abas da planilha como linhas de texto; com `datas`, células de data viram AAAA-MM-DD. */
export function arrays(buf: Buffer, file: string, dates = false): string[][][] | { error: string } {
  const start = buf.subarray(0, 512).toString("latin1").trimStart().toLowerCase();
  if (start.startsWith("<")) {
    const t = tableHtml(buf);
    return "error" in t ? t : [t];
  }
  const csv = /\.(csv|txt|tsv)$/i.test(file);
  try {
    const workbook = csv ? XLSX.read(text(buf), { type: "string" }) : XLSX.read(buf, { type: "buffer" });
    return workbook.SheetNames.map((n) => {
      const tab = workbook.Sheets[n];
      if (dates) {
        // Datas lidas pelo número de série da célula, sem depender do fuso nem do formato (dd/mm ou mm/dd)
        for (const [ref, c] of Object.entries(tab)) {
          if (ref[0] === "!" || typeof c !== "object" || !c || c.t !== "n" || !XLSX.SSF.is_date(c.z ?? "")) continue;
          const d = XLSX.SSF.parse_date_code(c.v as number);
          c.w = `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
        }
      }
      return XLSX.utils.sheet_to_json<unknown[]>(tab, { header: 1, raw: false, defval: "" }).map((l) => l.map(collapse));
    });
  } catch {
    return { error: "Não consegui abrir este arquivo. Envie a planilha em .xls, .xlsx ou .csv." };
  }
}

const isRank = (h: string) => h === "PGRAD" || h === "P_GRAD" || h.startsWith("POSTO") || h.startsWith("GRAD");
const isCallsign = (h: string) => h.includes("GUERRA");
const isName = (h: string) => h === "NOME" || h.startsWith("NOME_COMPLETO");

export const ORIENTATION =
  "A planilha precisa ser a relação do efetivo, com as colunas Posto/Graduação, Nome (completo) e Nome de Guerra (por exemplo PGRAD, NOME e NOME_GUERRA) na primeira linha da tabela.";

/** Lê a planilha e devolve posto, nome de guerra e nome completo de cada militar. */
export function readRosterFile(buf: Buffer, file: string): { rows: RosterRow[]; notices: string[] } | { error: string } {
  const tabs = arrays(buf, file);
  if ("error" in tabs) return tabs;
  for (const tab of tabs) {
    const i = tab.slice(0, 40).findIndex((l) => l.some((c) => isRank(header(c))) && l.some((c) => isCallsign(header(c))));
    if (i === -1) continue;
    const head = tab[i].map(header);
    const cRank = head.findIndex(isRank);
    const cCallsign = head.findIndex(isCallsign);
    const cName = head.findIndex(isName);
    if (cName === -1)
      return { error: `A planilha não tem a coluna Nome com o nome completo, que o plano de férias usa para encontrar cada militar. ${ORIENTATION}` };
    const rows: RosterRow[] = [];
    const notices: string[] = [];
    for (const l of tab.slice(i + 1)) {
      const rank = standardRank(l[cRank] ?? "");
      const name = stripAccents(collapse(l[cCallsign]));
      const fullName = stripAccents(collapse(l[cName]));
      if (!rank && !name) continue;
      if (!rank || !name) {
        notices.push(`Linha ignorada por estar incompleta: ${[rank, name].filter(Boolean).join(" ") || "(vazia)"}.`);
        continue;
      }
      rows.push({ rank, name, fullName });
    }
    if (rows.length) return { rows, notices };
  }
  return { error: `Não encontrei a relação do efetivo neste arquivo. ${ORIENTATION}` };
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Nomes de guerra quase iguais: um contém o outro ("GIANY" e "GIANY COSTA") ou diferem por 1–2 letras. */
function similarNames(a: string, b: string): boolean {
  if (a.startsWith(b + " ") || b.startsWith(a + " ")) return true;
  return Math.min(a.length, b.length) >= 5 && distance(a, b) <= 2;
}

const isCivilian = (rank: string) => ["sc", "svd civ"].includes(normalizeRank(rank));

/** Compara a planilha com o efetivo atual: o que fica, muda, entra e sai. */
export function plan(rows: RosterRow[], current: Current[], keepCivilians: boolean, records: Map<number, number>): RosterPlan {
  const pk = (rank: string) => normalizeRank(standardRank(rank));
  const nk = toSearchKey;
  const freeL = new Set(rows.map((_, i) => i));
  const freeA = new Set(current.map((a) => a.id));
  const byId = new Map(current.map((a) => [a.id, a]));
  const pairs: { l: number; a: number; reason: string | null }[] = [];
  const pair = (l: number, a: number, reason: string | null) => {
    pairs.push({ l, a, reason });
    freeL.delete(l);
    freeA.delete(a);
  };

  const reasonOf = (l: RosterRow, a: Current) =>
    a.rank === l.rank && a.name === l.name
      ? null
      : pk(a.rank) !== pk(l.rank)
        ? "mudança de posto/graduação"
        : nk(a.name) !== nk(l.name)
          ? "nome de guerra corrigido"
          : "ajuste de grafia";

  // 0. mesmo nome completo (quando os dois têm)
  for (const i of [...freeL]) {
    const nc = nk(rows[i].fullName);
    const a = nc && current.filter((x) => freeA.has(x.id) && nk(x.fullName) === nc);
    if (a && a.length === 1) pair(i, a[0].id, reasonOf(rows[i], a[0]));
  }
  // 1. mesmo posto e mesmo nome de guerra
  for (const i of [...freeL]) {
    const a = current.find((x) => freeA.has(x.id) && pk(x.rank) === pk(rows[i].rank) && nk(x.name) === nk(rows[i].name));
    if (a) pair(i, a.id, a.rank === rows[i].rank && a.name === rows[i].name ? null : "ajuste de grafia");
  }
  // 2 e 3. pares únicos entre os que sobraram: promoção (mesmo nome, outro posto) e nome corrigido (mesmo posto, nome parecido)
  const unique = (cond: (l: RosterRow, a: Current) => boolean, reason: string) => {
    const candidate = new Map<number, number[]>();
    const reverse = new Map<number, number[]>();
    for (const i of freeL)
      for (const id of freeA) {
        if (!cond(rows[i], byId.get(id)!)) continue;
        candidate.set(i, [...(candidate.get(i) ?? []), id]);
        reverse.set(id, [...(reverse.get(id) ?? []), i]);
      }
    for (const [i, ids] of candidate) if (ids.length === 1 && reverse.get(ids[0])!.length === 1) pair(i, ids[0], reason);
  };
  unique((l, a) => nk(a.name) === nk(l.name), "mudança de posto/graduação");
  unique((l, a) => pk(a.rank) === pk(l.rank) && similarNames(nk(a.name), nk(l.name)), "nome de guerra corrigido");

  const plan: RosterPlan = { rows: rows.length, equal: 0, completed: [], add: [], change: [], remove: [], kept: [], notices: [] };
  for (const { l, a, reason } of pairs) {
    const current = byId.get(a)!;
    if (reason) plan.change.push({ id: a, from: { rank: current.rank, name: current.name }, to: rows[l], reason });
    else {
      plan.equal++;
      if (rows[l].fullName && rows[l].fullName !== current.fullName) plan.completed.push({ id: a, fullName: rows[l].fullName });
    }
  }
  for (const i of [...freeL].sort((x, y) => x - y)) plan.add.push(rows[i]);
  for (const id of freeA) {
    const a = byId.get(id)!;
    if (keepCivilians && isCivilian(a.rank)) plan.kept.push({ id, rank: a.rank, name: a.name });
    else plan.remove.push({ id, rank: a.rank, name: a.name, records: records.get(id) ?? 0 });
  }
  const seen = new Set<string>();
  for (const l of rows) {
    const k = pk(l.rank) + "|" + nk(l.name);
    if (seen.has(k)) plan.notices.push(`${l.rank} ${l.name} aparece mais de uma vez na planilha.`);
    seen.add(k);
  }
  return plan;
}

function currentStatus() {
  const current = db.select().from(members).all();
  const records = new Map<number, number>();
  for (const t of [vacations, absences]) {
    const rows = db
      .select({ id: t.memberId, n: sql<number>`count(*)` })
      .from(t)
      .groupBy(t.memberId)
      .all();
    for (const l of rows) if (l.id != null) records.set(l.id, (records.get(l.id) ?? 0) + l.n);
  }
  return { current, records };
}

export function previewImport(rows: RosterRow[], keepCivilians: boolean): RosterPlan {
  const { current, records } = currentStatus();
  return plan(rows, current, keepCivilians, records);
}

/** Aplica a relação: atualiza, inclui e retira do efetivo (o histórico de férias e afastamentos de quem sai é mantido, sem o vínculo). */
export function applyImport(rows: RosterRow[], keepCivilians: boolean): RosterPlan {
  const plan = previewImport(rows, keepCivilians);
  db.transaction((tx) => {
    for (const a of plan.change) {
      tx.update(members).set(a.to).where(eq(members.id, a.id)).run();
      const copy = { rank: a.to.rank, name: a.to.name };
      for (const t of [vacations, absences]) tx.update(t).set(copy).where(eq(t.memberId, a.id)).run();
    }
    for (const c of plan.completed) tx.update(members).set({ fullName: c.fullName }).where(eq(members.id, c.id)).run();
    for (const n of plan.add) tx.insert(members).values(n).run();
    const leaving = plan.remove.map((r) => r.id);
    if (leaving.length) {
      for (const t of [vacations, absences]) tx.update(t).set({ memberId: null }).where(inArray(t.memberId, leaving)).run();
      tx.delete(members).where(inArray(members.id, leaving)).run();
    }
  });
  return plan;
}
