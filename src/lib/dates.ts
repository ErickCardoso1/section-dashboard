// Utilitários de data usados tanto no servidor quanto no navegador.
export const TIMEZONE = "America/Sao_Paulo";

/** Data de hoje (ou de `d`) no fuso de Brasília, formato AAAA-MM-DD. */
export function todayISO(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(d);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromISO: string, untilISO: string): number {
  const a = Date.parse(`${fromISO}T12:00:00Z`);
  const b = Date.parse(`${untilISO}T12:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "07 nov" */
export function dayMonth(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d} ${MONTHS[Number(m) - 1]}`;
}
/** "07/11/2026" */
export function formatDateBR(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
export function monthName(month: number, long = false): string {
  return (long ? MONTHS_LONG : MONTHS)[month - 1];
}
