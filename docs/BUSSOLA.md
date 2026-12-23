# Bússola de Aventuras: como ligar (usando o mesmo Supabase do gt-avin)

A Bússola de Aventuras usa o **mesmo projeto Supabase e o mesmo login Google** do gt-avin. Não é preciso criar outro projeto nem configurar o Google de novo.
Como o gt-avin e o site ficam no mesmo domínio (`trodrigues1505.github.io`), quem entra em um já aparece logado no outro (a sessão fica no navegador, por domínio). A conta é a mesma nas duas ferramentas.

## 1. Criar as tabelas da Bússola
No Supabase: **SQL Editor › New query**, cole todo o `supabase/bussola.sql` e clique **Run**.
Todas as tabelas começam com `bussola_` e o script só mexe nelas. As tabelas do gt-avin (`profiles`, `missions` etc.) não são tocadas. Pode rodar mais de uma vez.

## 2. Ligar o armazenamento de imagens (foto de perfil e capa da aventura)
No Supabase: **SQL Editor › New query**, cole todo o `supabase/bussola-imagens.sql` e clique **Run**.
Ele cria o bucket `bussola-imagens` (leitura pública, limite de 2 MB por arquivo, só JPEG/PNG/WebP) e as regras: cada pessoa só envia, troca e apaga imagens dentro da própria pasta. Pode rodar mais de uma vez. No fim do arquivo há duas consultas de verificação com o resultado esperado.
Sem esse passo o resto da Bússola funciona; só o envio de foto/capa mostra um aviso claro e mantém o formulário aberto.

## 3. Autorizar o endereço da Bússola
**Authentication › URL Configuration › Redirect URLs** › **Add URL**:
`https://trodrigues1505.github.io/avin-site/apps/bussola/`
(Mantenha a que já existe do gt-avin. A **Site URL** não precisa mudar.)

## 4. Colar a configuração
Em `public/apps/bussola/supabase-config.js`, cole a **Project URL** e a chave **anon public** (Project Settings › API). São os mesmos valores que o gt-avin usa nos segredos `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Nunca use a `service_role`.
Suba para o GitHub; após o deploy a Bússola passa a pedir login.

## Próximas ferramentas com login
Repita o padrão: tabelas com prefixo próprio (`forja_`, `sfrpg_`...), RLS em todas, e um novo endereço em Redirect URLs. O login já está pronto.

## Testar sem Supabase
Abra `/apps/bussola/?demo=1` para ver com dados de exemplo (nada é salvo no servidor; foto/capa escolhidas ficam só na sessão).
Link direto para uma aventura: `/apps/bussola/?mesa=<id>` abre direto no detalhe após o login.

## Notas
- **Mapa e endereços**: OpenStreetMap (Leaflet) e Nominatim, sem chave nem custo; CEP pelo ViaCEP. A busca é estruturada (rua, número, bairro, cidade/UF), mostra candidatos com selo de precisão e exige confirmar o pin no mapa antes de salvar.
- **Mesmo endereço, dias diferentes**: aventuras presenciais no mesmo local dividem um pin só, com contador e card de resumo ao passar o mouse/tocar. Salvar outra aventura no mesmo local e mesmo dia é bloqueado (quinzenal/mensal só avisa, porque pode alternar).
- **Divulgar**: o botão no detalhe gera um card-imagem 1080×1350 com capa, descrição curta e link direto, mais legenda pronta para WhatsApp/Facebook/X/Telegram/Instagram.
- **Privacidade**: o endereço da mesa é visível a quem está logado; no card de divulgação vai só local + bairro/cidade. Foto de perfil e capa ficam em bucket de leitura pública. A posição do jogador é guardada com precisão de ~1 km. Mensagens só são lidas pelas duas pessoas (RLS), mas quem administra o Supabase tem acesso técnico ao banco.
