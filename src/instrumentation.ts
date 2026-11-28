// Roda uma vez quando o servidor sobe (o Next.js chama `register`).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { isDemo } = await import("@/lib/config");
  if (!isDemo()) return;
  const { startDemo } = await import("@/lib/demo");
  startDemo();
}
