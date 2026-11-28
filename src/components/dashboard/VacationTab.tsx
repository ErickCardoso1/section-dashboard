"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDateBR, daysBetween, monthName, addDays } from "@/lib/dates";
import { ABSENCE_TYPES, type Absence, type DashboardData, type VacationPeriod, type AbsenceType } from "@/lib/types";
import { AutoScroll } from "./AutoScroll";

const ddmm = (iso: string) => formatDateBR(iso).slice(0, 5);

/** Tipo do período, lido da observação ("Período único", "1º período"...). Cada tipo tem uma cor. */
const TYPES = [
  { id: "unique", label: "Período único" },
  { id: "p1", label: "1º período" },
  { id: "p2", label: "2º período" },
  { id: "p3", label: "3º período" },
] as const;
function periodType(obs: string | null | undefined): (typeof TYPES)[number]["id"] {
  const m = /^\s*([123])\s*[º°o]/i.exec(obs ?? "");
  return m ? (`p${m[1]}` as "p1" | "p2" | "p3") : "unique";
}

const personKey = (a: Absence) => `${a.rank}|${a.name}`.toLowerCase();
const people = (list: Absence[]) => new Set(list.map(personKey)).size;
const plural = (n: number, um: string, several: string) => `${n} ${n === 1 ? um : several}`;

/** Quadro de situação: efetivo pronto e quantos estão fora por motivo. Tocar num motivo abre a lista de quem está fora por ele. */
function StatusPanel({ roster, today }: { roster: DashboardData["roster"]; today: string }) {
  const [open, setOpen] = useState<AbsenceType | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const away = people(roster.awayToday);
  const available = Math.max(roster.total - roster.awayInRoster, 0);
  const byType = ABSENCE_TYPES.map((t) => ({ ...t, n: people(roster.awayToday.filter((a) => a.type === t.id)) }));
  const withTotal = roster.total > 0;

  return (
    <section className="block panel" aria-label="Situação do efetivo hoje">
      <div className="panel-available">
        <div className="eyebrow">
          <span className="index">01</span>
          {withTotal ? "Efetivo pronto" : "Fora hoje"}
        </div>
        <div className="panel-number num">
          {withTotal ? available : away}
          {withTotal && <small> / {roster.total}</small>}
        </div>
        {withTotal && (
          <div className="panel-bar" role="img" aria-label={`${available} prontos de ${roster.total}; ${roster.total - available} fora`}>
            <span className="type-available" style={{ flexGrow: available }} />
            {byType.map((t) => t.n > 0 && <span key={t.id} className={`type-${t.id}`} style={{ flexGrow: t.n }} />)}
          </div>
        )}
      </div>
      {byType.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`panel-item type-${t.id} ${t.n === 0 ? "zero" : ""}`}
          onClick={() => setOpen(t.id)}
          title={`Ver quem está fora por ${t.label.toLowerCase()}`}
        >
          <span className="eyebrow">
            <span className="panel-brand" aria-hidden />
            {t.label}
          </span>
          <span className="panel-value num">{t.n}</span>
        </button>
      ))}
      {open && <DetailType type={open} roster={roster} today={today} onClose={close} />}
    </section>
  );
}

/** Um militar fora hoje: nome, retorno e quanto do afastamento já passou. */
function AwayItem({ a, today, full = false }: { a: Absence; today: string; full?: boolean }) {
  const total = daysBetween(a.start, a.end) + 1;
  const elapsed = Math.min(daysBetween(a.start, today) + 1, total);
  const returnDate = addDays(a.end, 1);
  const missing = daysBetween(today, returnDate);
  return (
    <div className="away-item">
      <div className="away-row">
        <span className="away-name">
          {a.rank} {a.name}
        </span>
        <span className="away-return eyebrow num">{missing === 1 ? "volta amanhã" : `volta ${ddmm(returnDate)}`}</span>
      </div>
      <div className="away-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={elapsed}>
        <span style={{ width: `${(elapsed / total) * 100}%` }} />
      </div>
      {full && (
        <div className="away-note num">
          {formatDateBR(a.start)} a {formatDateBR(a.end)} · {plural(total, "dia", "dias")}
        </div>
      )}
      {/* Nas férias a observação é o período, que já tem cor no cronograma: mostra o ano de referência */}
      {a.type === "vacations"
        ? a.referenceYear && (
            <div className="away-note">
              {full && a.note ? `${a.note} · ` : ""}Referente a {a.referenceYear}
            </div>
          )
        : a.note && <div className="away-note">{a.note}</div>}
    </div>
  );
}

const AUTO_CLOSE_MS = 60_000;

