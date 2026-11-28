# Painel da Seção

Painel de avisos para a TV de uma seção de pessoal. A tela alterna sozinha entre o dia a dia da chefia, a situação do efetivo (férias e afastamentos) e um mural de avisos, e uma área administrativa protegida por senha cuida dos dados.

**Demonstração:** https://section-dashboard-wwuw.onrender.com · área [`/admin`](https://section-dashboard-wwuw.onrender.com/admin), senha `demo`. Os dados são inventados e voltam ao início a cada 6 horas. O servidor gratuito dorme quando fica sem acesso, então o primeiro carregamento pode levar cerca de um minuto.

<!-- Adicione prints em docs/ e referencie aqui. -->

## O que mostra

A TV troca de tela a cada 40 segundos (configurável). As setas ← → do teclado também trocam.

- **Painel do dia**
  - Status da chefia com foto. A coluna assume a cor do status: verde (presente), âmbar (em reunião) ou vermelho (ausente). O botão abaixo da foto avança o status.
  - Agenda de hoje, com eventos do Google Agenda e tarefas da seção. O compromisso em andamento recebe o selo "Agora", e tocar num item o marca como concluído.
  - Próximos aniversários, com destaque para o aniversariante do dia.
- **Efetivo**: quantos estão disponíveis, quem está fora hoje (férias, dispensa, missão, curso etc.), as próximas saídas e um cronograma de férias dos próximos meses.
- **Mural de avisos**: avisos com ou sem foto, em sequência. Os importantes aparecem primeiro e cada aviso pode ter data de início e de fim.

Listas grandes rolam sozinhas. O cursor some depois de 4 segundos parado. Se a internet cair, a TV continua mostrando a última agenda sincronizada.

## Tecnologias

Next.js (App Router) · React 19 · TypeScript · SQLite com Drizzle ORM · Tailwind CSS 4 · Zod · Google Calendar API (somente leitura)

## Rodando localmente

Precisa de Node.js 22 ou mais novo.

```bash
npm install
cp .env.example .env.local   # preencha ADMIN_PASSWORD e SESSION_SECRET
npm run dev                  # http://localhost:3000
```

As migrações em `drizzle/` são aplicadas sozinhas quando o servidor sobe. Depois de mudar `src/db/schema.ts`, gere a migração com `npm run db:generate`.

Para ver o painel já com dados de exemplo, use `DEMO_MODE=1` (veja abaixo).

### Variáveis de ambiente

| Variável | Para que serve |
| --- | --- |
| `ADMIN_PASSWORD` | Senha da área `/admin` |
| `SESSION_SECRET` | Texto aleatório que assina o cookie de login |
| `DB_FILE_NAME` | Caminho do banco SQLite (padrão `./data/painel.db`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | Acesso de leitura ao Google Agenda (opcional) |
| `GOOGLE_CALENDAR_ID` | Agenda exibida (padrão `primary`) |
| `NEXT_PUBLIC_PORTAL_URL` | Portal de login da rede, se houver. Sem ele o aviso de "sem internet" não aparece |
| `DEMO_MODE`, `NEXT_PUBLIC_DEMO` | `1` liga o modo demonstração |

### Sem Google Agenda

O Google é opcional. Sem as credenciais, o painel mostra só as tarefas lançadas na administração. O servidor consulta o Google no máximo uma vez por minuto e grava os eventos no SQLite, então a TV sempre lê a cópia local.

## Modo demonstração

Com `DEMO_MODE=1`, ao subir o servidor o banco é preenchido com pessoas, férias, avisos e eventos fictícios (com datas relativas a hoje, para o painel nunca parecer velho) e refeito a cada 6 horas. Nesse modo o Google Agenda fica desligado e o upload de fotos e a importação de planilhas são bloqueados, já que o endereço é público.

## Deploy com Docker

```bash
docker build --build-arg NEXT_PUBLIC_DEMO=1 -t painel-secao .
docker run -p 3000:3000 \
  -e ADMIN_PASSWORD=demo -e SESSION_SECRET=$(openssl rand -hex 32) \
  -e DEMO_MODE=1 -e DB_FILE_NAME=/app/data/painel.db \
  -v painel-data:/app/data painel-secao
```

Em Render, Fly.io ou Railway, aponte para o `Dockerfile`, defina as mesmas variáveis e monte um volume em `/app/data`. O banco é um arquivo SQLite, então o serviço precisa de disco persistente e de uma única instância.

## Importação de planilhas

Na administração dá para importar a relação do efetivo e o plano de férias (`.xls`, `.xlsx` ou `.csv`). Os dois mostram uma prévia do que vai mudar antes de gravar. As férias são ligadas às pessoas pelo nome completo, então importe o efetivo primeiro.

## Estrutura

```
src/
├── app/
│   ├── page.tsx          tela da TV
│   ├── admin/            administração
│   └── api/              rotas do backend
├── components/
│   ├── dashboard/        telas da TV (dia, efetivo, mural)
│   └── admin/            formulários e importadores
├── db/                   conexão e esquema (Drizzle)
├── lib/                  regras, Google Agenda, login, importação
└── instrumentation.ts    carrega os dados de exemplo no modo demo
drizzle/                  migrações do banco
```

## Licença

[MIT](LICENSE)
