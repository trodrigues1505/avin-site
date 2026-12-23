-- Bússola de Aventuras · armazenamento de imagens (foto de perfil e capa da aventura).
-- Bucket público de leitura; cada pessoa só envia/apaga dentro da própria pasta
-- (<uid>/...). Cole tudo no SQL Editor do Supabase (projeto gt-avin) e clique Run.
-- Idempotente: pode rodar de novo sem estragar nada.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bussola-imagens', 'bussola-imagens', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Leitura pública (a foto/capa aparece para quem abre a Bússola e no card de divulgação).
drop policy if exists bussola_img_read on storage.objects;
create policy bussola_img_read on storage.objects
  for select to public
  using (bucket_id = 'bussola-imagens');

-- Envio: só logado, só na própria pasta (primeiro segmento = uid).
drop policy if exists bussola_img_insert on storage.objects;
create policy bussola_img_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bussola-imagens'
              and (storage.foldername(name))[1] = auth.uid()::text
              and (select count(*) from storage.objects o
                    where o.bucket_id = 'bussola-imagens'
                      and (storage.foldername(o.name))[1] = auth.uid()::text) < 60);

-- Trocar/apagar: só o dono da pasta.
drop policy if exists bussola_img_update on storage.objects;
create policy bussola_img_update on storage.objects
  for update to authenticated
  using (bucket_id = 'bussola-imagens'
         and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'bussola-imagens'
              and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists bussola_img_delete on storage.objects;
create policy bussola_img_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'bussola-imagens'
         and (storage.foldername(name))[1] = auth.uid()::text);

-- ===== Verificação (rode depois; resultado esperado abaixo) =====
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'bussola-imagens';
-- Esperado: 1 linha | bussola-imagens | true | 2097152 | {image/jpeg,image/png,image/webp}
--
-- select policyname, cmd from pg_policies
--  where schemaname = 'storage' and tablename = 'objects' and policyname like 'bussola_img_%' order by policyname;
-- Esperado: 4 linhas (bussola_img_delete/DELETE, bussola_img_insert/INSERT,
--           bussola_img_read/SELECT, bussola_img_update/UPDATE).
