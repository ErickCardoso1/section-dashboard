import "server-only";
import { db } from "@/db";
import { config } from "@/db/schema";
import { eq } from "drizzle-orm";

export const DEFAULT_CONFIG = {
  secondsPerTab: 40,
  secondsPerNotice: 12,
  showVacationTab: true,
  showNoticeBoard: true,
  title: "Painel",
  subtitle: "Seção de Pessoal",
};
export type DashboardConfig = typeof DEFAULT_CONFIG;

export function readConfig(): DashboardConfig {
  const rows = db.select().from(config).all();
  const saved: Record<string, unknown> = {};
  for (const l of rows) {
    try {
      saved[l.key] = JSON.parse(l.value);
    } catch {
      /* ignora valor inválido */
    }
  }
  return { ...DEFAULT_CONFIG, ...(saved as Partial<DashboardConfig>) };
}

export function saveConfig(partial: Partial<DashboardConfig>): void {
  for (const [key, value] of Object.entries(partial)) {
    if (!(key in DEFAULT_CONFIG)) continue;
    db.insert(config)
      .values({ key, value: JSON.stringify(value) })
      .onConflictDoUpdate({ target: config.key, set: { value: JSON.stringify(value) } })
      .run();
  }
}

/** Valores internos (não editáveis na tela), ex.: estado da sincronização. */
export function readInternal(key: string): string | null {
  return db.select().from(config).where(eq(config.key, `_${key}`)).get()?.value ?? null;
}
export function writeInternal(key: string, value: string): void {
  db.insert(config)
    .values({ key: `_${key}`, value })
    .onConflictDoUpdate({ target: config.key, set: { value } })
    .run();
}

/** Modo de demonstração pública: dados fictícios, que se refazem sozinhos, e sem integrações externas. */
export const isDemo = () => process.env.DEMO_MODE === "1";
