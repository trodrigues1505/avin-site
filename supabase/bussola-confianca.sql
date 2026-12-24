-- Bússola de Aventuras · confiança (levas 5): endereço exato privado + denúncias.
-- NÃO aplicada automaticamente: exige aprovação nomeada do thiago.
-- Cole tudo no SQL Editor do Supabase (projeto aventurasinacabadas-gt, org gt-avin)
-- e clique Run. Idempotente: pode rodar de novo.
--
-- O que muda:
-- 1. bussola_enderecos: rua/número/CEP/pin exato saem do jsonb público da mesa
--    e vão para tabela própria. Só leem: o narrador dono e jogador aceito
--    (pedido status='in'). Os demais veem bairro/cidade + pin aproximado (~1 km).
-- 2. Backfill: copia o endereço exato das mesas existentes e LIMPA os campos
--    exatos do registro público (address, addrLabel, rua/número/CEP, lat/lng
--    arredondados a 2 casas). Sem isso, o dado antigo continuaria legível via API.
--    Mesas antigas ganham placeKey opaco na próxima edição pelo app (hash do
--    endereço normalizado, sem revelar rua); até lá o agrupamento usa o pin.
-- 3. bussola_denuncias: caixa de denúncias; quem denuncia insere e lê as
--    próprias; ninguém lê as dos outros pelo app (administração lê no painel).

create table if not exists public.bussola_enderecos (
  mesa_id text primary key references public.bussola_mesas(id) on delete cascade,
  owner uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'
);
create table if not exists public.bussola_denuncias (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  target_uid uuid,
  mesa_id text,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists bussola_denuncias_target on public.bussola_denuncias(target_uid);

alter table public.bussola_enderecos enable row level security;
alter table public.bussola_denuncias enable row level security;

drop policy if exists e_sel on public.bussola_enderecos;
drop policy if exists e_ins on public.bussola_enderecos;
drop policy if exists e_upd on public.bussola_enderecos;
drop policy if exists e_del on public.bussola_enderecos;
create policy e_sel on public.bussola_enderecos for select to authenticated
  using (owner = auth.uid()
    or exists (select 1 from public.bussola_pedidos p
               where p.mesa_id = bussola_enderecos.mesa_id
                 and p.uid = auth.uid() and p.status = 'in'));
create policy e_ins on public.bussola_enderecos for insert to authenticated
  with check (owner = auth.uid()
    and exists (select 1 from public.bussola_mesas m
                where m.id = mesa_id and m.owner = auth.uid()));
create policy e_upd on public.bussola_enderecos for update to authenticated
  using (owner = auth.uid())
  with check (owner = auth.uid()
    and exists (select 1 from public.bussola_mesas m
                where m.id = mesa_id and m.owner = auth.uid()));
create policy e_del on public.bussola_enderecos for delete to authenticated
  using (owner = auth.uid());

drop policy if exists d_sel on public.bussola_denuncias;
drop policy if exists d_ins on public.bussola_denuncias;
create policy d_sel on public.bussola_denuncias for select to authenticated
  using (reporter = auth.uid());
create policy d_ins on public.bussola_denuncias for insert to authenticated
  with check (reporter = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.bussola_enderecos to authenticated;
grant select, insert on public.bussola_denuncias to authenticated;

-- Backfill + limpeza do registro público (só mesas presenciais/híbridas com endereço).
insert into public.bussola_enderecos (mesa_id, owner, data)
select m.id, m.owner, jsonb_build_object(
  'mesaId', m.id, 'owner', m.owner,
  'address', coalesce(m.data->>'address', ''),
  'addrParts', coalesce(m.data->'addrParts', '{}'::jsonb),
  'addrLabel', coalesce(m.data->>'addrLabel', ''),
  'lat', m.data->'lat', 'lng', m.data->'lng')
from public.bussola_mesas m
where coalesce(m.data->>'modality', 'presencial') <> 'online'
  and (coalesce(m.data->>'address', '') <> '' or coalesce(m.data->>'addrLabel', '') <> ''
       or coalesce(m.data->'addrParts'->>'street', '') <> ''
       or coalesce(m.data->'addrParts'->>'number', '') <> ''
       or coalesce(m.data->'addrParts'->>'cep', '') <> '')
on conflict (mesa_id) do update set data = excluded.data, owner = excluded.owner;

update public.bussola_mesas m
set data = m.data
  || jsonb_build_object(
       'address', '', 'addrLabel', '', 'exactPrivate', true,
       'lat', case when m.data->>'lat' ~ '^-?[0-9]+(\.[0-9]+)?$' then to_jsonb(round((m.data->>'lat')::numeric, 2)) else null end,
       'lng', case when m.data->>'lng' ~ '^-?[0-9]+(\.[0-9]+)?$' then to_jsonb(round((m.data->>'lng')::numeric, 2)) else null end,
       'placeKey', coalesce(m.data->>'placeKey', ''),
       'addrParts', jsonb_build_object(
         'cep', '', 'street', '', 'number', '',
         'district', coalesce(nullif(m.data->'addrParts'->>'district', ''),
                      case when array_length(string_to_array(m.data->>'address', ','), 1) >= 3
                           then trim((string_to_array(m.data->>'address', ','))[array_length(string_to_array(m.data->>'address', ','), 1) - 1]) else '' end),
         'city', coalesce(nullif(m.data->'addrParts'->>'city', ''),
                      case when array_length(string_to_array(m.data->>'address', ','), 1) >= 3
                           then trim((string_to_array(m.data->>'address', ','))[array_length(string_to_array(m.data->>'address', ','), 1)]) else '' end),
         'uf', coalesce(m.data->'addrParts'->>'uf', '')))
where exists (select 1 from public.bussola_enderecos e where e.mesa_id = m.id)
  and coalesce(m.data->>'exactPrivate', 'false') <> 'true';

-- Tempo real para o endereço aparecer quando o pedido é aceito.
do $$ declare t text; begin
  foreach t in array array['bussola_enderecos'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;

-- Verificação (rode depois; esperado: 2 tabelas, 6 policies, 0 mesas com rua pública):
-- select tablename from pg_tables where tablename in ('bussola_enderecos','bussola_denuncias');
-- select policyname, cmd from pg_policies where tablename in ('bussola_enderecos','bussola_denuncias') order by 1;
-- select count(*) as mesas_com_exato_publico from public.bussola_mesas
--   where coalesce(data->'addrParts'->>'street','') <> '' or coalesce(data->'addrParts'->>'number','') <> ''
--      or coalesce(data->'addrParts'->>'cep','') <> '' or coalesce(data->>'address','') <> ''
--      or coalesce(data->>'addrLabel','') <> '';  -- esperado: 0
