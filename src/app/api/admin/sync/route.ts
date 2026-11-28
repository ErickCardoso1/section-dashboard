import { requireAdmin } from "@/lib/auth";
import { readInternal } from "@/lib/config";
import { syncIfNeeded } from "@/lib/sync-calendar";

export async function POST() {
  const denied = await requireAdmin();
  if (denied) return denied;
  await syncIfNeeded(true);
  const error = readInternal("sync_error");
  return Response.json({ ok: !error, error: error || null, syncedAt: readInternal("sync_ok") });
}
