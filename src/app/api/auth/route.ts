import { endSession, isLoggedIn, startSession, passwordMatches } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ loggedIn: await isLoggedIn(), passwordSet: Boolean(process.env.ADMIN_PASSWORD) });
}

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!process.env.ADMIN_PASSWORD) {
    return Response.json({ error: "Defina ADMIN_SENHA no arquivo .env.local e reinicie o painel." }, { status: 500 });
  }
  if (!password || !passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 600)); // atrasa tentativas repetidas
    return Response.json({ error: "Senha incorreta." }, { status: 401 });
  }
  await startSession();
  return Response.json({ ok: true });
}

export async function DELETE() {
  await endSession();
  return Response.json({ ok: true });
}
