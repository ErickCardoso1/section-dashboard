import { hasInternet } from "@/lib/internet";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ online: await hasInternet() }, { headers: { "Cache-Control": "no-store" } });
}
