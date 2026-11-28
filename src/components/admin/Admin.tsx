"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatDateBR } from "@/lib/dates";
import { compareMembers } from "@/lib/ranks";
import { ABSENCE_TYPES, STATUS_LABEL, type DashboardData, type ChiefStatus } from "@/lib/types";
import { COLOR_STATUS } from "@/components/dashboard/DayTab";
import { Crud } from "./Crud";
import { RosterImport } from "./RosterImport";
import { VacationImport } from "./VacationImport";
import { Notice, Button, Header, PhotoUpload, Label, CardTitle, api, styleField, styleCard } from "./ui";

const SECTIONS = [
  { id: "chief", name: "Chefia" },
  { id: "roster", name: "Efetivo" },
  { id: "agenda", name: "Tarefas da agenda" },
  { id: "birthdays", name: "Aniversariantes" },
  { id: "vacations", name: "Plano de férias" },
  { id: "absences", name: "Afastamentos" },
  { id: "mural", name: "Mural de avisos" },
  { id: "config", name: "Configurações" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

function Login({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      await api("/api/auth", "POST", { password });
      onLogin();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <main className="blueprint grid min-h-dvh place-items-center p-4 sm:p-6">
      <form onSubmit={login} className="w-full max-w-sm space-y-6 rounded-xl border border-line bg-surface/95 p-6 sm:p-8">
        <div className="flex items-center gap-4 border-b border-line pb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-14 w-auto" />
          <div className="min-w-0 border-l border-line-2 pl-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-fog">Seção de Pessoal</div>
            <h1 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-snow">Administração do painel</h1>
          </div>
        </div>
        <Label text="Senha">
          <input type="password" autoFocus className={styleField} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Label>
        {process.env.NEXT_PUBLIC_DEMO === "1" && (
          <p className="text-sm text-fog">Demonstração pública: a senha é <code className="font-mono text-paper">demo</code>.</p>
        )}
        {error && <Notice type="error">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={sending || !password}>
          {sending ? "Entrando…" : "Entrar"}
        </Button>
        <Link href="/" className="block text-center font-mono text-[11px] uppercase tracking-[0.08em] text-fog transition-colors hover:text-paper">
          ← Voltar ao painel
        </Link>
      </form>
    </main>
  );
}

function ChiefSection() {
  const [chief, setChief] = useState<DashboardData["chief"] | null>(null);
  const [rank, setRank] = useState("");
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const load = useCallback(async () => {
    const d = await api<DashboardData>("/api/dashboard");
    setChief(d.chief);
    setRank(d.chief.rank);
    setName(d.chief.name);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api("/api/admin/chief", "PUT", { rank, name, photo });
      setMsg({ type: "ok", text: "Chefia atualizada. O status voltou para Presente." });
      setPhoto(null);
      await load();
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    }
  };

  const status = async (s: ChiefStatus) => {
    await api("/api/chief/status", "POST", { status: s });
    await load();
  };

  return (
    <div className="space-y-8">
      <Header
        label="Chefia"
        title="Chefia"
        description="Quem aparece no painel como chefe da seção. O status também pode ser trocado direto na TV, pelo botão abaixo da foto."
      />

      {chief && (
        <section className={`${styleCard} flex flex-wrap items-center gap-5`}>
          {chief.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={chief.photo}
              alt=""
              className="h-16 w-16 rounded-full object-cover ring-2 ring-offset-4 ring-offset-surface"
              style={{ ["--tw-ring-color" as string]: COLOR_STATUS[chief.status] }}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-fog">
              <span className="dot live" style={{ ["--c" as string]: COLOR_STATUS[chief.status] }} aria-hidden />
              No painel agora
            </div>
            <div className="mt-1.5 truncate text-2xl font-semibold tracking-[-0.025em] text-snow">
              {chief.rank} {chief.name}
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-1 rounded-lg border border-line bg-canvas p-1 sm:w-auto" role="group" aria-label="Status da chefia">
            {(["present", "meeting", "absent"] as ChiefStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={chief.status === s}
                onClick={() => status(s)}
                className={`inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm transition ${chief.status === s ? "bg-surface-3 font-medium text-snow shadow-[inset_0_0_0_1px_var(--color-line-2)]" : "text-fog hover:text-paper"}`}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: COLOR_STATUS[s] }} aria-hidden />
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </section>
      )}

      <form onSubmit={save} className={`${styleCard} space-y-5`}>
        <CardTitle>Trocar chefe</CardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Label text="Posto/graduação">
            <input className={styleField} value={rank} onChange={(e) => setRank(e.target.value)} required />
          </Label>
          <Label text="Nome de guerra">
            <input className={styleField} value={name} onChange={(e) => setName(e.target.value)} required />
          </Label>
        </div>
        <div className="space-y-2 text-sm">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-fog">Nova foto (opcional)</span>
          <PhotoUpload value={photo} onChange={setPhoto} round />
        </div>
        {msg && <Notice type={msg.type}>{msg.text}</Notice>}
        <Button type="submit">Atualizar chefia</Button>
      </form>
    </div>
  );
}

type Config = DashboardData["config"];
function ConfigSection() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    api<Config>("/api/admin/config").then(setCfg).catch((e) => setMsg({ type: "error", text: e.message }));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCfg(await api<Config>("/api/admin/config", "PUT", cfg));
      setMsg({ type: "ok", text: "Configurações salvas. A TV aplica em até 5 segundos." });
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    }
  };

  const runSync = async () => {
    setSyncing(true);
    try {
      const r = await api<{ ok: boolean; error: string | null; syncedAt: string | null }>("/api/admin/sync", "POST");
      setSyncMessage(r.ok ? "Agenda sincronizada com o Google agora." : `Falhou: ${r.error}`);
    } catch (e) {
      setSyncMessage(`Falhou: ${(e as Error).message}`);
    } finally {
      setSyncing(false);
    }
  };

  if (!cfg) return msg ? <Notice type="error">{msg.text}</Notice> : <p className="font-mono text-xs uppercase tracking-[0.08em] text-fog">Carregando…</p>;
  const num = (k: keyof Config) => (e: React.ChangeEvent<HTMLInputElement>) => setCfg({ ...cfg, [k]: Number(e.target.value) });

  return (
    <div className="space-y-8">
      <Header label="Configurações" title="Configurações" description="Como a TV alterna entre as telas e o que aparece no cabeçalho." />
      <form onSubmit={save} className={`${styleCard} space-y-5`}>
        <CardTitle>Tela da TV</CardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Label text="Título" hint="Texto grande ao lado do logotipo">
            <input className={styleField} value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} />
          </Label>
          <Label text="Subtítulo">
            <input className={styleField} value={cfg.subtitle} onChange={(e) => setCfg({ ...cfg, subtitle: e.target.value })} />
          </Label>
          <Label text="Segundos em cada tela" hint="Entre 10 e 600">
            <input type="number" min={10} max={600} className={styleField} value={cfg.secondsPerTab} onChange={num("secondsPerTab")} />
          </Label>
          <Label text="Segundos em cada aviso do mural" hint="Entre 4 e 120">
            <input type="number" min={4} max={120} className={styleField} value={cfg.secondsPerNotice} onChange={num("secondsPerNotice")} />
          </Label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-canvas px-3 text-sm transition-colors hover:border-smoke">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-indigo)]" checked={cfg.showVacationTab} onChange={(e) => setCfg({ ...cfg, showVacationTab: e.target.checked })} />
            Mostrar a tela de efetivo e férias
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-canvas px-3 text-sm transition-colors hover:border-smoke">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-indigo)]" checked={cfg.showNoticeBoard} onChange={(e) => setCfg({ ...cfg, showNoticeBoard: e.target.checked })} />
            Mostrar o mural de avisos
          </label>
        </div>
        {msg && <Notice type={msg.type}>{msg.text}</Notice>}
        <Button type="submit">Salvar configurações</Button>
      </form>

      <section className={`${styleCard} space-y-4`}>
        <CardTitle>Google Agenda</CardTitle>
        <p className="-mt-2 max-w-[65ch] text-sm leading-relaxed text-fog">
          O painel consulta a agenda a cada minuto e guarda uma cópia local. Se a internet cair, a TV continua mostrando a última cópia.
        </p>
        <Button variant="secondary" onClick={runSync} disabled={syncing}>
          {syncing ? "Sincronizando…" : "Sincronizar agora"}
        </Button>
        {syncMessage && <Notice type={syncMessage.startsWith("Falhou") ? "error" : "ok"}>{syncMessage}</Notice>}
      </section>
    </div>
  );
}

