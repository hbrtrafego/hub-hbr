-- Rodar no Supabase SQL Editor (idempotente — pode rodar múltiplas vezes)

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

-- Políticas (recria sem erro)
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
