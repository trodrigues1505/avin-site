// ===== Interface: renderização, entrada do jogador, câmera, modais, configurações =====
var UI = (function () {
  var CH = QB.CHARS, $ = function (s) { return document.querySelector(s); };
  var st = { screen: 'menu', sel: null, confirm: false, modal: null, logOpen: false, verdict: true, role: 'priest', level: 'hard',
    fresh: null, newTok: -1, deal: false, cam: { z: 1, x: 0, y: 0 }, q: [], focusT: 0, suppress: false, toastT: 0, drag: null, inspect: null };
  var KEY = AVIN.storagePrefix + 'settings';
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEF = { visual: 'enhanced', camera: reduced ? 'static' : 'smooth', anim: reduced ? 'reduced' : 'normal', music: 0.5, sfx: 0.8, muted: false, hints: false };
  var cfg = (function () { var c = {}; try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { } var o = {}; for (var k in DEF) o[k] = c[k] != null ? c[k] : DEF[k]; return o; })();
  function saveCfg() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } }

  var I = {
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4zM9 9h7M9 13h7"/></svg>',
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    fit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="6" width="12" height="12" rx="1"/><path d="M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
    hat: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l4 13h4l2 4H2l2-4h4z"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 2h4v6h6v4h-6v10h-4V12H4V8h6z"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4 0-6 1-10z"/></svg>'
  };
  var FLAMES = '<svg class="flame-svg" viewBox="0 0 100 120" preserveAspectRatio="none"><defs><linearGradient id="fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd25a"/><stop offset=".45" stop-color="#ff7a1a"/><stop offset="1" stop-color="#b3200c" stop-opacity=".0"/></linearGradient></defs>' +
    '<path class="f1" d="M10 120C0 80 25 60 22 30c14 18 22 36 20 55 6-10 10-28 6-50 24 22 38 50 34 85z" fill="url(#fg)"/>' +
    '<path class="f2" d="M48 120C38 85 58 70 54 38c18 20 30 44 24 82z" fill="url(#fg)"/>' +
    '<path class="f3" d="M62 120c-6-30 12-45 14-70 14 24 22 46 14 70z" fill="url(#fg)"/></svg>';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nm(c) { return '<b>' + esc(CH[c].short) + '</b>'; }
  function S() { return Game.state(); }

  // ---------- configurações ----------
  function applyCfg() {
    var r = $('#root');
    r.className = 'mode-' + cfg.visual + ' anim-' + cfg.anim + ' cam-' + cfg.camera + (Tutorial.active() ? ' tutor' : '');
    FX.configure({ ambient: cfg.visual === 'enhanced', level: cfg.anim });
    Sound.configure({ music: cfg.music, sfx: cfg.sfx, muted: cfg.muted });
    saveCfg();
  }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(st.toastT);
    st.toastT = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  // ---------- câmera ----------
  function camApply(smooth) {
    var b = $('#board'); b.style.transition = smooth && cfg.anim !== 'reduced' ? '' : 'none';
    b.style.transform = 'translate(' + st.cam.x + 'px,' + st.cam.y + 'px) scale(' + st.cam.z + ')';
  }
  function camClamp() {
    if (st.cam.z <= 1) { st.cam.x = 0; st.cam.y = 0; return; }
    var s = $('#stage').getBoundingClientRect(), mx = (st.cam.z - 1) * s.width / 2, my = (st.cam.z - 1) * s.height / 2;
    st.cam.x = Math.max(-mx, Math.min(mx, st.cam.x)); st.cam.y = Math.max(-my, Math.min(my, st.cam.y));
  }
  function zoom(dz) {
    st.cam.z = Math.max(0.6, Math.min(2, Math.round((st.cam.z + dz) * 100) / 100));
    if (st.cam.z <= 1) { st.cam.x = 0; st.cam.y = 0; } camClamp(); camApply(true);
  }
  function fit() { st.cam = { z: 1, x: 0, y: 0 }; sizeBoard(); camApply(true); }
  // tamanho dos cartões calculado pelo espaço real do palco: o tabuleiro sempre cabe entre o HUD e a bandeja
  function sizeBoard() {
    var stg = $('#stage'); if (!stg || !stg.clientWidth) return;
    var cw = Math.min((stg.clientWidth - 16) / 4.3, (stg.clientHeight - 10) / 4.1, 170);
    document.documentElement.style.setProperty('--cw', Math.max(48, Math.floor(cw)) + 'px');
  }
  function camFocus(c, strong) {
    if (cfg.camera === 'static' || cfg.anim === 'reduced' || st.cam.z !== 1) return;
    var el = document.querySelector('.card[data-c="' + c + '"]'); if (!el) return;
    var b = $('#board').getBoundingClientRect(), r = el.getBoundingClientRect();
    var s = cfg.camera === 'cinematic' ? (strong ? 1.35 : 1.2) : (strong ? 1.14 : 1.07);
    var ox = r.left + r.width / 2 - (b.left + b.width / 2), oy = r.top + r.height / 2 - (b.top + b.height / 2);
    var bd = $('#board'); bd.style.transition = ''; bd.style.transform = 'translate(' + (-ox * s * 0.6) + 'px,' + (-oy * s * 0.6) + 'px) scale(' + s + ')';
    clearTimeout(st.focusT); st.focusT = setTimeout(function () { if (st.cam.z === 1) camApply(true); }, cfg.camera === 'cinematic' ? 1700 : 1100);
  }

  // ---------- renderização ----------
  function render() {
    applyCfg();
    var inGame = st.screen === 'game' && Game.state();
    $('#screen-menu').hidden = inGame; $('#screen-game').hidden = !inGame;
    if (inGame) renderGame(); else $('#screen-menu').innerHTML = menuHTML();
    $('#overlay').innerHTML = overlayHTML();
    $('#logdrawer').hidden = !(inGame && st.logOpen);
    if (inGame && st.logOpen) { $('#logdrawer').innerHTML = logHTML(); var l = $('#logdrawer .loglist'); if (l) l.scrollTop = l.scrollHeight; }
    applyHL();
  }
  function menuHTML() {
    var P = st.role === 'priest', has = Game.hasSave();
    var desc = st.level === 'easy' ? (P ? 'Bruxa que escolhe seus lacaios ao acaso.' : 'Padre precipitado: pergunta ao acaso e só queima com muita certeza.') :
      (P ? 'Bruxa astuta: escolhe os lacaios que menos entregam nas respostas.' : 'Padre calculista: faz as perguntas mais reveladoras, espera pelo Abençoado e queima no fim.');
    return '<div class="menu-wrap"><h1 class="sr">Queimem as Bruxas! — Solo</h1>' +
      '<div class="menu-art"><img src="assets/scenes/menu.jpg" alt="Queimem as Bruxas!" draggable="false">' +
      '<button class="rolebtn" style="left:14.9%;top:35.8%;width:29.9%;height:57.8%" data-a="role" data-v="priest" aria-pressed="' + P + '" aria-label="Jogar como o Padre"></button>' +
      '<button class="rolebtn" style="left:47.5%;top:35.8%;width:29.4%;height:57.8%" data-a="role" data-v="witch" aria-pressed="' + !P + '" aria-label="Jogar como a Bruxa"></button></div>' +
      '<div class="menu-panel"><div class="who">Você será <b>' + (P ? 'o Padre' : 'a Bruxa') + '</b>. O computador será ' + (P ? 'a Bruxa' : 'o Padre') + '.</div>' +
      '<div class="seg" role="group" aria-label="Dificuldade do adversário"><button data-a="level" data-v="easy" aria-pressed="' + (st.level === 'easy') + '">Aprendiz</button><button data-a="level" data-v="hard" aria-pressed="' + (st.level === 'hard') + '">Mestre</button></div>' +
      '<div class="small">' + desc + '</div>' +
      '<label class="chk"><input type="checkbox" data-a="hintsbox"' + (cfg.hints ? ' checked' : '') + '> Mostrar dicas (probabilidade de cada um ' + (P ? 'ser lacaio' : 'ser lacaio, segundo o Padre') + ')</label>' +
      '<div class="menu-btns"><button class="btn big" data-a="start">Começar partida</button>' + (has ? '<button class="btn" data-a="continue">Continuar partida</button>' : '') + '</div>' +
      '<div class="menu-links">' + (AVIN.links.avin ? '<a class="lnk" href="' + AVIN.links.avin + '" target="_top" rel="noopener">← Voltar ao AVIN</a>' : '') + '<button class="lnk" data-a="intro">' + I.help + ' Ver introdução</button><button class="lnk" data-a="tutorial">' + I.help + ' Tutorial interativo</button><button class="lnk" data-a="modal" data-v="settings">' + I.gear + ' Configurações</button><button class="lnk" data-a="modal" data-v="help">' + I.help + ' Como jogar</button></div>' +
      '<div class="credit small">' + esc(AVIN.credits.game) + ' · v' + AVIN.version + '</div></div></div>';
  }
  function renderGame() {
    var s = S(), legal = Game.legal(), probs = (cfg.hints || Tutorial.showHints()) ? Game.probs() : null;
    var rows = [[0, 3], [3, 7], [7, 10]], v = '', n = 0;
    rows.forEach(function (r) { v += '<div class="row">'; for (var p = r[0]; p < r[1]; p++) { v += cardHTML(s.order[p], legal, probs, n++); } v += '</div>'; });
    var vil = $('#village'); vil.className = st.deal ? 'deal' : ''; vil.innerHTML = v;
    $('#root').setAttribute('data-bg', st.screen === 'game' && Game.state() ? Game.state().turn : 0); $('#hud').innerHTML = hudHTML(); $('#tray').innerHTML = trayHTML(); $('#coach').innerHTML = coachHTML();
    $('#zoomctl').innerHTML = '<button class="ib" data-a="zin" aria-label="Aproximar" title="Aproximar (ou use a roda do mouse)">' + I.plus + '</button><button class="ib" data-a="zout" aria-label="Afastar" title="Afastar">' + I.minus + '</button><button class="ib" data-a="zfit" aria-label="Ajustar à tela" title="Ajustar: volta o tabuleiro ao tamanho que cabe inteiro na tela">' + I.fit + '</button>';
    sizeBoard(); camApply(false);
  }
  function hudHTML() {
    var s = S(), pips = '', toks = '', i;
    for (i = 1; i <= 4; i++) pips += '<span class="pip' + (!s.over && s.turn === i ? ' on' : (s.over || i < s.turn ? ' done' : '')) + '">' + i + '</span>';
    for (i = 0; i < s.minions.length; i++) {
      var c = s.minions[i], dead = !Game.bit(s.alive, c), face = s.role === 'witch' || s.over;
      var back = !face && cfg.visual === 'enhanced'; toks += '<span class="tok' + (back ? ' back' : '') + (dead ? ' dead' : '') + (i === st.newTok ? ' drop' : '') + '" title="' + (face ? esc(CH[c].short) : 'Lacaio') + '">' +
        (back ? '<img src="assets/ui/verso.jpg" alt="">' : (face && cfg.visual === 'enhanced' ? '<img src="assets/markers/' + CH[c].key + '.png" alt="">' : I.hat)) + '</span>';
    }
    var em = ''; for (i = 0; i < 2; i++) em += '<span class="emb' + (i < s.E ? ' on' : '') + '">' + I.fire + '</span>';
    return '<div class="hud-l"><button class="ib" data-a="menu" aria-label="Menu" title="Voltar ao menu (a partida fica salva)">' + I.home + '</button>' +
      '<div class="role-chip"><img src="assets/roles/' + (s.role === 'priest' ? 'priest' : 'witch') + '.jpg" alt=""><span>' + (s.role === 'priest' ? 'Padre' : 'Bruxa') + '<small>vs ' + (s.level === 'easy' ? 'Aprendiz' : 'Mestre') + '</small></span></div></div>' +
      '<div class="hud-c"><div class="turnlbl">Turno</div><div class="pips">' + pips + '</div></div>' +
      '<div class="hud-r"><button class="ib" data-a="mute" aria-label="Som" title="Ligar ou silenciar o som" aria-pressed="' + !cfg.muted + '">' + (cfg.muted ? I.mute : I.sound) + '</button><button class="ib" data-a="modal" data-v="settings" aria-label="Configurações" title="Configurações: visual, câmera, animações e volume">' + I.gear + '</button>' +
      '<button class="ib" data-a="modal" data-v="help" aria-label="Ajuda" title="Como jogar, regras e atalhos">' + I.help + '</button><button class="ib" data-a="log" aria-label="Registro" title="Registro da partida (perguntas, respostas e queimas)">' + I.log + '</button><button class="ib" data-a="fs" aria-label="Tela cheia" title="Tela cheia">' + I.full + '</button></div>' +
      '<div class="hud-s"><span class="cnt" title="Quantos lacaios da Bruxa ainda estão vivos na mesa dela"><i>Lacaios na mesa</i>' + toks + '<b>' + QB.pop(s.alive) + '</b></span><span class="cnt" title="Cada inocente queimado dá 1 ponto à Bruxa. Com 2, ela vence na hora"><i>Inocentes queimados</i>' + em + '</span><span class="cnt goal" title="Pontos da Bruxa = lacaios vivos no fim do turno 4 + inocentes queimados"><i>Bruxa vence com 2 pontos</i></span></div>';
  }
  function cardHTML(c, legal, probs, idx) {
    var s = S(), ch = CH[c], dead = Game.bit(s.burned, c), over = !!s.over, orig = cfg.visual === 'original';
    var cls = ['card']; if (orig) cls.push('orig'); if (st.sel === c) cls.push('sel');
    if (dead) { cls.push('burned'); if (st.fresh === c) cls.push('burning'); }
    var seesMin = s.role === 'witch' || over;
    var showB = (s.role === 'witch' && c === s.blessed) || s.blessedKnown === c || (over && c === s.blessed);
    if (showB) cls.push('blessed'); if (legal) cls.push(Game.bit(legal, c) ? 'legal' : 'dim');
    var h = '<button class="' + cls.join(' ') + '" style="--i:' + idx + '" data-a="card" data-v="' + c + '" data-c="' + c + '" aria-label="' + esc(ch.name + ', ' + ch.lines.join(', ') + (dead ? ', queimado' : '')) + '">';
    if (orig) h += '<span class="onm">' + esc(ch.name) + '</span><img alt="" src="assets/original/' + ch.key + '.png" draggable="false"><span class="oft"><span>' + ch.lines[0] + '<br>' + ch.lines[1] + '</span><span class="osx">' + (ch.sex === 'F' ? '♀︎' : '♂︎') + '</span></span>';
    else h += '<img alt="" src="assets/tiles/' + ch.key + '.jpg" draggable="false">';
    if (showB) h += '<span class="bd bl">' + I.cross + 'Abençoado</span>';
    if (seesMin && Game.bit(s.placed, c)) h += '<span class="bd bh">' + I.hat + (s.minions.indexOf(c) + 1) + '</span>';
    if (dead) h += '<span class="flames">' + FLAMES + '</span><span class="tag ' + (s.results[c] || 'bless') + '">' + ({ hit: 'LACAIO', miss: 'INOCENTE' }[s.results[c]] || 'ABENÇOADO') + '</span>';
    if (!dead && s.role === 'priest' && s.marks[c]) h += '<span class="mark" title="' + { q: 'Sua anotação: dúvida', s: 'Sua anotação: suspeito', i: 'Sua anotação: inocente' }[s.marks[c]] + '">' + { q: '?', s: '⚑', i: '✓' }[s.marks[c]] + '</span>';
    if (!dead && probs) h += '<span class="pct" title="Chance estimada de ser lacaio, calculada com tudo que foi revelado até agora">' + Math.round(probs[c] * 100) + '%</span>';
    return h + '</button>';
  }
  function trayHTML() {
    var s = S(), h = '', sel = st.sel;
    if (s.phase === 'over') {
      var W = s.over.w === 'W';
      return '<div class="tray-in"><h2>' + (W ? 'A Bruxa venceu' : 'O Padre venceu') + '</h2><p>' + esc(s.over.why) + '</p>' +
        '<p class="small">Lacaios, em ordem: ' + s.minions.map(function (c) { return esc(CH[c].short); }).join(', ') + ' · Abençoado: ' + esc(CH[s.blessed].short) + '</p>' +
        '<div class="acts"><button class="btn big" data-a="again">Jogar de novo</button><button class="btn" data-a="menu">Menu</button></div></div>';
    }
    if (s.phase === 'wplace') {
      h += '<h2>Turno ' + s.turn + ' · convoque um lacaio</h2><p class="small">' + (s.turn === 1 ? 'Qualquer um, menos o Abençoado.' : 'Os cartões brilhando são vizinhos dos seus lacaios vivos.') + '</p>';
      if (sel != null && Game.bit(Game.legal(), sel)) h += '<div class="acts"><button class="btn big" data-a="place" data-v="' + sel + '">Convocar ' + esc(CH[sel].short) + '</button></div>';
      else h += '<p class="small hint">Toque em um cartão destacado.</p>';
    } else if (s.phase === 'bot') {
      h += '<h2>Turno ' + s.turn + '</h2><p>' + s.log[s.log.length - 1].h + '</p><div class="acts"><button class="btn big" data-a="cont">Continuar</button></div>';
    } else if (s.phase === 'pask') {
      h += '<h2>Turno ' + s.turn + ' · interrogue o vilarejo</h2><p class="small">A Bruxa baixou um lacaio. “Quantos ___ são lacaios?”</p><div class="qs">' +
        QB.QS.map(function (q, i) { return '<button class="btn q" data-a="ask" data-v="' + q + '" title="' + QB.QINFO[q].ask + ' (' + QB.pop(QB.TM[q]) + ' das 10 pessoas têm esta característica; a tecla ' + (i + 1) + ' faz a pergunta)">' + QB.QINFO[q].label + ' <span class="qn" title="Pessoas com esta característica no vilarejo (as 10)">' + QB.pop(QB.TM[q]) + '</span><kbd>' + (i + 1) + '</kbd></button>'; }).join('') + '</div>';
    } else if (s.phase === 'pburn') {
      h += '<h2>Turno ' + s.turn + ' · fogueira</h2><p class="small">' + (s.turn === 3 ? 'Terminando este turno sem queimar ninguém, você verá o Abençoado. ' : '') + 'Selecione um cartão para queimar, ou encerre o turno.</p>';
      if (sel != null) {
        if (st.confirm) h += '<div class="confirm">Queimar ' + nm(sel) + '?' + (s.blessedKnown == null ? ' <span class="small">Se for o Abençoado, você perde na hora.</span>' : '') + '<div class="acts"><button class="btn fire" data-a="burn" data-v="' + sel + '">' + I.fire + ' Confirmar</button><button class="btn" data-a="burnno">Cancelar</button></div></div>';
        else h += '<div class="acts"><button class="btn fire" data-a="burn1">' + I.fire + ' Queimar ' + esc(CH[sel].short) + '</button></div>';
      }
      if (sel == null) h += '<div class="acts"><button class="btn fire" disabled title="Selecione um cartão no vilarejo para queimar">' + I.fire + ' Queimar (selecione um cartão)</button></div>';
      h += '<div class="acts"><button class="btn big" data-a="end">' + (s.turn === 4 ? 'Encerrar e ver o resultado' : 'Encerrar turno') + '</button></div>';
    }
    if (sel != null && !Game.bit(s.burned, sel)) {
      h += '<div class="selinfo"><span>' + nm(sel) + ' · ' + CH[sel].lines.join(', ') + '</span><button class="lnk" data-a="inspect" data-v="' + sel + '">Inspecionar</button>' +
        (s.role === 'priest' ? '<span class="marks" title="Anotações são só para você lembrar: não mudam nenhuma regra">Anotar: <button class="btn sm" data-a="mark" data-v="q" title="Dúvida: quero investigar este cartão">? dúvida</button><button class="btn sm" data-a="mark" data-v="s" title="Suspeito: acho que é lacaio">⚑ suspeito</button><button class="btn sm" data-a="mark" data-v="i" title="Inocente: já descartei este cartão">✓ inocente</button><button class="btn sm" data-a="mark" data-v="" title="Apagar a anotação">limpar</button></span>' : '') + '</div>';
    }
    return '<div class="tray-in">' + topRow() + answersHTML() + hintNote() + h + '</div>';
  }
  var ADJ_LBL = { doente: 'doente', religioso: 'religioso(a)', cetico: 'cético(a)', irmao: 'irmão/irmã Barker', idoso: 'idoso(a)', jovem: 'jovem', homem: 'homem', mulher: 'mulher' };
  function topRow() {
    var s = S(), k = s.hist.some(function (h) { return h.q; }) ? '<button class="lnk know" data-a="modal" data-v="know" title="Resumo das pistas e dos candidatos, em linguagem simples">' + (s.role === 'priest' ? 'O que sei até agora' : 'O que o Padre sabe') + '</button>' : '';
    return '<div class="toprow">' + stepsHTML() + k + '</div>';
  }
  function knowHTML() {
    var s = S(), W = s.role === 'witch';
    if (!s.hist.some(function (h) { return h.q; })) return '<p>Ainda não há respostas. Faça a primeira pergunta e volte aqui.</p>';
    var hs = QB.enumerate(Game.layout().nb, s.blessedKnown, s.hist);
    if (!hs.length) return '<p>Não consegui montar as possibilidades.</p>';
    var m = QB.marginals(hs).alive, hits = 0, clues = '', g = { sure: [], likely: [], possible: [], out: [], burned: [] };
    s.hist.forEach(function (t, i) {
      var n = (i + 1) - hits;
      if (t.q) {
        var a = ADJ_LBL[t.q], txt = t.ans === 0 ? 'nenhum dos ' + n + ' lacaio(s) daquele momento é ' + a : (t.ans === n ? (n === 1 ? 'o lacaio daquele momento é ' + a : 'todos os ' + n + ' lacaios daquele momento são ' + a) : t.ans + ' dos ' + n + ' lacaios daquele momento são ' + a);
        clues += '<li><b>T' + (i + 1) + ' · ' + QB.QINFO[t.q].label + ': ' + t.ans + ' de ' + n + '</b>: ' + txt + '.</li>';
      }
      t.burns.forEach(function (x) { if (x.hit) hits++; clues += '<li>Queimado: ' + nm(x.c) + ' ' + (x.hit ? 'era lacaio.' : 'era inocente.') + '</li>'; });
    });
    CH.forEach(function (ch) { var c = ch.id, p = m[c]; if (Game.bit(s.burned, c)) g.burned.push(c); else if (p >= 0.85) g.sure.push(c); else if (p >= 0.35) g.likely.push(c); else if (p > 0.004) g.possible.push(c); else g.out.push(c); });
    function chips(l, pc) { return l.map(function (c) { return '<span class="kchip">' + esc(CH[c].short) + (pc ? ' <b>' + Math.round(m[c] * 100) + '%</b>' : '') + (W && Game.bit(s.placed, c) ? ' ' + I.hat : '') + '</span>'; }).join(''); }
    function sec(title, l, pc, cls) { return l.length ? '<div class="ksec ' + cls + '"><h3>' + title + '</h3><div>' + chips(l, pc) + '</div></div>' : ''; }
    return '<h3>Pistas</h3><ul>' + clues + '</ul>' +
      (s.blessedKnown != null ? '<p>O <b>Abençoado</b> (nunca é lacaio) é ' + nm(s.blessedKnown) + '.</p>' : '') +
      '<h3>' + (W ? 'O que o Padre pensa' : 'Candidatos') + '</h3>' +
      sec('Quase certo que ' + (W ? 'ele acha que são' : 'são') + ' lacaios', g.sure, true, 'k1') + sec('Suspeitos fortes', g.likely, true, 'k2') + sec('Possíveis, mas improváveis', g.possible, true, 'k3') + sec('Descartados (não podem ser lacaios agora)', g.out, false, 'k4') + sec('Já queimados', g.burned, false, 'k5') +
      '<p class="small">Respostas antigas valem só para os lacaios da época. Os lacaios formam um grupo de vizinhos. O cálculo usa as mesmas regras do jogo e considera todas as possibilidades que combinam com as pistas.</p>';
  }
  function coachHTML() {
    if (!Tutorial.active()) return '';
    var p = Tutorial.progress(), t = Tutorial.step();
    var h = '<div class="coach" role="dialog" aria-label="Tutorial"><div class="cprog">Tutorial · passo ' + (p.i + 1) + ' de ' + p.n + '</div><h3>' + t.t + '</h3><p>' + t.x + '</p><div class="acts">';
    if (t.final) h += '<button class="btn big" data-a="tutdone">Jogar de verdade</button><button class="btn" data-a="tutexit">Sair</button>';
    else { h += t.wait ? '<span class="small">Faça a ação destacada para continuar.</span>' : '<button class="btn big" data-a="tutnext">' + (t.btn || 'Próximo') + '</button>'; h += '<button class="btn sm" data-a="tutexit">Sair do tutorial</button>'; }
    return h + '</div></div>';
  }
  function applyHL() {
    document.querySelectorAll('.tut-hl').forEach(function (e) { e.classList.remove('tut-hl'); });
    if (!Tutorial.active() || st.screen !== 'game') return; var t = Tutorial.step();
    if (t.hl) document.querySelectorAll(t.hl).forEach(function (e) { e.classList.add('tut-hl'); });
  }
  function startTutorial() { Tutorial.start(); st.screen = 'game'; st.modal = null; st.logOpen = false; st.sel = null; dispatch(function () { Game.newGame('priest', 'easy', Tutorial.scenario()); }); }
  function stepsHTML() {
    var s = S(); if (s.role !== 'priest') return '';
    var a = s.phase === 'pask', b = s.phase === 'pburn';
    return '<div class="steps" title="Em cada turno: primeiro a pergunta, depois a fogueira"><span class="' + (a ? 'on' : 'done') + '">1 · Pergunta</span><span class="' + (b ? 'on' : '') + (s.turn === 1 ? ' off' : '') + '">2 · Fogueira' + (s.turn === 1 ? ' (só a partir do turno 2)' : (a ? ' (depois da pergunta)' : '')) + '</span></div>';
  }
  function hintNote() {
    if (!cfg.hints) return '';
    return '<p class="small hintnote">Dicas ligadas: a <b>%</b> em cada cartão é a chance estimada de ' + (S().role === 'priest' ? 'ser lacaio' : 'o Padre achar que é lacaio') + ', calculada com as respostas e queimas até agora.</p>';
  }
  function answersHTML() {
    var s = S(), out = '';
    var hits = 0;
    s.hist.forEach(function (t, i) {
      var onTable = (i + 1) - hits; // lacaios vivos na mesa no momento da pergunta
      if (t.q) out += '<span class="ans' + (i === s.hist.length - 1 ? ' last' : '') + '" title="Esta resposta vale só para os ' + onTable + ' lacaio(s) que estavam na mesa nesse momento. Lacaios convocados depois não entram na conta."><i>T' + (i + 1) + '</i> ' + QB.QINFO[t.q].label + ' <b>' + t.ans + '</b><small>de ' + onTable + '</small></span>';
      t.burns.forEach(function (x) { if (x.hit) hits++; });
    });
    return out ? '<div class="answers" aria-label="Respostas até agora">' + out + '</div>' : '';
  }
  function logHTML() {
    var s = S();
    return '<div class="logbox"><div class="logtop"><h2>Registro</h2><button class="ib" data-a="log" aria-label="Fechar">×</button></div><div class="loglist">' +
      s.log.map(function (l) { return '<div class="' + l.t + '">' + l.h + '</div>'; }).join('') + '</div></div>';
  }
  function seg(k, opts) {
    return '<div class="seg">' + opts.map(function (o) { return '<button data-a="set" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (cfg[k] === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function overlayHTML() {
    var s = S(), h = '';
    if (st.screen === 'game' && s && s.over && st.verdict && !st.modal) {
      var W = s.over.w === 'W', mine = (W && s.role === 'witch') || (!W && s.role === 'priest');
      h += '<div class="verdict ' + (W ? 'w' : 'p') + '"><div class="vin"><div class="vk">' + (mine ? 'Vitória' : 'Derrota') + '</div><h2>' + (W ? 'A Bruxa venceu' : 'O Padre venceu') + '</h2><p>' + esc(s.over.why) + '</p>' +
        '<div class="acts"><button class="btn big" data-a="again">Jogar de novo</button><button class="btn" data-a="vclose">Ver o vilarejo</button><button class="btn" data-a="menu">Menu</button></div></div></div>';
    }
    if (st.modal) {
      var body = '', title = '';
      if (st.modal === 'settings') {
        title = 'Configurações';
        body = '<div class="set"><label>Visual</label>' + seg('visual', [['enhanced', 'Aprimorado'], ['original', 'Original']]) + '</div>' +
          '<div class="set"><label>Câmera</label>' + seg('camera', [['static', 'Estática'], ['smooth', 'Suave'], ['cinematic', 'Cinematográfica']]) + '</div>' +
          '<div class="set"><label>Animações</label>' + seg('anim', [['reduced', 'Reduzidas'], ['normal', 'Normais'], ['full', 'Completas']]) + '</div>' +
          '<div class="set"><label>Som</label><button class="btn sm" data-a="mute">' + (cfg.muted ? 'Ativar som' : 'Silenciar') + '</button>' + (Sound.supported() ? '' : ' <span class="small">Seu navegador não suporta áudio.</span>') + '</div>' +
          '<div class="set"><label>Música</label><input type="range" min="0" max="100" value="' + Math.round(cfg.music * 100) + '" data-range="music" aria-label="Volume da música"></div>' +
          '<div class="set"><label>Efeitos</label><input type="range" min="0" max="100" value="' + Math.round(cfg.sfx * 100) + '" data-range="sfx" aria-label="Volume dos efeitos"></div>' +
          '<div class="set"><label>Dicas</label><label class="chk"><input type="checkbox" data-a="hintsbox"' + (cfg.hints ? ' checked' : '') + '> Mostrar probabilidades nos cartões</label></div>' +
          '<p class="small">O modo Original usa as ilustrações da folha Print and Play, sem partículas nem câmera. Regras e resultados são idênticos nos dois modos.</p>';
      } else if (st.modal === 'know') {
        title = s && s.role === 'priest' ? 'O que sei até agora' : 'O que o Padre sabe'; body = knowHTML();
      } else if (st.modal === 'help') {
        title = 'Como jogar';
        body = helpHTML();
      } else if (st.modal === 'inspect' && st.inspect != null) {
        var c = st.inspect, ch = CH[c]; title = ch.name;
        body = '<div class="insp">' + (cfg.visual === 'original' ? '<img src="assets/original/' + ch.key + '.png" alt="">' : '<img src="assets/tiles/' + ch.key + '.jpg" alt="">') + '</div><p>' + ch.lines.join(' · ') + ' · ' + (ch.sex === 'F' ? 'Mulher' : 'Homem') + '</p>';
      }
      h += '<div class="modal-back" data-a="closeback"><div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="mtop"><h2>' + esc(title) + '</h2><button class="ib" data-a="closemodal" aria-label="Fechar">×</button></div><div class="mbody">' + body + '</div></div></div>';
    }
    return h;
  }
  function helpHTML() {
    var s = S(), P = s ? s.role === 'priest' : st.role === 'priest';
    return '<p><button class="btn sm" data-a="tutorial">Fazer o tutorial interativo</button></p><p>Um vilarejo de 10 pessoas. A Bruxa escolhe em segredo <b>4 lacaios</b>, um por turno. O Padre quer queimar todos eles.</p><ol>' +
      '<li><b>Preparação:</b> um personagem sorteado é o <b>Abençoado</b>: nunca é lacaio. O vilarejo é embaralhado e fica à vista.</li>' +
      '<li><b>Cada turno (4):</b> a Bruxa convoca um lacaio, que deve ser <i>vizinho</i> de um lacaio já em jogo (no 1º turno, qualquer um). O Padre pergunta “Quantos ___ são lacaios?” usando uma característica ou o sexo, e a Bruxa responde a verdade.</li>' +
      '<li><b>Fogueira:</b> do turno 2 em diante o Padre pode queimar quantos quiser. Cada queimado sai do vilarejo e revela-se se era lacaio.</li>' +
      '<li><b>Abençoado:</b> se o Padre não queimar ninguém até o fim do turno 3, ele vê quem é. Queimar o Abençoado dá vitória imediata à Bruxa.</li>' +
      '<li><b>Vitória:</b> a Bruxa vence com <b>2 pontos</b>: 1 por lacaio vivo no fim + 1 por inocente queimado. Senão, vence o Padre.</li></ol>' +
      '<h3>' + (P ? 'Dicas para o Padre' : 'Dicas para a Bruxa') + '</h3><p>' + (P ? 'Cada resposta é uma soma: compare perguntas diferentes e procure quem explica os números. Lembre que os lacaios formam um grupo de vizinhos. Esperar até o turno 4 mostra o Abençoado e deixa você queimar com mais informação.' : 'Escolha lacaios cujas características apareçam também em muitos inocentes: assim as respostas do Padre ficam ambíguas. Vizinhança também entrega pistas, então varie a região.') + '</p>' +
      '<h3>Pontos que a folha não define</h3><ul><li>Cada queima é resolvida na hora, uma por vez.</li><li>Lacaio queimado sai da mesa da Bruxa e deixa um buraco no vilarejo.</li><li>Se não houver vizinho livre (ou nenhum lacaio vivo), a Bruxa escolhe qualquer um.</li><li>Dois inocentes queimados encerram a partida com vitória da Bruxa.</li></ul>' +
      '<h3>Glossário</h3><ul><li><b>Lacaio:</b> servo secreto da Bruxa.</li><li><b>Inocente:</b> qualquer um que não seja lacaio.</li><li><b>Vizinho:</b> cartão encostado no outro no desenho do vilarejo.</li></ul>' +
      '<h3>Atalhos</h3><p class="small"><kbd>1</kbd>–<kbd>8</kbd> perguntas · <kbd>Enter</kbd> continuar · <kbd>M</kbd> som · <kbd>L</kbd> registro · <kbd>Esc</kbd> fechar</p>' +
      '<p class="small">' + esc(AVIN.credits.game) + '. ' + esc(AVIN.credits.tiles) + '. ' + esc(AVIN.credits.audio) + '. <a href="' + AVIN.links.rules + '" target="_blank" rel="noopener">Site do autor</a>.</p>';
  }

  // ---------- eventos do jogo -> efeitos ----------
  Game.on(function (t, d) { st.q.push([t, d]); });
  function prep(e) {
    var t = e[0], d = e[1];
    if (t === 'new') { st.deal = true; st.fresh = null; st.verdict = true; st.sel = null; st.confirm = false; st.cam = { z: 1, x: 0, y: 0 }; Sound.heartbeat(false); Sound.scene('game'); }
    else if (t === 'place') st.newTok = Game.state().minions.length - 1;
    else if (t === 'burn') { st.fresh = d.c; clearTimeout(st.freshT); st.freshT = setTimeout(function () { st.fresh = null; }, 1800); }
  }
  function center(c) { var el = document.querySelector('.card[data-c="' + c + '"]'); if (!el) return { x: innerWidth / 2, y: innerHeight / 2, el: null }; var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, el: el }; }
  function flyBack() {
    if (cfg.visual !== 'enhanced' || cfg.anim === 'reduced' || !document.body.animate) return;
    var tgt = document.querySelector('.hud-s .tok:last-of-type'), st0 = document.querySelector('#stage'); if (!st0) return;
    var q = st0.getBoundingClientRect(), x0 = q.left + q.width / 2, y0 = q.top + q.height * 0.42, img = document.createElement('img');
    img.src = 'assets/ui/verso.jpg'; img.className = 'flyback'; img.alt = ''; document.body.appendChild(img);
    var r = tgt ? tgt.getBoundingClientRect() : { left: innerWidth / 2, top: 60, width: 20, height: 30 }, dx = r.left + r.width / 2 - x0, dy = r.top + r.height / 2 - y0, k = r.height / 168;
    var a = img.animate([
      { transform: 'translate(-50%,-50%) translate(0,40px) scale(.5) rotateY(90deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1) rotateY(0)', opacity: 1, offset: .3 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .6 },
      { transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')', opacity: .9 }], { duration: 1100, easing: 'ease-in-out' });
    img.style.left = x0 + 'px'; img.style.top = y0 + 'px'; a.onfinish = function () { img.remove(); };
  }
  function play(e) {
    var t = e[0], d = e[1];
    if (t === 'turn') { if (d.turn > 1) Sound.sfx('turn'); Sound.scene(d.turn === 4 ? 'turn4' : 'game'); if (d.turn === 4) Sound.heartbeat(true); }
    else if (t === 'place') { Sound.sfx('place'); flyBack(); }
    else if (t === 'question') { Sound.sfx('ask'); setTimeout(function () { Sound.sfx('answer', d.ans); }, 380); }
    else if (t === 'burn') {
      var p = center(d.c), ch = CH[d.c]; Sound.sfx('fire'); camFocus(d.c, true);
      setTimeout(function () { Sound.sfx('scream', { f: ch.sex === 'F', old: ch.t.indexOf('idoso') >= 0, young: ch.t.indexOf('jovem') >= 0 }); }, 450);
      if (cfg.visual === 'enhanced' && cfg.anim !== 'reduced') setTimeout(function () { var p = center(d.c), py = document.createElement('div'); py.className = 'pyre'; py.style.cssText = 'left:' + p.x + 'px;top:' + (p.y + 20) + 'px;--w:' + Math.round(Math.max(150, (p.el ? p.el.getBoundingClientRect().width : 90) * 2.2)) + 'px'; document.body.appendChild(py); setTimeout(function () { py.remove(); }, 1900); }, 750);
      setTimeout(function () { FX.burst(p.x, p.y, 'fire'); FX.shake($('#board'), 500); }, 650);
      setTimeout(function () {
        if (d.result === 'miss') Sound.sfx('miss'); else Sound.sfx('hit');
        if (d.result === 'blessed') Sound.sfx('toll');
      }, 1650);
    }
    else if (t === 'blessedSeen') { var q = center(d.c); Sound.sfx('blessed'); FX.burst(q.x, q.y, 'holy', 40); camFocus(d.c, false); }
    else if (t === 'over') { Sound.heartbeat(false); setTimeout(function () { var n = d.w === 'P' ? 'winP' : 'winW'; if (!Sound.scene(n)) Sound.sfx(n); }, 500); }
  }
  function dispatch(fn) {
    var r = fn(); var q = st.q; st.q = []; q.forEach(prep); render(); q.forEach(play); st.newTok = -1;
    if (st.deal) setTimeout(function () { st.deal = false; }, 900);
    if (r === false) { Sound.sfx('error'); }
    return r;
  }
  function begin(role, level) { st.screen = 'game'; dispatch(function () { Game.newGame(role, level); }); }

  // ---------- entrada ----------
  document.addEventListener('click', function (e) {
    if (st.suppress) return;
    Sound.unlock(); if (!cfg.muted && Sound.supported()) Sound.startMusic();
    var t = e.target.closest('[data-a]'); if (!t || t.disabled) return;
    var a = t.getAttribute('data-a'), v = t.getAttribute('data-v'), s = Game.state(), A = Game.act;
    if (a === 'closeback') { if (e.target !== t) return; a = 'closemodal'; }
    if (Tutorial.active() && !Tutorial.allow(a, v)) { toast('Siga o passo do tutorial.'); Sound.sfx('error'); return; }
    if (a !== 'hintsbox') Sound.sfx(a === 'card' ? 'select' : 'click');
    switch (a) {
      case 'role': st.role = v; render(); break;
      case 'level': st.level = v; render(); break;
      case 'hintsbox': cfg.hints = t.checked; render(); break;
      case 'start': begin(st.role, st.level); break;
      case 'again': begin(s.role, s.level); break;
      case 'continue': if (Game.load()) { st.screen = 'game'; st.sel = null; st.verdict = true; Sound.scene(Game.state().over ? null : (Game.state().turn === 4 ? 'turn4' : 'game')); if (Game.state().turn === 4 && !Game.state().over) Sound.heartbeat(true); render(); } else { toast('Não foi possível carregar o jogo salvo.'); render(); } break;
      case 'intro': Intro.play(); return;
      case 'tutorial': st.modal = null; startTutorial(); return;
      case 'tutnext': if (st.modal === 'know') st.modal = null; Tutorial.next(); render(); return;
      case 'tutexit': case 'tutdone': Tutorial.stop(); st.screen = 'menu'; st.modal = null; Sound.heartbeat(false); Sound.scene('menu'); render(); return;
      case 'menu': Tutorial.stop(); st.screen = 'menu'; st.modal = null; Sound.heartbeat(false); Sound.scene('menu'); render(); break;
      case 'card': { var c = +v; if (Game.bit(s.burned, c)) { st.inspect = c; st.modal = 'inspect'; render(); break; } st.sel = st.sel === c ? null : c; st.confirm = false; render(); if (s.phase === 'wplace' && !Game.bit(Game.legal(), c)) toast(s.turn === 1 ? 'O Abençoado não pode ser lacaio.' : 'Precisa ser vizinho de um lacaio vivo.'); break; }
      case 'mark': if (st.sel != null) A.mark(st.sel, v); render(); break;
      case 'ask': dispatch(function () { return A.ask(v); }); break;
      case 'place': st.sel = null; dispatch(function () { return A.place(+v); }); break;
      case 'cont': dispatch(function () { return A.cont(); }); break;
      case 'burn1': st.confirm = true; render(); break;
      case 'burnno': st.confirm = false; render(); break;
      case 'burn': st.confirm = false; st.sel = null; dispatch(function () { return A.burn(+v); }); break;
      case 'end': st.sel = null; st.confirm = false; dispatch(function () { return A.end(); }); break;
      case 'inspect': st.inspect = +v; st.modal = 'inspect'; render(); break;
      case 'modal': st.modal = v; render(); break;
      case 'closemodal': st.modal = null; render(); break;
      case 'vclose': st.verdict = false; render(); break;
      case 'set': cfg[t.getAttribute('data-k')] = v; render(); break;
      case 'mute': cfg.muted = !cfg.muted; if (!cfg.muted) Sound.startMusic(); render(); break;
      case 'log': st.logOpen = !st.logOpen; render(); break;
      case 'zin': zoom(0.25); break; case 'zout': zoom(-0.25); break; case 'zfit': fit(); break;
      case 'fs':
        try { if (document.fullscreenElement) document.exitFullscreen(); else { var p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () { toast('Tela cheia indisponível neste ambiente.'); }); } } catch (err) { toast('Tela cheia indisponível neste ambiente.'); }
        break;
    }
    if (Tutorial.active() && Tutorial.onAction(a, v)) render();
  });
  document.addEventListener('input', function (e) {
    var r = e.target.getAttribute && e.target.getAttribute('data-range'); if (!r) return;
    cfg[r] = e.target.value / 100; Sound.configure(cfg); saveCfg();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
    var s = Game.state(), k = e.key;
    if (k === 'Escape') { if (st.modal) { st.modal = null; render(); } else if (st.logOpen) { st.logOpen = false; render(); } return; }
    if (k === 'm' || k === 'M') { cfg.muted = !cfg.muted; render(); return; }
    if (st.screen !== 'game' || !s) return;
    if (k === 'l' || k === 'L') { st.logOpen = !st.logOpen; render(); return; }
    if (s.phase === 'pask' && /^[1-8]$/.test(k)) { if (Tutorial.active() && !Tutorial.allow('ask', QB.QS[+k - 1])) { toast('Siga o passo do tutorial.'); return; } if (Tutorial.active()) Tutorial.onAction('ask', QB.QS[+k - 1]); dispatch(function () { return Game.act.ask(QB.QS[+k - 1]); }); return; }
    if (s.phase === 'bot' && k === 'Enter' && !(e.target && e.target.tagName === 'BUTTON')) { dispatch(function () { return Game.act.cont(); }); }
  });
  // câmera manual: roda do mouse e arrastar
  function initStage() {
    var stg = $('#stage');
    stg.addEventListener('wheel', function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 0.15 : -0.15); }, { passive: false });
    stg.addEventListener('pointerdown', function (e) { if (st.cam.z > 1 && !e.target.closest('#zoomctl')) st.drag = { x: e.clientX, y: e.clientY, ox: st.cam.x, oy: st.cam.y, moved: false }; });
    window.addEventListener('pointermove', function (e) {
      var d = st.drag; if (!d) return; var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 7) return; d.moved = true;
      st.cam.x = d.ox + dx; st.cam.y = d.oy + dy; camClamp(); camApply(false);
    });
    window.addEventListener('pointerup', function () { var d = st.drag; st.drag = null; if (d && d.moved) { st.suppress = true; setTimeout(function () { st.suppress = false; }, 0); } });
  }
  function init() {
    FX.init($('#fx')); initStage(); render();
    window.addEventListener('resize', function () { sizeBoard(); });
    if (window.ResizeObserver) new ResizeObserver(function () { sizeBoard(); }).observe($('#stage'));
  }
  return { init: init, render: render, _st: st, _cfg: cfg };
})();
