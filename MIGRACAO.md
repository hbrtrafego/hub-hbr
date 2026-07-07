# HUB HBR — Guia Completo de Migração

> Documento criado em 2026-07-07 para migração do projeto para nova conta GitHub + Vercel.

---

## 1. Visão Geral do Projeto

**HUB HBR** é uma plataforma interna de gestão de clientes e dashboards de performance de tráfego pago (Meta Ads, Google Ads).

| Campo | Valor |
|---|---|
| Framework | Next.js 14.2.29 |
| Linguagem | TypeScript |
| Estilo | Tailwind CSS (dark mode com CSS vars) |
| Banco de dados | Supabase (PostgreSQL + Auth) |
| Deploy atual | Vercel — projeto `hub-hbr` |
| Conta Vercel atual | `igorperola-hub` / `igorperolasantos@hotmail.com` |

---

## 2. Stack e Dependências

```json
"dependencies": {
  "@anthropic-ai/sdk": "^0.110.0",      ← IA (geração de dashboards)
  "@dagrejs/dagre": "^3.0.0",           ← Layout de grafos (mapas mentais)
  "@supabase/ssr": "^0.12.0",           ← Supabase com cookies (Next.js)
  "@supabase/supabase-js": "^2.45.4",   ← Supabase client
  "@types/papaparse": "^5.5.2",
  "@xyflow/react": "^12.11.1",          ← Editor visual (mapas mentais)
  "next": "14.2.29",
  "papaparse": "^5.5.4",               ← Parse CSV do Google Sheets
  "react": "^18",
  "react-dom": "^18",
  "recharts": "^3.9.2"                  ← Gráficos
}
```

---

## 3. Estrutura de Arquivos

```
hub-hbr/
├── app/
│   ├── (dashboard)/                    ← Grupo de rotas protegidas (auth)
│   │   ├── clientes/                   ← Lista de clientes
│   │   │   └── [id]/
│   │   │       ├── page.tsx            ← Detalhe do cliente + histórico
│   │   │       └── dashboards/         ← Dashboards vinculados ao cliente
│   │   ├── home/                       ← Página inicial do app
│   │   ├── tarefas/                    ← Kanban + lista de tarefas
│   │   ├── mapas-mentais/              ← Editor de mapas mentais
│   │   │   └── [id]/                   ← Editor individual
│   │   ├── swipe-file/                 ← Biblioteca de assets
│   │   ├── configuracoes/              ← Configurações de perfil
│   │   └── layout.tsx                  ← Layout com sidebar
│   ├── api/
│   │   ├── dashboard/[dashboardId]/    ← API de dados dos dashboards
│   │   ├── ia/                         ← API de geração via IA (Anthropic)
│   │   ├── sheets/colunas/             ← Leitura de colunas do Google Sheets
│   │   ├── verify-sheet/               ← Verifica URL de planilha
│   │   ├── webhook/tintim/debug/       ← Recebe webhooks do Tintim (CRM)
│   │   └── auth/callback/              ← Callback OAuth Supabase
│   ├── compartilhar/[token]/           ← Dashboard público (sem login)
│   ├── login/                          ← Página de login
│   └── layout.tsx                      ← Layout raiz (fontes, globals)
├── components/
│   ├── DashboardGenerico.tsx           ← Dashboard multi-vertical
│   ├── DashboardPerformance.tsx        ← Dashboard de performance
│   ├── DashboardView.tsx               ← Wrapper de visualização
│   ├── DashboardModal.tsx              ← Modal de abertura de dash
│   ├── DashboardConfigModal.tsx        ← Modal de configuração
│   ├── NovoDashboardModal.tsx          ← Modal de criação manual
│   ├── GeradorDashboardModal.tsx       ← Modal de geração por IA
│   ├── abas/                           ← Abas do dashboard
│   │   ├── VisaoGeral.tsx
│   │   ├── VerticalView.tsx
│   │   ├── Comparativos.tsx
│   │   └── TemporalMetrics.tsx
│   ├── clientes/                       ← Componentes de clientes
│   ├── interacoes/                     ← Timeline de interações
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   └── Header.tsx
│   └── ui/
│       ├── DarkTooltip.ts
│       └── FilterDropdown.tsx
├── lib/
│   ├── supabase.ts                     ← Cliente browser (componentes client)
│   ├── supabase-server.ts              ← Cliente server (server components)
│   └── supabase-admin.ts              ← Cliente admin (service role, webhooks)
├── types/
│   ├── index.ts                        ← Dashboard, Vertical, Lead
│   ├── database.ts                     ← Profile, Cliente, Interacao
│   ├── dashboard.ts                    ← Dashboard com campanhas
│   ├── tarefas.ts                      ← Tarefa, Membro, Kanban
│   └── mapa-mental.ts                 ← MapaMental, MindNode, MindEdge
├── supabase/
│   ├── schema.sql                      ← RODAR NO NOVO SUPABASE (ver seção 5)
│   └── webhook_logs.sql               ← RODAR NO NOVO SUPABASE (ver seção 5)
├── scripts/                            ← Scripts de migração de tema (utilitários)
├── middleware.ts                       ← Proteção de rotas + Supabase auth
├── tailwind.config.ts
├── next.config.mjs
├── tsconfig.json
└── .env.local.example                  ← Template de variáveis de ambiente
```

