// ===== Efeitos visuais: brasas ambientes, explosões de faíscas, tremor =====
var FX = (function () {
  var cv, g, W = 0, H = 0, parts = [], raf = 0, cfg = { ambient: true, level: 'normal' }, last = 0, dpr = 1;
  function init(canvas) {
    cv = canvas; g = cv.getContext('2d'); resize(); window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else refresh(); });
  }
  function resize() { if (!cv) return; dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function ember(x, y) {
    return { k: 'e', x: x == null ? Math.random() * W : x, y: y == null ? H + 10 : y, vx: (Math.random() - 0.5) * 10, vy: -(14 + Math.random() * 26), life: 0, max: 5 + Math.random() * 6, s: 0.8 + Math.random() * 1.8, ph: Math.random() * 6.28 };
  }
  function target() { return cfg.level === 'full' ? 70 : 38; }
  function configure(o) { for (var k in o) cfg[k] = o[k]; refresh(); }
  function refresh() {
    if (!cv) return;
    var on = cfg.ambient && cfg.level !== 'reduced';
    cv.style.display = on || parts.length ? 'block' : 'none';
    if (on) { while (parts.filter(function (p) { return p.k === 'e'; }).length < target()) { var p = ember(); p.y = Math.random() * H; p.life = Math.random() * p.max; parts.push(p); } start(); }
    else { parts = parts.filter(function (p) { return p.k !== 'e'; }); if (!parts.length) { stop(); g.clearRect(0, 0, W, H); cv.style.display = 'none'; } }
  }
  function start() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function burst(x, y, kind, n) {
    if (cfg.level === 'reduced' || !cv) return;
    n = n || (cfg.level === 'full' ? 60 : 32);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.28, sp = 40 + Math.random() * 160;
      parts.push({ k: kind === 'holy' ? 'h' : 'f', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 0, max: 0.6 + Math.random() * 0.9, s: 1 + Math.random() * 2.6, ph: 0 });
    }
    cv.style.display = 'block'; start();
  }
  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    var amb = 0;
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.life += dt;
      if (p.life > p.max) { if (p.k === 'e' && cfg.ambient && cfg.level !== 'reduced') { parts[i] = ember(); } else parts.splice(i, 1); continue; }
      if (p.k === 'e') { amb++; p.ph += dt * 2; p.x += (p.vx + Math.sin(p.ph) * 14) * dt; p.y += p.vy * dt; }
      else { p.vy += (p.k === 'h' ? 40 : 120) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; }
      var t = p.life / p.max, a = p.k === 'e' ? Math.sin(t * Math.PI) * 0.7 : (1 - t);
      var col = p.k === 'h' ? '255,224,130' : (p.k === 'f' ? (t < 0.5 ? '255,170,50' : '255,80,20') : '255,140,40');
      g.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
      g.beginPath(); g.arc(p.x, p.y, p.s * (p.k === 'e' ? 1 : (1 - t * 0.5)), 0, 6.283); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    if (!parts.length) { raf = 0; cv.style.display = 'none'; return; }
    raf = requestAnimationFrame(loop);
  }
  function shake(el, ms) { if (!el || cfg.level !== 'full') return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); setTimeout(function () { el.classList.remove('shake'); }, ms || 450); }
  return { init: init, configure: configure, burst: burst, shake: shake };
})();
