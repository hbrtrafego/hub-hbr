CREATE TABLE IF NOT EXISTS tintim_integracoes (
  id             uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  client_slug    text UNIQUE NOT NULL,
  spreadsheet_id text NOT NULL,
  sheet_name     text NOT NULL DEFAULT 'Página1',
  ativo          boolean NOT NULL DEFAULT true,
  criado_em      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tintim_integracoes ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (mesmo padrão de webhook_logs)