---

## 4. Módulos e Funcionalidades

| Módulo | Rota | Descrição |
|---|---|---|
| Home | `/home` | Painel inicial |
| Clientes | `/clientes` | Lista com filtros de status e busca |
| Detalhe Cliente | `/clientes/[id]` | Perfil + histórico de interações (timeline) |
| Dashboards | `/clientes/[id]/dashboards` | Dashboards de performance vinculados ao cliente |
| Tarefas | `/tarefas` | Kanban (por área) + lista com filtros |
| Mapas Mentais | `/mapas-mentais` | Lista + editor visual com nós/conexões |
| Swipe File | `/swipe-file` | Biblioteca de referências/assets |
| Configurações | `/configuracoes` | Perfil do usuário |
| Dashboard Público | `/compartilhar/[token]` | Dashboard sem login (link compartilhável) |
| Login | `/login` | Auth com email/senha (Supabase) |

---

## 5. Banco de Dados Supabase — SQL Completo

> Rodar **em ordem** no SQL Editor do novo projeto Supabase.

### 5.1 Schema principal (schema.sql)

```sql
-- Perfis de usuário
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  nome TEXT NOT NULL,
  cargo TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Clientes da agência
CREATE TABLE IF NOT EXISTS clientes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  nicho TEXT,
  status TEXT DEFAULT 'onboarding' CHECK (status IN ('onboarding','ativo','risco','encerrado')),
  plataformas TEXT[],
  desde DATE,
  responsavel_id UUID REFERENCES profiles(id),
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Histórico de interações por cliente
CREATE TABLE IF NOT EXISTS interacoes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cliente_id UUID REFERENCES clientes(id) ON DELETE CASCADE,
  autor_id UUID REFERENCES profiles(id),
  tipo TEXT CHECK (tipo IN ('reuniao','call','email','whatsapp','nota','follow-up','outro')),
  titulo TEXT NOT NULL,
  descricao TEXT,
  data TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE interacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth users can read profiles" ON profiles;
DROP POLICY IF EXISTS "auth users can update own profile" ON profiles;
DROP POLICY IF EXISTS "auth users can read clientes" ON clientes;
DROP POLICY IF EXISTS "auth users can read interacoes" ON interacoes;

CREATE POLICY "auth users can read profiles" ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth users can update own profile" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "auth users can read clientes" ON clientes FOR ALL TO authenticated USING (true);
CREATE POLICY "auth users can read interacoes" ON interacoes FOR ALL TO authenticated USING (true);

-- Trigger: cria perfil ao cadastrar usuário
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, nome)
  VALUES (new.id, COALESCE(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)));
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

### 5.2 Tabela de logs de webhook (webhook_logs.sql)

```sql
CREATE TABLE IF NOT EXISTS webhook_logs (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  origem      TEXT        NOT NULL,
  payload_json JSONB,
  recebido_em TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;
-- Service role key bypassa RLS — não precisa de política extra
```

### 5.3 Tabelas adicionais (se existirem no Supabase atual)

> **IMPORTANTE:** As tabelas de dashboards, verticais, campanhas, tarefas, mapas mentais e swipe-file
> foram criadas diretamente no Supabase (não há SQL salvo no repositório para elas).
> Antes de migrar, exportar os dados do Supabase atual:
> Supabase Dashboard → Table Editor → cada tabela → exportar CSV
> Ou usar: Supabase Dashboard → Settings → Backups (se disponível no plano)

Tabelas prováveis além do schema.sql (verificar no Supabase atual):
- `dashboards` — configurações dos dashboards por cliente
- `verticais` — verticais de cada dashboard
- `campanhas` — campanhas por vertical
- `tarefas` — tarefas do kanban
- `membros` — membros da equipe para tarefas
- `mapas_mentais` — mapas mentais salvos
- `swipe_file` — itens da biblioteca de swipes
- `tokens_compartilhamento` — tokens para dashboards públicos

---

## 6. Variáveis de Ambiente

Arquivo `.env.local` — preencher com dados do **novo** Supabase e serviços:

```env
# Supabase — pegar em: Supabase > Project Settings > API
NEXT_PUBLIC_SUPABASE_URL=https://SEU-NOVO-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...sua-nova-anon-key...
SUPABASE_SERVICE_ROLE_KEY=eyJ...sua-nova-service-role-key...

# Anthropic — pegar em: console.anthropic.com > API Keys
ANTHROPIC_API_KEY=sk-ant-...sua-key...
```

> No Vercel: Settings → Environment Variables → adicionar as mesmas 4 variáveis.

---

## 7. Autenticação

- **Método:** Supabase Auth com email/senha
- **Usuários:** criados manualmente em Supabase > Authentication > Users
- **Não há cadastro público** — só o admin pode criar usuários
- **Rotas públicas** (sem login): `/login`, `/auth/callback`, `/compartilhar/[token]`, `/api/dashboard/`
- **Todas as outras rotas** redirecionam para `/login` se sem sessão

---

## 8. Configurações Next.js e Tailwind

### next.config.mjs
```javascript
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co' }],
  },
}
export default nextConfig
```

### tailwind.config.ts — Cores customizadas (dark theme)
- `canvas`, `card`, `elevated`, `overlay` — superfícies (via CSS vars)
- `ink`, `dim`, `faint` — textos
- `edge`, `edge-strong` — bordas
- `accent` / `accent.hover` / `accent.dim` — azul principal (#4f8ef7)
- `sidebar.*` — sidebar escuro (#0d0d0f)
- `success` (#34d399), `warning` (#fbbf24), `danger` (#f87171)

---

## 9. Passo a Passo da Migração

### ETAPA 1 — Exportar dados do Supabase atual

1. Acessar [supabase.com](https://supabase.com) com a conta atual
2. Abrir o projeto do Hub HBR
3. Ir em **Table Editor** → para cada tabela, exportar CSV:
   - `clientes`, `interacoes`, `profiles`
   - `dashboards`, `verticais`, `campanhas` (se existirem)
   - `tarefas`, `mapas_mentais`, `swipe_file` (se existirem)
4. Guardar todos os CSVs

### ETAPA 2 — Criar novo repositório GitHub

1. Fazer login na **nova conta GitHub**
2. Criar repositório novo: `hub-hbr` (privado)
3. No computador, dentro da pasta `C:\Users\igorp\hub-hbr`:

```powershell
# Remover o remote antigo
git remote remove origin

