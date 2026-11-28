import { db } from "@/db";
import { chief } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { z } from "zod";

const body = z.object({
  rank: z.string().trim().min(1, "Informe o posto/graduação.").max(60),
  name: z.string().trim().min(1, "Informe o nome.").max(200),
  photo: z.string().regex(/^[\w-]+\.(png|jpe?g|webp|gif)$/i).nullish(),
});

/** Troca quem é o chefe. O status volta para "Presente" a cada troca. */
export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const v = body.safeParse(await req.json().catch(() => null));
  if (!v.success) return Response.json({ error: v.error.issues.map((i) => i.message).join(" ") }, { status: 400 });
  const { rank, name, photo } = v.data;
  db.update(chief)
    .set({ rank, name, status: "present", updatedAt: new Date().toISOString(), ...(photo ? { photo } : {}) })
    .where(eq(chief.id, 1))
    .run();
  return Response.json({ ok: true });
}
