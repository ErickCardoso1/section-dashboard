import "server-only";
import { z } from "zod";
import { db } from "@/db";
import { absences, birthdays, notices, vacations, members, tasks } from "@/db/schema";
import { eq } from "drizzle-orm";
import { stripAccents } from "@/lib/ranks";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
const optionalDate = z
  .union([date, z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));
const hour = z
  .union([z.string().regex(/^\d{2}:\d{2}$/, "Horário inválido"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));
const optionalText = z
  .string()
  .trim()
  .max(2000)
  .nullish()
  .transform((v) => (v ? v : null));
const file = z
  .string()
  .regex(/^[\w-]+\.(png|jpe?g|webp|gif)$/i)
  .nullish()
  .transform((v) => v ?? null);

const required = (label: string, max = 200) => z.string().trim().min(1, `Informe ${label}.`).max(max);
const member = z.number({ message: "Selecione o militar." }).int().positive("Selecione o militar.");
const year = z
  .union([z.number().int().min(2000, "Ano de referência inválido.").max(2100, "Ano de referência inválido."), z.literal(""), z.null()])
  .optional()
  .transform((v) => (typeof v === "number" ? v : null));

/** Recursos editáveis na administração: tabela + validação. */
export const RESOURCES = {
  birthdays: {
    table: birthdays,
    order: birthdays.name,
    schema: z.object({
      cpf: optionalText,
      rank: required("o posto/graduação", 60),
      name: required("o nome"),
      birthDate: date,
    }),
  },
  tasks: {
    table: tasks,
    order: tasks.time,
    schema: z.object({
      title: required("a descrição"),
      time: hour,
      date: optionalDate,
    }),
  },
  members: {
    table: members,
    order: members.name,
    schema: z.object({
      rank: required("o posto/graduação", 60),
      name: required("o nome").transform(stripAccents),
      fullName: z
        .string()
        .trim()
        .max(200)
        .nullish()
        .transform((v) => stripAccents(v ?? "")),
    }),
  },
  vacations: {
    table: vacations,
    order: vacations.start,
    schema: z
      .object({
        memberId: member,
        referenceYear: year,
        start: date,
        end: date,
        note: optionalText,
      })
      .refine((v) => v.end >= v.start, { message: "O fim das férias precisa ser depois do início.", path: ["end"] }),
  },
  absences: {
    table: absences,
    order: absences.start,
    schema: z
      .object({
        memberId: member,
        type: z.enum(["day_off", "medical_leave", "mission", "course", "leave", "travel", "relocation"], { message: "Escolha o motivo do afastamento." }),
        start: date,
        end: date,
        note: optionalText,
      })
      .refine((v) => v.end >= v.start, { message: "O último dia precisa ser depois do início.", path: ["end"] }),
  },
  notices: {
    table: notices,
    order: notices.id,
    schema: z
      .object({
        title: required("o título", 140),
        text: z.string().trim().max(1200).default(""),
        photo: file,
        priority: z.enum(["normal", "important"]).default("normal"),
        start: optionalDate,
        end: optionalDate,
        active: z.boolean().default(true),
      })
      .refine((v) => !v.start || !v.end || v.end >= v.start, {
        message: "A data final precisa ser depois da inicial.",
        path: ["end"],
      }),
  },
} as const;

export type ResourceName = keyof typeof RESOURCES;
export function resource(name: string) {
  return (RESOURCES as Record<string, (typeof RESOURCES)[ResourceName]>)[name] ?? null;
}

/** Férias e afastamentos guardam uma cópia do posto e do nome do militar escolhido. */
export function withMember(data: Record<string, unknown>): Record<string, unknown> | { error: string } {
  if (!("memberId" in data)) return data;
  const m = db.select().from(members).where(eq(members.id, data.memberId as number)).get();
  if (!m) return { error: "Militar não encontrado no efetivo." };
  return { ...data, rank: m.rank, name: m.name };
}

export function errorMessage(e: z.ZodError): string {
  return e.issues.map((i) => i.message).join(" ");
}
