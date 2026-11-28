import { requireAdmin } from "@/lib/auth";
import { isDemo } from "@/lib/config";
import { applyImport, readRosterFile, previewImport } from "@/lib/roster-import";

const LIMIT = 5 * 1024 * 1024;

/** Sem `apply`, devolve só a prévia do que mudaria. Com `apply=1`, substitui o efetivo pela planilha. */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  if (isDemo()) return Response.json({ error: "Indisponível na demonstração pública." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Escolha a planilha do efetivo." }, { status: 400 });
  if (file.size > LIMIT) return Response.json({ error: "Arquivo grande demais (máximo 5 MB)." }, { status: 400 });
  const read = readRosterFile(Buffer.from(await file.arrayBuffer()), file.name);
  if ("error" in read) return Response.json(read, { status: 400 });
  const keepCivilians = form?.get("keepCivilians") === "1";
  const apply = form?.get("apply") === "1";
  const plan = apply ? applyImport(read.rows, keepCivilians) : previewImport(read.rows, keepCivilians);
  plan.notices.unshift(...read.notices);
  return Response.json({ applied: apply, plan });
}