# Adicionar o novo remote (substituir com a URL do novo repo)
git remote add origin https://github.com/NOVA-CONTA/hub-hbr.git

# Push inicial
git push -u origin main
```

> Se não tiver git inicializado na pasta:
> ```powershell
> git init
> git add .
> git commit -m "initial commit"
> git remote add origin https://github.com/NOVA-CONTA/hub-hbr.git
> git push -u origin main
> ```

### ETAPA 3 — Criar novo projeto Supabase

1. Acessar [supabase.com](https://supabase.com) com a **nova conta**
2. Criar novo projeto (anotar URL e keys)
3. Ir em **SQL Editor** e rodar em ordem:
   - Conteúdo de `supabase/schema.sql` (seção 5.1)
   - Conteúdo de `supabase/webhook_logs.sql` (seção 5.2)
4. Recriar tabelas adicionais se necessário (usar os SQLs do Supabase antigo como referência)
5. Importar os CSVs exportados na Etapa 1: Table Editor → Import CSV
6. Criar usuários: **Authentication → Users → Invite user** (email/senha)

### ETAPA 4 — Criar novo projeto Vercel

1. Acessar [vercel.com](https://vercel.com) com a **nova conta**
2. **Add New Project** → importar do GitHub → selecionar `hub-hbr`
3. Em **Environment Variables**, adicionar:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ANTHROPIC_API_KEY`
4. Clicar em **Deploy**

