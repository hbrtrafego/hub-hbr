-- Rodar no Supabase SQL Editor (idempotente)
-- Tabela para inspecionar payloads de webhooks recebidos (debug e auditoria)

CREATE TABLE IF NOT EXISTS webhook_logs (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  origem      TEXT        NOT NULL,           -- ex: 'tintim'
  payload_json JSONB,                         -- payload completo recebido
  recebido_em TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

-- Apenas o service role key (usado pelo servidor) acessa esta tabela.
-- Usuários autenticados no app não precisam ler/escrever aqui.
-- (service role bypass RLS por padrão — não é necessária política extra para INSERT)
