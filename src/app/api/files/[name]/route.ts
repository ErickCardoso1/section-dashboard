import fs from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/db";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

export async function GET(_req: Request, ctx: RouteContext<"/api/files/[name]">) {
  const { name } = await ctx.params;
  const m = /^[\w-]+\.(png|jpe?g|webp|gif)$/i.exec(name);
  if (!m) return new Response("Não encontrado", { status: 404 });
  try {
    const data = await fs.readFile(path.join(UPLOAD_DIR, name));
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": MIME[m[1].toLowerCase()], "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Não encontrado", { status: 404 });
  }
}
