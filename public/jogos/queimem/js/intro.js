// ===== Introdução animada (texto + arte existente). Textos de ambientação são adaptação, não regra do jogo. =====
var Intro = (function () {
  var KEY = (typeof AVIN !== 'undefined' ? AVIN.storagePrefix : 'avin.') + 'introSeen';
  var NAMES = ['fran', 'jane', 'glenda', 'alex', 'ned', 'caco', 'betty', 'maria', 'igor', 'ernest'];
  var WHISPER = { glenda: 'Os Barker andam estranhos…', igor: 'Não fui eu! Eu só bebo!', jane: 'Quem vigia o Padre?', ned: 'Dizem que um de nós foi abençoado.', fran: 'Eu vi… eu juro que vi.', maria: 'Fechem as janelas.' };
  var root, timer, idx, onDone, active = false, reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function row() { return '<div class="ivil">' + NAMES.map(function (n, i) { return '<img class="iv" style="--i:' + i + '" src="assets/markers/' + n + '.png" alt="" draggable="false">'; }).join('') + '</div>'; }
  var SL = [
    { cls: 's-night', ms: 5200, txt: 'Uma noite sem lua.<br>Um vilarejo que dorme mal.', fx: function () { if (window.Sound) Sound.sfx('toll'); } },
    { cls: 's-vil', ms: 5200, txt: 'Dez almas.<br>Dez portas trancadas.', html: row() },
    { cls: 's-vil s-fear', ms: 6200, txt: 'Entre elas vive uma Bruxa.<br>E ela não age sozinha: <b>quatro lacaios</b>, escondidos à vista de todos.', html: row(), whisper: true },
    { cls: 's-vil s-fear s-side', ms: 5600, txt: 'Os vizinhos se olham de lado.<br>Ninguém ousa dizer o que pensa.', html: row(), whisper: true },
    { cls: 's-priest', ms: 5600, txt: 'Então chega o <b>Padre</b>,<br>com uma pergunta e uma fogueira.', html: row() + '<img class="ihero" src="assets/roles/priest-card.jpg" alt="" style="aspect-ratio:2/3;width:clamp(130px,17vw,230px)">', fx: function () { if (window.Sound) Sound.sfx('ask'); } },
    { cls: 's-witch', ms: 5600, txt: 'Mas a <b>Bruxa</b> observa da escuridão…<br>e sabe quem são os seus.', html: row() + '<img class="ihero" src="assets/roles/witch-card.jpg" alt="" style="aspect-ratio:2/3;width:clamp(130px,17vw,230px)">', fx: function () { if (window.Sound) Sound.sfx('blessed'); } },
    { cls: 's-title', ms: 0, txt: '<span class="itl">Queimem as Bruxas!</span><br>Quatro turnos. Uma fogueira.<br>Nenhum inocente a perder.', html: '<button class="btn big iend" data-i="end">Entrar no vilarejo</button>' }
  ];
  function show(i) {
    clearTimeout(timer); idx = i; var s = SL[i], st = root.querySelector('.istage');
    st.className = 'istage ' + s.cls; var bg = root.querySelector('.ibg'); bg.classList.toggle('poster', s.cls === 's-title'); st.innerHTML = s.cls === 's-title' ? '<p class="itxt">' + s.txt + '</p>' + s.html : (s.html || '') + '<p class="itxt">' + s.txt + '</p>';
    var d = root.querySelector('.idots'); if (d) d.textContent = (i + 1) + ' / ' + SL.length;
    if (s.fx) try { s.fx(); } catch (e) {}
    if (s.whisper && !reduced) {
      var ks = Object.keys(WHISPER).sort(function () { return Math.random() - .5; }).slice(0, i === 2 ? 3 : 4);
      ks.forEach(function (k, j) { var im = st.querySelector('.iv[src*="/' + k + '.png"]'); if (!im) return; setTimeout(function () { if (idx !== i) return; var b = document.createElement('div'); b.className = 'ibub'; b.textContent = WHISPER[k]; var r = im.getBoundingClientRect(), q = st.getBoundingClientRect(); b.style.left = Math.max(8, Math.min(q.width - 190, r.left - q.left - 60)) + 'px'; b.style.top = Math.max(8, r.top - q.top - 44) + 'px'; st.appendChild(b); }, 900 + j * 1200); });
    }
    if (s.ms) timer = setTimeout(function () { show(i + 1); }, reduced ? s.ms + 2000 : s.ms);
  }
  function close() { clearTimeout(timer); active = false; try { localStorage.setItem(KEY, '1'); } catch (e) {} if (root) { root.classList.add('out'); var r = root; setTimeout(function () { r.remove(); }, 450); root = null; } if (onDone) onDone(); }
  function play(done) {
    if (active) return; active = true; onDone = done;
    root = document.createElement('div'); root.id = 'intro';
    root.innerHTML = '<div class="ibg"></div><div class="ifog"></div><div class="ivig"></div><div class="istage"></div><button class="lnk iskip" data-i="skip">Pular ›</button><span class="idots"></span>' +
      '<div class="igate"><h2>Queimem as Bruxas!</h2><p>Uma introdução curta, com som.</p><button class="btn big" data-i="go">Começar</button><button class="lnk" data-i="skip">Pular introdução</button></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-i]'); a = a && a.getAttribute('data-i');
      if (a === 'go') { if (window.Sound) { Sound.unlock(); Sound.startMusic && Sound.startMusic(); } root.querySelector('.igate').remove(); show(0); }
      else if (a === 'skip' || a === 'end') close();
      else if (!root.querySelector('.igate') && SL[idx].ms && idx < SL.length - 1) show(idx + 1);
    });
    document.addEventListener('keydown', function k(e) { if (!active) { document.removeEventListener('keydown', k); return; } if (e.key === 'Escape') close(); else if ((e.key === ' ' || e.key === 'Enter') && !root.querySelector('.igate') && idx < SL.length - 1) { e.preventDefault(); show(idx + 1); } });
  }
  return { play: play, seen: function () { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } } };
})();
