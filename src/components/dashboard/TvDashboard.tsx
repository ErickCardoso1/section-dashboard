"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { DashboardData, AgendaItem } from "@/lib/types";
import { Clock } from "./Clock";
import { DayTab } from "./DayTab";
import { VacationTab } from "./VacationTab";
import { NoticeBoardTab } from "./NoticeBoardTab";
import { InternetPortal } from "./InternetPortal";

type TabId = "day" | "vacations" | "mural";
const UPDATE_MS = 5000;

export function TvDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [offline, setOffline] = useState(false);
  const [tabId, setTabId] = useState<TabId>("day");
  const [cycle, setCycle] = useState(0);
  const [idle, setIdle] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/dashboard", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setData(await r.json());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const id = setInterval(load, UPDATE_MS);
    return () => clearInterval(id);
  }, [load]);

  // Esconde o cursor do mouse depois de alguns segundos parado
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const touched = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), 4000);
    };
    touched();
    window.addEventListener("pointermove", touched);
    window.addEventListener("keydown", touched);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointermove", touched);
      window.removeEventListener("keydown", touched);
    };
  }, []);

  const tabs = useMemo(() => {
    const list: { id: TabId; name: string }[] = [{ id: "day", name: "Painel do dia" }];
    if (data?.config.showVacationTab) list.push({ id: "vacations", name: "Efetivo" });
    if (data?.config.showNoticeBoard && data.notices.length > 0) list.push({ id: "mural", name: "Mural de avisos" });
    return list;
  }, [data?.config.showVacationTab, data?.config.showNoticeBoard, data?.notices.length]);

  const active = tabs.some((a) => a.id === tabId) ? tabId : "day";
  const secsTab = data?.config.secondsPerTab ?? 40;
  const secsNotice = data?.config.secondsPerNotice ?? 12;
  // O mural fica no ar tempo suficiente para passar por todos os avisos
  const duration = active === "mural" ? Math.max(secsTab, (data?.notices.length ?? 0) * secsNotice) : secsTab;

  const select = useCallback((id: TabId) => {
    setTabId(id);
    setCycle((c) => c + 1);
  }, []);

  // Rotação automática entre as abas
  useEffect(() => {
    if (tabs.length <= 1) return;
    const t = setTimeout(() => {
      // Com uma janela de detalhe aberta, espera mais um ciclo (a janela fecha sozinha)
      if (document.querySelector("dialog[open]")) return setCycle((c) => c + 1);
      const i = tabs.findIndex((a) => a.id === active);
      select(tabs[(i + 1) % tabs.length].id);
    }, duration * 1000);
    return () => clearTimeout(t);
  }, [active, cycle, tabs, duration, select]);

  // Setas do teclado trocam de aba
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const i = tabs.findIndex((a) => a.id === active);
      const step = e.key === "ArrowRight" ? 1 : -1;
      select(tabs[(i + step + tabs.length) % tabs.length].id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [tabs, active, select]);

  const changeStatus = async () => {
    await fetch("/api/chief/status", { method: "POST", body: "{}" }).catch(() => null);
    void load();
  };

  const toggleTask = async (item: AgendaItem) => {
    setData((d) =>
      d && {
        ...d,
        agenda: { ...d.agenda, items: d.agenda.items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)) },
      },
    );
    await fetch("/api/tasks/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, done: !item.done }),
    }).catch(() => null);
    void load();
  };

  return (
    <main className={`tv blueprint ${idle ? "idle" : ""}`}>
      <header className="tv-top">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Logotipo" />
          <div className="brand-text">
            <div className="brand-title">{data?.config.title ?? "Painel"}</div>
            <div className="brand-sub eyebrow">{data?.config.subtitle ?? "Seção de Pessoal"}</div>
          </div>
        </div>

        <nav className="tabs" role="tablist" aria-label="Telas do painel">
          {tabs.length > 1 &&
            tabs.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                className="tab"
                aria-selected={a.id === active}
                onClick={() => select(a.id)}
              >
                {a.name}
                {a.id === active && (
                  <span key={cycle} className="tab-progress" style={{ animationDuration: `${duration}s` }} />
                )}
              </button>
            ))}
        </nav>

        <Clock offline={offline} />
      </header>

      <div className="stage">
        {!data ? (
          <div className="loading" role="status">
            <span className="dot live" style={{ ["--c" as string]: offline ? "var(--color-danger)" : "var(--color-indigo)" }} />
            <p className="eyebrow">{offline ? "Não foi possível falar com o servidor do painel. Tentando de novo…" : "Carregando o painel…"}</p>
          </div>
        ) : (
          <div key={active} className="tab-content" role="tabpanel">
            {active === "day" && <DayTab data={data} onChangeStatus={changeStatus} onToggleTask={toggleTask} />}
            {active === "vacations" && <VacationTab data={data} />}
            {active === "mural" && <NoticeBoardTab notices={data.notices} secondsPerNotice={secsNotice} />}
          </div>
        )}
      </div>

      <InternetPortal />

      <Link href="/admin" className="gear eyebrow">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M10.3 4.3a1.7 1.7 0 0 1 3.4 0 1.7 1.7 0 0 0 2.6 1.1 1.7 1.7 0 0 1 2.3 2.3 1.7 1.7 0 0 0 1.1 2.6 1.7 1.7 0 0 1 0 3.4 1.7 1.7 0 0 0-1.1 2.6 1.7 1.7 0 0 1-2.3 2.3 1.7 1.7 0 0 0-2.6 1.1 1.7 1.7 0 0 1-3.4 0 1.7 1.7 0 0 0-2.6-1.1 1.7 1.7 0 0 1-2.3-2.3 1.7 1.7 0 0 0-1.1-2.6 1.7 1.7 0 0 1 0-3.4 1.7 1.7 0 0 0 1.1-2.6 1.7 1.7 0 0 1 2.3-2.3 1.7 1.7 0 0 0 2.6-1.1Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        Administração
      </Link>
    </main>
  );
}
