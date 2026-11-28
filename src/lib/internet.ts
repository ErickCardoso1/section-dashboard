import "server-only";

/**
 * Endereços que respondem "204 No Content" quando há internet de verdade.
 * Numa rede que pede login (portal cativo), a resposta vem diferente (página ou redirecionamento),
 * então o painel sabe que precisa entrar no portal mesmo com o cabo conectado.
 */
const CONNECTIVITY_URLS = ["http://connectivitycheck.gstatic.com/generate_204", "http://www.gstatic.com/generate_204"];
const CACHE_MS = 10_000;

let last: { online: boolean; at: number } | null = null;
let inFlight: Promise<boolean> | null = null;

async function test(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(4000) });
    return r.status === 204;
  } catch {
    return false;
  }
}

/** Há acesso à internet? Consulta no máximo a cada 10 segundos e nunca dispara dois testes ao mesmo tempo. */
export async function hasInternet(): Promise<boolean> {
  if (last && Date.now() - last.at < CACHE_MS) return last.online;
  inFlight ??= (async () => {
    for (const url of CONNECTIVITY_URLS) if (await test(url)) return true;
    return false;
  })().finally(() => {
    inFlight = null;
  });
  const online = await inFlight;
  last = { online, at: Date.now() };
  return online;
}
