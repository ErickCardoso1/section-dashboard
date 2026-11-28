"use client";
import { dayMonth } from "@/lib/dates";
import { NEXT_STATUS, STATUS_LABEL, type DashboardData, type AgendaItem } from "@/lib/types";
import { AutoScroll } from "./AutoScroll";
import { hourOf, hourMinute, useNow } from "./hooks";

export const COLOR_STATUS: Record<string, string> = {
  present: "var(--color-success)",
  meeting: "var(--color-warning)",
  absent: "var(--color-danger)",
};

/** Silhueta genérica, usada quando a chefia ainda não tem foto cadastrada. */
function AvatarPlaceholder() {
  return (
    <svg className="avatar" viewBox="0 0 64 64" role="img" aria-label="Sem foto">
      <circle cx="32" cy="24" r="11" fill="currentColor" />
      <path d="M10 60c0-12.2 9.8-20 22-20s22 7.8 22 20z" fill="currentColor" />
    </svg>
  );
}

function ChiefCard({ chief, onChangeStatus }: { chief: DashboardData["chief"]; onChangeStatus: () => void }) {
  const next = NEXT_STATUS[chief.status] ?? "present";
  return (
    <section className="chief" style={{ ["--status" as string]: COLOR_STATUS[chief.status] }} aria-label="Status da chefia">
      <div className="chief-head">
        <span className="eyebrow">
          <span className="index">01</span>Chefia da seção
        </span>
        <span className="dot live" style={{ ["--c" as string]: "var(--status)" }} aria-hidden />
      </div>
      <div className="chief-body">
        <button
          type="button"
          className="photo-ring"
          onClick={onChangeStatus}
          aria-label={`Status: ${STATUS_LABEL[chief.status]}. Tocar para mudar para ${STATUS_LABEL[next].toLowerCase()}`}
          title={`Mudar para ${next.toLowerCase()}`}
        >
          <div className="photo-ring-inner">
            {chief.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={chief.photo} alt={`Foto de ${chief.rank} ${chief.name}`} />
            ) : (
              <AvatarPlaceholder />
            )}
          </div>
        </button>
        <div className="chief-rank eyebrow">{chief.rank}</div>
        <div className="chief-name">{chief.name || "Chefe não definido"}</div>
        <div className="chief-status" aria-live="polite">
          {STATUS_LABEL[chief.status]}
        </div>
      </div>
    </section>
  );
}

function Appointment({ item, now, onToggle }: { item: AgendaItem; now: string | null; onToggle: () => void }) {
  const inProgress = !!(now && item.time && item.end && item.time <= now && now < item.end);
  const classes = ["appointment", item.done && "done", !item.done && inProgress && "now"]
    .filter(Boolean)
    .join(" ");
  const detail = item.source === "manual" ? "Tarefa da seção" : item.end ? `até ${item.end}` : "Google Agenda";
  return (
    <button
      type="button"
      className={classes}
      onClick={onToggle}
      aria-pressed={item.done}
      title={item.done ? "Desmarcar como concluída" : "Marcar como concluída"}
    >
      <span className={`appointment-hour ${item.time ? "" : "all-day"}`}>{item.time ?? "Dia todo"}</span>
      <span className="appointment-strip" style={{ background: item.color ?? "var(--color-fog)" }} />
      <span className="appointment-text">
        <div className="appointment-title">{item.title}</div>
        <div className="appointment-detail eyebrow">{detail}</div>
      </span>
      {inProgress && !item.done && (
        <span className="badge-now">
          <span className="dot live" aria-hidden />
          Agora
        </span>
      )}
    </button>
  );
}

function Agenda({ agenda, onToggle }: { agenda: DashboardData["agenda"]; onToggle: (i: AgendaItem) => void }) {
  const nowDate = useNow(30_000);
  const now = nowDate ? hourMinute(nowDate) : null;
  const total = agenda.items.length;
  const made = agenda.items.filter((i) => i.done).length;
  const sync = hourOf(agenda.syncedAt);

  return (
    <section className="block" aria-label="Agenda de hoje">
      <div className="block-head">
        <div>
          <div className="eyebrow">
            <span className="index">02</span>Compromissos
          </div>
          <h2 className="block-title">Agenda de hoje</h2>
        </div>
        {total > 0 && (
          <span className="block-summary eyebrow num">
            {total} {total === 1 ? "appointment" : "compromissos"}
            {made > 0 && ` · ${made} ${made === 1 ? "concluído" : "concluídos"}`}
          </span>
        )}
      </div>
      {total === 0 ? (
        <p className="empty">Nada marcado para hoje. Novos compromissos aparecem aqui assim que entram no Google Agenda.</p>
      ) : (
        <AutoScroll>
          <div className="agenda-list">
            {agenda.items.map((i) => (
              <Appointment key={i.id} item={i} now={now} onToggle={() => onToggle(i)} />
            ))}
          </div>
        </AutoScroll>
      )}
      {agenda.error ? (
        <div className="footer-block eyebrow alert">
          <span className="dot" aria-hidden />
          Google Agenda indisponível{sync ? `, mostrando a cópia das ${sync}` : ""}
        </div>
      ) : (
        sync && (
          <div className="footer-block eyebrow">
            <span className="dot live" aria-hidden />
            Google Agenda atualizado às {sync}
          </div>
        )
      )}
    </section>
  );
}

function when(days: number): string {
  if (days === 0) return "Hoje";
  if (days === 1) return "Amanhã";
  return `Em ${days} dias`;
}

function Birthdays({ list }: { list: DashboardData["upcomingBirthdays"] }) {
  return (
    <section className="block" aria-label="Próximos aniversários">
      <div className="block-head">
        <div>
          <div className="eyebrow">
            <span className="index">03</span>Próximos
          </div>
          <h2 className="block-title">Aniversários</h2>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="empty">Nenhum aniversário até o fim do ano.</p>
      ) : (
        <AutoScroll>
          <div className="birthday-list">
            {list.map((p) => {
              const [day, month] = dayMonth(p.nextDate).split(" ");
              return (
                <div key={p.id} className={`birthday ${p.daysRemaining === 0 ? "today" : ""}`}>
                  <div className="birthday-date">
                    <div className="birthday-day">{day}</div>
                    <div className="birthday-month eyebrow">{month}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="birthday-name">
                      {p.rank} {p.name}
                    </div>
                    <div className="birthday-when eyebrow">
                      {p.daysRemaining === 0 ? "Hoje é o aniversário! Parabéns!" : when(p.daysRemaining)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </AutoScroll>
      )}
    </section>
  );
}

export function DayTab({
  data,
  onChangeStatus,
  onToggleTask,
}: {
  data: DashboardData;
  onChangeStatus: () => void;
  onToggleTask: (i: AgendaItem) => void;
}) {
  return (
    <div className="day">
      <ChiefCard chief={data.chief} onChangeStatus={onChangeStatus} />
      <Agenda agenda={data.agenda} onToggle={onToggleTask} />
      <Birthdays list={data.upcomingBirthdays} />
    </div>
  );
}
