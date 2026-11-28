// ===== Queimem as Bruxas! — motor de jogo e IAs =====
var QB = (function () {
  var QS = ['doente', 'religioso', 'cetico', 'irmao', 'idoso', 'jovem', 'homem', 'mulher'];
  var QINFO = {
    doente: { label: 'Doentes', ask: 'Quantos doentes são lacaios?' },
    religioso: { label: 'Religiosos', ask: 'Quantos religiosos são lacaios?' },
    cetico: { label: 'Céticos', ask: 'Quantos céticos são lacaios?' },
    irmao: { label: 'Irmãos Barker', ask: 'Quantos irmãos Barker são lacaios?' },
    idoso: { label: 'Idosos', ask: 'Quantos idosos são lacaios?' },
    jovem: { label: 'Jovens', ask: 'Quantos jovens são lacaios?' },
    homem: { label: 'Homens', ask: 'Quantos homens são lacaios?' },
    mulher: { label: 'Mulheres', ask: 'Quantas mulheres são lacaios?' }
  };
  var CHARS = [
    { id: 0, name: 'Fran, A Louca', short: 'Fran', t: ['doente', 'religioso', 'mulher'], lines: ['Doente', 'Religiosa'], sex: 'F', key: 'fran' },
    { id: 1, name: 'Alex Barker', short: 'Alex', t: ['irmao', 'cetico', 'homem'], lines: ['Irmão', 'Cético'], sex: 'M', key: 'alex' },
    { id: 2, name: 'Ernest, Lenhador', short: 'Ernest', t: ['idoso', 'cetico', 'homem'], lines: ['Idoso', 'Cético'], sex: 'M', key: 'ernest' },
    { id: 3, name: 'Vó Glenda', short: 'Vó Glenda', t: ['idoso', 'doente', 'mulher'], lines: ['Idosa', 'Doente'], sex: 'F', key: 'glenda' },
    { id: 4, name: 'Dona Maria', short: 'Dona Maria', t: ['idoso', 'religioso', 'mulher'], lines: ['Idosa', 'Religiosa'], sex: 'F', key: 'maria' },
    { id: 5, name: 'Betty Barker', short: 'Betty', t: ['irmao', 'cetico', 'mulher'], lines: ['Irmã', 'Cética'], sex: 'F', key: 'betty' },
    { id: 6, name: 'Caco Barker', short: 'Caco', t: ['irmao', 'religioso', 'homem'], lines: ['Irmão', 'Religioso'], sex: 'M', key: 'caco' },
    { id: 7, name: 'Igor, O Bêbado', short: 'Igor', t: ['jovem', 'doente', 'homem'], lines: ['Jovem', 'Doente'], sex: 'M', key: 'igor' },
    { id: 8, name: 'Ned, O Coveiro', short: 'Ned', t: ['jovem', 'religioso', 'homem'], lines: ['Jovem', 'Religioso'], sex: 'M', key: 'ned' },
    { id: 9, name: 'Jane, A Criminosa', short: 'Jane', t: ['jovem', 'cetico', 'mulher'], lines: ['Jovem', 'Cética'], sex: 'F', key: 'jane' }
  ];
  // posições do vilarejo (3-4-3, hexagonal): 0-2 / 3-6 / 7-9
  var ADJ = [[1, 3, 4], [0, 2, 4, 5], [1, 5, 6], [0, 4, 7], [0, 1, 3, 5, 7, 8], [1, 2, 4, 6, 8, 9], [2, 5, 9], [3, 4, 8], [4, 5, 7, 9], [5, 6, 8]];
  var ALL = 1023;
  var TM = {};
  QS.forEach(function (q) { TM[q] = 0; CHARS.forEach(function (c) { if (c.t.indexOf(q) >= 0) TM[q] |= 1 << c.id; }); });

  function rnd() { try { if (typeof crypto !== 'undefined' && crypto.getRandomValues) { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; } } catch (e) {} return Math.random(); }
  function pop(x) { x = x - ((x >> 1) & 0x55555555); x = (x & 0x33333333) + ((x >> 2) & 0x33333333); return (((x + (x >> 4)) & 0x0F0F0F0F) * 0x01010101) >> 24; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }

  // layout: posOf[charId] = posição. nb[charId] = máscara de personagens vizinhos
  function makeLayout() {
    var order = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); // order[pos] = charId
    return layoutFrom(order);
  }
  function layoutFrom(order) {
    var posOf = []; order.forEach(function (c, p) { posOf[c] = p; });
    var nb = []; for (var c = 0; c < 10; c++) { var m = 0; ADJ[posOf[c]].forEach(function (p) { m |= 1 << order[p]; }); nb[c] = m; }
    return { order: order, posOf: posOf, nb: nb };
  }

  // opções legais para a Bruxa: vizinhos de lacaios vivos; se não houver, qualquer um livre
  function legalMask(nb, blessed, placed, burned, alive) {
    var cand = ALL & ~(1 << blessed) & ~placed & ~burned;
    if (!alive) return cand;
    var nm = 0; for (var c = 0; c < 10; c++) if (alive >> c & 1) nm |= nb[c];
    return (cand & nm) ? (cand & nm) : cand;
  }
  function bits(m) { var r = []; for (var c = 0; c < 10; c++) if (m >> c & 1) r.push(c); return r; }

  // hist[t] = {q, ans, burns:[{c,hit}]}. Enumera hipóteses (b, sequência) consistentes; Bruxa modelada como uniforme.
  function enumerate(nb, blessedKnown, hist) {
    var out = [], T = hist.length, bb = [], m = 0, t;
    for (t = 0; t < T; t++) { bb[t] = m; hist[t].burns.forEach(function (x) { m |= 1 << x.c; }); }
    var allBurned = m;
    var bl = blessedKnown != null ? [blessedKnown] : bits(ALL & ~allBurned);
    function rec(t, b, placed, alive, seq, w) {
      if (t === T) { out.push({ b: b, alive: alive, seq: seq, w: w }); return; }
      var opts = legalMask(nb, b, placed, bb[t], alive);
      var n = pop(opts), h = hist[t];
      for (var c = 0; c < 10; c++) {
        if (!(opts >> c & 1)) continue;
        var na = alive | (1 << c);
        if (h.q && pop(na & TM[h.q]) !== h.ans) continue;
        var a2 = na, ok = true;
        for (var i = 0; i < h.burns.length; i++) {
          var bit = 1 << h.burns[i].c;
          if (h.burns[i].hit) { if (!(a2 & bit)) { ok = false; break; } a2 &= ~bit; }
          else if (a2 & bit) { ok = false; break; }
        }
        if (!ok) continue;
        rec(t + 1, b, placed | (1 << c), a2, seq.concat(c), w / n);
      }
    }
    bl.forEach(function (b) { rec(0, b, 0, 0, [], 1); });
    return out;
  }
  function marginals(hyps) {
    var tot = 0, p = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pb = p.slice();
    hyps.forEach(function (h) { tot += h.w; for (var c = 0; c < 10; c++) { if (h.alive >> c & 1) p[c] += h.w; if (h.b === c) pb[c] += h.w; } });
    if (tot > 0) for (var c = 0; c < 10; c++) { p[c] /= tot; pb[c] /= tot; }
    return { alive: p, blessed: pb, total: tot };
  }
  function countQ(aliveMask, q) { return pop(aliveMask & TM[q]); }

  // ---------- IA da Bruxa ----------
  // true = estado real: {alive, placed, burned, blessed}; ctx.hist = histórico público dos turnos anteriores (completos)
  function witchChoose(level, layout, truth, histPrev, blessedKnownToPriest) {
    var opts = bits(legalMask(layout.nb, truth.blessed, truth.placed, truth.burned, truth.alive));
    if (level === 'easy' || opts.length === 1) return pick(opts);
    var hist = histPrev.concat([{ q: null, ans: null, burns: [] }]);
    var hyps = enumerate(layout.nb, blessedKnownToPriest, hist);
    var tot = 0; hyps.forEach(function (h) { tot += h.w; });
    var best = [], bs = -1e9;
    opts.forEach(function (c) {
      var na = truth.alive | (1 << c), s = 0;
      QS.forEach(function (q) {
        var a = countQ(na, q), mass = 0;
        hyps.forEach(function (h) { if (countQ(h.alive, q) === a) mass += h.w; });
        s += Math.log(mass / tot + 1e-9);
      });
      s += rnd() * 0.05;
      if (s > bs) { bs = s; best = [c]; }
    });
    return best[0];
  }

  // ---------- IA do Padre ----------
  function entropy(hyps, q) {
    var d = {}, tot = 0;
    hyps.forEach(function (h) { var a = countQ(h.alive, q); d[a] = (d[a] || 0) + h.w; tot += h.w; });
    var e = 0; for (var k in d) { var p = d[k] / tot; e -= p * Math.log(p); }
    return e;
  }
  function priestQuestion(level, layout, blessedKnown, histWithCurrent) {
    if (level === 'easy') return pick(QS);
    var hyps = enumerate(layout.nb, blessedKnown, histWithCurrent);
    var best = [], bs = -1;
    QS.forEach(function (q) { var e = entropy(hyps, q) + rnd() * 0.01; if (e > bs) { bs = e; best = [q]; } });
    return best[0];
  }
  // expectimax do último turno. aliveCount público; E = inocentes queimados. Devolve {v, c}
  function finalPlan(hyps, aliveCount, E) {
    var memo = {};
    function V(hs, burnedMask, hitMask, ac, e) {
      if (ac + e <= 1) return { v: 1, c: -1 };
      if (e >= 2) return { v: 0, c: -1 };
      var key = burnedMask + ':' + hitMask;
      if (memo[key]) return memo[key];
      var tot = 0; hs.forEach(function (h) { tot += h.w; });
      var best = { v: 0, c: -1 };
      if (tot > 0) for (var c = 0; c < 10; c++) {
        if (burnedMask >> c & 1) continue;
        var hit = [], miss = [], wh = 0, wm = 0;
        hs.forEach(function (h) {
          if (h.alive >> c & 1) { hit.push(h); wh += h.w; }
          else if (h.b === c) { /* Abençoado: derrota */ }
          else { miss.push(h); wm += h.w; }
        });
        if (wh === 0) continue; // nunca vale queimar quem não pode ser lacaio
        var v = (wh / tot) * V(hit, burnedMask | (1 << c), hitMask | (1 << c), ac - 1, e).v;
        if (wm > 0) v += (wm / tot) * V(miss, burnedMask | (1 << c), hitMask, ac, e + 1).v;
        if (v > best.v + 1e-12) best = { v: v, c: c };
      }
      return (memo[key] = best);
    }
    return V(hyps, 0, 0, aliveCount, E);
  }
  // decisão de queima. S: {turn, aliveCount, E, blessedKnown, burnedMask}
  function priestBurn(level, layout, S, histCur) {
    var hyps = enumerate(layout.nb, S.blessedKnown, histCur);
    if (!hyps.length) return -1;
    if (level === 'easy') {
      var mg = marginals(hyps), best = -1, bp = 0;
      for (var c = 0; c < 10; c++) if (!(S.burnedMask >> c & 1) && mg.alive[c] > bp) { bp = mg.alive[c]; best = c; }
      var th = S.turn === 4 ? 0.75 : 0.95;
      return bp >= th ? best : -1;
    }
    if (S.turn < 4) return -1; // paciência: vê o Abençoado e queima só no fim
    return finalPlan(hyps, S.aliveCount, S.E).c;
  }

  return { rnd: rnd, QS: QS, QINFO: QINFO, CHARS: CHARS, ADJ: ADJ, ALL: ALL, TM: TM, pop: pop, shuffle: shuffle, pick: pick, makeLayout: makeLayout, layoutFrom: layoutFrom,
    legalMask: legalMask, bits: bits, enumerate: enumerate, marginals: marginals, countQ: countQ, witchChoose: witchChoose, priestQuestion: priestQuestion, priestBurn: priestBurn, finalPlan: finalPlan };
})();
if (typeof module !== 'undefined') module.exports = QB;
