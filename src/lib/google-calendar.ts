import "server-only";
import { google, type calendar_v3 } from "googleapis";

/** Cores do Google Calendar (colorId → hex). */
export const GOOGLE_COLORS: Record<string, string> = {
  "1": "#a4bdfc",
  "2": "#7ae7bf",
  "3": "#dbadff",
  "4": "#ff887c",
  "5": "#fbd75b",
  "6": "#ffb878",
  "7": "#46d6db",
  "8": "#e1e1e1",
  "9": "#5484ed",
  "10": "#51b749",
  "11": "#dc2127",
};

export function googleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN,
  );
}

function client(): calendar_v3.Calendar {
  const auth = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  return google.calendar({ version: "v3", auth });
}

/** Eventos de um dia (AAAA-MM-DD) no fuso de Brasília. Somente leitura. */
export async function fetchDayEvents(day: string): Promise<calendar_v3.Schema$Event[]> {
  const res = await client().events.list({
    calendarId: process.env.GOOGLE_CALENDAR_ID || "primary",
    timeMin: `${day}T00:00:00-03:00`,
    timeMax: `${day}T23:59:59-03:00`,
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 100,
  });
  return res.data.items ?? [];
}
