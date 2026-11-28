// ===== Tutorial interativo: partida guiada de 2 turnos (dados puros + estado do passo) =====
// Adaptação didática declarada: aqui a Bruxa segue lacaios pré-definidos, para a lição funcionar sempre igual.
var Tutorial = (function () {
  var I = -1;
  // vilarejo (posições 0..9): Jane, Glenda, Igor, Ernest, Fran, Maria, Betty, Ned, Caco, Alex. Abençoado: Ned. Lacaios: Caco, depois Alex.
  var SC = { order: [9, 3, 7, 2, 0, 4, 5, 8, 6, 1], blessed: 8, script: [6, 1], tutorial: true };
  var SAFE = ['closemodal', 'closeback', 'mute', 'log', 'fs', 'zin', 'zout', 'zfit', 'set', 'modal', 'inspect', 'hintsbox', 'tutnext', 'tutexit', 'tutdone', 'menu'];
  var STEPS = [
    { t: 'Bem-vindo, Padre', x: 'A Bruxa escondeu <b>4 lacaios</b> entre estas 10 pessoas. Sua missão é descobrir quem são e mandá-los para a fogueira, sem queimar inocentes. Vamos praticar uma partida guiada de 2 turnos. <i>Só aqui, no tutorial, os lacaios já vêm definidos, para a lição ser sempre a mesma.</i>', btn: 'Começar' },
    { t: 'O vilarejo', hl: '#village', x: 'Cada cartão é uma pessoa, com duas características e o sexo. Cartões encostados são <b>vizinhos</b>: os lacaios da Bruxa sempre formam um grupo de vizinhos.' },
    { t: 'Lacaios na mesa', hl: '.hud-s .cnt:first-child', x: 'A Bruxa acabou de baixar o 1º lacaio, virado para baixo. Você não sabe quem é. Este contador mostra quantos lacaios ela tem vivos.' },
    { t: 'Turno 1: sua primeira pergunta', hl: '.qs [data-v=homem]', wait: { a: 'ask', v: 'homem' }, x: 'Toda pergunta é “Quantos ___ são lacaios?”. Toque em <b>Homens</b>.' },
    { t: 'Leia a resposta', hl: '.answers', x: 'A resposta foi <b>1 de 1</b>: o único lacaio é homem. Repare no “de 1”: a resposta só vale para os lacaios que estavam na mesa <b>naquele momento</b>. No turno 1 não há fogueira, então o turno já acabou.' },
    { t: 'Turno 2', hl: '.steps', x: 'A Bruxa baixou o 2º lacaio, que precisa ser vizinho do primeiro. Cada turno tem duas partes: <b>1 · Pergunta</b> e depois <b>2 · Fogueira</b>.' },
    { t: 'Pergunte de novo', hl: '.qs [data-v=irmao]', wait: { a: 'ask', v: 'irmao' }, x: 'Toque em <b>Irmãos Barker</b>.' },
    { t: 'Dois de dois', hl: '.answers', x: '<b>2 de 2</b>: os dois lacaios são irmãos Barker (Alex, Betty ou Caco). E o 1º é homem, pela resposta do turno 1. Ligamos as dicas: a <b>%</b> em cada cartão é a chance de ser lacaio.' },
    { t: 'Travou? Peça ajuda', hl: '[data-a=modal][data-v=know]', wait: { a: 'modal', v: 'know' }, x: 'Toque em <b>O que sei até agora</b>. Ele resume as pistas e separa os candidatos.' },
    { t: 'Como deduzir', x: 'O 1º lacaio é homem e Barker: <b>Alex ou Caco</b>. O 2º é Barker e vizinho do 1º. Se o 1º é Caco, o 2º é Alex. Se o 1º é Alex, o 2º é Betty ou Caco. Em todos os casos <b>Alex é lacaio</b>: 100%.', btn: 'Entendi' },
    { t: 'Escolha o alvo', hl: '.card[data-c="1"]', wait: { a: 'card', v: '1' }, x: 'Agora a fogueira. Toque no cartão do <b>Alex Barker</b> para selecioná-lo.' },
    { t: 'Acenda a fogueira', hl: '[data-a=burn1]', wait: { a: 'burn1' }, x: 'Toque em <b>Queimar Alex</b>.' },
    { t: 'Confirme', hl: '[data-a=burn]', wait: { a: 'burn', v: '1' }, x: 'Confirme. Numa partida normal, queimar um inocente dá 1 ponto à Bruxa (com 2 ela vence). Aqui você tem certeza.' },
    { t: 'Era lacaio!', final: true, x: 'Alex sai da mesa da Bruxa. Você praticou o ciclo completo: <b>perguntar, interpretar, queimar</b>. No jogo de verdade são 4 turnos. Se você não queimar ninguém até o fim do turno 3, vê quem é o <b>Abençoado</b> (queimá-lo faz você perder na hora). A Bruxa vence com 2 pontos: lacaios vivos no fim + inocentes queimados. Use ⚑ e ✓ para anotar suas suspeitas.' }
  ];
  function match(a, v) { var w = I >= 0 && STEPS[I].wait; return !!w && w.a === a && (w.v == null || String(w.v) === String(v)); }
  return {
    scenario: function () { return { order: SC.order.slice(), blessed: SC.blessed, script: SC.script.slice(), tutorial: true }; },
    start: function () { I = 0; }, stop: function () { I = -1; },
    active: function () { return I >= 0; }, step: function () { return STEPS[I]; },
    progress: function () { return { i: I, n: STEPS.length }; },
    showHints: function () { return I >= 7; },
    next: function () { I++; if (I >= STEPS.length) I = -1; },
    allow: function (a, v) { if (I < 0 || SAFE.indexOf(a) >= 0) return true; return match(a, v); },
    onAction: function (a, v) { if (match(a, v)) { I++; return true; } return false; }
  };
})();
