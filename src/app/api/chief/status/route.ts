import { db } from "@/db";
import { chief } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NEXT_STATUS, type ChiefStatus } from "@/lib/types";

/** Avança o status da chefia (Presente → Em Reunião → Ausente). Aberto a todos: o botão fica na própria TV. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { status?: string };
  const current = (db.select().from(chief).where(eq(chief.id, 1)).get()?.status ?? "present") as ChiefStatus;
  const incoming = (body.status && body.status in NEXT_STATUS ? body.status : NEXT_STATUS[current]) as ChiefStatus;
  db.update(chief).set({ status: incoming, updatedAt: new Date().toISOString() }).where(eq(chief.id, 1)).run();
  return Response.json({ status: incoming });
}