/** Janela com quem está fora hoje por um motivo e as próximas saídas por ele. Fecha sozinha depois de um minuto. */
function DetailType({
  type,
  roster,
  today,
  onClose,
}: {
  type: AbsenceType;
  roster: DashboardData["roster"];
  today: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const info = ABSENCE_TYPES.find((t) => t.id === type)!;
  const list = roster.awayToday.filter((a) => a.type === type);
  const upcoming = roster.upcoming.filter((a) => a.type === type);

  useEffect(() => {
    ref.current?.showModal();
    const t = setTimeout(onClose, AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={`detail type-${type}`}
      aria-labelledby="detalhe-titulo"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="detail-body">
        <div className="block-head">
          <div>
            <div className="eyebrow away-group-head">
              <span className="panel-brand" aria-hidden />
              Fora hoje
            </div>
            <h2 id="detalhe-titulo" className="block-title">
              {info.label}
            </h2>
          </div>
          <span className="block-summary eyebrow num">{plural(people(list), "militar", "militares")}</span>
        </div>
        <div className="detail-list">
          {list.length === 0 && <p className="empty">Ninguém fora por {info.label.toLowerCase()} hoje.</p>}
          {list.map((a) => (
            <AwayItem key={a.id} a={a} today={today} full />
          ))}
          {upcoming.length > 0 && (
            <>
              <h3 className="detail-sub eyebrow">Próximas saídas</h3>
              {upcoming.map((a) => (
                <div key={a.id} className={`next type-${a.type}`}>
                  <span className="next-date num">{ddmm(a.start)}</span>
                  <span className="min-w-0">
                    {a.rank} {a.name}
                    <span className="next-days">
                      {" "}
                      · até {ddmm(a.end)}, {plural(daysBetween(a.start, a.end) + 1, "dia", "dias")}
                    </span>
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
        <button type="button" className="detail-close" onClick={onClose}>
          Fechar
        </button>
      </div>
    </dialog>
  );
}

/** Quem está fora hoje, agrupado por motivo. */
function AwayToday({ roster, today }: { roster: DashboardData["roster"]; today: string }) {
  const groups = ABSENCE_TYPES.map((t) => ({ ...t, list: roster.awayToday.filter((a) => a.type === t.id) })).filter((g) => g.list.length > 0);
  const away = people(roster.awayToday);

  return (
    <section className="block" aria-label="Quem está fora hoje">
      <div className="block-head">
        <div>
          <div className="eyebrow">
            <span className="index">02</span>Afastamentos
          </div>
          <h2 className="block-title">Fora hoje</h2>
        </div>
        {away > 0 && <span className="block-summary eyebrow num">{plural(away, "militar", "militares")}</span>}
      </div>
      <AutoScroll>
        <div className="away-list">
          {groups.length === 0 && <p className="empty">Ninguém fora hoje. O Departamento está completo.</p>}
          {groups.map((g) => (
            <div key={g.id} className={`away-group tipo-${g.id}`}>
              <h3 className="away-group-head eyebrow">
                <span className="panel-brand" aria-hidden />
                {g.label}
                <span className="num">{g.list.length}</span>
              </h3>
              {g.list.map((a) => (
                <AwayItem key={a.id} a={a} today={today} />
              ))}
            </div>
          ))}
        </div>
      </AutoScroll>
    </section>
  );
}

/** Próximos afastamentos e férias, em ordem de saída. */
function NextDepartures({ roster }: { roster: DashboardData["roster"] }) {
  return (
    <section className="block" aria-label="Próximas saídas">
      <div className="block-head">
        <div>
          <div className="eyebrow">
            <span className="index">03</span>Agenda do efetivo
          </div>
          <h2 className="block-title">Próximas saídas</h2>
        </div>
        {roster.upcoming.length > 0 && <span className="block-summary eyebrow num">{roster.upcoming.length}</span>}
      </div>
      <AutoScroll>
        <div className="away-list">
          {roster.upcoming.length === 0 && <p className="empty">Nenhuma saída prevista.</p>}
          {roster.upcoming.map((a) => (
            <div key={a.id} className={`next type-${a.type}`}>
              <span className="next-date num">{ddmm(a.start)}</span>
              <span className="min-w-0">
                {a.rank} {a.name}
                <span className="next-days">
                  {" "}
                  · {ABSENCE_TYPES.find((t) => t.id === a.type)?.label}
                  {a.type === "vacations" && a.referenceYear ? ` ${a.referenceYear}` : ""}, {plural(daysBetween(a.start, a.end) + 1, "dia", "dias")}
                </span>
              </span>
            </div>
          ))}
        </div>
      </AutoScroll>
    </section>
  );
}

function Timeline({ vacations, today }: { vacations: DashboardData["vacations"]; today: string }) {
  const { windowStart: start, windowEnd: end, periods } = vacations;
  const totalDays = daysBetween(start, end) + 1;
  const pct = (days: number) => `${(days / totalDays) * 100}%`;

  // Meses da janela
  const months: { label: string; days: number; current: boolean; offset: number }[] = [];
  let cursor = start;
  while (cursor <= end) {
    const [a, m] = cursor.split("-").map(Number);
    const last = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
    const days = daysBetween(cursor, last < end ? last : end) + 1;
    months.push({
      label: `${monthName(m, true)}${m === 1 || months.length === 0 ? ` ${a}` : ""}`,
      days,
      current: cursor.slice(0, 7) === today.slice(0, 7),
      offset: daysBetween(start, cursor),
    });
    cursor = addDays(last, 1);
  }

  // Uma linha por pessoa, com todos os períodos dela na janela
  const people = new Map<string, { rank: string; name: string; periods: VacationPeriod[] }>();
  for (const p of periods) {
    const key = `${p.rank}|${p.name}`.toLowerCase();
    if (!people.has(key)) people.set(key, { rank: p.rank, name: p.name, periods: [] });
    people.get(key)!.periods.push(p);
  }
  const rows = [...people.values()].sort((a, b) => a.periods[0].start.localeCompare(b.periods[0].start));
  const firstMonth = months[0]?.label ?? "";
  const lastMonth = months[months.length - 1]?.label ?? "";

  return (
    <section className="block" aria-label="Plano de férias">
      <div className="block-head">
        <div>
          <div className="eyebrow">
            <span className="index">04</span>
            {firstMonth} — {lastMonth}
          </div>
          <h2 className="block-title">Plano de férias</h2>
        </div>
        <div className="timeline-legend eyebrow">
          {TYPES.map((t) => (
            <span key={t.id} className={`part-${t.id}`}>
              {t.label}
            </span>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="empty">Nenhuma férias marcada para os próximos meses. Os períodos cadastrados na administração aparecem aqui.</p>
      ) : (
        <div className="timeline">
          <div className="timeline-months">
            <span />
            <div className="timeline-months-strip">
              {months.map((m) => (
                <div key={m.offset} className={`timeline-month eyebrow ${m.current ? "current" : ""}`} style={{ width: pct(m.days) }}>
                  {m.label}
                </div>
              ))}
            </div>
          </div>
          <div className="timeline-body">
            {/* Divisões dos meses e a linha de hoje ficam fixas enquanto as linhas rolam */}
            <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, left: "calc(var(--col-nome) + 1em)" }}>
              {months.slice(1).map((m) => (
                <div key={m.offset} className="timeline-divider" style={{ left: pct(m.offset) }} />
              ))}
              {today >= start && today <= end && (
                <div className="timeline-today" style={{ left: pct(daysBetween(start, today) + 0.5) }}>
                  <span>Hoje</span>
                </div>
              )}
            </div>
            <AutoScroll>
              <div className="timeline-rows">
                {rows.map((l) => (
                  <div key={`${l.rank}${l.name}`} className="timeline-row">
                    <div className="timeline-name">
                      {l.name}
                      <small>{l.rank}</small>
                    </div>
                    <div className="timeline-track">
                      {l.periods.map((p) => {
                        const from = p.start < start ? start : p.start;
                        const until = p.end > end ? end : p.end;
                        const width = daysBetween(from, until) + 1;
                        const inProgress = p.start <= today && today <= p.end;
                        // Começou antes da janela: a barra não tem a borda de início, e a data vem com "desde"
                        const clipped = p.start < start;
                        // Barras curtas não cabem "início até fim" lado a lado: o fim vai para a linha de baixo
                        const narrow = width < totalDays * 0.15;
                        // A barra tem largura mínima para as datas caberem dentro; perto do fim da janela ela cresce para a esquerda
                        const anchorEnd = daysBetween(until, end) < 8;
                        const position = anchorEnd ? { right: pct(daysBetween(until, end)) } : { left: pct(daysBetween(start, from)) };
                        return (
                          <div
                            key={p.id}
                            className={`timeline-bar part-${periodType(p.note)} ${inProgress ? "in-progress" : ""} ${clipped ? "clipped" : ""} ${narrow ? "narrow" : ""}`}
                            style={{ ...position, width: pct(width) }}
                            title={`${p.note ?? "Férias"}: ${formatDateBR(p.start)} a ${formatDateBR(p.end)}`}
                          >
                            <div className="timeline-bar-text">
                              <strong>{clipped ? `desde ${ddmm(p.start)}` : ddmm(p.start)}</strong>
                              <span className="timeline-bar-end">até {ddmm(p.end)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </AutoScroll>
          </div>
        </div>
      )}
    </section>
  );
}

export function VacationTab({ data }: { data: DashboardData }) {
  return (
    <div className="roster-screen">
      <StatusPanel roster={data.roster} today={data.today} />
      <div className="vacations">
        <div className="vacations-side">
          <AwayToday roster={data.roster} today={data.today} />
          <NextDepartures roster={data.roster} />
        </div>
        <Timeline vacations={data.vacations} today={data.today} />
      </div>
    </div>
  );
}
