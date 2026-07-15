-- Migração: adicionar suporte a Vendas (Tintim) na tabela dashboards
-- Rodar no Supabase SQL Editor

ALTER TABLE dashboards ADD COLUMN IF NOT EXISTS tem_vendas_tintim  boolean DEFAULT false;
ALTER TABLE dashboards ADD COLUMN IF NOT EXISTS vendas_spreadsheet_id text;
ALTER TABLE dashboards ADD COLUMN IF NOT EXISTS vendas_sheet_name   text;
