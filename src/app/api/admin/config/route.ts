import { requireAdmin } from "@/lib/auth";
import { readConfig, saveConfig } from "@/lib/config";
import { z } from "zod";

export const dynamic = "force-dynamic";

const body = z
  .object({
    secondsPerTab: z.number().int().min(10).max(600),
    secondsPerNotice: z.number().int().min(4).max(120),
    showVacationTab: z.boolean(),
    showNoticeBoard: z.boolean(),
    title: z.string().trim().min(1).max(40),
    subtitle: z.string().trim().max(80),
  })
  .partial();

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json(readConfig());
}

export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const v = body.safeParse(await req.json().catch(() => null));
  if (!v.success) return Response.json({ error: "Valores inválidos." }, { status: 400 });
  saveConfig(v.data);
  return Response.json(readConfig());
}
