const QB = require('../js/engine.js');
// simula partida completa bot x bot
function play(wl, pl) {
  const layout = QB.makeLayout();
  const blessed = Math.floor(Math.random() * 10);
  let placed = 0, alive = 0, burned = 0, E = 0, blessedKnown = null, burnedAny = false, hist = [], win = null;
  for (let t = 1; t <= 4 && !win; t++) {
    const c = QB.witchChoose(wl, layout, { alive, placed, burned, blessed }, hist, blessedKnown);
    alive |= 1 << c; placed |= 1 << c;
    const cur = { q: null, ans: null, burns: [] };
    const q = QB.priestQuestion(pl, layout, blessedKnown, hist.concat([cur]));
    cur.q = q; cur.ans = QB.countQ(alive, q);
    hist.push(cur);
    if (t >= 2) {
      for (let k = 0; k < 10; k++) {
        const ac = QB.pop(alive);
        const x = QB.priestBurn(pl, layout, { turn: t, aliveCount: ac, E, blessedKnown, burnedMask: burned }, hist);
        if (x < 0) break;
        if (x === blessed) { win = 'W'; break; }
        const hit = (alive >> x & 1) === 1;
        cur.burns.push({ c: x, hit }); burned |= 1 << x; burnedAny = true;
        if (hit) alive &= ~(1 << x); else { E++; if (E >= 2) { win = 'W'; break; } }
      }
    }
    if (!win && t === 3 && !burnedAny) blessedKnown = blessed;
  }
  if (!win) win = (QB.pop(alive) + E >= 2) ? 'W' : 'P';
  return win;
}
const N = +process.argv[2] || 200;
for (const [wl, pl] of [['easy', 'easy'], ['easy', 'hard'], ['hard', 'easy'], ['hard', 'hard']]) {
  let p = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) if (play(wl, pl) === 'P') p++;
  console.log(`Bruxa ${wl} x Padre ${pl}: Padre vence ${(100 * p / N).toFixed(0)}%  (${Date.now() - t0}ms)`);
}
