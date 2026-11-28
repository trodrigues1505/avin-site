// ===== Fluxo da partida (estado + regras de turno). Não conhece DOM, CSS, som ou câmera. =====
var Game = (function () {
  var S = null, L = null, subs = [];
  var KEY = AVIN.storagePrefix + 'save.v' + AVIN.saveVersion;
  var FLOW = {};

  function on(f) { subs.push(f); }
  function emit(t, d) { subs.forEach(function (f) { try { f(t, d || {}); } catch (e) { console.error(e); } }); }
  function bit(m, c) { return (m >> c) & 1; }
  function nm(c) { return '<b>' + QB.CHARS[c].short + '</b>'; }
  function log(t, h) { S.log.push({ t: t, h: h }); }
  function cur() { return S.hist[S.hist.length - 1]; }

  function save() { try { if (S && S.tutorial) return; if (S && !S.over) localStorage.setItem(KEY, JSON.stringify(S)); else localStorage.removeItem(KEY); } catch (e) { } }
  function hasSave() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }
  function load() {
    try {
      var j = JSON.parse(localStorage.getItem(KEY));
      if (!j || j.v !== AVIN.saveVersion || !j.order || j.order.length !== 10) return false;
      S = j; L = QB.layoutFrom(S.order); return true;
    } catch (e) { return false; }
  }

  function newGame(role, level, opts) {
    opts = opts || {};
    S = { v: AVIN.saveVersion, role: role, level: level, order: opts.order || QB.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), blessed: opts.blessed != null ? opts.blessed : Math.floor(QB.rnd() * 10), script: opts.script || null, tutorial: !!opts.tutorial,
      placed: 0, alive: 0, burned: 0, E: 0, turn: 1, phase: '', hist: [], blessedKnown: null, burnedAny: false,
      minions: [], marks: {}, log: [], over: null, results: {}, next: null };
    L = QB.layoutFrom(S.order);
    log('h', 'Turno 1');
    if (role === 'witch') log('i', 'Sorteio: o Abençoado é ' + nm(S.blessed) + ' (nunca pode ser lacaio).');
    emit('new'); emit('turn', { turn: 1 });
    startTurn(); save();
  }

  function startTurn() {
    if (S.role === 'witch') { S.phase = 'wplace'; return; }
    var c = S.script ? S.script[S.minions.length] : QB.witchChoose(S.level, L, { alive: S.alive, placed: S.placed, burned: S.burned, blessed: S.blessed }, S.hist, S.blessedKnown);
    place(c, false); askPhase();
  }
  function place(c, human) {
    S.alive |= 1 << c; S.placed |= 1 << c; S.minions.push(c);
    log('i', human ? 'Você convocou ' + nm(c) + ' como lacaio.' : 'A Bruxa baixou um marcador virado para baixo.');
    emit('place', { c: c, human: human });
  }
  function askPhase() {
    S.hist.push({ q: null, ans: null, burns: [] });
    if (S.role === 'priest') { S.phase = 'pask'; return; }
    var q = QB.priestQuestion(S.level, L, S.blessedKnown, S.hist);
    answer(q, false); S.phase = 'bot'; S.next = 'burnPhase';
  }
  function answer(q, human) {
    var h = cur(); h.q = q; h.ans = QB.countQ(S.alive, q);
    log('q', (human ? 'Você: ' : 'Padre: ') + QB.QINFO[q].ask + ' → <b>' + h.ans + '</b>');
    emit('question', { q: q, ans: h.ans, human: human });
  }
  FLOW.burnPhase = function () {
    if (S.turn === 1) { endTurn(); return; }
    if (S.role === 'priest') { S.phase = 'pburn'; return; }
    var x = QB.priestBurn(S.level, L, { turn: S.turn, aliveCount: QB.pop(S.alive), E: S.E, blessedKnown: S.blessedKnown, burnedMask: S.burned }, S.hist);
    if (x < 0) { log('i', 'O Padre não queima ninguém neste turno.'); emit('noburn'); endTurn(); return; }
    burn(x, false);
    if (S.over) return;
    S.phase = 'bot'; S.next = 'burnPhase';
  };
  function burn(x, human) {
    S.burned |= 1 << x; S.burnedAny = true;
    var who = human ? 'Você' : 'O Padre';
    if (x === S.blessed) {
      log('b', who + ' queimou ' + nm(x) + ': era o <b>Abençoado</b>!'); emit('burn', { c: x, result: 'blessed' });
      finish('W', 'O Abençoado foi queimado.'); return;
    }
    var hit = bit(S.alive, x) === 1;
    cur().burns.push({ c: x, hit: hit }); S.results[x] = hit ? 'hit' : 'miss';
    if (hit) { S.alive &= ~(1 << x); log('b', who + ' queimou ' + nm(x) + ': <b>era lacaio!</b>'); }
    else { S.E++; log('b', who + ' queimou ' + nm(x) + ': <b>inocente</b> (+1 ponto da Bruxa).'); }
    emit('burn', { c: x, result: hit ? 'hit' : 'miss' });
    if (!hit && S.E >= 2) finish('W', 'Dois inocentes queimados dão 2 pontos à Bruxa.');
  }
  function endTurn() {
    if (S.turn === 3 && !S.burnedAny) {
      S.blessedKnown = S.blessed;
      log('i', S.role === 'witch' ? 'Ninguém foi queimado: o Padre vê o Abençoado (' + nm(S.blessed) + ').' : 'Ninguém foi queimado: você vê o Abençoado, ' + nm(S.blessed) + '.');
      emit('blessedSeen', { c: S.blessed });
    }
    if (S.turn === 4) {
      var al = QB.pop(S.alive), s = al + S.E;
      finish(s >= 2 ? 'W' : 'P', s >= 2 ? 'Sobraram ' + al + ' lacaio(s) vivo(s) + ' + S.E + ' inocente(s) queimado(s) = ' + s + ' pontos.' : 'Só ' + s + ' ponto(s) para a Bruxa: lacaios vivos + inocentes queimados.');
      return;
    }
    S.turn++; log('h', 'Turno ' + S.turn); emit('turn', { turn: S.turn });
    startTurn();
  }
  function finish(w, why) { S.over = { w: w, why: why }; S.phase = 'over'; emit('over', S.over); }

  // ---- ações do jogador (retornam false se ilegais) ----
  function legal() { return S && S.role === 'witch' && S.phase === 'wplace' ? QB.legalMask(L.nb, S.blessed, S.placed, S.burned, S.alive) : 0; }
  function act(fn) { var r = fn(); if (r !== false) save(); return r !== false; }
  var A = {
    ask: function (q) { return act(function () { if (S.phase !== 'pask' || QB.QS.indexOf(q) < 0) return false; answer(q, true); FLOW.burnPhase(); }); },
    place: function (c) { return act(function () { if (!bit(legal(), c)) return false; place(c, true); askPhase(); }); },
    cont: function () { return act(function () { if (S.phase !== 'bot') return false; var f = FLOW[S.next]; S.next = null; f(); }); },
    burn: function (c) { return act(function () { if (S.phase !== 'pburn' || S.turn < 2 || bit(S.burned, c)) return false; burn(c, true); }); },
    end: function () { return act(function () { if (S.phase !== 'pburn') return false; endTurn(); }); },
    mark: function (c, v) { if (!S || bit(S.burned, c)) return false; if (v) S.marks[c] = v; else delete S.marks[c]; save(); return true; }
  };
  function probs() {
    if (!S || S.phase === 'wplace' || S.phase === 'over' || !S.hist.length) return null;
    return QB.marginals(QB.enumerate(L.nb, S.blessedKnown, S.hist)).alive;
  }
  return { on: on, state: function () { return S; }, layout: function () { return L; }, newGame: newGame, load: load, hasSave: hasSave, legal: legal, probs: probs, act: A, bit: bit };
})();
