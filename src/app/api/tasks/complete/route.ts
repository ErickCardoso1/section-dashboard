import { db } from "@/db";
import { completedTasks } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const body = z.object({ id: z.string().min(1).max(300), done: z.boolean() });

export async function POST(req: Request) {
  const r = body.safeParse(await req.json().catch(() => null));
  if (!r.success) return Response.json({ error: "Requisição inválida." }, { status: 400 });
  const { id, done } = r.data;
  if (done) {
    db.insert(completedTasks).values({ taskId: id, completedAt: new Date().toISOString() }).onConflictDoNothing().run();
  } else {
    db.delete(completedTasks).where(eq(completedTasks.taskId, id)).run();
  }
  return Response.json({ ok: true });
}
