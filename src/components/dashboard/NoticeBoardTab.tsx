"use client";
import { useEffect, useState } from "react";
import { formatDateBR } from "@/lib/dates";
import type { Notice } from "@/lib/types";

export function NoticeBoardTab({ notices, secondsPerNotice }: { notices: Notice[]; secondsPerNotice: number }) {
  const [index, setIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const current = notices[index % Math.max(notices.length, 1)];

  useEffect(() => {
    if (notices.length <= 1) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % notices.length), secondsPerNotice * 1000);
    return () => clearTimeout(t);
  }, [index, cycle, notices.length, secondsPerNotice]);

  if (!current) return null;
  const goTo = (i: number) => {
    setIndex(i);
    setCycle((c) => c + 1);
  };

  return (
    <div className="board">
      <div key={`rotulo-${current.id}-${cycle}`} className="slide-label">
        {current.priority === "important" && (
          <span className="badge-important">
            <span className="dot live" aria-hidden />
            Importante
          </span>
        )}
        <span className="eyebrow num">
          <span className="index">{String((index % notices.length) + 1).padStart(2, "0")}</span>
          de {String(notices.length).padStart(2, "0")} · Mural de avisos
        </span>
      </div>
      <article key={`${current.id}-${cycle}`} className={`slide ${current.photo ? "" : "no-photo"}`}>
        {current.photo && (
          <div className="slide-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="backdrop" src={current.photo} alt="" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="front" src={current.photo} alt={current.title} />
          </div>
        )}
        <div className="slide-text">
          <h2 className="slide-title">{current.title}</h2>
          {current.text && <p className="slide-body">{current.text}</p>}
          {current.end && <p className="slide-expiry eyebrow">Válido até {formatDateBR(current.end)}</p>}
        </div>
      </article>

      {notices.length > 1 && (
        <nav className="board-index" aria-label="Avisos do mural">
          {notices.map((a, i) => (
            <button
              key={a.id}
              type="button"
              className={i < index ? "seen" : ""}
              aria-label={`Aviso ${i + 1}: ${a.title}`}
              aria-current={i === index}
              onClick={() => goTo(i)}
            >
              {i === index && (
                <span key={cycle} className="tab-progress" style={{ animationDuration: `${secondsPerNotice}s` }} />
              )}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
