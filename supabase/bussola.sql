-- Bússola de Aventuras · tabelas e regras de acesso (RLS) para o Supabase.
-- Todas as tabelas começam com bussola_, então convivem com as do gt-avin sem tocar nelas.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem estragar nada.

create table if not exists public.bussola_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'
);
create table if not exists public.bussola_mesas (
  id text primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'
);
create table if not exists public.bussola_pedidos (
  id text primary key,
  mesa_id text not null references public.bussola_mesas(id) on delete cascade,
  mesa_owner uuid not null,
  uid uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','in','no')),
  data jsonb not null default '{}'
);
create table if not exists public.bussola_amizades (
  id text primary key,
  from_uid uuid not null references auth.users(id) on delete cascade,
  to_uid uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','accepted')),
  data jsonb not null default '{}'
);
create table if not exists public.bussola_mensagens (
  id uuid primary key default gen_random_uuid(),
  from_uid uuid not null references auth.users(id) on delete cascade,
  to_uid uuid not null references auth.users(id) on delete cascade,
  ts bigint not null,
  data jsonb not null default '{}'
);
create table if not exists public.bussola_leitura (
  uid uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'
);
create index if not exists bussola_mensagens_from on public.bussola_mensagens(from_uid);
create index if not exists bussola_mensagens_to on public.bussola_mensagens(to_uid);
create index if not exists bussola_pedidos_mesa on public.bussola_pedidos(mesa_id);

alter table public.bussola_profiles  enable row level security;
alter table public.bussola_mesas     enable row level security;
alter table public.bussola_pedidos   enable row level security;
alter table public.bussola_amizades  enable row level security;
alter table public.bussola_mensagens enable row level security;
alter table public.bussola_leitura   enable row level security;

-- Perfis: quem está logado lê; só o dono escreve.
drop policy if exists p_sel on public.bussola_profiles; drop policy if exists p_ins on public.bussola_profiles;
drop policy if exists p_upd on public.bussola_profiles; drop policy if exists p_del on public.bussola_profiles;
create policy p_sel on public.bussola_profiles for select to authenticated using (true);
create policy p_ins on public.bussola_profiles for insert to authenticated with check (id = auth.uid());
create policy p_upd on public.bussola_profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy p_del on public.bussola_profiles for delete to authenticated using (id = auth.uid());

-- Mesas: todos leem; só o narrador cria, edita e apaga.
drop policy if exists m_sel on public.bussola_mesas; drop policy if exists m_ins on public.bussola_mesas;
drop policy if exists m_upd on public.bussola_mesas; drop policy if exists m_del on public.bussola_mesas;
create policy m_sel on public.bussola_mesas for select to authenticated using (true);
create policy m_ins on public.bussola_mesas for insert to authenticated with check (owner = auth.uid());
create policy m_upd on public.bussola_mesas for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy m_del on public.bussola_mesas for delete to authenticated using (owner = auth.uid());

-- Pedidos de vaga: o jogador cria o seu como "pending"; o narrador decide (in/no).
drop policy if exists r_sel on public.bussola_pedidos; drop policy if exists r_ins on public.bussola_pedidos;
drop policy if exists r_upd on public.bussola_pedidos; drop policy if exists r_del on public.bussola_pedidos;
create policy r_sel on public.bussola_pedidos for select to authenticated using (true);
create policy r_ins on public.bussola_pedidos for insert to authenticated
  with check (uid = auth.uid() and status = 'pending'
    and exists (select 1 from public.bussola_mesas m where m.id = mesa_id and m.owner = mesa_owner));
create policy r_upd on public.bussola_pedidos for update to authenticated
  using (mesa_owner = auth.uid()) with check (mesa_owner = auth.uid());
create policy r_del on public.bussola_pedidos for delete to authenticated
  using (uid = auth.uid() or mesa_owner = auth.uid());

-- Amizades: só as duas pessoas veem; quem pede cria "pending", quem recebe aceita.
drop policy if exists a_sel on public.bussola_amizades; drop policy if exists a_ins on public.bussola_amizades;
drop policy if exists a_upd on public.bussola_amizades; drop policy if exists a_del on public.bussola_amizades;
create policy a_sel on public.bussola_amizades for select to authenticated using (auth.uid() in (from_uid, to_uid));
create policy a_ins on public.bussola_amizades for insert to authenticated with check (from_uid = auth.uid() and status = 'pending');
create policy a_upd on public.bussola_amizades for update to authenticated
  using (to_uid = auth.uid()) with check (to_uid = auth.uid() and status = 'accepted');
create policy a_del on public.bussola_amizades for delete to authenticated using (auth.uid() in (from_uid, to_uid));

-- Mensagens: só remetente e destinatário leem; ninguém edita nem apaga.
drop policy if exists g_sel on public.bussola_mensagens; drop policy if exists g_ins on public.bussola_mensagens;
create policy g_sel on public.bussola_mensagens for select to authenticated using (auth.uid() in (from_uid, to_uid));
create policy g_ins on public.bussola_mensagens for insert to authenticated with check (from_uid = auth.uid());

-- Marcação de mensagens lidas: só o dono.
drop policy if exists l_all on public.bussola_leitura;
create policy l_all on public.bussola_leitura for all to authenticated using (uid = auth.uid()) with check (uid = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.bussola_profiles, public.bussola_mesas, public.bussola_pedidos,
  public.bussola_amizades, public.bussola_mensagens, public.bussola_leitura to authenticated;

-- Tempo real (atualiza a tela quando alguém muda algo).
do $$ declare t text; begin
  foreach t in array array['bussola_profiles','bussola_mesas','bussola_pedidos','bussola_amizades','bussola_mensagens','bussola_leitura'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;
