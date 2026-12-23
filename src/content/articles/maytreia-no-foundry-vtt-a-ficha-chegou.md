---
title: "Maytréia no Foundry VTT: a ficha chegou"
description: "Maytréia no Foundry VTT"
date: 2026-12-14
updated: 2026-12-23
author: "Thiago Rodrigues"
category: "Material"
tags: ["Maytréia","Foundry"]
cover: "../../assets/posts/maytreia-no-foundry-vtt-a-ficha-chegou-nc8id.png"
coverAlt: "Capa de Maytréia no Foundry VTT: a ficha chegou"
format: "html"
---

<p data-lfile-container="23a0f556-d435-4d9e-bbfc-5eed5b0ca203" data-pm-slice="1 1 []">Maytréia agora tem um sistema próprio para o Foundry VTT, com a ficha de personagem desenhada à imagem do Gerador de Fichas que já usamos nas mesas.</p>

<p>Jogar kharma e iluminação pela internet sempre exigiu improviso: planilhas, fichas em PDF, dados rolados fora da tela e contas de margem feitas de cabeça. A ideia desta versão é tirar esse atrito. A ficha conhece as regras do livro, as Escolas e Tendências viram itens que você arrasta para o personagem, e o teste de d10 com margem de sucesso acontece em um clique, com o resultado no chat para a mesa inteira ver.</p>

<h2>A ficha</h2>

<p>O personagem é o protagonista da tela. No topo ficam o retrato, o nome, os dados de identidade (jogador, idade, conceito, saga, egrégora, personalidade) e dois cartões com a Escola e a Tendência escolhidas, cada uma com seu emblema e um trecho do texto do livro. Logo abaixo, a Constituição Física (CF) e a Constituição Psíquica (CP) com a conta de cada uma, a defesa e o seletor de camada dos pontos.</p>

<p>O conteúdo fica em seis abas:</p>

<ul><li><strong>Ficha:</strong> paradas de dados, as doze características e os talentos, com o custo em XP do próximo ponto ao lado de cada um.</li><li><strong>Espírito:</strong> planos, shiddis, Shakti, kharma e, só para o Mestre, o Dharma.</li><li><strong>Equipamento:</strong> armas, proteções e itens.</li><li><strong>Vantagens:</strong> vantagens e desvantagens, com o total de pontos conferido contra o limite de 12.</li><li><strong>História:</strong> passado, presente, futuro e notas.</li><li><strong>Evolução:</strong> saldo de XP e uma auditoria dos pontos de criação por grupo.</li></ul>

<p>Os pontos aparecem como bolinhas de três cores: criação, bônus e experiência. Um “pincel” no topo escolhe em qual camada o clique grava o ponto, e assim a ficha mostra de onde veio cada nível. Pontos concedidos pela Escola ou pela Tendência aparecem em cinza e não são editáveis.</p>

<h2>Itens que se arrastam</h2>

<p>O sistema traz cinco compêndios prontos: Escolas Iniciáticas, Tendências, Talentos, Vantagens e Desvantagens, e Armas, Proteções e Equipamento. Basta arrastar o item para a ficha.</p>

<ul><li><strong>Escola e Tendência</strong> são únicas: ao soltar uma nova, ela substitui a anterior. A Escola concede +1 no shiddi correspondente e a Tendência, +1 no plano.</li><li><strong>Talentos:</strong> todo personagem novo já nasce com os 30 talentos do livro, e os especializáveis (como Condução, Erudição, Reinos e Línguas) aceitam novas linhas.</li><li><strong>Armas</strong> trazem dano, talento usado, capacidade e CdT, e ganham um botão de ataque.</li><li><strong>Vantagens e desvantagens</strong> (98 no total, 23 delas coletivas) entram na contagem de pontos automaticamente.</li></ul>

<p>Cada item tem a própria ficha, com emblema e o texto explicativo completo, e qualquer imagem pode ser trocada pela sua.</p>

<h2>Rolagem no chat</h2>

<p>Clicar no nome de uma característica, talento, parada, shiddi ou plano abre o diálogo de teste. Lá você escolhe a parada de dados, até dois componentes para a margem, a circunstância (de Simples +2 a Difícil −2), um ajuste extra e dados adicionais, como os do Dom da Escola.</p>

<p>O sistema rola os d10 e aplica as regras do livro: dado menor ou igual à margem é sucesso, o 10 sempre falha, o 1 sempre acerta e concede outro d10. O cartão no chat mostra a margem, cada dado colorido (sucesso, falha, 1 e 10, dados extras), a intensidade do resultado e a falha crítica quando há. Nas armas, o botão de dado já calcula o dano: força, sucessos e dano da arma nas armas brancas, e sucessos mais dano vezes o número de tiros nas de fogo. Os dados passam pelo motor do Foundry, então módulos como o Dice So Nice funcionam normalmente. A iniciativa é 1d10 mais Raciocínio dividido por 100.</p>

<h2>Como instalar e o que ainda falta</h2>

<p>Por enquanto a instalação é manual: descompacte a pasta <code spellcheck="false" autocorrect="off" autocapitalize="off">maytreia</code> em <code spellcheck="false" autocorrect="off" autocapitalize="off">Data/systems/</code> do seu Foundry (ou envie para a pasta <code spellcheck="false" autocorrect="off" autocapitalize="off">systems</code> do seu servidor hospedado), reinicie e crie um mundo escolhendo o sistema Maytréia. O sistema foi escrito para as versões 12 a 14 do Foundry.</p>

<p><a href="https://drive.google.com/file/d/1gaKhrdbp2pIhB1ULqX8g5S4N08fR4uY5/view?usp=sharing">Baixe a ficha aqui.</a></p>

<p>Esta é a versão 0.1.1, revisada contra o livro e o Gerador de Fichas: o Dom da Escola aparece com o texto integral, a CF e a CP mostram a conta (criação, bônus e experiência, mais 5) e o −2 de quem está com 4 ou menos entra sozinho na rolagem, a Defesa virou teste de verdade (Perícia, margem Reflexos + Esquiva, absorvendo sucessos + Físico + proteção), e Fama nível 1 e Registros agora pedem o grupo e a área/tipo na ficha do item. Os compêndios foram conferidos item a item: 7 Escolas, 4 Tendências, 30 Talentos, 98 Vantagens e Desvantagens e 21 itens de equipamento.</p>

<p>Ela ainda está em teste: a revisão foi feita no código, nos compêndios e numa ficha de exemplo fora do Foundry; a instalação e a rolagem ao vivo no chat seguem para confirmar numa mesa de verdade. Limitações já conhecidas:</p>

<ul><li>O Dharma só aparece na ficha para o Mestre, mas o valor continua nos dados do personagem e um jogador técnico conseguiria lê-lo.</li><li>Os emblemas das Escolas e Tendências são símbolos originais. As ilustrações do projeto podem entrar numa próxima versão.</li></ul>

<p>Se você testar na sua mesa e encontrar um erro ou uma regra calculada de forma diferente do livro, conte nos comentários.</p>
