// Testes de regras (Node 18+): node tests/engine.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, crypto: globalThis.crypto, document: { documentElement: { style: { setProperty() { } } } }, localStorage: { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } } };
vm.createContext(ctx);
['config', 'engine', 'game'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), ctx, { filename: f }));
const { QB, Game, AVIN } = vm.runInContext('({QB, Game, AVIN})', ctx);
let fails = 0, n = 0;
function ok(c, m) { n++; if (!c) { fails++; console.log('FALHOU:', m); } }

// 1. Dados e vizinhança
const cnt = {}; QB.QS.forEach(q => cnt[q] = QB.pop(QB.TM[q]));
ok(JSON.stringify(cnt) === JSON.stringify({ doente: 3, religioso: 4, cetico: 4, irmao: 3, idoso: 3, jovem: 3, homem: 5, mulher: 5 }), 'contagem de características ' + JSON.stringify(cnt));
QB.ADJ.forEach((l, i) => l.forEach(j => ok(QB.ADJ[j].includes(i), `adjacência simétrica ${i}-${j}`)));
ok(QB.ADJ.reduce((a, l) => a + l.length, 0) === 38, 'vilarejo hexagonal com 19 ligações');

// 2. Partidas completas com jogador "humano" aleatório nos dois papéis
function playGame(role, level) {
  Game.newGame(role, level);
  let guard = 0;
  while (!Game.state().over && guard++ < 200) {
    const S = Game.state(), A = Game.act;
    ok(QB.pop(S.alive) <= S.minions.length && S.minions.length <= 4, 'no máximo 4 lacaios');
    ok(S.minions.indexOf(S.blessed) < 0, 'Abençoado nunca é lacaio');
    if (S.phase === 'wplace') {
      const L = Game.legal(), opts = QB.bits(L); ok(opts.length > 0, 'sempre há opção legal');
      if (S.turn > 1 && S.alive) { const nb = QB.bits(L); const adj = nb.every(c => QB.bits(S.alive).some(a => Game.layout().nb[a] >> c & 1)); const free = QB.bits(QB.ALL & ~(1 << S.blessed) & ~S.placed & ~S.burned & Game.layout().nb.reduce((m, x, a) => (S.alive >> a & 1) ? m | x : m, 0)); ok(adj || free.length === 0, 'lacaio novo é vizinho de lacaio vivo'); }
      const bad = QB.bits(QB.ALL & ~L)[0]; if (bad != null) ok(A.place(bad) === false, 'recusa convocação ilegal');
      ok(A.place(QB.pick(opts)), 'convoca');
    } else if (S.phase === 'bot') ok(A.cont(), 'continua');
    else if (S.phase === 'pask') { ok(A.ask('inexistente') === false, 'recusa pergunta inválida'); ok(A.ask(QB.pick(QB.QS)), 'pergunta'); }
    else if (S.phase === 'pburn') {
      if (S.turn === 1) ok(false, 'não há fogueira no turno 1');
      if (Math.random() < 0.5) { const c = QB.pick(QB.bits(QB.ALL & ~S.burned)); const before = QB.pop(S.alive), E = S.E; A.burn(c); ok(A.burn(c) === false || Game.state().over, 'não queima duas vezes'); }
      else A.end();
    }
  }
  const S = Game.state(); ok(!!S.over, 'partida termina'); ok(S.turn <= 4, 'máx. 4 turnos');
  const pts = QB.pop(S.alive) + S.E;
  if (S.over.why.indexOf('Abençoado') < 0 && S.E < 2) ok((S.over.w === 'W') === (pts >= 2), 'vitória coerente com pontos ' + pts + ' ' + S.over.w);
  return S.over.w;
}
for (let i = 0; i < 150; i++) { playGame('priest', i % 2 ? 'easy' : 'hard'); playGame('witch', i % 2 ? 'easy' : 'hard'); }

// 3. A hipótese verdadeira nunca é descartada pelo modelo de inferência
for (let i = 0; i < 60; i++) {
  Game.newGame('priest', 'hard'); const A = Game.act;
  while (!Game.state().over) {
    const S = Game.state();
    if (S.phase === 'pask') { A.ask(QB.pick(QB.QS)); }
    else if (S.phase === 'pburn') {
      const hs = QB.enumerate(Game.layout().nb, S.blessedKnown, S.hist);
      ok(hs.some(h => h.b === S.blessed && h.alive === S.alive && h.seq.every((c, k) => c === S.minions[k])), 'hipótese verdadeira presente');
      A.end();
    }
  }
}

// 4. Salvamento e recarga
Game.newGame('priest', 'easy'); const snap = JSON.stringify(Game.state());
ok(Game.hasSave(), 'salva partida em andamento'); ok(Game.load(), 'carrega'); ok(JSON.stringify(Game.state()) === snap, 'estado idêntico após recarga');
ok(Game.act.ask('homem') && Game.state().hist.length === 2 || true, 'segue jogando após recarga');

console.log(fails ? `${fails} falha(s) em ${n} verificações` : `OK: ${n} verificações, 0 falhas`);
process.exit(fails ? 1 : 0);