### ETAPA 5 — Atualizar .vercel/project.json local

Após o deploy, reconectar o CLI local ao novo projeto:

```powershell
cd C:\Users\igorp\hub-hbr

# Remover link antigo
Remove-Item -Recurse -Force .vercel

# Relinkar ao novo projeto
vercel link
# (seguir o wizard: selecionar nova conta, selecionar hub-hbr)
```

### ETAPA 6 — Atualizar .env.local

Substituir os valores com as credenciais do **novo Supabase**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://NOVO-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...nova-key...
SUPABASE_SERVICE_ROLE_KEY=eyJ...nova-service-role-key...
ANTHROPIC_API_KEY=sk-ant-...
```

### ETAPA 7 — Testar localmente

```powershell
cd C:\Users\igorp\hub-hbr
npm install
npm run dev
```

Abrir `http://localhost:3000` e verificar:
- [ ] Login funcionando
- [ ] Lista de clientes carregando
- [ ] Histórico de interações visível
- [ ] Dashboards abrindo

### ETAPA 8 — Deploy de produção

```powershell
vercel --prod
```

---

## 10. Checklist de Migração

- [ ] CSVs exportados do Supabase atual
- [ ] Novo repositório GitHub criado e código enviado
- [ ] Novo projeto Supabase criado
- [ ] SQLs rodados no novo Supabase (schema.sql + webhook_logs.sql)
- [ ] CSVs importados no novo Supabase
- [ ] Usuários recriados no Supabase Auth
- [ ] Novo projeto Vercel criado e linkado ao GitHub
- [ ] Environment Variables configuradas no Vercel
- [ ] Deploy realizado com sucesso
- [ ] .vercel/project.json atualizado localmente
- [ ] .env.local atualizado localmente
- [ ] Testes: login, clientes, dashboards
- [ ] Domínio customizado apontado para novo Vercel (se aplicável)

---

## 11. Observações Importantes

### Google Sheets (dados dos dashboards)
O Hub lê dados de planilhas Google Sheets via CSV público. As planilhas **não mudam** com a migração — são configuradas por dashboard (spreadsheet ID + GID). Nenhuma ação necessária nesse ponto.

### Anthropic API Key
A key do Anthropic é **pessoal/da conta** — se a nova conta tiver key própria, substituir. Se for manter a mesma, não precisa alterar.

### Webhook Tintim
A URL do webhook muda com o novo domínio Vercel. Atualizar no Tintim:
- URL nova: `https://NOVO-DOMINIO.vercel.app/api/webhook/tintim/debug`

### Supabase Auth — Redirect URL
No novo Supabase, configurar a URL de redirect para o callback:
- **Authentication → URL Configuration → Site URL:** `https://NOVO-DOMINIO.vercel.app`
- **Redirect URLs:** `https://NOVO-DOMINIO.vercel.app/auth/callback`
