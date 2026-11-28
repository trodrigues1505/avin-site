// ===== Áudio: efeitos sintetizados (Web Audio) + trilhas em arquivo (assets/audio). Sem arquivo, cai no sintético. =====
var Sound = (function () {
  var ctx = null, master, musicBus, sfxBus, noiseBuf, musicOn = false, musicNodes = [], timers = [], beat = null;
  var vol = { music: 0.5, sfx: 0.8 }, muted = false;

  function ensure() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    var comp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master); master.connect(comp); comp.connect(ctx.destination);
    var n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = b; apply(); return true;
  }
  function apply() { if (!ctx) return; master.gain.value = muted ? 0 : 1; musicBus.gain.value = vol.music * 0.45; sfxBus.gain.value = vol.sfx; }
  function unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume(); }
  function ok() { return ctx && ctx.state !== 'closed' && !muted; }
  function T() { return ctx.currentTime; }

  function env(g, t, a, peak, d) {
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(type, f, t, dur, peak, o) {
    o = o || {}; var a = o.a || 0.005;
    var s = ctx.createOscillator(), g = ctx.createGain(); s.type = type; s.frequency.setValueAtTime(f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + a + dur);
    if (o.vib) { var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + a + dur + 0.1); }
    env(g, t, a, peak, dur);
    var last = s;
    if (o.filter) { var fl = ctx.createBiquadFilter(); fl.type = o.filter[0]; fl.frequency.value = o.filter[1]; if (o.filter[2]) fl.Q.value = o.filter[2]; s.connect(fl); last = fl; }
    last.connect(g); g.connect(o.dest || sfxBus); s.start(t); s.stop(t + a + dur + 0.1);
  }
  function noise(t, dur, peak, ft, f0, f1, q, o) {
    o = o || {}; var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = ft; fl.frequency.setValueAtTime(f0, t); if (q) fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, o.a || 0.004, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(o.dest || sfxBus); s.start(t, Math.random()); s.stop(t + (o.a || 0.004) + dur + 0.05);
  }
  function bell(f, t, v, dur, dest) {
    var R = [1, 2.0, 2.76, 5.4, 8.93], A = [1, 0.6, 0.4, 0.22, 0.1];
    for (var i = 0; i < R.length; i++) osc('sine', f * R[i], t, dur / (1 + i * 0.45), v * A[i], { a: 0.004, dest: dest });
  }

  var FX = {
    click: function (t) { osc('triangle', 520, t, 0.07, 0.18, { to: 380 }); },
    select: function (t) { noise(t, 0.05, 0.12, 'bandpass', 2400, 1800, 3); osc('sine', 330, t, 0.09, 0.12); },
    error: function (t) { osc('square', 120, t, 0.16, 0.12, { to: 80, filter: ['lowpass', 400] }); },
    place: function (t) { osc('sine', 95, t, 0.3, 0.7, { to: 48 }); noise(t, 0.14, 0.25, 'lowpass', 420, 160); noise(t + 0.02, 0.22, 0.05, 'highpass', 3000, 1800, 1); },
    ask: function (t) { noise(t, 0.22, 0.1, 'bandpass', 3200, 1600, 2.5); osc('triangle', 880, t + 0.2, 0.05, 0.06); },
    answer: function (t, n) {
      if (!n) { osc('sine', 110, t, 0.9, 0.5, { to: 80 }); noise(t, 0.3, 0.12, 'lowpass', 300, 120); return; }
      for (var i = 0; i < n; i++) bell(392 * (1 + i * 0.0), t + i * 0.34, 0.16, 1.6);
    },
    fire: function (t) {
      noise(t, 1.3, 0.22, 'bandpass', 260, 1100, 0.7, { a: 0.25 });
      for (var i = 0; i < 18; i++) { var tt = t + Math.random() * 1.2; noise(tt, 0.02 + Math.random() * 0.05, 0.12 + Math.random() * 0.12, 'highpass', 1400 + Math.random() * 2500, 0, 0); }
    },
    scream: function (t, o) {
      o = o || {}; var f0 = (o.f ? 430 : 175) * (o.old ? 0.93 : (o.young ? 1.07 : 1)), dur = 1.3;
      var s = ctx.createOscillator(), g = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain();
      s.type = 'sawtooth'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f0 * 1.85, t + 0.22); s.frequency.exponentialRampToValueAtTime(f0 * 1.6, t + 0.7); s.frequency.exponentialRampToValueAtTime(f0 * 0.75, t + dur);
      lf.frequency.value = o.old ? 8.5 : 6; lg.gain.value = f0 * (o.old ? 0.06 : 0.035); lf.connect(lg); lg.connect(s.frequency); lf.start(t); lf.stop(t + dur + 0.1);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.04); g.gain.setValueAtTime(0.2, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      [[o.f ? 900 : 700, 7], [o.f ? 2200 : 1250, 9], [o.f ? 3400 : 2700, 10]].forEach(function (F, i) {
        var fl = ctx.createBiquadFilter(), fg = ctx.createGain(); fl.type = 'bandpass'; fl.frequency.value = F[0]; fl.Q.value = F[1]; fg.gain.value = [1, 0.7, 0.35][i];
        s.connect(fl); fl.connect(fg); fg.connect(g);
      });
      g.connect(sfxBus); s.start(t); s.stop(t + dur + 0.1);
      noise(t, dur, 0.07, 'bandpass', 2600, 1700, 1);
    },
    hit: function (t) {
      osc('sawtooth', 640, t, 0.9, 0.12, { to: 160, vib: [11, 40], filter: ['bandpass', 900, 1.2] });
      osc('sawtooth', 960, t + 0.04, 0.8, 0.07, { to: 240, vib: [13, 60], filter: ['bandpass', 1400, 1.5] });
      bell(82, t, 0.28, 3);
    },
    miss: function (t) {
      osc('sine', 330, t, 1.2, 0.2, { a: 0.03 }); osc('sine', 311, t + 0.45, 1.6, 0.18, { a: 0.03, to: 262 });
      osc('sine', 165, t, 2, 0.12, { a: 0.1 });
    },
    blessed: function (t) { [261.6, 392, 523.3, 659.3].forEach(function (f, i) { osc('sine', f, t + i * 0.05, 3, 0.07, { a: 0.7 }); }); },
    toll: function (t) { bell(196, t, 0.3, 4); },
    turn: function (t) { bell(165, t, 0.22, 2.6); },
    winP: function (t) { [392, 494, 587, 784].forEach(function (f, i) { bell(f, t + i * 0.24, 0.2, 2.5); }); FX.blessed(t + 0.8); },
    winW: function (t) {
      osc('sawtooth', 55, t, 3.2, 0.3, { a: 0.4, filter: ['lowpass', 220] });
      for (var i = 0; i < 7; i++) osc('square', 520 + (i % 2) * 190 + Math.random() * 40, t + 0.25 + i * 0.13, 0.1, 0.07, { filter: ['bandpass', 1200, 2], to: 380 });
      bell(73, t, 0.25, 4);
    }
  };

  function sfx(name, arg) {
    if (!ok() || !FX[name]) return;
    try { FX[name](T() + 0.01, arg); } catch (e) { /* som nunca pode quebrar o jogo */ }
  }

  function synthStart() {
    if (!ensure() || musicOn) return; musicOn = true; var t = T();
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 5); g.connect(musicBus);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190; lp.connect(g);
    var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 70; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    musicNodes.push(lfo, g);
    [55, 55.45, 82.4, 110.3].forEach(function (f, i) { var o = ctx.createOscillator(); o.type = i === 3 ? 'triangle' : 'sawtooth'; o.frequency.value = f; var og = ctx.createGain(); og.gain.value = i === 3 ? 0.12 : 0.3; o.connect(og); og.connect(lp); o.start(); musicNodes.push(o); });
    var w = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), wg = ctx.createGain();
    w.buffer = noiseBuf; w.loop = true; bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7; wg.gain.value = 0.07;
    var l2 = ctx.createOscillator(), l2g = ctx.createGain(); l2.frequency.value = 0.05; l2g.gain.value = 220; l2.connect(l2g); l2g.connect(bp.frequency); l2.start();
    w.connect(bp); bp.connect(wg); wg.connect(g); w.start(); musicNodes.push(w, l2);
    (function next() {
      var id = setTimeout(function () {
        if (!musicOn) return;
        if (ok()) { var d = ctx.createBiquadFilter(); d.type = 'lowpass'; d.frequency.value = 1400; d.connect(musicBus); bell([98, 110, 123.5][Math.floor(Math.random() * 3)], T() + 0.02, 0.22, 5, d); }
        next();
      }, 11000 + Math.random() * 11000);
      timers.push(id);
    })();
  }
  // ---- trilhas em arquivo ----
  var TR = { menu: ['assets/audio/musica-menu.mp3', true, 1], game: ['assets/audio/musica-jogo.mp3', true, 1], turn4: ['assets/audio/musica-turno4.mp3', true, 1], winP: ['assets/audio/stinger-padre.mp3', false, 1], winW: ['assets/audio/stinger-bruxa.mp3', false, 1] };
  var els = {}, wanted = null, cur = null, bad = {}, unlocked = false, fades = {};
  function lvl(n) { return muted ? 0 : Math.min(1, vol.music * 1.4) * TR[n][2]; }
  function getEl(n) {
    if (els[n]) return els[n];
    var e = new Audio(); e.preload = 'auto'; e.loop = TR[n][1]; e.volume = 0; e.src = TR[n][0];
    e.addEventListener('error', function () { bad[n] = true; if (wanted === n && unlocked) synthStart(); });
    return els[n] = e;
  }
  function fade(n, to, ms, done) {
    var e = els[n]; if (!e) return; clearInterval(fades[n]); var from = e.volume, t0 = Date.now();
    fades[n] = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / ms); try { e.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch (x) {} if (k >= 1) { clearInterval(fades[n]); if (done) done(); } }, 40);
  }
  function play(n) {
    var e = getEl(n); if (bad[n]) { synthStart(); return; }
    if (!TR[n][1]) e.currentTime = 0; else if (e.paused) e.currentTime = e.currentTime || 0;
    var p = e.play(); if (p && p.catch) p.catch(function () {});
    fade(n, lvl(n), TR[n][1] ? 1800 : 400);
  }
  function scene(n) {
    wanted = n; if (!unlocked) return false;
    if (cur === n && els[n] && !els[n].paused) { fade(n, lvl(n), 300); return true; }
    var old = cur; cur = n;
    if (old && els[old]) { var o = old; fade(o, 0, TR[o][1] ? 1200 : 300, function () { if (cur !== o) els[o].pause(); }); }
    stopSynth(); if (n) play(n); return !!n && !bad[n];
  }
  function startMusic() { unlocked = true; if (!wanted) wanted = 'menu'; if (!els[wanted] || els[wanted].paused) { var w = wanted; cur = null; scene(w); } else fade(wanted, lvl(wanted), 300); }
  function stopSynth() {
    musicOn = false; timers.forEach(clearTimeout); timers = [];
    musicNodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} }); musicNodes = [];
  }
  function stopMusic() {
    wanted = null; cur = null; Object.keys(els).forEach(function (n) { clearInterval(fades[n]); els[n].pause(); els[n].volume = 0; });
    musicOn = false; timers.forEach(clearTimeout); timers = [];
    musicNodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} }); musicNodes = [];
  }
  function heartbeat(on) {
    if (!bad.turn4 && unlocked) { if (beat) { clearInterval(beat); beat = null; } return; }
    if (beat) { clearInterval(beat); beat = null; }
    if (!on) return;
    beat = setInterval(function () { if (!ok()) return; var t = T() + 0.01; osc('sine', 60, t, 0.16, 0.35, { to: 42 }); osc('sine', 55, t + 0.2, 0.14, 0.25, { to: 40 }); }, 1250);
  }
  function configure(o) { if (o.music != null) vol.music = o.music; if (o.sfx != null) vol.sfx = o.sfx; if (o.muted != null) muted = o.muted; apply(); if (cur && els[cur]) { clearInterval(fades[cur]); try { els[cur].volume = lvl(cur); } catch (e) {} } }
  return { unlock: unlock, sfx: sfx, startMusic: startMusic, stopMusic: stopMusic, scene: scene, state: function () { var e = cur && els[cur]; return { muted: muted, lv: cur ? lvl(cur) : null, cur: cur, t: e ? e.currentTime : 0, paused: e ? e.paused : true, vol: e ? e.volume : 0, bad: Object.keys(bad) }; }, heartbeat: heartbeat, configure: configure, supported: function () { return !!(window.AudioContext || window.webkitAudioContext); } };
})();
