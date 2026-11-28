"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Portal cativo da rede (opcional): se não for definido, o aviso de "sem internet" não aparece. */
export const PORTAL_URL = process.env.NEXT_PUBLIC_PORTAL_URL ?? "";
const CHECK_MS = 10_000;

/**
 * Sem internet, abre o portal numa janela pequena para alguém fazer o login.
 * Quando a internet volta, a janela fecha sozinha.
 */
export function InternetPortal() {
  const [online, setOnline] = useState<boolean | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const popup = useRef<Window | null>(null);
  const previous = useRef<boolean | null>(null);

  const openPopup = useCallback(() => {
    if (!PORTAL_URL) return;
    if (popup.current && !popup.current.closed) {
      popup.current.focus();
      return;
    }
    const width = 560;
    const height = 720;
    const left = Math.max(window.screen.availWidth - width - 40, 0);
    popup.current = window.open(PORTAL_URL, "network-portal", `popup=yes,width=${width},height=${height},left=${left},top=60`);
    setPopupOpen(!!popup.current);
  }, []);

  const close = useCallback(() => {
    if (popup.current && !popup.current.closed) popup.current.close();
    popup.current = null;
    setPopupOpen(false);
  }, []);

  useEffect(() => {
    let active = true;
    const checkConnection = async () => {
      try {
        const r = await fetch("/api/internet", { cache: "no-store" });
        if (!r.ok) return;
        const { online: now } = (await r.json()) as { online: boolean };
        if (active) setOnline(now);
      } catch {
        // Sem resposta do próprio painel: não dá para saber da internet, então não muda nada
      }
    };
    void checkConnection();
    const id = setInterval(checkConnection, CHECK_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  // Só age quando a situação muda: abre ao cair, fecha ao voltar
  useEffect(() => {
    if (online === null || online === previous.current) return;
    previous.current = online;
    if (online) close();
    else openPopup();
  }, [online, openPopup, close]);

  // Percebe quando alguém fecha a janela do portal à mão
  useEffect(() => {
    if (!popupOpen) return;
    const id = setInterval(() => {
      if (!popup.current || popup.current.closed) setPopupOpen(false);
    }, 1000);
    return () => clearInterval(id);
  }, [popupOpen]);

  if (!PORTAL_URL || online !== false) return null;

  return (
    <aside className="no-internet" role="status">
      <span className="dot live" style={{ ["--c" as string]: "var(--color-danger)" }} aria-hidden />
      <div className="no-internet-text">
        <strong>Sem internet</strong>
        <span>Faça o login no portal da rede para liberar a internet. A janela fecha sozinha quando a internet voltar.</span>
      </div>
      {!popupOpen && (
        <button type="button" className="no-internet-button" onClick={openPopup}>
          Abrir portal
        </button>
      )}
    </aside>
  );
}
