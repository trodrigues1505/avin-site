(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const LS_CFG = 'avin-editor:cfg', LS_DRAFT = 'avin-editor:rascunho';
  const POSTS_DIR = 'src/content/articles', IMG_DIR = 'src/assets/posts';
  // Destinos: cada um é uma coleção do site (ver src/content.config.ts).
  const DIRS = { articles: POSTS_DIR, adventures: 'src/content/adventures', library: 'src/content/library' };
  const LIB_FILES = 'public/biblioteca';
  // Mesma lista de src/lib/library.ts
  const KINDS = ['Aventura', 'Livro', 'Personagens prontos', 'Ficha', 'Suplemento', 'Mapa ou handout', 'Outro'];
  const DEST_LABEL = { articles: 'artigo', adventures: 'aventura', library: 'biblioteca' };
  const DEST_HINT = {
    articles: 'Aparece em Artigos, com categoria, etiquetas e comentários.',
    adventures: 'Aparece no bloco Aventuras. Não tem categoria nem etiquetas.',
    library: 'Aparece no bloco Biblioteca como cartão com botão Baixar. Envie o arquivo abaixo.',
  };
  const IMG_REL = '../../assets/posts/';

  // ---------- configuração ----------
  function guessRepo() {
    const h = location.hostname, p = location.pathname.split('/').filter(Boolean);
    if (h.endsWith('.github.io') && p.length > 1) return { owner: h.split('.')[0], repo: p[0] };
    return { owner: 'trodrigues1505', repo: 'avin-site' };
  }
  function loadCfg() { try { return JSON.parse(localStorage.getItem(LS_CFG)) || null; } catch { return null; } }
  function saveCfg(c) { try { localStorage.setItem(LS_CFG, JSON.stringify(c)); } catch { /* sem armazenamento */ } }
  let cfg = loadCfg();

  // ---------- estado ----------
  const S = { posts: [], cur: null, pending: new Map(), cover: null, busy: false, fmt: 'md', mode: 'vis', dest: 'articles', pdfs: new Map() };
  let RAW = false; // converte Markdown sem reescrever endereços de imagem

  // ---------- utilidades ----------
  let toastTimer;
  function toast(html, err = false, ms = 6000) {
    const t = $('#toast'); t.innerHTML = html; t.className = 'on' + (err ? ' err' : '');
    clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(() => { t.className = ''; }, ms);
  }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function slugify(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  const today = () => new Date().toISOString().slice(0, 10);
  // Horário de Brasília (UTC-3). "2026-11-10" = 00:00; com hora vira "2026-11-10T09:00:00-03:00".
  const toDateObj = (s) => { s = String(s || ''); return new Date(s.includes('T') ? s : s + 'T00:00:00-03:00'); };
  const fullDate = (d) => (d.time ? `${d.date}T${d.time}:00-03:00` : d.date);
  const isFuture = (s) => { const t = toDateObj(s).getTime(); return !isNaN(t) && t > Date.now(); };
  const fmtBR = (s) => toDateObj(s).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
  function show(view) { document.querySelectorAll('[data-view]').forEach((e) => { e.hidden = e.dataset.view !== view; }); window.scrollTo(0, 0); }
  function b64FromText(t) { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  function textFromB64(b) { const s = atob(b.replace(/\n/g, '')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new TextDecoder().decode(u); }
  function b64FromBlob(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Falha ao ler a imagem.')); r.readAsDataURL(blob); }); }

  // ---------- GitHub API ----------
  function friendly(status, msg) {
    if (status === 401) return 'Token inválido ou expirado. Gere outro nas configurações do GitHub e reconecte.';
    if (status === 403) return 'Sem permissão (ou limite de uso do GitHub). Confira se o token tem “Contents: Read and write” neste repositório.';
    if (status === 404) return 'Não encontrado. Confira usuário, repositório e branch, e se o token tem acesso a este repositório.';
    if (status === 409 || status === 422) return 'Conflito: o arquivo mudou no GitHub. Volte à lista e abra a postagem de novo.';
    return 'Erro do GitHub (' + status + '). ' + (msg || '');
  }
  async function gh(path, { method = 'GET', body, raw = false } = {}) {
    let r;
    const base = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}${path ? '/' + path : ''}`;
    // Leituras levam um parâmetro único: o navegador não reaproveita respostas antigas (a API do GitHub é guardada em cache por ~1 min).
    const target = method === 'GET' ? base + (base.includes('?') ? '&' : '?') + '_=' + Date.now() : base;
    try { r = await fetch(target, {
      method,
      headers: Object.assign({ Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined,
    }); } catch { throw new Error('Não foi possível falar com o GitHub. Verifique a internet e se alguma extensão (bloqueador de anúncios) ou antivírus está bloqueando api.github.com.'); }
    if (!r.ok) { let m = ''; try { m = (await r.json()).message; } catch { /* sem corpo */ } const e = new Error(friendly(r.status, m)); e.status = r.status; throw e; }
    if (r.status === 204) return null;
    const txt = await r.text();
    if (raw) return txt;
    try { return JSON.parse(txt); } catch { throw new Error('Resposta inesperada do GitHub. Recarregue a página com Ctrl+F5 e tente de novo.'); }
  }
  const ref = () => '?ref=' + encodeURIComponent(cfg.branch);
  const putFile = (path, contentB64, message, sha) => gh('contents/' + encodeURI(path), { method: 'PUT', body: Object.assign({ message, content: contentB64, branch: cfg.branch }, sha ? { sha } : {}) });

  // ---------- frontmatter ----------
  function parseFM(text) {
    const t = text.replace(/\r\n/g, '\n');
    const m = t.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!m) return { data: {}, body: t };
    const data = {};
    for (const line of m[1].split('\n')) {
      const k = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/); if (!k) continue;
      let v = k[2].trim();
      if (v === 'true') v = true; else if (v === 'false') v = false;
      else if (v.startsWith('[') || v.startsWith('"')) { try { v = JSON.parse(v); } catch { v = v.replace(/^"|"$/g, ''); } }
      else if (v.startsWith("'") && v.endsWith("'")) v = v.slice(1, -1);
      data[k[1]] = v;
    }
    return { data, body: m[2].replace(/^\n+/, '') };
  }
  const KNOWN = ['title', 'description', 'date', 'updated', 'author', 'category', 'tags', 'cover', 'coverAlt', 'draft', 'originalUrl', 'format'];
  function buildFM(d, extra) {
    const out = ['---'];
    const put = (k, v) => out.push(`${k}: ${typeof v === 'string' ? JSON.stringify(v) : Array.isArray(v) ? JSON.stringify(v) : v}`);
    put('title', d.title); put('description', d.description); out.push('date: ' + (String(d.date).includes('T') ? JSON.stringify(d.date) : d.date));
    if (d.updated) out.push('updated: ' + d.updated);
    put('author', d.author); put('category', d.category); put('tags', d.tags);
    if (d.cover) { put('cover', d.cover); put('coverAlt', d.coverAlt || ''); }
    if (d.draft) put('draft', true);
    if (d.format === 'html') put('format', 'html');
    if (d.originalUrl) put('originalUrl', d.originalUrl);
    for (const k of Object.keys(extra || {})) if (!KNOWN.includes(k)) put(k, extra[k]);
    out.push('---');
    return out.join('\n');
  }

  // Aventuras: só os campos que a coleção conhece (sem autor, categoria nem etiquetas)
  function buildFMAdv(d, extra) {
    const out = ['---'];
    const put = (k, v) => out.push(`${k}: ${typeof v === 'string' || Array.isArray(v) ? JSON.stringify(v) : v}`);
    put('title', d.title); put('description', d.description);
    if (d.system) put('system', d.system);
    out.push('date: ' + (String(d.date).includes('T') ? JSON.stringify(d.date) : d.date));
    if (d.updated) out.push('updated: ' + d.updated);
    if (d.cover) { put('cover', d.cover); put('coverAlt', d.coverAlt || ''); }
    if (d.draft) put('draft', true);
    if (d.format === 'html') put('format', 'html');
    const known = ['title', 'description', 'system', 'date', 'updated', 'cover', 'coverAlt', 'draft', 'format'];
    for (const k of Object.keys(extra || {})) if (!known.includes(k)) put(k, extra[k]);
    out.push('---');
    return out.join('\n');
  }

  // ---------- prévia (Markdown simples) ----------
  function imgSrc(u) {
    if (RAW) return u;
    const name = u.split('/').pop();
    if (u.startsWith(IMG_REL)) {
      const p = S.pending.get(name); if (p) return p.url;
      return `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/${IMG_DIR}/${name}`;
    }
    return /^https?:\/\//.test(u) ? u : '';
  }
  const safeHref = (u) => (/^(https?:|mailto:|#|\/|\.\.\/)/.test(u) ? u : '#');
  function inline(s) {
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img src="${esc(imgSrc(u.replace(/&amp;/g, '&')))}" alt="${a}">`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${esc(safeHref(u.replace(/&amp;/g, '&')))}" rel="noopener">${t}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return s;
  }
  function md(text) {
    const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/); let html = '';
    for (const b of blocks) {
      const lines = b.split('\n'); const first = lines[0];
      if (!b.trim()) continue;
      let m;
      if ((m = first.match(/^(#{2,3})\s+(.*)$/)) && lines.length === 1) html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`;
      else if (lines.every((l) => /^[-*]\s+/.test(l))) html += '<ul>' + lines.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`).join('') + '</ul>';
      else if (lines.every((l) => /^>\s?/.test(l))) html += `<blockquote>${inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '))}</blockquote>`;
      else {
        let p = '';
        lines.forEach((l, i) => { p += inline(l.replace(/\s+$/, '')); if (i < lines.length - 1) p += /( {2,}|\\)$/.test(l) ? '<br>' : ' '; });
        html += `<p>${p}</p>`;
      }
    }
    return html;
  }
  function renderPreview() {
    if (S.fmt !== 'md') { countWords(); return; }
    const d = readForm();
    const cov = S.cover && (S.cover.url || (S.cover.path ? imgSrc(S.cover.path) : ''));
    $('#pane-p').innerHTML = `<h1>${esc(d.title || 'Sem título')}</h1><div class="meta">${esc(d.author)} · ${esc(d.date)} · ${esc(d.category || 'sem categoria')}</div>` + (cov ? `<p><img src="${esc(cov)}" alt="${esc(d.coverAlt || '')}"></p>` : '') + md($('#f-body').value);
    const words = ($('#f-body').value.trim().match(/\S+/g) || []).length;
    $('#count').textContent = `${words} palavras · ${Math.max(1, Math.round(words / 200))} min de leitura`;
  }


  // ---------- HTML: sanitização, estrutura, modo Visual ----------
  const INLINE = new Set(['A', 'B', 'I', 'EM', 'STRONG', 'SPAN', 'IMG', 'BR', 'CODE', 'U', 'SMALL', 'SUP', 'SUB', 'MARK', 'S']);
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    doc.querySelectorAll('script,style,link,meta,base,object,embed,form,noscript,template,title').forEach((n) => n.remove());
    doc.querySelectorAll('*').forEach((el) => {
      [...el.attributes].forEach((a) => {
        const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
        if (n.startsWith('on') || n === 'srcdoc' || n === 'formaction' || n === 'action' || (['href', 'src', 'xlink:href'].includes(n) && /^(javascript:|vbscript:|data:text)/.test(v))) el.removeAttribute(a.name);
      });
    });
    return doc.body;
  }
  // Cada bloco de nível superior numa linha, separados por linha em branco (seguro dentro de um arquivo .md)
  function structure(body) {
    const out = []; let buf = '';
    const flush = () => { if (buf.trim()) out.push('<p>' + buf.trim() + '</p>'); buf = ''; };
    body.childNodes.forEach((n) => {
      if (n.nodeType === 3) { buf += esc(n.textContent).replace(/&quot;/g, '"'); }
      else if (n.nodeType === 1 && INLINE.has(n.tagName)) { buf += n.outerHTML; }
      else if (n.nodeType === 1) { flush(); out.push(n.outerHTML); }
    });
    flush();
    return out.map((h) => h.replace(/\n[ \t]*\n/g, '\n').replace(/\n[ \t]+/g, '\n')).join('\n\n');
  }
  const normalizeHtml = (html) => structure(sanitize(html));
  const stripAttrs = (root) => { root.querySelectorAll('[style],[class],[id]').forEach((e) => { e.removeAttribute('style'); e.removeAttribute('class'); e.removeAttribute('id'); }); root.querySelectorAll('span').forEach((sp) => { if (!sp.attributes.length) sp.replaceWith(...sp.childNodes); }); };
  function toVisual(html) {
    const b = sanitize(html);
    b.querySelectorAll('img').forEach((i) => {
      const m = (i.getAttribute('src') || '').match(/^\.\.\/\.\.\/posts-img\/([\w.-]+)$/);
      if (m) { i.dataset.file = m[1]; const p = S.pending.get(m[1]); i.src = p ? p.url : `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/public/posts-img/${m[1]}`; }
    });
    return b.innerHTML;
  }
  function htmlFromVisual() {
    const b = sanitize($('#visual').innerHTML); stripAttrs(b);
    b.querySelectorAll('img[data-file]').forEach((i) => { i.setAttribute('src', '../../posts-img/' + i.dataset.file); i.removeAttribute('data-file'); i.setAttribute('loading', 'lazy'); });
    b.querySelectorAll('a[data-file]').forEach((a) => a.removeAttribute('data-file'));
    return structure(b);
  }
  function setMode(m) {
    if (m === S.mode) return;
    if (m === 'html') $('#f-html').value = htmlFromVisual(); else $('#visual').innerHTML = toVisual($('#f-html').value);
    S.mode = m; applyMode();
  }
  function applyMode() {
    $('#vis-wrap').hidden = S.mode !== 'vis'; $('#html-wrap').hidden = S.mode !== 'html';
    $('#m-vis').setAttribute('aria-selected', String(S.mode === 'vis')); $('#m-html').setAttribute('aria-selected', String(S.mode === 'html'));
  }
  function loadHtml(html) { S.mode = 'vis'; $('#visual').innerHTML = toVisual(html); $('#f-html').value = html; applyMode(); }
  function getBody() { return S.fmt === 'html' ? (S.mode === 'vis' ? htmlFromVisual() : normalizeHtml($('#f-html').value)) : $('#f-body').value; }
  function applyFmt() { const lib = S.dest === 'library'; $('#body-md').hidden = lib || S.fmt !== 'md'; $('#body-html').hidden = lib || S.fmt !== 'html'; }
  // Mostra só os campos do destino escolhido
  function applyDest() {
    document.querySelectorAll('[data-dest]').forEach((e) => { e.hidden = !e.dataset.dest.split(' ').includes(S.dest); });
    $('#f-dest').value = S.dest; $('#dest-hint').textContent = DEST_HINT[S.dest];
    applyFmt(); updateSched();
  }
  function countWords() {
    const txt = S.fmt === 'html' ? (S.mode === 'vis' ? $('#visual').textContent : $('#f-html').value.replace(/<[^>]+>/g, ' ')) : $('#f-body').value;
    const w = (txt.trim().match(/\S+/g) || []).length; $('#count2').textContent = `${w} palavras · ${Math.max(1, Math.round(w / 200))} min de leitura`;
  }

  // ---------- formulário ----------
  function readForm() {
    return {
      title: $('#f-title').value.trim(), description: $('#f-desc').value.trim(), date: $('#f-date').value, time: $('#f-time').value,
      category: $('#f-cat').value.trim(), author: $('#f-author').value.trim() || 'Thiago Rodrigues',
      tags: $('#f-tags').value.split(',').map((t) => t.trim()).filter(Boolean),
      coverAlt: $('#f-coveralt').value.trim(), slug: $('#f-slug').value.trim(),
      system: $('#f-sys').value.trim(), kind: $('#f-kind').value.trim(), article: $('#f-article').value,
    };
  }
  function setCover(c) {
    S.cover = c;
    const img = $('#cover-prev'); const src = c && (c.url || (c.path ? imgSrc(c.path) : ''));
    img.hidden = !src; if (src) img.src = src; $('#btn-cover-rm').hidden = !c;
  }
  function fillForm(post) {
    const d = post.data || {};
    $('#f-title').value = d.title || ''; $('#f-desc').value = d.description || '';
    $('#f-date').value = d.date ? String(d.date).slice(0, 10) : today(); $('#f-time').value = d.date && String(d.date).includes('T') ? String(d.date).slice(11, 16) : '';
    $('#f-cat').value = d.category || ''; $('#f-author').value = d.author || 'Thiago Rodrigues';
    $('#f-tags').value = Array.isArray(d.tags) ? d.tags.join(', ') : '';
    $('#f-coveralt').value = d.coverAlt || ''; $('#f-slug').value = post.slug || '';
    $('#f-sys').value = d.system || ''; { const kv = d.kind || 'Livro'; if (![...$('#f-kind').options].some((o) => o.value === kv)) $('#f-kind').add(new Option(kv, kv)); $('#f-kind').value = kv; } $('#f-libfile').value = '';
    { const av = d.article || ''; if (av && ![...$('#f-article').options].some((o) => o.value === av)) $('#f-article').add(new Option(av, av)); $('#f-article').value = av; }
    $('#lib-current').textContent = post.dest === 'library' && d.file ? 'Arquivo atual: ' + d.file + '. Escolha outro acima só se quiser trocá-lo.' : '';
    S.dest = post.dest || 'articles'; $('#f-dest').disabled = !post.isNew;
    $('#f-slug').readOnly = !post.isNew; S.fmt = post.fmt || 'md'; applyDest();
    if (S.fmt === 'html') { $('#f-body').value = ''; loadHtml(post.body || ''); } else $('#f-body').value = post.body || '';
    $('#f-slug').dataset.manual = post.isNew ? '' : '1';
    setCover(d.cover ? { path: d.cover } : null);
    $('#btn-delete').hidden = post.isNew; $('#btn-delete').classList.remove('armed'); $('#btn-delete').textContent = 'Excluir';
    $('#status').textContent = post.isNew ? 'Nova postagem' : 'Editando (' + DEST_LABEL[S.dest] + '): ' + post.slug;
    $('.split').dataset.tab = 'w';
    $('#tab-w').setAttribute('aria-selected', 'true'); $('#tab-p').setAttribute('aria-selected', 'false');
    updateSched(); renderPreview();
  }

  function updateSched() {
    const d = readForm(); const fut = S.dest !== 'library' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && isFuture(fullDate(d));
    $('#btn-publish').textContent = fut ? 'Agendar' : 'Publicar';
    const h = $('#sched-hint'); h.hidden = !fut;
    if (fut) h.textContent = 'Agendada para ' + fmtBR(fullDate(d)) + ' (horário de Brasília). Aparece no site sozinha; o site é atualizado de hora em hora, então pode levar até 1 hora depois do horário.';
  }

  // ---------- imagens ----------
  async function processImage(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return { blob: file, ext: (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg') };
    const bmp = await createImageBitmap(file); const MAX = 1600;
    const k = Math.min(1, MAX / bmp.width); const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const png = file.type === 'image/png';
    const blob = await new Promise((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.86));
    return { blob, ext: png ? 'png' : 'jpg' };
  }
  async function addImage(file) {
    const { blob, ext } = await processImage(file);
    const base = slugify($('#f-slug').value || $('#f-title').value) || 'imagem';
    const name = `${base}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const url = URL.createObjectURL(blob); S.pending.set(name, { blob, url });
    return { name, url };
  }

  // ---------- lista ----------
  async function listDir(dest) {
    let files;
    // A pasta de um destino só existe depois do primeiro item; sem ela, a lista é vazia.
    try { files = await gh('contents/' + DIRS[dest] + ref()); } catch (e) { if (e.status === 404 && dest !== 'articles') return []; throw e; }
    const rx = dest === 'library' ? /\.json$/ : /\.md$/;
    return Promise.all(files.filter((f) => rx.test(f.name)).map(async (f) => {
      const text = textFromB64((await gh('contents/' + encodeURI(f.path) + ref())).content);
      let data = {};
      if (dest === 'library') { try { data = JSON.parse(text); } catch { data = {}; } } else data = parseFM(text).data;
      return { dest, slug: f.name.replace(/\.(md|json)$/, ''), path: f.path, data };
    }));
  }
  async function loadPosts() {
    $('#post-list').innerHTML = '<p class="muted">Carregando…</p>';
    const [art, adv, lib] = await Promise.all(['articles', 'adventures', 'library'].map(listDir));
    S.posts = [...art, ...adv, ...lib];
    const when = (p) => { const t = toDateObj(p.data.date).getTime(); return isNaN(t) ? 0 : t; };
    S.posts.sort((x, y) => when(y) - when(x));
    renderList();
    $('#cats').innerHTML = [...new Set(art.map((p) => p.data.category).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join('');
    refreshSystems(); refreshArticles();
  }
  const systems = () => [...new Set(S.posts.filter((p) => p.dest !== 'articles').map((p) => String(p.data.system || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  function refreshArticles() {
    const sel = $('#f-article'), cur = sel.value;
    sel.innerHTML = '<option value="">Nenhum</option>' + S.posts.filter((p) => p.dest === 'articles').map((p) => `<option value="${esc(p.slug)}">${esc(p.data.title || p.slug)}</option>`).join('');
    sel.value = cur;
  }
  function refreshSystems() { $('#systems').innerHTML = systems().map((x) => `<option value="${esc(x)}">`).join(''); }
  $('#f-kind').innerHTML = KINDS.map((k) => `<option>${k}</option>`).join('');
  function renderList() {
    const box = $('#post-list');
    if (!S.posts.length) { box.innerHTML = '<p class="muted">Nenhuma postagem ainda. Clique em “Nova postagem”.</p>'; return; }
    const when = (p) => { const d = p.data.date; if (!d) return ''; return isFuture(d) || String(d).includes('T') ? fmtBR(d) : String(d).slice(0, 10); };
    box.innerHTML = S.posts.map((p, i) => {
      const state = p.data.draft ? '<span class="badge">rascunho</span>' : p.dest !== 'library' && isFuture(p.data.date) ? '<span class="badge">agendada</span>' : '';
      const where = p.dest === 'articles' ? '' : `<span class="badge">${DEST_LABEL[p.dest]}</span>`;
      const extra = p.dest === 'library' ? p.data.kind : p.dest === 'adventures' ? p.data.system : p.data.category;
      return `<div class="item"><div><h2>${esc(p.data.title || p.slug)}${where}${state}</h2><span class="muted small">${esc([when(p), extra].filter(Boolean).join(' · '))}</span></div><button type="button" data-i="${i}">Editar</button></div>`;
    }).join('');
  }
  async function openPost(i) {
    const p = S.posts[i]; toast('Abrindo…', false, 1500);
    const f = await gh('contents/' + encodeURI(p.path) + ref());
    const text = textFromB64(f.content);
    S.pending.clear(); S.pdfs.clear();
    if (p.dest === 'library') {
      let data = {}; try { data = JSON.parse(text); } catch { /* json inválido: abre vazio */ }
      S.cur = { isNew: false, dest: 'library', path: p.path, sha: f.sha, extra: data };
      fillForm({ data, body: '', slug: p.slug, isNew: false, fmt: 'md', dest: 'library' }); show('edit'); return;
    }
    const { data, body } = parseFM(text);
    S.cur = { isNew: false, dest: p.dest, path: p.path, sha: f.sha, extra: data };
    fillForm({ data, body, slug: p.slug, isNew: false, fmt: data.format === 'html' ? 'html' : 'md', dest: p.dest }); show('edit');
  }
  function newPost() {
    S.cur = { isNew: true, dest: 'articles', path: null, sha: null, extra: {} }; S.pending.clear(); S.pdfs.clear();
    let post = { data: { date: today(), author: 'Thiago Rodrigues' }, body: '', slug: '', isNew: true, fmt: 'html' };
    try { const d = JSON.parse(localStorage.getItem(LS_DRAFT)); if (d && (d.title || d.body) && confirm('Há um texto não publicado salvo neste navegador. Recuperar?')) post = { data: { title: d.title, description: d.description, date: d.date || today(), category: d.category, author: d.author, tags: d.tags, coverAlt: d.coverAlt, system: d.system, kind: d.kind }, body: d.body, slug: d.slug, isNew: true, fmt: d.fmt || 'html', dest: DIRS[d.dest] ? d.dest : 'articles' }; } catch { /* ignora */ }
    fillForm(post); show('edit');
  }

  // ---------- salvar ----------
  function setBusy(b) { S.busy = b; ['#btn-publish', '#btn-draft', '#btn-delete'].forEach((s) => { $(s).disabled = b; }); }
  async function save(asDraft) {
    if (S.busy) return;
    const d = readForm(); const body = getBody();
    if (S.cur.isNew && !$('#f-slug').dataset.manual) d.slug = slugify(d.title);
    const lib = S.dest === 'library', libFile = $('#f-libfile').files[0] || null;
    const fut = !lib && isFuture(fullDate(d));
    const err = !d.title ? 'Escreva um título.' : !d.description ? 'Escreva o resumo.' : (S.dest === 'articles' && !d.category) ? 'Informe a categoria.' : !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ? 'Informe a data.' : !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug) ? 'O endereço deve ter só letras minúsculas, números e hífens.' : ((S.dest === 'articles' || lib) && S.cover && !d.coverAlt) ? 'Descreva a imagem de capa (para acessibilidade).' : (lib && !d.kind) ? 'Informe o tipo do arquivo (ex.: PDF).' : (lib && !libFile && !(S.cur.extra && (S.cur.extra.file || S.cur.extra.url))) ? 'Escolha o arquivo para download.' : (lib && libFile && libFile.size > 90 * 1024 * 1024) ? 'O arquivo passa de 90 MB, o limite do GitHub para envio pelo editor.' : '';
    if (err) { toast(esc(err), true); return; }
    let libPlan = [];
    if (S.dest === 'articles' && !asDraft) {
      const found = pdfCandidates(body, S.fmt).filter((p) => !isRegistered(p));
      if (found.length) { libPlan = await askPdfClass(found, d); if (!libPlan) return; }
    }
    setBusy(true); toast('Enviando para o GitHub…', false, 0);
    try {
      const path = S.cur.isNew ? `${DIRS[S.dest]}/${d.slug}.${lib ? 'json' : 'md'}` : S.cur.path;
      if (S.cur.isNew) { try { await gh('contents/' + encodeURI(path) + ref()); throw Object.assign(new Error('Já existe uma postagem com este endereço. Mude o endereço.'), { mine: true }); } catch (e) { if (e.mine) throw e; if (e.status !== 404) throw e; } }
      if (lib) { await saveLibrary(d, libFile, path); return; }
      // imagens usadas
      const used = new Set(); const rx = /\.\.\/\.\.\/assets\/posts\/([\w.-]+)/g; let m;
      while ((m = rx.exec(body))) used.add(m[1]);
      if (S.fmt === 'html') { const rx2 = /\.\.\/\.\.\/posts-img\/([\w.-]+)/g; let m2; while ((m2 = rx2.exec(body))) { const p2 = S.pending.get(m2[1]); if (p2) { await putFile(`public/posts-img/${m2[1]}`, await b64FromBlob(p2.blob), 'Imagem: ' + d.title); S.pending.delete(m2[1]); } } }
      for (const name of new Set([...body.matchAll(/biblioteca\/([^\/"')\s?#]+)/g)].map((m) => { try { return decodeURIComponent(m[1]); } catch { return m[1]; } }))) {
        const f = S.pdfs.get(name); if (!f) continue;
        toast('Enviando o PDF…', false, 0);
        await putFile(`${LIB_FILES}/${name}`, await b64FromBlob(f), 'PDF: ' + d.title); S.pdfs.delete(name);
      }
      let coverPath = S.cover ? S.cover.path : '';
      if (S.cover && S.cover.name) { used.add(S.cover.name); coverPath = IMG_REL + S.cover.name; }
      for (const name of used) { const p = S.pending.get(name); if (!p) continue; await putFile(`${IMG_DIR}/${name}`, await b64FromBlob(p.blob), 'Imagem: ' + d.title); S.pending.delete(name); }
      const fm = Object.assign({}, d, { date: fullDate(d), format: S.fmt, cover: coverPath || '', draft: asDraft, originalUrl: S.cur.extra.originalUrl, updated: S.cur.isNew ? '' : today() });
      const text = (S.dest === 'adventures' ? buildFMAdv : buildFM)(fm, S.cur.extra) + '\n\n' + body.replace(/\s+$/, '') + '\n';
      const res = await putFile(path, b64FromText(text), (asDraft ? 'Rascunho: ' : fut ? 'Agendar: ' : S.cur.isNew ? 'Publicar: ' : 'Atualizar: ') + d.title, S.cur.sha);
      S.cur = { isNew: false, dest: S.dest, path, sha: res.content.sha, extra: Object.assign({}, S.cur.extra, { originalUrl: S.cur.extra.originalUrl }) };
      if (S.cover && S.cover.name) S.cover = { path: coverPath };
      $('#f-slug').readOnly = true; $('#btn-delete').hidden = false; $('#status').textContent = 'Editando: ' + d.slug;
      try { localStorage.removeItem(LS_DRAFT); } catch { /* ignora */ }
      let libMsg = '';
      if (S.dest === 'articles') {
        try { await syncLibrary(d, asDraft); const n = libPlan.length ? await registerLibrary(libPlan, d, coverPath) : 0; if (n) libMsg = ` ${n === 1 ? '1 PDF foi adicionado' : n + ' PDFs foram adicionados'} à Biblioteca.`; }
        catch (e) { toast(`Artigo salvo, mas a Biblioteca não foi atualizada: ${esc(e.message)} Publique de novo para tentar outra vez.`, true, 0); return; }
      }
      const actions = `https://github.com/${cfg.owner}/${cfg.repo}/actions`;
      toast(asDraft ? 'Rascunho salvo no GitHub. Não aparece no site.' : fut ? `Agendada para ${esc(fmtBR(fullDate(d)))}. Aparece no site sozinha, em até 1 hora depois desse horário.${libMsg}` : `Publicado! O site atualiza em 1 a 3 minutos. <a href="${actions}" target="_blank" rel="noopener">Acompanhar</a> · <a href="../${S.dest === 'adventures' ? 'aventuras' : 'artigos'}/${esc(d.slug)}/" target="_blank" rel="noopener">Ver no site</a>${libMsg}`, false, 14000);
    } catch (e) { toast(esc(e.message), true, 0); } finally { setBusy(false); }
  }
  // ---------- PDFs do artigo -> Biblioteca ----------
  // Reconhece: arquivos da biblioteca do site, links .pdf, links de arquivo do Google Drive e links externos cujo texto diz "PDF".
  function pdfCandidates(body, fmt) {
    const links = [];
    if (fmt === 'html') sanitize(body).querySelectorAll('a[href]').forEach((a) => links.push({ href: a.getAttribute('href').trim(), text: a.textContent.trim() }));
    else { const rx = /(^|[^!])\[([^\]]*)\]\(([^)\s]+)\)/g; let m; while ((m = rx.exec(body))) links.push({ href: m[3], text: m[2].trim() }); }
    const out = new Map();
    for (const l of links) {
      const lib = l.href.match(/(?:^|\/)biblioteca\/([^\/?#]+)$/); let key, file = '';
      if (lib) { try { file = decodeURIComponent(lib[1]); } catch { file = lib[1]; } key = 'f:' + file; }
      else if (/^https?:\/\//i.test(l.href) && (/\.pdf([?#].*)?$/i.test(l.href) || /^https?:\/\/(drive|docs)\.google\.com\/(file\/d\/|uc\?)/i.test(l.href) || /\bpdf\b/i.test(l.text))) key = 'u:' + l.href;
      else continue;
      if (!out.has(key)) out.set(key, { file, url: file ? '' : l.href, text: l.text });
    }
    return [...out.values()];
  }
  const isRegistered = (p) => S.posts.some((x) => x.dest === 'library' && (p.file ? x.data.file === p.file : x.data.url === p.url));
  function cleanTitle(text, fallback) {
    const t = String(text || '').replace(/[\u{1F300}-\u{1FAFF}←-⇿☀-➿]/gu, '').replace(/^\s*(?:[Bb]aixar|[Bb]aixe|[Dd]ownload)\s+(?:(?:o|a|os|as)\s+)?/, '').replace(/\s*[\(\[]?\s*pdf\s*[\)\]]?\s*$/i, '').replace(/^[\s:—–-]+|[\s:—–-]+$/g, '');
    return t.length >= 3 ? t : fallback;
  }
  function guessKind(s) { return /aventura/i.test(s) ? 'Aventura' : /personagen/i.test(s) ? 'Personagens prontos' : /ficha/i.test(s) ? 'Ficha' : /livro|manual|edi[cç][aã]o/i.test(s) ? 'Livro' : ''; }
  const hostOf = (u) => { try { return new URL(u).hostname + ' — ' + decodeURIComponent(new URL(u).pathname).slice(0, 60); } catch { return u; } };

  // Janela que pede o tipo, o sistema e o título de cada PDF novo. Resolve com a lista ou null (cancelado).
  function askPdfClass(found, d) {
    return new Promise((resolve) => {
      const dlg = $('#pdf-dialog'), form = $('#pdf-form'), box = $('#pdf-items'), err = $('#pdf-err');
      const sys = systems(), plain = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), guessSys = sys.find((x) => d.tags.some((t) => plain(t) === plain(x))) || '';
      $('#pdf-dlg-intro').textContent = (found.length === 1 ? 'Este artigo tem um PDF. ' : `Este artigo tem ${found.length} PDFs. `) + 'Classifique para ele entrar na Biblioteca. Aventuras também aparecem no bloco Aventuras, separadas por sistema.';
      box.innerHTML = found.map((p, i) => {
        const title = cleanTitle(p.text, d.title), kind = guessKind(title + ' ' + d.title);
        return `<fieldset class="pdf-item" data-i="${i}"><legend>${esc(p.file || hostOf(p.url))}</legend>
          <label class="check"><input type="checkbox" class="p-inc" checked> Adicionar à Biblioteca</label>
          <div class="p-fields stack">
            <label>Título do material<input class="p-title" maxlength="140" value="${esc(title)}"></label>
            <div class="row2">
              <label>Tipo<select class="p-kind"><option value="">Escolha o tipo…</option>${KINDS.map((k) => `<option${k === kind ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
              <label>Sistema (opcional)<input class="p-sys" list="systems" value="${esc(guessSys)}" placeholder="Maytréia, 3D&amp;T…"></label>
            </div>
            <label>Resumo<textarea class="p-desc" rows="2" maxlength="300">${esc(d.description)}</textarea></label>
          </div></fieldset>`;
      }).join('');
      box.querySelectorAll('.p-inc').forEach((c) => c.addEventListener('change', () => c.closest('.pdf-item').classList.toggle('off', !c.checked)));
      err.hidden = true;
      let done = false;
      const finish = (v) => { if (done) return; done = true; form.onsubmit = null; dlg.oncancel = null; dlg.onclose = null; if (dlg.open) dlg.close(); resolve(v); };
      form.onsubmit = (e) => {
        e.preventDefault();
        const out = [];
        for (const f of box.querySelectorAll('.pdf-item')) {
          if (!f.querySelector('.p-inc').checked) continue;
          const r = { p: found[+f.dataset.i], title: f.querySelector('.p-title').value.trim(), kind: f.querySelector('.p-kind').value, system: f.querySelector('.p-sys').value.trim(), description: f.querySelector('.p-desc').value.trim() };
          if (!r.title || !r.kind) { err.textContent = 'Preencha o título e escolha o tipo de cada PDF (ou desmarque “Adicionar à Biblioteca”).'; err.hidden = false; return; }
          out.push(r);
        }
        finish(out);
      };
      $('#pdf-cancel').onclick = () => finish(null);
      dlg.oncancel = (e) => { e.preventDefault(); finish(null); };
      dlg.onclose = () => finish(null);
      dlg.showModal();
    });
  }
  // Cria um item da Biblioteca (.json) para cada PDF classificado
  async function registerLibrary(plan, d, coverPath) {
    let n = 0;
    for (const it of plan) {
      if (it.p.file && !S.pdfs.has(it.p.file)) { try { await gh('contents/' + encodeURI(`${LIB_FILES}/${it.p.file}`) + ref()); } catch (e) { if (e.status === 404) throw new Error(`O arquivo ${it.p.file} não está em public/biblioteca/. Use o botão PDF para enviá-lo.`); throw e; } }
      const taken = new Set(S.posts.filter((x) => x.dest === 'library').map((x) => x.slug));
      const base = slugify(it.title) || 'pdf'; let slug = base, k = 2; while (taken.has(slug)) slug = base + '-' + k++;
      const data = { title: it.title, description: it.description || d.description, kind: it.kind };
      if (it.system) data.system = it.system;
      if (it.p.file) data.file = it.p.file; else data.url = it.p.url;
      data.date = fullDate(d); data.article = d.slug;
      if (coverPath) { data.cover = coverPath; data.coverAlt = d.coverAlt || ''; }
      const path = `${DIRS.library}/${slug}.json`;
      await putFile(path, b64FromText(JSON.stringify(data, null, 2) + '\n'), 'Biblioteca: ' + it.title);
      S.posts.push({ dest: 'library', slug, path, data }); n++;
    }
    refreshSystems();
    return n;
  }
  // Itens já ligados a este artigo acompanham a data e o rascunho dele (artigo agendado = item escondido até a hora)
  async function syncLibrary(d, asDraft) {
    const date = fullDate(d);
    for (const x of S.posts.filter((p) => p.dest === 'library' && p.data.article === d.slug)) {
      if (x.data.date === date && !!x.data.draft === asDraft) continue;
      const f = await gh('contents/' + encodeURI(x.path) + ref());
      const data = Object.assign({}, JSON.parse(textFromB64(f.content)), { date }); if (asDraft) data.draft = true; else delete data.draft;
      await putFile(x.path, b64FromText(JSON.stringify(data, null, 2) + '\n'), 'Biblioteca: acompanhar o artigo ' + d.slug, f.sha);
      x.data = data;
    }
  }
  // Botão PDF: guarda o arquivo para enviar na publicação e insere o link no texto
  async function attachPdf(file) {
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('Escolha um arquivo PDF.');
    if (file.size > 90 * 1024 * 1024) throw new Error('O PDF passa de 90 MB, o limite do GitHub para envio pelo editor.');
    const stem = slugify(file.name.replace(/\.pdf$/i, '')) || 'arquivo';
    let name = stem + '.pdf';
    try { await gh('contents/' + encodeURI(`${LIB_FILES}/${name}`) + ref()); name = `${stem}-${Math.random().toString(36).slice(2, 6)}.pdf`; } catch (e) { if (e.status !== 404) throw e; }
    S.pdfs.set(name, file);
    const text = prompt('Texto do link de download:', 'Baixar o PDF') || 'Baixar o PDF';
    const href = '../../biblioteca/' + name;
    if (S.fmt === 'html' && S.mode === 'vis') { restoreSel(); document.execCommand('insertHTML', false, `<a href="${href}" data-file="${name}">${esc(text)}</a>`); }
    else if (S.fmt === 'html') { const t = $('#f-html'); t.setRangeText(`<a href="${href}">${esc(text)}</a>`, t.selectionStart, t.selectionEnd, 'end'); }
    else wrap(`[${text}](${href})`, '', '');
    onInput(); toast('PDF anexado. Ele é enviado quando você publicar.', false, 4000);
  }

  // Biblioteca: envia o arquivo para public/biblioteca/ e grava o cartão (.json) em src/content/library/
  async function saveLibrary(d, file, path) {
    let fname = (S.cur.extra && S.cur.extra.file) || '';
    if (file) {
      const dot = file.name.lastIndexOf('.');
      const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
      fname = (slugify(dot > 0 ? file.name.slice(0, dot) : file.name) || 'arquivo') + (ext ? '.' + ext : '');
      try { await gh('contents/' + encodeURI(`${LIB_FILES}/${fname}`) + ref()); throw Object.assign(new Error(`Já existe um arquivo chamado ${fname} na biblioteca. Renomeie o arquivo no computador e escolha de novo.`), { mine: true }); } catch (e) { if (e.mine) throw e; if (e.status !== 404) throw e; }
      toast('Enviando o arquivo…', false, 0);
      await putFile(`${LIB_FILES}/${fname}`, await b64FromBlob(file), 'Biblioteca (arquivo): ' + d.title);
    }
    // Parte do JSON que já existe (url, draft, etc.) para não apagar nada que o formulário não mostra
    const data = Object.assign({}, S.cur.extra || {}, { title: d.title, description: d.description, kind: d.kind, date: d.date });
    if (d.system) data.system = d.system; else delete data.system;
    if (fname) { data.file = fname; delete data.url; }
    if (d.article) data.article = d.article; else delete data.article;
    if (S.cover && S.cover.name) {
      const pc = S.pending.get(S.cover.name);
      if (pc) { await putFile(`${IMG_DIR}/${S.cover.name}`, await b64FromBlob(pc.blob), 'Imagem: ' + d.title); S.pending.delete(S.cover.name); }
      data.cover = IMG_REL + S.cover.name;
    } else if (S.cover && S.cover.path) data.cover = S.cover.path; else delete data.cover;
    if (data.cover) data.coverAlt = d.coverAlt; else delete data.coverAlt;
    const json = JSON.stringify(data, null, 2) + '\n';
    const res = await putFile(path, b64FromText(json), (S.cur.isNew ? 'Biblioteca: ' : 'Atualizar biblioteca: ') + d.title, S.cur.sha);
    S.cur = { isNew: false, dest: 'library', path, sha: res.content.sha, extra: data };
    $('#f-slug').readOnly = true; $('#f-dest').disabled = true; $('#btn-delete').hidden = false; $('#f-libfile').value = '';
    $('#lib-current').textContent = data.file ? 'Arquivo atual: ' + data.file + '. Escolha outro acima só se quiser trocá-lo.' : '';
    $('#status').textContent = 'Editando (biblioteca): ' + d.slug;
    try { localStorage.removeItem(LS_DRAFT); } catch { /* ignora */ }
    toast(`Publicado na biblioteca! O site atualiza em 1 a 3 minutos. <a href="https://github.com/${cfg.owner}/${cfg.repo}/actions" target="_blank" rel="noopener">Acompanhar</a> · <a href="../biblioteca/" target="_blank" rel="noopener">Ver no site</a>`, false, 14000);
  }
  async function del() {
    const b = $('#btn-delete');
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Clique de novo para excluir'; setTimeout(() => { b.classList.remove('armed'); b.textContent = 'Excluir'; }, 5000); return; }
    setBusy(true);
    try { await gh('contents/' + encodeURI(S.cur.path), { method: 'DELETE', body: { message: 'Excluir: ' + $('#f-title').value, sha: S.cur.sha, branch: cfg.branch } }); toast('Excluída. O histórico do GitHub permite restaurar.' + (S.dest === 'library' ? ' O arquivo continua em public/biblioteca/ (apague-o no GitHub se quiser).' : '')); await loadPosts(); show('list'); }
    catch (e) { toast(esc(e.message), true, 0); } finally { setBusy(false); }
  }

  // ---------- toolbar ----------
  function wrap(a, b = a, ph = '') { const t = $('#f-body'); const s = t.selectionStart, e = t.selectionEnd; const sel = t.value.slice(s, e) || ph; t.setRangeText(a + sel + b, s, e, 'end'); t.focus(); onInput(); }
  function linePrefix(p) { const t = $('#f-body'); let s = t.selectionStart; const st = t.value.lastIndexOf('\n', s - 1) + 1; t.setRangeText(p, st, st, 'end'); t.focus(); onInput(); }
  function onInput() { updateSched(); renderPreview(); try { const d = readForm(); localStorage.setItem(LS_DRAFT, JSON.stringify(Object.assign({}, d, { body: getBody(), fmt: S.fmt, dest: S.dest }))); } catch { /* ignora */ } }

  // ---------- eventos ----------
  $('#conn-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    cfg = { owner: $('#c-owner').value.trim(), repo: $('#c-repo').value.trim(), branch: $('#c-branch').value.trim() || 'main', token: $('#c-token').value.trim() };
    try {
      const info = await gh(''); if (info.permissions && info.permissions.push === false) throw new Error('Este token só lê o repositório. Ele precisa de “Contents: Read and write”.');
      saveCfg(cfg); $('#c-token').value = ''; await loadPosts(); show('list'); toast('Conectado.', false, 2500);
    } catch (er) { cfg = loadCfg(); toast(esc(er.message), true, 0); }
  });
  $('#btn-conn').addEventListener('click', () => { const g = guessRepo(); $('#c-owner').value = (cfg && cfg.owner) || g.owner; $('#c-repo').value = (cfg && cfg.repo) || g.repo; $('#c-branch').value = (cfg && cfg.branch) || 'main'; $('#btn-logout').hidden = !cfg; show('conn'); });
  $('#btn-logout').addEventListener('click', () => { try { localStorage.removeItem(LS_CFG); } catch { /* ignora */ } cfg = null; toast('Token apagado deste navegador.'); $('#btn-conn').click(); });
  $('#btn-new').addEventListener('click', newPost);
  $('#f-dest').addEventListener('change', () => { S.dest = $('#f-dest').value; S.cur.dest = S.dest; if (S.dest === 'library' && !$('#f-kind').value) $('#f-kind').value = 'PDF'; applyDest(); onInput(); });
  $('#btn-back').addEventListener('click', () => show('list'));
  $('#post-list').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) openPost(+b.dataset.i).catch((er) => toast(esc(er.message), true, 0)); });
  $('#btn-publish').addEventListener('click', () => save(false));
  $('#btn-draft').addEventListener('click', () => save(true));
  $('#btn-delete').addEventListener('click', del);
  $('#f-title').addEventListener('input', () => { const s = $('#f-slug'); if (!s.dataset.manual && !s.readOnly) s.value = slugify($('#f-title').value); });
  $('#f-slug').addEventListener('input', () => { $('#f-slug').dataset.manual = '1'; });
  document.querySelectorAll('#f-title,#f-desc,#f-date,#f-time,#f-cat,#f-tags,#f-author,#f-coveralt,#f-body,#f-sys,#f-kind').forEach((el) => el.addEventListener('input', onInput));
  $('#f-cover').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { const { name, url } = await addImage(f); setCover({ name, url, path: IMG_REL + name }); renderPreview(); } catch (er) { toast(esc(er.message), true); } e.target.value = ''; });
  $('#btn-cover-rm').addEventListener('click', () => { setCover(null); renderPreview(); });
  $('#f-img').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { const { name } = await addImage(f); const alt = prompt('Descreva a imagem (para leitores de tela):', '') || ''; wrap(`\n\n![${alt}](${IMG_REL}${name})\n\n`, '', ''); } catch (er) { toast(esc(er.message), true); } e.target.value = ''; });
  $('.toolbar').addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.act; if (!a) return;
    ({ h2: () => linePrefix('## '), h3: () => linePrefix('### '), bold: () => wrap('**', '**', 'texto'), italic: () => wrap('*', '*', 'texto'), ul: () => linePrefix('- '), quote: () => linePrefix('> '),
      link: () => { const u = prompt('Endereço do link (https://…):', 'https://'); if (u) wrap('[', `](${u})`, 'texto do link'); }, img: () => $('#f-img').click(), pdf: () => $('#f-pdf').click() })[a]();
  });

  // ----- editor Visual/HTML -----
  let savedRange = null;
  const vis = $('#visual');
  const saveSel = () => { const s = getSelection(); if (s.rangeCount && vis.contains(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange(); };
  const restoreSel = () => { vis.focus(); if (savedRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(savedRange); } };
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* ignora */ }
  vis.addEventListener('keyup', saveSel); vis.addEventListener('mouseup', saveSel); vis.addEventListener('blur', saveSel);
  vis.addEventListener('input', onInput);
  vis.addEventListener('paste', (e) => {
    e.preventDefault(); const h = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain');
    if (h) { const b = sanitize(h); stripAttrs(b); document.execCommand('insertHTML', false, b.innerHTML); } else document.execCommand('insertText', false, t);
    onInput();
  });
  $('#f-html').addEventListener('input', onInput);
  $('#m-vis').addEventListener('click', () => { setMode('vis'); countWords(); });
  $('#m-html').addEventListener('click', () => { setMode('html'); countWords(); });
  $('#vtoolbar').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  $('#vtoolbar').addEventListener('click', (e) => {
    const c = e.target.closest('button')?.dataset.cmd; if (!c) return; restoreSel();
    const x = (k, v) => document.execCommand(k, false, v);
    ({ p: () => x('formatBlock', 'p'), h2: () => x('formatBlock', 'h2'), h3: () => x('formatBlock', 'h3'), bold: () => x('bold'), italic: () => x('italic'),
      ul: () => x('insertUnorderedList'), ol: () => x('insertOrderedList'), quote: () => x('formatBlock', 'blockquote'), unlink: () => x('unlink'),
      clear: () => { x('removeFormat'); x('formatBlock', 'p'); }, undo: () => x('undo'), redo: () => x('redo'),
      link: () => { const u = prompt('Endereço do link (https://…):', 'https://'); if (u) x('createLink', u); },
      img: () => { saveSel(); $('#f-vimg').click(); }, pdf: () => { saveSel(); $('#f-pdf').click(); } })[c]();
    saveSel(); onInput();
  });
  $('#f-pdf').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await attachPdf(f); } catch (er) { toast(esc(er.message), true); } });
  $('#f-vimg').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const { name, url } = await addImage(f); const alt = prompt('Descreva a imagem (para leitores de tela):', '') || '';
      restoreSel(); document.execCommand('insertHTML', false, `<p><img src="${url}" data-file="${name}" alt="${esc(alt)}"></p>`); onInput();
    } catch (er) { toast(esc(er.message), true); } e.target.value = '';
  });
  // ---------- tamanho da imagem (modo Visual) ----------
  // Fica em data-size na própria <img>; sem o atributo vale o tamanho original (comportamento antigo).
  const imgbar = $('#imgbar'); let selImg = null;
  try { document.execCommand('enableObjectResizing', false, false); } catch { /* ignora */ }
  function imgFromSelection() {
    const s = getSelection(); if (!s.rangeCount) return null; const r = s.getRangeAt(0);
    if (!vis.contains(r.commonAncestorContainer) || r.startContainer !== r.endContainer || r.endOffset - r.startOffset !== 1) return null;
    const n = r.startContainer.childNodes[r.startOffset]; return n && n.nodeName === 'IMG' ? n : null;
  }
  function placeImgbar() {
    if (!selImg || !selImg.isConnected) return hideImgbar();
    const r = selImg.getBoundingClientRect(), b = imgbar.getBoundingClientRect();
    const top = Math.min(Math.max(r.bottom + 8, 120), innerHeight - b.height - 90);
    imgbar.style.top = top + 'px'; imgbar.style.left = Math.max(8, Math.min(r.left, innerWidth - b.width - 8)) + 'px';
  }
  function showImgbar(img) {
    if (selImg && selImg !== img) selImg.classList.remove('sel');
    selImg = img; img.classList.add('sel');
    const cur = img.dataset.size || 'orig';
    imgbar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === cur)));
    imgbar.hidden = false; placeImgbar();
  }
  function hideImgbar() { if (selImg) selImg.classList.remove('sel'); selImg = null; imgbar.hidden = true; }
  vis.addEventListener('click', (e) => {
    if (e.target.nodeName !== 'IMG') return;
    const r = document.createRange(); r.selectNode(e.target); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  document.addEventListener('selectionchange', () => { if (S.mode !== 'vis') return hideImgbar(); const i = imgFromSelection(); if (i) showImgbar(i); else if (selImg) hideImgbar(); });
  addEventListener('scroll', placeImgbar, { passive: true }); addEventListener('resize', placeImgbar);
  imgbar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  imgbar.addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.size; if (!k || !selImg) return;
    if (k === 'orig') selImg.removeAttribute('data-size'); else selImg.dataset.size = k;
    showImgbar(selImg); onInput();
  });
  $('#m-html').addEventListener('click', hideImgbar);

  $('#btn-convert').addEventListener('click', () => {
    const t = $('#f-body').value;
    if (/!\[[^\]]*\]\(/.test(t)) { toast('Esta postagem tem imagens no texto e não pode ser convertida automaticamente.', true); return; }
    if (!confirm('Converter esta postagem para o editor Visual/HTML? O texto será transformado em HTML. Confira o resultado antes de publicar. Depois de publicada em HTML, a postagem não volta para Markdown.')) return;
    RAW = true; const html = md(t); RAW = false;
    S.fmt = 'html'; applyFmt(); loadHtml(normalizeHtml(html)); countWords(); toast('Convertida. Confira o texto e publique para salvar.', false, 5000);
  });

  const setTab = (t) => { $('.split').dataset.tab = t; $('#tab-w').setAttribute('aria-selected', String(t === 'w')); $('#tab-p').setAttribute('aria-selected', String(t === 'p')); if (t === 'p') renderPreview(); };
  $('#tab-w').addEventListener('click', () => setTab('w')); $('#tab-p').addEventListener('click', () => setTab('p'));
  window.addEventListener('beforeunload', (e) => { if (S.busy) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- início ----------
  (async function init() {
    try { localStorage.setItem('skipgc', 't'); } catch { /* ignora */ } // GoatCounter: não contar as visitas deste navegador
    if (!cfg || !cfg.token) { $('#btn-conn').click(); return; }
    try { await loadPosts(); show('list'); } catch (e) { toast(esc(e.message), true, 0); $('#btn-conn').click(); }
  })();
})();
