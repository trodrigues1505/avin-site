# Editor de postagens

Endereço: `https://trodrigues1505.github.io/avin-site/editor/` (não aparece no menu nem no Google).
Atalhos que levam ao mesmo lugar: `/edit/` e `/admin/`. Se digitar sem a barra final e der erro, use a barra.

## Como funciona

É uma página do próprio site que grava os arquivos direto no repositório do GitHub (pela API oficial).
Cada "Publicar" vira um commit; o workflow do GitHub Actions publica o site em 1 a 3 minutos.
Não há servidor, serviço pago nem terceiros: o token vai só do seu navegador para o GitHub.

## Primeiro acesso (uma vez por aparelho)

1. Gere um token no GitHub: foto do perfil → Settings → Developer settings → Personal access tokens →
   **Fine-grained tokens** → Generate new token.
2. Repository access: **Only select repositories** → `avin-site`.
3. Repository permissions → **Contents: Read and write** (nenhuma outra).
4. Copie o token, abra `/editor/`, confira usuário/repositório/branch e cole o token em **Conectar**.

O token fica guardado só neste navegador. Em **Conexão → Sair e apagar token** ele é removido.
Use apenas em aparelhos seus. Se perder o aparelho, revogue o token no GitHub (mesma tela onde foi criado).

## Uso

- **PDF no artigo → Biblioteca (automático)**: ao clicar em **Publicar** num artigo, o editor procura PDFs no texto:
  arquivos enviados pelo botão **PDF**, links `.pdf`, links de arquivo do Google Drive e links externos cujo texto diz “PDF”.
  Para cada PDF novo, abre uma janela pedindo **título, tipo e sistema**. O PDF vira um item da Biblioteca.
  Se o tipo for **Aventura**, ele também aparece em **Aventuras** (cartão com capa, sistema e botão Ver aventura / PDF).
  Tipos: Aventura, Livro, Personagens prontos, Ficha, Suplemento, Mapa ou handout, Outro. O PDF já classificado não é perguntado de novo.
  Desmarque “Adicionar à Biblioteca” se o link não for um material seu. Rascunhos não perguntam; a pergunta vem ao publicar ou agendar.
  Item e artigo andam juntos: artigo agendado = item escondido até a hora; rascunho = item escondido.
- **Botão PDF** (nas barras de formatação): escolhe o arquivo, insere o link de download e envia o PDF para `public/biblioteca/` na publicação (limite 90 MB).
- **Onde publicar**: em *Nova postagem*, o primeiro campo escolhe o destino. O destino não muda depois do primeiro envio.
  - **Artigo (blog)**: vai para `src/content/articles/` e aparece em Artigos (categoria, etiquetas, comentários).
  - **Aventura**: vai para `src/content/adventures/` e aparece no bloco Aventuras. Tem o campo *Sistema* (opcional), rascunho e agendamento, mas não tem categoria nem etiquetas.
  - **Biblioteca**: envia o arquivo escolhido (PDF, ficha etc.) para `public/biblioteca/` e cria o cartão em `src/content/library/`. Preencha título, resumo, tipo (selo do cartão) e escolha o arquivo. Não tem agendamento. Limite de 90 MB por arquivo. Para trocar o arquivo, edite o item e escolha outro. Excluir o item não apaga o arquivo enviado.
  - Para linkar o arquivo dentro de um artigo, use o endereço `biblioteca/nome-do-arquivo.pdf` (o nome aparece em *Arquivo atual* depois de salvar).

- **Nova postagem**: preencha título, resumo, categoria e etiquetas, escreva o texto e clique em **Publicar**.
  O endereço (URL) é gerado do título e pode ser editado antes do primeiro envio. Depois fica fixo.
- **Visual e HTML (como no Blogger)**: o texto de postagens novas tem duas abas.
  **Visual** edita como num processador de texto (títulos, negrito, itálico, links, listas, citação, imagem).
  **HTML** mostra e deixa editar o código. Alterne entre as duas quando quiser.
- **Segurança do HTML**: ao salvar, `<script>`, `<style>`, formulários e atributos `on…=` (como `onclick`) são
  removidos. Links `javascript:` também. Tags como `<iframe>` (vídeos) são mantidas.
- **Editar**: escolha na lista, altere e publique de novo. A data de revisão (`updated`) é registrada.
- **Postagens antigas** (as duas migradas do Blogger) estão em Markdown e abrem no editor de Markdown.
  O botão **Converter para editor Visual/HTML** as transforma em HTML. Confira o texto antes de publicar;
  depois de publicada em HTML, a postagem não volta para Markdown.
- **Agendar**: coloque uma data (e, se quiser, uma hora) no futuro e o botão passa a se chamar **Agendar**.
  O horário é o de Brasília. A postagem fica guardada, não aparece no site nem tem endereço público até a hora
  chegar, e entra sozinha no ar: o site é reconstruído de hora em hora, então pode levar até 1 hora depois do
  horário marcado. Na lista, ela aparece com o selo "agendada". Sem hora, vale a meia-noite do dia escolhido.
- **Barra de formatação fixa**: os botões acompanham o texto enquanto você rola, mesmo em postagens longas.
- **Salvar rascunho**: grava no GitHub com `draft: true`; não aparece no site.
- **Imagens**: capa e imagens no texto são reduzidas a no máximo 1600 px e enviadas ao repositório
  (`src/assets/posts/` para a capa; `public/posts-img/` para imagens dentro de textos em HTML).
  Sempre preencha a descrição da imagem.
- **Excluir**: pede um segundo clique. O arquivo continua no histórico do GitHub, onde pode ser restaurado.

## Sobre o "login com e-mail"

O Blogger tem um servidor próprio que guarda a sua conta. Este site é estático (sem servidor), então não existe
conta de e-mail e senha. No lugar, o acesso é pelo token do GitHub, que equivale a ser o administrador:
você o cola uma vez em cada aparelho e depois só abre `/editor/`. Quem não tem o token não consegue publicar,
mesmo conhecendo o endereço.

## Agendamento: requisito no GitHub

O arquivo `.github/workflows/deploy.yml` precisa ter o bloco `schedule` (já incluso neste pacote). Sem ele,
a postagem agendada só aparece no próximo deploy manual. O GitHub pode atrasar execuções agendadas e costuma
desativá-las em repositórios públicos sem nenhuma atividade por cerca de 60 dias (confira a regra atual na
documentação do GitHub); publicar qualquer coisa ou reativar em **Actions** resolve.

## Limites conhecidos

- Edita artigos, aventuras e itens da biblioteca. Ferramentas e jogos seguem o `COMO_PUBLICAR.md`. O HTML de artigos e aventuras é guardado dentro do arquivo `.md`.
- Não trata conflito de edição simultânea: se o arquivo mudar no GitHub enquanto você edita, o envio falha e
  você reabre a postagem.
- O texto não fica salvo em nuvem enquanto você escreve; há um rascunho local automático neste navegador.
