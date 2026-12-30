-- Bússola de Aventuras · posição pública só aproximada (correção 23/12/2026).
-- NÃO aplicada automaticamente: exige aprovação nomeada do thiago.
-- Cole no SQL Editor do Supabase (projeto aventurasinacabadas-gt, org gt-avin)
-- e clique Run. Idempotente.
--
-- Perfis antigos guardavam lat/lng exatos no registro público
-- (bussola_profiles, legível por qualquer logado). Isto arredonda para
-- ~1 km (2 casas) e remove qualquer endereço exato do perfil público.
-- O ponto exato de cada pessoa fica só na bussola_leitura do dono (RLS);
-- quem abrir o app com a versão nova tem o exato preservado lá antes do
-- arredondamento automático. Rodar esta migration limpa também quem
-- ainda não abriu o app novo (nesse caso o exato antigo se perde, restando
-- o aproximado — a pessoa redefine pelo endereço completo).

update public.bussola_profiles
set data = data
  || jsonb_build_object(
       'lat', case when data->>'lat' ~ '^-?[0-9]+(\.[0-9]+)?$' then to_jsonb(round((data->>'lat')::numeric, 2)) else data->'lat' end,
       'lng', case when data->>'lng' ~ '^-?[0-9]+(\.[0-9]+)?$' then to_jsonb(round((data->>'lng')::numeric, 2)) else data->'lng' end)
  - 'address' - 'addrParts' - 'locAddress'
where data ? 'address' or data ? 'addrParts' or data ? 'locAddress'
   or (data->>'lat' ~ '^-?[0-9]+\.[0-9]{3,}$')
   or (data->>'lng' ~ '^-?[0-9]+\.[0-9]{3,}$');

-- Verificação (esperado: 0):
-- select count(*) as perfis_com_posicao_exata from public.bussola_profiles
--   where data ? 'address' or data ? 'addrParts' or data ? 'locAddress'
--      or data->>'lat' ~ '^-?[0-9]+\.[0-9]{3,}$'
--      or data->>'lng' ~ '^-?[0-9]+\.[0-9]{3,}$';
