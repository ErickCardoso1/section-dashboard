import "server-only";
import { db } from "@/db";
import {
  absences, birthdays, chief, completedTasks, config, events, members, notices, tasks, vacations,
} from "@/db/schema";
import { writeInternal } from "./config";
import { addDays, todayISO } from "./dates";

/** De quanto em quanto tempo a demonstração volta ao estado inicial. */
const RESET_EVERY_MS = 6 * 60 * 60 * 1000;

// Pessoas inventadas. Qualquer semelhança com gente real é coincidência.
const PEOPLE = [
  { rank: "Cap", name: "Almeida", fullName: "Renata Almeida Souza" },
  { rank: "1º Ten", name: "Barbosa", fullName: "Lucas Barbosa Neves" },
  { rank: "2º Ten", name: "Carvalho", fullName: "Camila Carvalho Pinto" },
  { rank: "S Ten", name: "Duarte", fullName: "Paulo Duarte Lima" },
  { rank: "1º Sgt", name: "Esteves", fullName: "Marcos Esteves Ribeiro" },
  { rank: "1º Sgt", name: "Ferraz", fullName: "Adriana Ferraz Campos" },
  { rank: "2º Sgt", name: "Gomes", fullName: "Rodrigo Gomes Teixeira" },
  { rank: "2º Sgt", name: "Lima", fullName: "Fernanda Lima Araujo" },
  { rank: "3º Sgt", name: "Moreira", fullName: "Diego Moreira Castro" },
  { rank: "3º Sgt", name: "Nogueira", fullName: "Juliana Nogueira Freitas" },
  { rank: "Cb", name: "Oliveira", fullName: "Thiago Oliveira Mendes" },
  { rank: "Cb", name: "Pires", fullName: "Bruna Pires Martins" },
  { rank: "Sd", name: "Queiroz", fullName: "Gabriel Queiroz Dias" },
  { rank: "SC", name: "Ramos", fullName: "Helena Ramos Barros" },
];

/** [nome, dias até a data, idade que a pessoa faz] */
const BIRTHDAYS: [string, number, number][] = [
  ["Ferraz", 0, 38], ["Lima", 3, 34], ["Gomes", 9, 41], ["Duarte", 16, 47],
  ["Pires", 24, 29], ["Carvalho", 41, 31], ["Nogueira", 50, 36],
];

/** [nome, início (dias a partir de hoje), fim] */
const VACATIONS: [string, number, number][] = [
  ["Esteves", -6, 8], ["Pires", -2, 12], ["Duarte", 5, 24], ["Gomes", 20, 34],
  ["Lima", 35, 49], ["Carvalho", 50, 64], ["Moreira", 65, 79],
];

/** [nome, tipo, início, fim, observação] */
const ABSENCES: [string, string, number, number, string | null][] = [
  ["Barbosa", "course", -3, 4, "Curso de atualização"],
  ["Oliveira", "medical_leave", -1, 2, null],
  ["Queiroz", "mission", 2, 9, "Apoio a outra unidade"],
  ["Ramos", "day_off", 1, 1, null],
  ["Almeida", "travel", 0, 1, null],
];

function findPerson(name: string) {
  const person = PEOPLE.find((p) => p.name === name);
  if (!person) throw new Error(`Pessoa de demonstração desconhecida: ${name}`);
  return person;
}

/** Apaga tudo e recria os dados fictícios, com datas relativas a hoje para o painel nunca parecer velho. */
export function seedDemo(): void {
  const today = todayISO();
  const now = new Date().toISOString();
  const year = Number(today.slice(0, 4));

  db.transaction((tx) => {
    for (const table of [absences, vacations, members, birthdays, tasks, completedTasks, events, notices, config]) {
      tx.delete(table).run();
    }

    const inserted = tx.insert(members).values(PEOPLE).returning().all();
    const idOf = (name: string) => inserted.find((m) => m.name === name)!.id;

    tx.insert(chief)
      .values({ id: 1, name: "Rocha", rank: "Maj", photo: null, status: "present", updatedAt: now })
      .onConflictDoUpdate({
        target: chief.id,
        set: { name: "Rocha", rank: "Maj", photo: null, status: "present", updatedAt: now },
      })
      .run();

    for (const [name, daysAhead, age] of BIRTHDAYS) {
      const person = findPerson(name);
      let date = addDays(today, daysAhead);
      if (date.endsWith("-02-29")) date = addDays(date, 1); // evita o 29/02 nos anos bissextos
      const birthDate = `${Number(date.slice(0, 4)) - age}${date.slice(4)}`;
      tx.insert(birthdays).values({ rank: person.rank, name, birthDate }).run();
    }

    for (const [name, from, to] of VACATIONS) {
      const person = findPerson(name);
      tx.insert(vacations)
        .values({
          memberId: idOf(name), referenceYear: year, rank: person.rank, name,
          start: addDays(today, from), end: addDays(today, to),
        })
        .run();
    }

    for (const [name, type, from, to, note] of ABSENCES) {
      const person = findPerson(name);
      tx.insert(absences)
        .values({
          memberId: idOf(name), rank: person.rank, name, type, note,
          start: addDays(today, from), end: addDays(today, to),
        })
        .run();
    }

    tx.insert(tasks)
      .values([
        { title: "Conferir a escala de serviço", time: "09:00", date: null, createdAt: now },
        { title: "Alinhamento com o RH", time: "14:30", date: today, createdAt: now },
        { title: "Atualizar o quadro de avisos", time: null, date: null, createdAt: now },
      ])
      .run();

    tx.insert(events)
      .values([
        { id: "demo-1", date: today, title: "Reunião semanal da seção", time: "08:30", end: "09:30", color: "#a4bdfc", syncedAt: now },
        { id: "demo-2", date: today, title: "Almoço com a equipe", time: "12:00", end: "13:00", color: "#ffb878", syncedAt: now },
        { id: "demo-3", date: today, title: "Fechamento da folha", time: "15:00", end: "16:00", color: "#dbadff", syncedAt: now },
        { id: "demo-4", date: today, title: "Entrega dos relatórios mensais", time: null, end: null, color: "#51b749", syncedAt: now },
      ])
      .run();

    tx.insert(notices)
      .values([
        {
          title: "Atualização de cadastro",
          text: "Confira seus dados no cadastro da seção até o fim do mês.",
          priority: "important", start: null, end: addDays(today, 10), active: true, createdAt: now,
        },
        {
          title: "Bem-vindo à demonstração",
          text: "Os dados deste painel são inventados e voltam ao início a cada poucas horas. Entre em /admin (senha: demo) e mexa à vontade.",
          priority: "normal", start: null, end: null, active: true, createdAt: now,
        },
        {
          title: "Treinamento de segurança da informação",
          text: "Quinta-feira, às 14h, no auditório. Presença de toda a seção.",
          priority: "normal", start: null, end: addDays(today, 7), active: true, createdAt: now,
        },
      ])
      .run();
  });

  writeInternal("sync_ok", now);
  writeInternal("sync_error", "");
}

export function startDemo(): void {
  seedDemo();
  setInterval(seedDemo, RESET_EVERY_MS).unref();
}
