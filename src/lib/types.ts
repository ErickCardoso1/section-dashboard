// Tipos compartilhados entre servidor e navegador.
export type ChiefStatus = "present" | "meeting" | "absent";
export const STATUS_LABEL: Record<ChiefStatus, string> = {
  present: "Presente",
  meeting: "Em reunião",
  absent: "Ausente",
};
export const NEXT_STATUS: Record<ChiefStatus, ChiefStatus> = {
  present: "meeting",
  meeting: "absent",
  absent: "present",
};

export interface AgendaItem {
  id: string;
  title: string;
  time: string | null;
  end: string | null;
  color: string | null;
  source: "google" | "manual";
  done: boolean;
}

export interface Birthday {
  id: number;
  rank: string;
  name: string;
  nextDate: string; // AAAA-MM-DD
  daysRemaining: number;
  age: number;
}

export interface VacationPeriod {
  id: number;
  rank: string;
  name: string;
  start: string;
  end: string;
  note: string | null;
}

/** Motivos de ausência. Férias vêm do plano de férias; os demais, do cadastro de afastamentos. */
export const ABSENCE_TYPES = [
  { id: "vacations", label: "Férias" },
  { id: "day_off", label: "Dispensa" },
  { id: "medical_leave", label: "Dispensa médica" },
  { id: "mission", label: "Missão" },
  { id: "course", label: "Curso" },
  { id: "leave", label: "Licença" },
  { id: "travel", label: "Deslocamento" },
  { id: "relocation", label: "Instalação" },
] as const;
export type AbsenceType = (typeof ABSENCE_TYPES)[number]["id"];

export interface Absence {
  id: string; // "ferias-12", "afast-3"
  type: AbsenceType;
  rank: string;
  name: string;
  start: string;
  end: string; // último dia fora
  note: string | null;
  referenceYear?: number | null; // só nas férias
}

export interface Notice {
  id: number;
  title: string;
  text: string;
  photo: string | null;
  priority: "normal" | "important";
  start: string | null;
  end: string | null;
}

export interface DashboardData {
  today: string;
  config: {
    secondsPerTab: number;
    secondsPerNotice: number;
    showVacationTab: boolean;
    showNoticeBoard: boolean;
    title: string;
    subtitle: string;
  };
  chief: { name: string; rank: string; photo: string | null; status: ChiefStatus };
  agenda: { items: AgendaItem[]; syncedAt: string | null; error: string | null };
  upcomingBirthdays: Birthday[];
  vacations: {
    windowStart: string;
    windowEnd: string;
    periods: VacationPeriod[];
  };
  /** Situação do efetivo hoje: quem está fora (por qualquer motivo) e as próximas saídas. */
  roster: { total: number; awayInRoster: number; awayToday: Absence[]; upcoming: Absence[] };
  notices: Notice[];
}

/** Prévia (ou resultado) da importação da relação do efetivo. */
export type RosterPlan = {
  rows: number;
  equal: number;
  /** Sem mudança de posto ou nome de guerra, só passam a ter (ou corrigem) o nome completo. */
  completed: { id: number; fullName: string }[];
  add: { rank: string; name: string; fullName: string }[];
  change: { id: number; from: { rank: string; name: string }; to: { rank: string; name: string; fullName: string }; reason: string }[];
  remove: { id: number; rank: string; name: string; records: number }[];
  kept: { id: number; rank: string; name: string }[];
  notices: string[];
};

/** Prévia (ou resultado) da importação do plano de férias. */
export type VacationPlan = {
  year: number;
  people: number;
  equal: number;
  /** Mesmas datas, só passam a ter o ano de referência. */
  yearSet: number;
  include: { member: string; periods: string[] }[];
  update: { member: string; from: string[]; to: string[] }[];
  notFound: string[];
  notices: string[];
};
