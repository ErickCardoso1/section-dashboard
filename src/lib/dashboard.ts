import "server-only";
import { db } from "@/db";
import { GOOGLE_COLORS } from "@/lib/google-calendar";
import { absences, birthdays, notices, chief, events, vacations, members, tasks, completedTasks } from "@/db/schema";
import { and, count, desc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import { daysBetween, todayISO } from "./dates";
import { readConfig, readInternal } from "./config";
import type { Absence, Birthday, Notice, DashboardData, AgendaItem, ChiefStatus, AbsenceType } from "./types";

export function fileURL(name: string | null | undefined): string | null {
  return name ? `/api/files/${encodeURIComponent(name)}` : null;
}

function upcomingBirthdays(today: string): Birthday[] {
  const currentYear = Number(today.slice(0, 4));
  const list: Birthday[] = [];
  for (const p of db.select().from(birthdays).all()) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.birthDate);
    if (!m) continue;
    const [, birthYear, month, dayText] = m;
    // 29/02 em ano não bissexto → 28/02
    const leap = (currentYear % 4 === 0 && currentYear % 100 !== 0) || currentYear % 400 === 0;
    const day = month === "02" && dayText === "29" && !leap ? "28" : dayText;
    const date = `${currentYear}-${month}-${day}`;
    // Só o ano atual: quem já fez aniversário volta a aparecer em janeiro
    if (date < today) continue;
    list.push({
      id: p.id,
      rank: p.rank,
      name: p.name,
      nextDate: date,
      daysRemaining: daysBetween(today, date),
      age: currentYear - Number(birthYear),
    });
  }
  return list.sort((a, b) => a.daysRemaining - b.daysRemaining).slice(0, 40);
}

/** Eventos pintados de verde no Google Agenda (Sálvia e Manjericão) já entram como concluídos. */
const GREENS = new Set([GOOGLE_COLORS["2"], GOOGLE_COLORS["10"]]);

function dayAgenda(today: string): AgendaItem[] {
  const done = new Set(db.select().from(completedTasks).all().map((c) => c.taskId));
  const items: AgendaItem[] = [];
  for (const e of db.select().from(events).where(eq(events.date, today)).all()) {
    items.push({ id: e.id, title: e.title, time: e.time, end: e.end, color: e.color, source: "google", done: done.has(e.id) || GREENS.has(e.color ?? "") });
  }
  const manual = db.select().from(tasks).where(or(isNull(tasks.date), eq(tasks.date, today))).all();
  for (const t of manual) {
    const id = `local-${t.id}`;
    items.push({ id, title: t.title, time: t.time, end: null, color: null, source: "manual", done: done.has(id) });
  }
  return items.sort((a, b) => (a.time ?? "00:00").localeCompare(b.time ?? "00:00"));
}

/** Quem está fora hoje (férias + afastamentos) e quem sai nos próximos dias. */
function rosterStatus(today: string): DashboardData["roster"] {
  const total = db.select({ n: count() }).from(members).get()?.n ?? 0;
  const all: (Absence & { memberId: number | null })[] = [
    ...db
      .select()
      .from(vacations)
      .where(gte(vacations.end, today))
      .all()
      .map<Absence & { memberId: number | null }>((f) => ({ ...f, id: `ferias-${f.id}`, type: "vacations" })),
    ...db
      .select()
      .from(absences)
      .where(gte(absences.end, today))
      .all()
      .map<Absence & { memberId: number | null }>((a) => ({ ...a, id: `afast-${a.id}`, type: a.type as AbsenceType })),
  ];
  const awayToday = all.filter((a) => a.start <= today).sort((a, b) => a.end.localeCompare(b.end));
  // O pronto só desconta quem está no efetivo (registros antigos sem vínculo aparecem na lista, mas não contam)
  const awayInRoster = new Set(awayToday.map((a) => a.memberId).filter((id) => id != null)).size;
  const upcoming = all
    .filter((a) => a.start > today)
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name))
    .slice(0, 8);
  return { total, awayInRoster, awayToday, upcoming };
}

export function buildDashboard(): DashboardData {
  const today = todayISO();
  const cfg = readConfig();
  const c = db.select().from(chief).where(eq(chief.id, 1)).get();

  // Férias que já terminaram saem do banco: o painel só guarda as que ainda vão acontecer
  db.delete(vacations).where(lt(vacations.end, today)).run();

  // Férias: do 1º dia do mês atual até o fim do 2º mês seguinte (3 meses na tela)
  const windowStart = `${today.slice(0, 8)}01`;
  const [a, m] = today.split("-").map(Number);
  const endMonth = new Date(Date.UTC(a, m - 1 + 3, 0)).toISOString().slice(0, 10);
  const periods = db
    .select()
    .from(vacations)
    .where(and(lte(vacations.start, endMonth), gte(vacations.end, windowStart)))
    .orderBy(vacations.start)
    .all();

  const noticeList = db
    .select()
    .from(notices)
    .where(
      and(
        eq(notices.active, true),
        or(isNull(notices.start), lte(notices.start, today)),
        or(isNull(notices.end), gte(notices.end, today)),
      ),
    )
    .orderBy(sql`case when ${notices.priority} = 'important' then 0 else 1 end`, desc(notices.id))
    .all()
    .map<Notice>((v) => ({
      id: v.id,
      title: v.title,
      text: v.text,
      photo: fileURL(v.photo),
      priority: v.priority === "important" ? "important" : "normal",
      start: v.start,
      end: v.end,
    }));

  const error = readInternal("sync_error");
  return {
    today,
    config: cfg,
    chief: {
      name: c?.name ?? "",
      rank: c?.rank ?? "",
      photo: fileURL(c?.photo),
      status: (c?.status as ChiefStatus) ?? "present",
    },
    agenda: { items: dayAgenda(today), syncedAt: readInternal("sync_ok"), error: error || null },
    upcomingBirthdays: upcomingBirthdays(today),
    vacations: { windowStart, windowEnd: endMonth, periods },
    roster: rosterStatus(today),
    notices: noticeList,
  };
}

