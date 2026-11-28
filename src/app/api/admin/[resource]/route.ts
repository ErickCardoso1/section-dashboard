import { db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { withMember, errorMessage, resource } from "@/lib/resources";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/admin/[resource]">) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const r = resource((await ctx.params).resource);
  if (!r) return Response.json({ error: "Recurso desconhecido." }, { status: 404 });
  return Response.json(db.select().from(r.table).orderBy(r.order).all());
}

export async function POST(req: Request, ctx: RouteContext<"/api/admin/[resource]">) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const name = (await ctx.params).resource;
  const r = resource(name);
  if (!r) return Response.json({ error: "Recurso desconhecido." }, { status: 404 });
  const v = r.schema.safeParse(await req.json().catch(() => null));
  if (!v.success) return Response.json({ error: errorMessage(v.error) }, { status: 400 });
  const data = withMember(v.data);
  if ("error" in data) return Response.json(data, { status: 400 });
  const extra = name === "tasks" || name === "notices" ? { createdAt: new Date().toISOString() } : {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const created = db.insert(r.table as any).values({ ...data, ...extra }).returning().get();
  return Response.json(created, { status: 201 });
}
