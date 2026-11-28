import { buildDashboard } from "@/lib/dashboard";
import { syncIfNeeded } from "@/lib/sync-calendar";

export const dynamic = "force-dynamic";

export async function GET() {
  // Não segura a resposta esperando o Google: a sincronização roda em segundo plano
  // e o painel lê sempre a cópia local do SQLite.
  void syncIfNeeded();
  return Response.json(buildDashboard(), { headers: { "Cache-Control": "no-store" } });
}
