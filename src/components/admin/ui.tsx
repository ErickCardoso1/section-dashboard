"use client";
import { useRef, useState } from "react";

export const styleField =
  "w-full min-w-0 rounded-lg bg-canvas border border-line-2 px-3 py-2.5 text-[15px] text-paper placeholder:text-mist transition-colors hover:border-smoke focus:border-indigo focus:outline-none focus:ring-3 focus:ring-indigo/20 disabled:opacity-50 [color-scheme:dark]";

/** Bloco de conteúdo da administração. */
export const styleCard = "relative rounded-lg border border-line bg-surface/90 p-5 sm:p-6";

/** Título de seção: rótulo técnico, título e descrição. */
export function Header({ label, title, description }: { label: string; title: string; description: string }) {
  return (
    <header className="border-b border-line pb-6">
      <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-fog">
        <span className="text-indigo">Administração</span> / {label}
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-snow sm:text-[2.5rem] sm:leading-[1.15]">{title}</h1>
      <p className="mt-3 max-w-[65ch] leading-relaxed text-fog">{description}</p>
    </header>
  );
}

/** Título de um cartão. */
export function CardTitle({ children, extra }: { children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold tracking-[-0.02em] text-snow">{children}</h2>
      {extra}
    </div>
  );
}

export function Label({ text, children, hint }: { text: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-sm">
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-fog">{text}</span>
      {children}
      {hint && <span className="text-xs text-mist">{hint}</span>}
    </label>
  );
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "text" }) {
  const styles = {
    primary: "bg-snow text-canvas font-medium hover:bg-paper/85",
    secondary: "border border-smoke text-paper hover:border-fog hover:bg-white/5",
    danger: "bg-danger text-canvas font-medium hover:brightness-110",
    text: "text-fog hover:bg-white/5 hover:text-paper",
  }[variant];
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm tracking-[-0.01em] transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Notice({ type, children }: { type: "error" | "ok"; children: React.ReactNode }) {
  return (
    <p
      role={type === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${type === "error" ? "border-danger/40 bg-danger/10 text-[#ff9a9e]" : "border-success/40 bg-success/10 text-[#8fe0b0]"}`}
    >
      <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${type === "error" ? "bg-danger" : "bg-success"}`} aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Envia uma imagem para o servidor e devolve o nome do arquivo salvo. */
export function PhotoUpload({
  value,
  onChange,
  round = false,
}: {
  value: string | null;
  onChange: (name: string | null) => void;
  round?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (file: File) => {
    setSending(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const r = await fetch("/api/upload", { method: "POST", body: form });
    const j = await r.json().catch(() => ({}));
    setSending(false);
    if (!r.ok) return setError(j.error ?? "Não foi possível enviar a imagem.");
    onChange(j.name);
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        className={`grid h-20 w-20 shrink-0 place-items-center overflow-hidden border border-dashed border-line-2 bg-canvas ${round ? "rounded-full" : "rounded-lg"}`}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/files/${value}`} alt="Prévia" className="h-full w-full object-cover" />
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-mist">Sem foto</span>
        )}
      </div>
      <div className="flex flex-col items-start gap-1">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => input.current?.click()} disabled={sending}>
            {sending ? "Enviando…" : value ? "Trocar foto" : "Escolher foto"}
          </Button>
          {value && (
            <Button variant="text" onClick={() => onChange(null)}>
              Remover
            </Button>
          )}
        </div>
        <span className="text-xs text-mist">PNG, JPG ou WEBP, até 15 MB</span>
        {error && <span className="text-xs text-[#ff9a9e]">{error}</span>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void send(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `Erro ${r.status}`);
  return j as T;
}
