import { requireAdmin } from "@/lib/auth";
import { isDemo } from "@/lib/config";
import { applyVacation, readVacationPlan, previewVacation } from "@/lib/vacation-import";

const LIMIT = 5 * 1024 * 1024;

/** Sem `apply`, devolve só a prévia. Com `apply=1`, grava as férias do ano de referência informado. */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  if (isDemo()) return Response.json({ error: "Indisponível na demonstração pública." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Escolha a planilha do plano de férias." }, { status: 400 });
  if (file.size > LIMIT) return Response.json({ error: "Arquivo grande demais (máximo 5 MB)." }, { status: 400 });
  const year = Number(form?.get("year"));
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return Response.json({ error: "Informe o ano de referência do plano." }, { status: 400 });
  const read = readVacationPlan(Buffer.from(await file.arrayBuffer()), file.name);
  if ("error" in read) return Response.json(read, { status: 400 });
  const apply = form?.get("apply") === "1";
  const plan = apply ? applyVacation(read.people, year) : previewVacation(read.people, year);
  plan.notices.unshift(...read.notices);
  return Response.json({ applied: apply, plan });
}
