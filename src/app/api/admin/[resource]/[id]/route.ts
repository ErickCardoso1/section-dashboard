import { db } from "@/db";
import { absences, vacations, completedTasks } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { withMember, errorMessage, resource } from "@/lib/resources";
import { eq } from "drizzle-orm";

async function target(ctx: RouteContext<"/api/admin/[resource]/[id]">) {
  const { resource: name, id } = await ctx.params;
  return { name, r: resource(name), id: Number(id) };
}

export async function PUT(req: Request, ctx: RouteContext<"/api/admin/[resource]/[id]">) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { name, r, id } = await target(ctx);
  if (!r || !Number.isInteger(id)) return Response.json({ error: "Registro não encontrado." }, { status: 404 });
  const v = r.schema.safeParse(await req.json().catch(() => null));
  if (!v.success) return Response.json({ error: errorMessage(v.error) }, { status: 400 });
  const data = withMember(v.data);
  if ("error" in data) return Response.json(data, { status: 400 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = r.table as any;
  const updated = db.update(t).set(data).where(eq(t.id, id)).returning().get();
  if (!updated) return Response.json({ error: "Registro não encontrado." }, { status: 404 });
  // Promoção ou correção de nome vale também para as férias e afastamentos do militar
  if (name === "members") {
    const copy = { rank: updated.rank, name: updated.name };
    db.update(vacations).set(copy).where(eq(vacations.memberId, id)).run();
    db.update(absences).set(copy).where(eq(absences.memberId, id)).run();
  }
  return Response.json(updated);
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/admin/[resource]/[id]">) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { name, r, id } = await target(ctx);
  if (!r || !Number.isInteger(id)) return Response.json({ error: "Registro não encontrado." }, { status: 404 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = r.table as any;
  db.delete(t).where(eq(t.id, id)).run();
  if (name === "tasks") db.delete(completedTasks).where(eq(completedTasks.taskId, `local-${id}`)).run();
  // Quem sai do efetivo continua no histórico de férias e afastamentos, só sem o vínculo
  if (name === "members") {
    db.update(vacations).set({ memberId: null }).where(eq(vacations.memberId, id)).run();
    db.update(absences).set({ memberId: null }).where(eq(absences.memberId, id)).run();
  }
  return Response.json({ ok: true });
}
