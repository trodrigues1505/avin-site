# Bússola de Jogo: como ligar (usando o mesmo Supabase do gt-avin)

A Bússola usa o **mesmo projeto Supabase e o mesmo login Google** do gt-avin. Não é preciso criar outro projeto nem configurar o Google de novo.
Como o gt-avin e o site ficam no mesmo domínio (`trodrigues1505.github.io`), quem entra em um já aparece logado no outro (a sessão fica no navegador, por domínio). A conta é a mesma nas duas ferramentas.

## 1. Criar as tabelas da Bússola
No Supabase: **SQL Editor › New query**, cole todo o `supabase/bussola.sql` e clique **Run**.
Todas as tabelas começam com `bussola_` e o script só mexe nelas. As tabelas do gt-avin (`profiles`, `missions` etc.) não são tocadas. Pode rodar mais de uma vez.

## 2. Autorizar o endereço da Bússola
**Authentication › URL Configuration › Redirect URLs** › **Add URL**:
`https://trodrigues1505.github.io/avin-site/apps/bussola/`
(Mantenha a que já existe do gt-avin. A **Site URL** não precisa mudar.)

## 3. Colar a configuração
Em `public/apps/bussola/supabase-config.js`, cole a **Project URL** e a chave **anon public** (Project Settings › API). São os mesmos valores que o gt-avin usa nos segredos `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Nunca use a `service_role`.
Suba para o GitHub; após o deploy a Bússola passa a pedir login.

## Próximas ferramentas com login
Repita o padrão: tabelas com prefixo próprio (`forja_`, `sfrpg_`...), RLS em todas, e um novo endereço em Redirect URLs. O login já está pronto.

## Testar sem Supabase
Abra `/apps/bussola/?demo=1` para ver com dados de exemplo (nada é salvo).

## Notas
- **Mapa e endereços**: OpenStreetMap (Leaflet) e Nominatim, sem chave nem custo.
- **Privacidade**: o endereço da mesa é visível a quem está logado. A posição do jogador é guardada com precisão de ~1 km. Mensagens só são lidas pelas duas pessoas (RLS), mas quem administra o Supabase tem acesso técnico ao banco.
