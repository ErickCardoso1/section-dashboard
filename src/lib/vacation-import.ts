import "server-only";
import { and, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { vacations, members } from "@/db/schema";
import { header, collapse, arrays } from "@/lib/roster-import";
import { normalizeRank, toSearchKey, standardRank } from "@/lib/ranks";
import { todayISO } from "@/lib/dates";
import type { VacationPlan } from "@/lib/types";

type Period = { label: string; start: string; end: string };
type PersonSheet = { rank: string; fullName: string; periods: Period[] };
type Member = { id: number; rank: string; name: string; fullName: string };

export const VACATION_ORIENTATION =
  "A planilha precisa ter, na linha de títulos, as colunas P/Grad, Nome completo (pode estar como N GUERRA), Parcela, Data Ini e Data Fim, como no Plano de Férias da Seção. As parcelas seguintes de um militar podem vir nas linhas de baixo, sem repetir o nome.";

const isRank = (h: string) => h === "PGRAD" || h === "P_GRAD" || h.startsWith("POSTO") || h.startsWith("GRAD");
const isName = (h: string) => h === "NOME" || h.startsWith("NOME_COMPLETO") || h.includes("GUERRA");
const isPart = (h: string) => h.startsWith("PARCELA") || h.startsWith("PERIODO");
const isDays = (h: string) => h.includes("DIAS");
const isStart = (h: string) => h.startsWith("DATA_INI") || h === "INICIO";
const isEnd = (h: string) => h.startsWith("DATA_FIM") || h === "FIM" || h === "TERMINO";

const iso = (a: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : null;
};

const DATE_TEXT = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/;

/** AAAA-MM-DD (datas lidas das células) ou data digitada como texto: DD/MM/AA, ou MM/DD/AA quando `americana`. */
function readDate(t: string, usFormat: boolean): string | null {
  const iso8601 = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (iso8601) return iso(+iso8601[1], +iso8601[2], +iso8601[3]);
  const m = DATE_TEXT.exec(t);
  if (!m) return null;
  const [day, month] = usFormat ? [+m[2], +m[1]] : [+m[1], +m[2]];
  return iso(m[3].length === 2 ? 2000 + +m[3] : +m[3], month, day);
}

/** Datas digitadas como texto vêm no formato americano se alguma tiver o segundo número acima de 12 (ex.: 12/31/27). */
function isUsFormat(texts: string[]): boolean {
  let us = 0;
  let br = 0;
  for (const t of texts) {
    const m = DATE_TEXT.exec(t);
    if (!m) continue;
    if (+m[2] > 12) us++;
    if (+m[1] > 12) br++;
  }
  return us > br;
}

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const UNIQUE_LABEL = "Período único";
const labelOf = (part: string, i: number) => {
  const n = /(\d)/.exec(part)?.[1] ?? String(i + 1);
  return `${n}º período`;
};

/** Lê a planilha do plano de férias: um militar por bloco de linhas, com uma linha por parcela. */
export function readVacationPlan(buf: Buffer, file: string): { people: PersonSheet[]; notices: string[] } | { error: string } {
  const tabs = arrays(buf, file, true);
  if ("error" in tabs) return tabs;
  for (const tab of tabs) {
    const i = tab.slice(0, 40).findIndex((l) => {
      const c = l.map(header);
      return c.some(isStart) && c.some(isEnd) && c.some(isName);
    });
    if (i === -1) continue;
    const head = tab[i].map(header);
    const col = (f: (h: string) => boolean) => head.findIndex(f);
    // Prefere a coluna de nome completo; a "N GUERRA" do plano da Seção também traz o nome completo
    const cFull = col((h) => h === "NOME" || h.startsWith("NOME_COMPLETO"));
    const cName = cFull !== -1 ? cFull : col(isName);
    const [cRank, cPart, cDays, cStart, cEnd] = [col(isRank), col(isPart), col(isDays), col(isStart), col(isEnd)];
    const people: PersonSheet[] = [];
    const notices: string[] = [];
    const raw: { part: string }[][] = [];
    let current: PersonSheet | null = null;
    const usFormat = isUsFormat(tab.slice(i + 1).flatMap((l) => [collapse(l[cStart]), collapse(l[cEnd])]));
    if (usFormat) notices.push("As datas digitadas como texto estão no formato mês/dia/ano e foram lidas assim.");
    for (const l of tab.slice(i + 1)) {
      const name = collapse(l[cName]);
      const startText = collapse(l[cStart]);
      if (name && !startText) continue; // linhas de total e afins
      if (name) {
        current = { rank: cRank === -1 ? "" : standardRank(l[cRank] ?? ""), fullName: name, periods: [] };
        people.push(current);
        raw.push([]);
      }
      if (!startText) continue;
      if (!current) {
        notices.push(`Parcela sem militar antes dela foi ignorada (${startText}).`);
        continue;
      }
      const start = readDate(startText, usFormat);
      const days = cDays === -1 ? NaN : parseInt(collapse(l[cDays]), 10);
      const end = readDate(collapse(l[cEnd]), usFormat) ?? (start && days > 0 ? addDays(start, days - 1) : null);
      if (!start || !end || end < start) {
        notices.push(`${current.fullName}: parcela com data inválida ignorada (${startText} a ${collapse(l[cEnd]) || "?"}).`);
        continue;
      }
      current.periods.push({ label: "", start, end });
      raw[raw.length - 1].push({ part: cPart === -1 ? "" : collapse(l[cPart]) });
    }
    people.forEach((p, k) =>
      p.periods.forEach((per, j) => (per.label = p.periods.length === 1 ? UNIQUE_LABEL : labelOf(raw[k][j].part, j))),
    );
    const withPeriods = people.filter((p) => p.periods.length);
    if (withPeriods.length) return { people: withPeriods, notices };
  }
  return { error: `Não encontrei o plano de férias neste arquivo. ${VACATION_ORIENTATION}` };
}

/** Militar do efetivo para cada nome da planilha: pelo nome completo ou, se faltar, pelo posto + nome de guerra contido no nome. */
function find(p: PersonSheet, roster: Member[]): { m: Member; byCallsign: boolean; approx?: boolean } | null {
  const nc = toSearchKey(p.fullName);
  const exact = roster.filter((m) => m.fullName && toSearchKey(m.fullName) === nc);
  if (exact.length === 1) return { m: exact[0], byCallsign: false };
  if (exact.length > 1) return null;
  const tokens = new Set(nc.split(" "));
  const rank = normalizeRank(p.rank);
  // Nome completo com um nome do meio a mais ou a menos (mesmo primeiro e último nome, mesmo posto)
  const contained = (short: string[], long: Set<string>) => short.length >= 3 && short.every((t) => long.has(t));
  const similar = roster.filter((m) => {
    if (!m.fullName || (rank && normalizeRank(m.rank) !== rank)) return false;
    const other = toSearchKey(m.fullName).split(" ");
    const my = nc.split(" ");
    if (other[0] !== my[0] || other.at(-1) !== my.at(-1)) return false;
    return contained(my, new Set(other)) || contained(other, tokens);
  });
  if (similar.length === 1) return { m: similar[0], byCallsign: false, approx: true };
  const byCallsign = roster.filter(
    (m) => !m.fullName && (!rank || normalizeRank(m.rank) === rank) && toSearchKey(m.name).split(" ").every((t) => tokens.has(t)),
  );
  return byCallsign.length === 1 ? { m: byCallsign[0], byCallsign: true } : null;
}

const describe = (p: { note?: string | null; label?: string; start: string; end: string }) => {
  const br = (d: string) => d.split("-").reverse().join("/");
  return `${p.label ?? p.note ?? "Período"}: ${br(p.start)} a ${br(p.end)}`;
};

type Operation = { member: Member; remove: number[]; insert: Period[] };

function calculate(all: PersonSheet[], year: number) {
  const roster = db.select().from(members).all();
  // Parcelas que já terminaram não entram: o painel apaga as férias depois que acabam
  const today = todayISO();
  let past = 0;
  const people = all
    .map((p) => {
      const upcoming = p.periods.filter((x) => x.end >= today);
      past += p.periods.length - upcoming.length;
      return { ...p, periods: upcoming };
    })
    .filter((p) => p.periods.length);
  const plan: VacationPlan = { year, people: people.length, equal: 0, yearSet: 0, include: [], update: [], notFound: [], notices: [] };
  const byMember = new Map<number, Period[]>();
  const memberOf = new Map<number, Member>();
  for (const p of people) {
    const found = find(p, roster);
    if (!found) {
      plan.notFound.push(`${p.rank} ${p.fullName}`.trim());
      continue;
    }
    if (found.approx) plan.notices.push(`${p.fullName} foi reconhecido como ${found.m.rank} ${found.m.name} (${found.m.fullName}), com diferença em um nome do meio.`);
    if (found.byCallsign) plan.notices.push(`${p.fullName} foi reconhecido como ${found.m.rank} ${found.m.name} pelo nome de guerra (o efetivo não tem o nome completo dele).`);
    if (byMember.has(found.m.id)) plan.notices.push(`${p.fullName} aparece mais de uma vez; as parcelas foram juntadas.`);
    byMember.set(found.m.id, [...(byMember.get(found.m.id) ?? []), ...p.periods]);
    memberOf.set(found.m.id, found.m);
  }

  if (past) plan.notices.unshift(`${past} parcela(s) que já terminaram foram ignoradas.`);
  const ids = [...byMember.keys()];
  const existing = ids.length ? db.select().from(vacations).where(and(isNotNull(vacations.memberId), inArray(vacations.memberId, ids))).all() : [];
  const ops: Operation[] = [];
  for (const [id, incoming] of byMember) {
    const member = memberOf.get(id)!;
    // Substitui as férias do mesmo ano de referência e as antigas sem ano que coincidem com as novas datas
    const old = existing.filter(
      (f) => f.memberId === id && (f.referenceYear === year || (f.referenceYear == null && incoming.some((n) => f.start <= n.end && f.end >= n.start))),
    );
    const key = (x: { start: string; end: string; obs: string | null }) => `${x.start}|${x.end}|${x.obs ?? ""}`;
    const a = old.map((f) => key({ start: f.start, end: f.end, obs: f.note })).sort().join(";");
    const b = incoming.map((n) => key({ start: n.start, end: n.end, obs: n.label })).sort().join(";");
    const name = `${member.rank} ${member.name}`;
    if (a === b && old.every((f) => f.referenceYear === year)) {
      plan.equal++;
      continue;
    }
    ops.push({ member, remove: old.map((f) => f.id), insert: incoming });
    if (a === b) plan.yearSet++;
    else if (!old.length) plan.include.push({ member: name, periods: incoming.map(describe) });
    else plan.update.push({ member: name, from: old.map((f) => describe({ ...f, label: f.note ?? undefined })), to: incoming.map(describe) });
  }
  return { plan, ops };
}

export function previewVacation(people: PersonSheet[], year: number): VacationPlan {
  return calculate(people, year).plan;
}

/** Grava o plano: para cada militar encontrado, as férias daquele ano de referência passam a ser as da planilha. */
export function applyVacation(people: PersonSheet[], year: number): VacationPlan {
  const { plan, ops } = calculate(people, year);
  db.transaction((tx) => {
    for (const op of ops) {
      if (op.remove.length) tx.delete(vacations).where(inArray(vacations.id, op.remove)).run();
      for (const p of op.insert)
        tx.insert(vacations)
          .values({
            memberId: op.member.id,
            referenceYear: year,
            rank: op.member.rank,
            name: op.member.name,
            start: p.start,
            end: p.end,
            note: p.label,
          })
          .run();
    }
  });
  return plan;
}
