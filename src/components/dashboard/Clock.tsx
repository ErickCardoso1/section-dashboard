"use client";
import { TIMEZONE } from "@/lib/dates";
import { useNow } from "./hooks";

const fmtHour = new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fmtDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, weekday: "long", day: "numeric", month: "long", year: "numeric" });

export function Clock({ offline }: { offline: boolean }) {
  const now = useNow(1000);
  const [h, m, s] = now ? fmtHour.format(now).split(":") : ["--", "--", "--"];
  return (
    <div className="clock" role="timer" aria-live="off">
      <div className="clock-hour">
        {h}:{m}
        <small>{s}</small>
      </div>
      <div className="clock-date">
        <span className="eyebrow">{now ? fmtDate.format(now) : " "}</span>
        {offline && (
          <span className="clock-state eyebrow off" title="Sem conexão com o servidor do painel">
            <span className="dot" style={{ ["--c" as string]: "currentColor" }} />
            Sem conexão
          </span>
        )}
      </div>
    </div>
  );
}
