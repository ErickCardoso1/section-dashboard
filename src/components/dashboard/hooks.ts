"use client";
import { useEffect, useState } from "react";
import { TIMEZONE } from "@/lib/dates";

/** Data/hora atual, atualizada a cada `intervaloMs`. Começa nula para não divergir da renderização do servidor. */
export function useNow(intervalMs = 1000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const id = setInterval(update, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** "13:05" no horário de Brasília. */
export function hourMinute(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(d);
}

export function hourOf(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : hourMinute(d);
}
