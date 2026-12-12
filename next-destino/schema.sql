-- Banco do Next Destino (rodar no SQL Editor do projeto Supabase "Next Destino")
create table if not exists destinos (id text primary key, created_at timestamptz default now(), nome text, regiao text, estilo text, custo int, iata text, bus text);
create table if not exists sorteios (id text primary key, created_at timestamptz default now(), destino text, regiao text, estilo text);
create table if not exists orcamentos (id text primary key, created_at timestamptz default now(), destino text, pessoas int, dias int, itens jsonb default '[]');
create table if not exists favoritos (id text primary key, created_at timestamptz default now(), tipo text, site text, cor text, nota text, url text, "desc" text, preco numeric);
-- Uso pessoal/compartilhado sem login: acesso liberado à chave pública.
do $$ declare t text; begin
  foreach t in array array['destinos','sorteios','orcamentos','favoritos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists acesso_publico on %I', t);
    execute format('create policy acesso_publico on %I for all to anon using (true) with check (true)', t);
  end loop; end $$;
