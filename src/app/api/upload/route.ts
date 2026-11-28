import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { isDemo } from "@/lib/config";

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MAX_BYTES = 15 * 1024 * 1024;

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  if (isDemo()) return Response.json({ error: "Indisponível na demonstração pública." }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Nenhuma imagem enviada." }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return Response.json({ error: "Envie uma imagem PNG, JPG, WEBP ou GIF." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "A imagem passa de 15 MB." }, { status: 400 });

  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return Response.json({ name, url: `/api/files/${name}` });
}
