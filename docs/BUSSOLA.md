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
- **Privacidade**: na tela, rua/número/CEP só para o narrador e jogador aceito (banco: ver seção 5, migration aplicada em 23/12/2026); no card de divulgação vai só local + bairro/cidade. Favoritos, bloqueios e preferências de aviso ficam na tabela de leitura do próprio dono; a lista de espera fica no perfil (o narrador precisa ver a fila), legível por logados via API. Foto de perfil e capa ficam em bucket de leitura pública. A posição pública do jogador é guardada com precisão de ~1 km + bairro/cidade; o ponto exato e o endereço completo da posição ficam só na tabela de leitura do dono (RLS só ele), e as distâncias dele calculam do exato. Mensagens só são lidas pelas duas pessoas (RLS), mas quem administra o Supabase tem acesso técnico ao banco.

## 5. Confiança: endereço privado e denúncias (migration preparada)
`supabase/bussola-confianca.sql` cria `bussola_enderecos` (rua/número/CEP/pin
exato só para o narrador e jogador aceito; os demais veem bairro/cidade e pin
aproximado de ~1 km) e `bussola_denuncias` (quem denuncia insere e lê as
próprias). O script faz backfill e limpa os campos exatos do registro público
das mesas existentes. A migration foi aprovada e aplicada em 23/12/2026 (verificação: 0 mesas com
endereço exato público). Falha ao guardar o exato nunca republica o endereço:
a mesa fica sanitizada e o narrador edita de novo. Perfis antigos com posição
exata pública são arredondados ao abrir o app (exato preservado na leitura do
dono); `supabase/bussola-posicao-publica.sql` limpa o restante do banco e
aguarda aprovação nomeada.

## Notas das levas de 23/12/2026
- **Localização**: caminho principal é o endereço completo (CEP/rua/número/
  bairro/cidade-UF, ViaCEP, candidatos com selo de precisão sem autopick,
  mini-mapa com pin arrastável e "É aqui, salvar"), acessível do banner, do
  perfil e da falha do GPS. O ponto exato fica só na leitura do dono; o
  perfil público segue ~1 km + bairro/cidade. GPS com alta precisão, 20 s,
  segunda tentativa acompanhando o sinal e erro específico por causa
  (bloqueado no navegador × timeout × sem sinal). Posição sem data,
  imprecisa (>2 km) ou antiga (>30 dias) ganha aviso "Não é aqui? Corrigir".
- **Perto de você**: raio 5/10/25/50 km ou todas, cidade/bairro/distância no
  cartão, vazio honesto com a mesa mais próxima e ação de ampliar.
- **Avisos**: dentro do app ao abrir (mesa nova no raio, vaga em favorita,
  primeiro da lista de espera, sessão em até 48 h). Não há push nem e-mail.
- **Favoritos, bloqueio e lista de espera** vivem no perfil da pessoa
  (sem migration): bloqueado some de mesas/jogadores/mensagens para quem
  bloqueou; a fila é derivada dos perfis e o narrador a vê na mesa.
- **Calendário**: botão no detalhe baixa `.ics` da próxima sessão
  (semanal/quinzenal com recorrência; mensal só a próxima, sem regra errada),
  com lembrete 3 h antes e endereço conforme a permissão de quem baixa.
