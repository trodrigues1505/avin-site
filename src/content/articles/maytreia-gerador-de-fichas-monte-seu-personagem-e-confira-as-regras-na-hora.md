---
title: "Gerador de Fichas de Maytréia: monte seu personagem e confira as regras na hora"
description: "Uma ferramenta no navegador para criar personagens de Maytréia: ela faz as contas, avisa quando uma regra do livro é quebrada e entrega a ficha pronta para imprimir."
date: 2026-12-04
author: "Thiago Rodrigues"
category: "Ferramentas"
tags: ["Maytreia", "Ferramentas", "Gerador de fichas"]
cover: "../../assets/posts/maytreia-edicao-de-homenagem-baixe-o-livro-em-pdf-wdmen.png"
coverAlt: "Um homem de casaco parado numa calçada cheia de pedestres ao pôr do sol, com uma espiral de luz dourada girando ao redor de sua mão aberta."
---

Criar um personagem de Maytréia tem muita conta. Há pontos de criação para distribuir em cada grupo, bônus que nascem das desvantagens, limites diferentes para talentos, planos e shiddis, e uma experiência que custa mais conforme o nível sobe. Fazer isso no papel funciona, mas basta um ponto fora do lugar para a ficha não fechar.

O **Gerador de Fichas** foi feito para tirar essa parte do caminho. Você escolhe, ele soma, e avisa quando algo não bate com o livro.

**[Abrir o Gerador de Fichas](https://trodrigues1505.github.io/avin-site/ferramentas/maytreia-gerador-de-fichas/)** · funciona no navegador, no computador ou no celular, sem cadastro.

## O que ele é

É uma ficha interativa de *Maytréia — Edição de Homenagem*. Cada campo do modelo de ficha virou um controle que calcula sozinho: os pontinhos das características, o nível de cada shiddi, a constituição, o saldo de bônus e de experiência. Tudo roda no seu navegador e as fichas ficam guardadas no seu aparelho.

## Como funciona

O gerador é dividido em seis abas, na ordem em que o personagem costuma nascer.

- **Ficha.** Nome, conceito, egrégora, saga, personalidade e retrato (arraste uma imagem, envie um arquivo ou cole com Ctrl+V). Aqui você escolhe a **Escola Iniciática** e a **Tendência**. Cada escolha concede um ponto gratuito, marcado com um anel, e as escolhas que mudam a criação, como os Dons da Escola, já entram nas contas.
- **Atributos.** Características e parada de dados. A constituição física e a psíquica são calculadas a partir das características.
- **Talentos.** Os três grupos, com os talentos que se compram por especialização (como Condução, Erudição, Línguas e Reinos) aceitando várias linhas, cada uma com o seu nível.
- **Poder.** Planos, shiddis, shakti, kharma e dharma. A shakti inicial é rolada em um d10 dentro do próprio gerador, e a rolagem fica registrada.
- **Vantagens.** Um catálogo com 104 vantagens e desvantagens, individuais e coletivas, com busca e filtro por categoria. O gerador soma o que cada desvantagem concede e o que cada vantagem consome.
- **Evolução.** Bônus, experiência e o registro de alterações da ficha.

## Três tipos de ponto

No topo da tela você escolhe em qual camada está marcando os pontos, e cada camada tem a sua forma e a sua cor:

- **Criação**: círculo dourado, os pontos iniciais do personagem.
- **Bônus**: losango azul, vindos das desvantagens e válidos na criação.
- **Experiência**: triângulo violeta, ganhos nas sessões.

Fora do modo de criação, o gerador mostra ao lado de cada estatística o custo do próximo ponto, em bônus ou em experiência. Dá para ver de relance o que uma melhoria vai custar antes de comprá-la.

## Ele confere o livro enquanto você monta

Esse é o coração da ferramenta. Em **Criação**, uma faixa no topo mostra quantos pontos ainda restam em cada grupo. O painel de validação lista erros e avisos, e cada item é um atalho que leva direto ao campo com problema. As abas também ganham um marcador quando há algo pendente.

Se uma alteração quebraria uma regra do livro, o gerador bloqueia a mudança e explica qual regra seria violada. Nos casos em que o próprio livro admite exceções, existe a opção **Exceção do Mestre**, que libera os limites de criação para aquela ficha e deixa a exceção anotada.

Há também uma tela chamada **Modelo × livro**, que mostra onde o modelo de ficha e o texto do livro divergem e como o gerador resolveu cada caso.

## Registro de alterações

Toda mudança de pontos, de regras e de experiência fica no registro da ficha. O histórico é encadeado: se alguém editar ou apagar partes dele fora do gerador, a ferramenta detecta e marca a ficha como inconsistente. O registro acompanha a ficha exportada, então o Mestre que recebe um arquivo vê o que mudou, quando mudou e se há violações em aberto.

## Salvar, importar e imprimir

- **Biblioteca.** O gerador guarda quantas fichas você quiser, com busca por nome, escola e tendência, além de duplicar, exportar e importar.
- **Iniciados da HQ.** Na Biblioteca, o botão **Iniciados (HQ)** adiciona de uma vez as oito fichas prontas dos personagens da HQ *Maytréia — Loja Aurora*, para você usar como exemplo ou como personagens prontos.
- **Exportar.** A ficha sai em **JSON** (para guardar ou levar a outro aparelho), em **PDF** ou em **PNG**, no layout A4 de uma página, pronto para imprimir.
- **Tema claro e escuro**, e desfazer com Ctrl+Z.

## Antes de usar

- **As fichas ficam no navegador.** Se você limpar os dados do navegador, elas somem. Exporte o JSON das fichas que importam para a sua campanha.
- **O PDF e o PNG precisam de internet** na hora de gerar, porque carregam duas bibliotecas de imagem naquele momento.
- **Ele não substitui o livro.** O gerador segue o texto da *Edição de Homenagem*, que você baixa [aqui](https://trodrigues1505.github.io/avin-site/artigos/maytreia-edicao-de-homenagem-baixe-o-livro-em-pdf/). Se você achar alguma divergência, me conte pela [página de contato](https://trodrigues1505.github.io/avin-site/contato/).

Todas as ferramentas do projeto ficam reunidas na [página de Ferramentas](https://trodrigues1505.github.io/avin-site/ferramentas/), onde o gerador tem o seu card.
