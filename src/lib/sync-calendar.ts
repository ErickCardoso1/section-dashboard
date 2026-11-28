import "server-only";
import { db } from "@/db";
import { events } from "@/db/schema";
import { eq } from "drizzle-orm";
import { todayISO, TIMEZONE } from "./dates";
import { fetchDayEvents, GOOGLE_COLORS, googleConfigured } from "./google-calendar";
import { isDemo, readInternal, writeInternal } from "./config";

const INTERVAL_MS = 60_000; // consulta o Google no máximo 1x por minuto
let inFlight: Promise<void> | null = null;

function hour(iso?: string | null): string | null {
  if (!iso || !iso.includes("T")) return null;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

export async function syncAgenda(): Promise<void> {
  // Na demonstração a agenda vem do seed, não do Google
  if (isDemo()) return;
  if (!googleConfigured()) {
    writeInternal("sync_error", "Google Calendar não configurado (veja o README).");
    return;
  }
  const day = todayISO();
  try {
    const items = await fetchDayEvents(day);
    const now = new Date().toISOString();
    db.transaction((tx) => {
      tx.delete(events).where(eq(events.date, day)).run();
      for (const ev of items) {
        if (!ev.id || ev.status === "cancelled") continue;
        tx.insert(events)
          .values({
            id: ev.id,
            date: day,
            title: ev.summary || "Sem título",
            time: hour(ev.start?.dateTime),
            end: hour(ev.end?.dateTime),
            color: GOOGLE_COLORS[ev.colorId ?? ""] ?? null,
            syncedAt: now,
          })
          .onConflictDoNothing()
          .run();
      }
    });
    writeInternal("sync_ok", now);
    writeInternal("sync_error", "");
  } catch (e) {
    writeInternal("sync_error", e instanceof Error ? e.message : String(e));
  } finally {
    writeInternal("sync_tentativa", new Date().toISOString());
  }
}

/** Sincroniza se a última tentativa passou do intervalo. Nunca dispara duas ao mesmo tempo. */
export async function syncIfNeeded(force = false): Promise<void> {
  const last = Date.parse(readInternal("sync_tentativa") ?? "") || 0;
  if (!force && Date.now() - last < INTERVAL_MS) return;
  if (!inFlight) {
    inFlight = syncAgenda().finally(() => {
      inFlight = null;
    });
  }
  await inFlight;
}
