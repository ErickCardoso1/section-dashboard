import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/** Quem é o chefe da seção exibido no painel (linha única, id = 1). */
export const chief = sqliteTable("chief", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().default(""),
  rank: text("rank").notNull().default(""),
  photo: text("photo"),
  status: text("status").notNull().default("present"),
  updatedAt: text("updated_at"),
});

export const birthdays = sqliteTable("birthdays", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cpf: text("cpf"),
  rank: text("rank").notNull().default(""),
  name: text("name").notNull(),
  birthDate: text("birth_date").notNull(), // AAAA-MM-DD
});

/** Tarefas lançadas à mão. date = null → aparece todos os dias. */
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  time: text("time"), // HH:MM ou null (dia todo)
  date: text("date"), // AAAA-MM-DD ou null
  createdAt: text("created_at"),
});

/** Conclusão unificada: id do evento do Google ou "local-<id>". */
export const completedTasks = sqliteTable("completed_tasks", {
  taskId: text("task_id").primaryKey(),
  completedAt: text("completed_at"),
});

/** Cópia local dos eventos do Google Calendar (o painel funciona mesmo sem internet). */
export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  date: text("date").notNull(), // AAAA-MM-DD
  title: text("title").notNull(),
  time: text("time"),
  end: text("end"),
  color: text("color"),
  syncedAt: text("synced_at").notNull(),
});

/** Efetivo da seção: cada militar (ou servidor civil) cadastrado uma vez. */
export const members = sqliteTable("members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  rank: text("rank").notNull().default(""),
  name: text("name").notNull(),
  /** Nome completo, como vem do sistema de pessoal; é por ele que a planilha do plano de férias encontra o militar. */
  fullName: text("full_name").notNull().default(""),
});

/** rank e name são cópias do membro (memberId), mantidas para o histórico se ele sair do efetivo. */
export const vacations = sqliteTable("vacations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  memberId: integer("member_id"),
  referenceYear: integer("reference_year"),
  rank: text("rank").notNull().default(""),
  name: text("name").notNull(),
  start: text("start").notNull(), // AAAA-MM-DD
  end: text("end").notNull(), // AAAA-MM-DD (último dia de férias)
  note: text("note"),
});

/** Afastamentos que não são férias: dispensa, atestado, missão, curso, licença etc. */
export const absences = sqliteTable("absences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  memberId: integer("member_id"),
  rank: text("rank").notNull().default(""),
  name: text("name").notNull(),
  type: text("type").notNull(), // day_off | medical_leave | mission | course | leave | travel | relocation
  start: text("start").notNull(), // AAAA-MM-DD
  end: text("end").notNull(), // AAAA-MM-DD (último dia fora)
  note: text("note"),
});

export const notices = sqliteTable("notices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  text: text("text").notNull().default(""),
  photo: text("photo"),
  priority: text("priority").notNull().default("normal"), // normal | important
  start: text("start"), // exibir a partir de (AAAA-MM-DD)
  end: text("end"), // exibir até (AAAA-MM-DD)
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at"),
});

export const config = sqliteTable("config", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