const todayLocal = () => new Date().toLocaleDateString("en-CA");
const currentYear = () => Number(todayLocal().slice(0, 4));
const byMember = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  compareMembers({ rank: String(a.rank), name: String(a.name) }, { rank: String(b.rank), name: String(b.name) });

function Content({ section }: { section: SectionId }) {
  switch (section) {
    case "chief":
      return <ChiefSection />;
    case "roster":
      return (
        <Crud
          resource="members"
          title="Efetivo"
          description="Todos os militares e servidores da seção. O total daqui é a base do efetivo pronto na TV, e as férias e os afastamentos são lançados escolhendo um nome desta lista. Ao promover ou corrigir um nome aqui, as férias e os afastamentos dele são atualizados juntos."
          newLabel="Adicionar ao efetivo"
          top={(reload) => <RosterImport onApply={reload} />}
          initial={{ rank: "", name: "", fullName: "" }}
          fields={[
            { name: "rank", label: "Posto/graduação", type: "text", required: true, width: "meia", hint: "Ex.: 3º Sgt, Cb, S Ten, SC" },
            { name: "name", label: "Nome de guerra", type: "text", required: true, width: "meia" },
            {
              name: "fullName",
              label: "Nome completo",
              type: "text",
              hint: "Como está no sistema de pessoal. É por ele que a planilha do plano de férias encontra o militar.",
            },
          ]}
          sort={byMember}
          row={(r) => (
            <div className="font-medium">
              <span className="mr-2 inline-block min-w-14 font-mono text-[11px] uppercase tracking-[0.06em] text-fog">{String(r.rank)}</span>
              {String(r.name)}
              {r.fullName ? (
                <span className="mt-0.5 block text-xs font-normal text-mist">{String(r.fullName)}</span>
              ) : (
                <span className="mt-0.5 block text-xs font-normal text-warning/80">Sem nome completo</span>
              )}
            </div>
          )}
        />
      );
    case "agenda":
      return (
        <Crud
          resource="tasks"
          title="Tarefas da agenda"
          description="Compromissos lançados à mão, que aparecem junto com os eventos do Google Agenda. Sem data, a tarefa aparece todos os dias até ser excluída."
          newLabel="Adicionar tarefa"
          initial={{ title: "", time: "", date: "" }}
          fields={[
            { name: "title", label: "Descrição", type: "text", required: true },
            { name: "time", label: "Horário", type: "hour", width: "meia", hint: "Deixe vazio para o dia todo" },
            { name: "date", label: "Data", type: "date", width: "meia", hint: "Deixe vazio para aparecer todos os dias" },
          ]}
          row={(r) => (
            <>
              <div className="font-medium">{String(r.title)}</div>
              <div className="text-sm text-fog">
                {(r.time as string) || "Dia todo"}, {r.date ? formatDateBR(r.date as string) : "todos os dias"}
              </div>
            </>
          )}
        />
      );
    case "birthdays":
      return (
        <Crud
          resource="birthdays"
          title="Aniversariantes"
          description="O painel mostra os próximos aniversários em ordem, e destaca quem faz aniversário no dia."
          newLabel="Adicionar aniversariante"
          initial={{ cpf: "", rank: "", name: "", birthDate: "" }}
          fields={[
            { name: "rank", label: "Posto/graduação", type: "text", required: true, width: "meia" },
            { name: "name", label: "Nome", type: "text", required: true, width: "meia" },
            { name: "birthDate", label: "Data de nascimento", type: "date", required: true, width: "meia" },
            { name: "cpf", label: "CPF", type: "text", width: "meia", hint: "Opcional, não aparece na TV" },
          ]}
          sort={(a, b) => String(a.birthDate).slice(5).localeCompare(String(b.birthDate).slice(5))}
          row={(r) => (
            <>
              <div className="font-medium">
                {String(r.rank)} {String(r.name)}
              </div>
              <div className="text-sm text-fog">{formatDateBR(String(r.birthDate)).slice(0, 5)}</div>
            </>
          )}
        />
      );
    case "vacations":
      return (
        <Crud
          resource="vacations"
          title="Plano de férias"
          description="Escolha o militar do efetivo e informe o período. Cada período aparece no cronograma da TV, e quem está de férias hoje entra no quadro de situação com a data de retorno."
          newLabel="Adicionar período"
          top={(reload) => <VacationImport onApply={reload} />}
          initial={{ memberId: "", referenceYear: currentYear(), start: "", end: "", note: "" }}
          fields={[
            { name: "memberId", label: "Militar", type: "member", width: "meia", hint: "Não está na lista? Cadastre em Efetivo" },
            { name: "referenceYear", label: "Ano de referência", type: "numero", min: 2000, max: 2100, width: "meia", hint: "Ano a que as férias se referem" },
            { name: "start", label: "Primeiro dia de férias", type: "date", required: true, width: "meia" },
            { name: "end", label: "Último dia de férias", type: "date", required: true, width: "meia", hint: "O retorno é no dia seguinte" },
            { name: "note", label: "Observação", type: "text", hint: "Opcional, ex.: 1º período, Período único" },
          ]}
          sort={(a, b) => String(b.start).localeCompare(String(a.start))}
          row={(r) => {
            const today = todayLocal();
            const now = String(r.start) <= today && today <= String(r.end);
            return (
              <>
                <div className="font-medium">
                  {String(r.rank)} {String(r.name)}
                  {r.referenceYear ? <span className="ml-2 inline-block rounded border px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.08em] border-line-2 text-fog">Ref. {String(r.referenceYear)}</span> : null}
                  {now && <span className="ml-2 inline-block rounded border px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.08em] border-indigo/50 bg-indigo/10 text-indigo">De férias</span>}
                  {!r.memberId && <span className="ml-2 inline-block rounded border px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.08em] border-warning/50 text-warning">Fora do efetivo</span>}
                </div>
                <div className="text-sm text-fog">
                  {formatDateBR(String(r.start))} a {formatDateBR(String(r.end))}
                  {r.note ? `, ${r.note}` : ""}
                </div>
              </>
            );
          }}
        />
      );
    case "absences":
      return (
        <Crud
          resource="absences"
          title="Afastamentos"
          description="Escolha o militar do efetivo e o motivo: dispensa, dispensa médica, missão, curso, licença, deslocamento ou instalação. Junto com as férias, alimentam o quadro de situação e a lista de quem está fora hoje na TV."
          newLabel="Adicionar afastamento"
          initial={{ memberId: "", type: "day_off", start: "", end: "", note: "" }}
          fields={[
            { name: "memberId", label: "Militar", type: "member", hint: "Não está na lista? Cadastre em Efetivo" },
            {
              name: "type",
              label: "Motivo",
              type: "options",
              width: "meia",
              options: ABSENCE_TYPES.filter((t) => t.id !== "vacations").map((t) => ({ value: t.id, label: t.label })),
            },
            { name: "note", label: "Observação", type: "text", width: "meia", hint: "Opcional, ex.: destino da missão" },
            { name: "start", label: "Primeiro dia fora", type: "date", required: true, width: "meia" },
            { name: "end", label: "Último dia fora", type: "date", required: true, width: "meia", hint: "O retorno é no dia seguinte" },
          ]}
          sort={(a, b) => String(b.start).localeCompare(String(a.start))}
          row={(r) => {
            const today = todayLocal();
            const now = String(r.start) <= today && today <= String(r.end);
            const type = ABSENCE_TYPES.find((t) => t.id === r.type);
            return (
              <>
                <div className="font-medium">
                  <span
                    className={`mr-2 inline-block rounded border px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.08em] type-${String(r.type)}`}
                    style={{ color: "var(--tipo)", borderColor: "color-mix(in srgb, var(--tipo) 50%, transparent)" }}
                  >
                    {type?.label ?? String(r.type)}
                  </span>
                  {String(r.rank)} {String(r.name)}
                  {now && <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.08em] text-fog">· fora hoje</span>}
                </div>
                <div className="text-sm text-fog">
                  {formatDateBR(String(r.start))} a {formatDateBR(String(r.end))}
                  {r.note ? `, ${r.note}` : ""}
                </div>
              </>
            );
          }}
        />
      );
    case "mural":
      return (
        <Crud
          resource="notices"
          title="Mural de avisos"
          description="Avisos com ou sem foto, exibidos em sequência na tela do mural. Avisos importantes aparecem primeiro, com selo vermelho. Fora do período definido, o aviso some sozinho da TV."
          newLabel="Publicar aviso"
          initial={{ title: "", text: "", photo: null, priority: "normal", start: "", end: "", active: true }}
          fields={[
            { name: "title", label: "Título", type: "text", required: true },
            { name: "text", label: "Texto", type: "area", hint: "Curto é melhor: a TV é lida de longe" },
            { name: "photo", label: "Foto", type: "photo" },
            {
              name: "priority",
              label: "Prioridade",
              type: "options",
              width: "meia",
              options: [
                { value: "normal", label: "Normal" },
                { value: "important", label: "Importante" },
              ],
            },
            { name: "active", label: "Exibir na TV", type: "marcar", width: "meia" },
            { name: "start", label: "Exibir a partir de", type: "date", width: "meia", hint: "Vazio: a partir de hoje" },
            { name: "end", label: "Exibir até", type: "date", width: "meia", hint: "Vazio: sem prazo" },
          ]}
          sort={(a, b) => b.id - a.id}
          row={(r) => (
            <div className="flex items-center gap-3">
              {r.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/${r.photo}`} alt="" className="h-12 w-16 shrink-0 rounded border border-line object-cover" />
              ) : (
                <div className="h-12 w-16 shrink-0 rounded border border-dashed border-line-2 bg-canvas" />
              )}
              <div className="min-w-0">
                <div className="truncate font-medium">
                  {r.priority === "important" && <span className="mr-2 inline-block rounded border border-danger/50 bg-danger/10 px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.08em] text-danger">Importante</span>}
                  {String(r.title)}
                </div>
                <div className="text-sm text-fog">
                  {!r.active
                    ? "Oculto"
                    : r.end
                      ? `Até ${formatDateBR(String(r.end))}`
                      : "Sem prazo"}
                  {r.start ? `, a partir de ${formatDateBR(String(r.start))}` : ""}
                </div>
              </div>
            </div>
          )}
        />
      );
    case "config":
      return <ConfigSection />;
  }
}

export function Admin() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [section, setSection] = useState<SectionId>("chief");

  useEffect(() => {
    api<{ loggedIn: boolean }>("/api/auth").then((r) => setLoggedIn(r.loggedIn)).catch(() => setLoggedIn(false));
    const h = window.location.hash.slice(1) as SectionId;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (SECTIONS.some((s) => s.id === h)) setSection(h);
  }, []);

  const goTo = (id: SectionId) => {
    setSection(id);
    history.replaceState(null, "", `#${id}`);
  };
  const leave = async () => {
    await api("/api/auth", "DELETE");
    setLoggedIn(false);
  };

  if (loggedIn === null) return null;
  if (!loggedIn) return <Login onLogin={() => setLoggedIn(true)} />;

  return (
    <div className="blueprint min-h-dvh md:grid md:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-line bg-canvas/90 p-4 backdrop-blur md:sticky md:top-0 md:h-dvh md:border-r md:border-b-0 md:p-5">
        <div className="flex items-center gap-3 md:mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-10 w-auto md:h-11" />
          <div className="min-w-0 border-l border-line-2 pl-3 leading-tight">
            <div className="text-lg font-semibold tracking-[-0.02em] text-snow">Painel da Seção</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-fog">Administração</div>
          </div>
        </div>
        <div className="mb-2 hidden font-mono text-[10px] uppercase tracking-[0.08em] text-mist md:block">Conteúdo da TV</div>
        <nav className="mt-4 grid grid-cols-2 gap-1 sm:grid-cols-3 md:mt-0 md:flex md:flex-col" aria-label="Seções">
          {SECTIONS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goTo(s.id)}
              aria-current={section === s.id ? "page" : undefined}
              className={`flex min-h-10 min-w-0 cursor-pointer items-center gap-3 truncate rounded-lg px-3 py-2 text-left text-sm transition ${section === s.id ? "bg-surface-3 font-medium text-snow shadow-[inset_0_0_0_1px_var(--color-line-2)]" : "text-fog hover:bg-white/[0.04] hover:text-paper"}`}
            >
              <span className={`font-mono text-[10px] ${section === s.id ? "text-indigo" : "text-mist"}`}>{String(i + 1).padStart(2, "0")}</span>
              {s.name}
            </button>
          ))}
        </nav>
        <div className="mt-3 flex flex-wrap gap-1 border-t border-line pt-3 text-sm md:mt-auto md:flex-col md:pt-4">
          <Link href="/" className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-fog transition hover:bg-white/[0.04] hover:text-paper">
            Abrir o painel da TV <span aria-hidden>↗</span>
          </Link>
          <button type="button" onClick={leave} className="flex min-h-10 cursor-pointer items-center rounded-lg px-3 text-left text-fog transition hover:bg-white/[0.04] hover:text-paper">
            Sair
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 md:px-10 md:py-12">
        <Content section={section} />
      </main>
    </div>
  );
}
