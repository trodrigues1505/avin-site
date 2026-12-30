// Bússola de Aventuras · Aventuras Inacabadas
// App estático: mapa Leaflet + OpenStreetMap, login Google e dados no Supabase.
// Sem configuração do Supabase, abra com ?demo=1 para ver com dados de exemplo.
import { ICONS } from './icons.js';
import { supabaseConfig } from './supabase-config.js';
import { supabaseBackend } from './supabase-backend.js';
import { groupByLocation, dayConflicts, precisionOf, PRECISION_LABEL, mesaLink, shareCaption, shortDesc, withinRadius, nearestOf, cityOf, districtOf, locStale, canSeeExactAddress, publicPlace, isBlocked, isFav, waitQueue, waitPosition, nextSession, icsText, computeAlerts, publicLocationPatch, privateLocationDoc, ownLocation, gpsErrorInfo, placeTextOf, DAYS_LONG as RULE_DAYS } from './rules.js';

const SB_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';

/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o || {}));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid8 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const icons = () => {};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const D2R = Math.PI / 180;
const mobile = () => matchMedia('(max-width:860px)').matches;
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const round2 = v => Math.round(v * 100) / 100;

const SYSTEMS = ['D&D 5e', 'Tormenta20', 'Ordem Paranormal', 'Pathfinder 2e', 'Call of Cthulhu', 'Vampiro: A Máscara', 'Old Dragon', '3D&T', 'Daggerheart', 'Blades in the Dark', 'Savage Worlds', 'Maytréia', 'Outro'];
const STYLES = ['Roleplay', 'Hack and slash', 'Exploração', 'Investigação', 'Terror', 'Combate tático', 'Sandbox', 'Narrativo e leve', 'Mistério', 'Política e intriga'];
const LEVELS = { 1: 'Iniciante', 2: 'Intermediário', 3: 'Avançado' };
const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DAYS_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const PERIODS = [['m', 'Manhã'], ['t', 'Tarde'], ['n', 'Noite']];
const CITIES = [['São Paulo', -23.5505, -46.6333], ['Rio de Janeiro', -22.9068, -43.1729], ['Belo Horizonte', -19.9167, -43.9345], ['Brasília', -15.7939, -47.8828], ['Salvador', -12.9777, -38.5016], ['Fortaleza', -3.7319, -38.5267], ['Recife', -8.0476, -34.877], ['Porto Alegre', -30.0346, -51.2177], ['Curitiba', -25.4284, -49.2733], ['Manaus', -3.119, -60.0217], ['Belém', -1.4558, -48.4902], ['Goiânia', -16.6869, -49.2648], ['Florianópolis', -27.5954, -48.548], ['Campo Grande', -20.4697, -54.6201], ['Cuiabá', -15.601, -56.0979], ['Vitória', -20.3155, -40.3128], ['Natal', -5.7945, -35.211], ['São Luís', -2.5307, -44.3068], ['Teresina', -5.0892, -42.8019], ['Maceió', -9.6498, -35.7089], ['João Pessoa', -7.1195, -34.845], ['Aracaju', -10.9091, -37.0677], ['Porto Velho', -8.7612, -63.9004], ['Rio Branco', -9.9747, -67.8107], ['Macapá', 0.0349, -51.0694], ['Boa Vista', 2.8235, -60.6758], ['Palmas', -10.2491, -48.3243], ['Campinas', -22.9099, -47.0626], ['Santos', -23.9608, -46.3336], ['Ribeirão Preto', -21.1775, -47.8103], ['Londrina', -23.3045, -51.1696], ['Niterói', -22.8832, -43.1034], ['Joinville', -26.3044, -48.8487], ['Uberlândia', -18.9186, -48.2772]];

/* ================= estado ================= */
const S = {
  uid: null, user: null, demo: false, got: {}, boot: true, slow: false,
  profiles: {}, mesas: {}, pedidos: {}, amizades: [], mensagens: [], leitura: {},
  view: 'map', tab: 'perfil', sel: null, sheet: 'peek', ptab: 'near',
  f: { q: '', sys: '', open: false, friends: false, novice: false, day: '', fav: false, radius: null }, alerts: [], alertsDismissed: false, exactAddr: {}, hl: null,
  pf: { sys: '', style: '', day: '', lvl: '' }, chat: null, pick: null, draft: null, pd: null, fq: '', centered: false, geoRes: [], deepMesa: new URLSearchParams(location.search).get('mesa'), pinCard: null
};
const me = () => S.profiles[S.uid] || null;
const nameOf = u => (S.profiles[u] && S.profiles[u].name) || 'Aventureiro';
const myLoc = () => ownLocation(me(), S.leitura && S.leitura.exactLoc); // dono: exato privado; público segue ~1 km

const allTables = () => Object.values(S.mesas);
const getT = id => S.mesas[id] || null;
function isActive(t) { if (t.kind === 'rec') return true; if (!t.date) return true; return new Date(t.date + 'T' + (t.time || '23:59')).getTime() > Date.now() - 3 * 3600e3; }
const myStatus = (t, u) => { const p = S.pedidos[t.id + '_' + (u || S.uid)]; return p ? p.status : null; };
function roster(t) { const ok = [], pending = []; for (const p of Object.values(S.pedidos)) { if (p.mesaId !== t.id) continue; if (p.status === 'in') ok.push(p.uid); else if (p.status === 'pending') pending.push(p.uid); } return { ok, pending }; }
const seatsLeft = t => Math.max(0, (t.slots || 0) - roster(t).ok.length);
function friendState(u) {
  const a = S.amizades.filter(d => d.users.includes(u) && d.users.includes(S.uid));
  if (a.some(d => d.status === 'accepted')) return 'friends';
  const sent = a.some(d => d.from === S.uid), rec = a.some(d => d.from === u);
  if (sent && rec) return 'friends'; if (sent) return 'sent'; if (rec) return 'received'; return null;
}
const isFriend = u => !!u && u !== S.uid && friendState(u) === 'friends';
const friendIds = () => Object.keys(S.profiles).filter(isFriend);
const incoming = () => Object.keys(S.profiles).filter(u => u !== S.uid && !blockedMe(u) && friendState(u) === 'received');
function friendsIn(t) { return [t.owner].concat(roster(t).ok).filter((u, i, a) => isFriend(u) && a.indexOf(u) === i); }
function km(a, b, c, d) { const t = x => x * D2R, dl = t(c - a), dg = t(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dg / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
const fmtKm = v => v < 1 ? `${Math.max(1, Math.round(v * 10)) * 100} m` : v < 10 ? `${v.toFixed(1).replace('.', ',')} km` : `${Math.round(v).toLocaleString('pt-BR')} km`;
function distOf(lat, lng) { const l = myLoc(); return l && lat != null ? km(l.lat, l.lng, lat, lng) : null; }
const hasPlace = t => t.modality !== 'online' && t.lat != null;
function whenText(t) {
  if (t.kind === 'rec') {
    const ds = (t.dows && t.dows.length ? t.dows : [+t.dow || 0]).map(Number).sort((a, b) => a - b);
    const nm = ds.map(d => DAYS_LONG[d].replace('-feira', ''));
    const list = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' e ' + nm[nm.length - 1] : nm[0];
    const base = t.freq === 'q' ? `Quinzenal, ${list}` : t.freq === 'm' ? `Mensal, ${list}` : ds.length > 1 ? `Semanal, ${list}` : `${(ds[0] === 0 || ds[0] === 6) ? 'Todo' : 'Toda'} ${DAYS_LONG[ds[0]]}`;
    return base + (t.time ? ` · ${t.time}` : '');
  }
  if (!t.date) return 'Data a combinar';
  const dt = new Date(t.date + 'T' + (t.time || '00:00'));
  return dt.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '') + (t.time ? ` · ${t.time}` : '');
}
const modLabel = { presencial: 'Presencial', online: 'Online', hibrido: 'Híbrido' };
function avatar(u, sz) { sz = sz || 36; const n = nameOf(u); const photo = S.profiles[u] && S.profiles[u].photoUrl;
  if (photo) { const ini2 = n.split(/\s+/).filter(w => /^\p{L}/u.test(w)).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    return `<span class="av photo" style="width:${sz}px;height:${sz}px" title="${esc(n)}"><img src="${esc(photo)}" alt="Foto de ${esc(n)}" loading="lazy" onerror="this.remove()">${esc(ini2)}</span>`; }
  const ini = n.split(/\s+/).filter(w => /^\p{L}/u.test(w)).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'; let h = 0; for (const c of String(u)) h = (h * 31 + c.charCodeAt(0)) % 360; return `<span class="av" style="--h:${h};width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .38)}px" title="${esc(n)}">${esc(ini)}</span>`; }
const coverHue = t => { let h = 0; for (const c of String(t.system || t.title || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function coverHTML(t, cls) {
  if (t.coverUrl) { const icn2 = t.modality === 'online' ? 'globe' : t.modality === 'hibrido' ? 'split' : 'compass';
    return `<span class="cover ${cls || ''}" style="--h:${coverHue(t)}"><img src="${esc(t.coverUrl)}" alt="Capa de ${esc(t.title)}" loading="lazy" onerror="this.parentElement.classList.add('fallback');this.remove()"><span class="coverfb" aria-hidden="true">${ic(icn2, 's24')}<b>${esc(t.system || '')}</b></span></span>`; }
  const icn = t.modality === 'online' ? 'globe' : t.modality === 'hibrido' ? 'split' : 'compass';
  return `<span class="cover fallback ${cls || ''}" style="--h:${coverHue(t)}" aria-hidden="true">${ic(icn, 's24')}<b>${esc(t.system || '')}</b></span>`;
}
const placeLine = t => publicPlace(t);
const pref = () => Object.assign({}, me() || {}, (S.leitura && S.leitura.prefs) || {});
const blockedMe = u => isBlocked(pref(), u);
const favOf = t => isFav(pref(), t.id);
async function saveMyProfile(patch, msg) {
  if (!me()) return false;
  const ok = await upd('profiles', S.uid, patch); // merge no servidor: sem ressuscitar snapshot velho
  if (ok && msg) toast(msg);
  return ok;
}
let leituraQueue = Promise.resolve();
// Escrita serializada da leitura: prefs/lastRead/exactLoc nunca se apagam
// entre si, e nada grava antes de a leitura ter carregado.
function writeLeitura(mut) {
  const job = leituraQueue.then(async () => {
    if (!S.got.leitura && !S.demo) throw new Error('leitura ainda carregando');
    const doc = clone(S.leitura || {}); delete doc.id;
    mut(doc);
    await B.set('leitura', 'leitura', doc);
    S.leitura = Object.assign({}, doc, { id: 'leitura' });
    return true;
  });
  leituraQueue = job.catch(() => {});
  return job;
}
async function savePrefs(patch, msg) {
  let ok = false;
  try { ok = await writeLeitura(doc => { doc.prefs = Object.assign({}, doc.prefs || {}, patch); }); }
  catch (e) { console.error(e); toast('Não consegui salvar agora. Tente de novo.', 'bad'); }
  if (ok && msg) toast(msg);
  return ok;
}
const avs = (list, sz) => `<span class="avs">${list.slice(0, 4).map(u => avatar(u, sz || 24)).join('')}</span>`;
const lvBars = l => `<span class="lv l${l}" title="${LEVELS[l] || ''}"><i></i><i></i><i></i></span>`;

/* ================= toast e modal ================= */
function toast(msg, kind) { const el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.textContent = msg; $('#toasts').append(el); setTimeout(() => el.remove(), 4200); }
const M = $('#modal'); let modalLock = false, modalOnClose = null;
function openModal(html, opt) {
  opt = opt || {}; modalLock = !!opt.lock; modalOnClose = opt.onClose || null;
  const prev = M.firstElementChild ? M.firstElementChild.scrollTop : 0;
  if (S.mini) { S.mini.remove(); S.mini = null; } if (S.locMini) { S.locMini.remove(); S.locMini = null; }
  M.innerHTML = `<div class="mcard" role="dialog" aria-modal="true">${html}</div>`; M.hidden = false;
  if (opt.keepScroll && M.firstElementChild) M.firstElementChild.scrollTop = prev;
  const f = M.querySelector('[autofocus]'); if (f && !opt.keepScroll) f.focus();
}
function closeModalSilently() { if (S.mini) { S.mini.remove(); S.mini = null; } if (S.locMini) { S.locMini.remove(); S.locMini = null; } M.hidden = true; M.innerHTML = ''; modalOnClose = null; }
function closeModal() { const c = modalOnClose; closeModalSilently(); if (c) c(); }
M.addEventListener('mousedown', e => { if (e.target === M && !modalLock) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!M.hidden && !modalLock) closeModal(); else if (S.pinCard) hidePinCard(); else if (S.pick) cancelPick(); } });
function confirmDlg(title, text, yesLabel, fn) { openModal(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="mfoot"><button class="btn secondary" data-act="mclose">Cancelar</button><button class="btn danger" id="cfYes">${esc(yesLabel)}</button></div>`); $('#cfYes').onclick = () => { closeModal(); fn(); }; }

/* ================= camada de dados ================= */
let B = null;
const errMsg = e => e && (e.code === '42501' || e.code === 'PGRST301' || e.code === 'permission-denied') ? 'Sem permissão para essa ação. Recarregue a página e entre de novo.' : e && (e.code === 'unavailable' || /fetch|network/i.test(e.message || '')) ? 'Sem conexão com o servidor. Tente de novo.' : 'Não foi possível salvar agora. Tente de novo.';
async function run(fn) { try { await fn(); return true; } catch (e) { console.error(e); toast(errMsg(e), 'bad'); return false; } }
const put = (coll, id, data) => run(() => B.set(coll, id, clone(data)));
const upd = (coll, id, data) => run(() => B.update(coll, id, clone(data)));
const del = (coll, id) => run(() => B.del(coll, id));
const add = (coll, data) => run(() => B.add(coll, clone(data)));

function memoryBackend(uid) {
  const store = { profiles: [], mesas: [], pedidos: [], amizades: [], mensagens: [], leitura: [], denuncias: [], enderecos: [] }, subs = [];
  const view = n => { const rows = store[n]; if (n === 'amizades' || n === 'mensagens') return rows.filter(r => r.users.includes(uid)); return rows; };
  const notify = n => subs.filter(s => s.n === n).forEach(s => s.cb(clone(view(n)).map(x => x)));
  return {
    kind: 'memory', store,
    watch(n, cb) { const s = { n, cb }; subs.push(s); setTimeout(() => cb(clone(view(n))), 0); return () => { }; },
    set(c, id, d) { const r = store[c]; const i = r.findIndex(x => x.id === id); const row = Object.assign({}, d, { id }); i < 0 ? r.push(row) : r[i] = row; notify(c); return Promise.resolve(); },
    update(c, id, d) { const r = store[c].find(x => x.id === id); if (r) Object.assign(r, d); notify(c); return Promise.resolve(); },
    del(c, id) { store[c] = store[c].filter(x => x.id !== id); notify(c); return Promise.resolve(); },
    add(c, d) { store[c].push(Object.assign({}, d, { id: uid8() })); notify(c); return Promise.resolve(); },
    signOut() { return Promise.resolve(); }
  };
}
function seedDemo(b) {
  const now = Date.now(), H = 3600e3, D = 24 * H; const iso = n => new Date(now + n * D).toISOString().slice(0, 10);
  const st = b.store;
  const P = (id, name, roles, lat, lng, extra) => st.profiles.push(Object.assign({ id, name, roles, lat, lng, bio: '', lookingForGame: true, systems: {}, styles: [], avail: [] }, extra || {}));
  P('demo-me', 'Você (demo)', { n: true, p: true }, -23.56, -46.66, { bio: 'Narrador nas horas vagas, jogador sempre.', systems: { 'D&D 5e': 3, 'Call of Cthulhu': 2 }, styles: ['Roleplay', 'Investigação'], avail: ['5-n', '6-t', '6-n'], locCity: 'São Paulo', locDistrict: 'Pinheiros', locAccuracy: 40, locSource: 'gps', locAt: now - D, waitlist: [{ mesaId: 'm8', at: now - H }] });
  st.leitura.push({ id: 'leitura', exactLoc: { lat: -23.5667, lng: -46.6925, addrParts: { cep: '05422-030', street: 'Rua dos Pinheiros', number: '500', district: 'Pinheiros', city: 'São Paulo', uf: 'SP' }, precision: 'numero', accuracy: null, source: 'endereco', at: now - D }, prefs: { prefRadius: 25, alertNear: true, lastSeenAt: now - 2 * D, favorites: ['m3'], favMeta: { m3: { at: now - 3 * D, left: 0 } }, blocked: [] } });
  P('u-marina', 'Marina Duarte', { n: true, p: true }, -23.53, -46.64, { photoUrl: 'icon.svg', bio: 'Mestre de terror e mistério. Sessões curtas e tensas.', systems: { 'Call of Cthulhu': 3, 'Ordem Paranormal': 3 }, styles: ['Terror', 'Investigação'], avail: ['2-n', '4-n'] });
  P('u-caio', 'Caio Ferraz', { n: true, p: false }, -22.97, -43.18, { bio: 'Narro em um bar de Copacabana todo sábado.' });
  P('u-bia', 'Beatriz Lima', { n: true, p: true }, -19.93, -43.94, { bio: 'Gosto de campanhas longas e personagens com defeitos.', systems: { 'Tormenta20': 3, 'D&D 5e': 2 }, styles: ['Roleplay', 'Política e intriga'], avail: ['0-t', '6-t', '3-n'] });
  P('u-tomas', 'Tomás Reis', { n: false, p: true }, -23.59, -46.68, { bio: 'Comecei há dois meses e quero aprender de verdade.', systems: { 'D&D 5e': 1, 'Old Dragon': 1 }, styles: ['Hack and slash', 'Combate tático'], avail: ['1-n', '3-n', '5-n', '6-t'] });
  P('u-iris', 'Íris Campos', { n: false, p: true }, -25.44, -49.27, { bio: 'Jogo online quando a agenda deixa.', systems: { 'Pathfinder 2e': 2, 'Daggerheart': 1 }, styles: ['Exploração', 'Narrativo e leve'], avail: ['2-n', '6-n'] });
  P('u-leo', 'Leonardo Cunha', { n: false, p: true }, -23.6, -46.67, { bio: 'Veterano de Vampiro, aberto a novidades.', systems: { 'Vampiro: A Máscara': 3, 'Blades in the Dark': 2 }, styles: ['Roleplay', 'Política e intriga'], avail: ['4-n', '5-n'] });
  const T = (id, owner, t) => st.mesas.push(Object.assign({ id, owner, createdAt: now - D, open: true, styles: [], novice: false, desc: '', dur: 4 }, t));
  T('m1', 'u-marina', { title: 'O Farol de Innsmouth', system: 'Call of Cthulhu', kind: 'rec', dows: [2], freq: 'w', time: '20:00', modality: 'presencial', place: 'Ludus Café', address: 'Rua dos Pinheiros, 500, Pinheiros, São Paulo', lat: -23.5667, lng: -46.6925, slots: 5, novice: true, styles: ['Terror', 'Investigação'], coverUrl: 'cover.svg', addrParts: { cep: '05422-030', street: 'Rua dos Pinheiros', number: '500', district: 'Pinheiros', city: 'São Paulo', uf: 'SP' }, geoPrecision: 'numero', desc: 'Investigação em uma vila costeira onde as marés não fazem sentido. Ficha pronta na mesa, sem preparo prévio.' });
  T('m7', 'u-bia', { title: 'Cinzas sobre Pinheiros', system: 'Tormenta20', kind: 'rec', dows: [4], freq: 'w', time: '19:00', modality: 'presencial', place: 'Ludus Café', address: 'Rua dos Pinheiros, 500, Pinheiros, São Paulo', addrParts: { cep: '05422-030', street: 'Rua dos Pinheiros', number: '500', district: 'Pinheiros', city: 'São Paulo', uf: 'SP' }, geoPrecision: 'numero', lat: -23.5667, lng: -46.6925, slots: 4, novice: true, styles: ['Roleplay'], desc: 'Mesmo café, outra aventura: quinta é dia de Tormenta20.', createdAt: now - 2 * H });
  T('m2', 'u-marina', { title: 'Cripta da Madrugada', system: 'Ordem Paranormal', kind: 'single', date: iso(4), time: '19:30', modality: 'online', platform: 'Discord e Foundry', slots: 4, styles: ['Terror', 'Combate tático'], desc: 'One-shot de terror para quem quer sobreviver até o amanhecer.' });
  T('m3', 'u-caio', { title: 'Rota dos Mercadores Perdidos', system: 'D&D 5e', kind: 'rec', dows: [6], freq: 'w', time: '15:00', modality: 'presencial', place: 'Bar Dado de Cobre', address: 'Av. Atlântica, 1000, Copacabana, Rio de Janeiro', lat: -22.9711, lng: -43.1862, slots: 6, novice: true, styles: ['Exploração', 'Roleplay'], desc: 'Campanha de mundo aberto, nível 3. Aceitamos novos aventureiros.' });
  T('m4', 'u-bia', { title: 'A Coroa de Cinzas', system: 'Tormenta20', kind: 'rec', dows: [0], freq: 'q', time: '14:00', modality: 'hibrido', place: 'Casa da Bia', address: 'Rua Pernambuco, 1000, Savassi, Belo Horizonte', lat: -19.9381, lng: -43.9345, platform: 'Discord', slots: 4, styles: ['Roleplay', 'Política e intriga'], desc: 'Intriga na corte de Valkaria. Quinzenal, mesa presencial com transmissão para quem não puder ir.' });
  T('m5', 'u-bia', { title: 'Taverna das Cartas Marcadas', system: 'D&D 5e', kind: 'single', date: iso(2), time: '20:00', modality: 'presencial', place: 'Loja Guilda do Dado', address: 'Rua da Bahia, 1148, Centro, Belo Horizonte', lat: -19.9208, lng: -43.9378, slots: 5, novice: true, styles: ['Narrativo e leve'], desc: 'Sessão única para apresentar o jogo a quem nunca jogou.' });
  T('m6', 'demo-me', { title: 'Contratos de Sangue', system: 'Blades in the Dark', kind: 'rec', dows: [5], freq: 'w', time: '20:30', modality: 'presencial', place: 'Estúdio Roleta', address: 'Rua Harmonia, 200, Vila Madalena, São Paulo', lat: -23.5546, lng: -46.6911, slots: 4, styles: ['Roleplay', 'Investigação'], desc: 'Uma equipe de criminosos tentando a sorte em Doskvol.' });
  T('m8', 'u-marina', { title: 'O Último Trem para Arkham', system: 'Call of Cthulhu', kind: 'rec', dows: [3], freq: 'w', time: '20:00', modality: 'presencial', place: 'Ludus Café', address: 'Rua dos Pinheiros, 500, Pinheiros, São Paulo', addrParts: { cep: '05422-030', street: 'Rua dos Pinheiros', number: '500', district: 'Pinheiros', city: 'São Paulo', uf: 'SP' }, geoPrecision: 'numero', lat: -23.5667, lng: -46.6925, slots: 4, styles: ['Terror'], desc: 'Mesa lotada de exemplo: entre na lista de espera.', createdAt: now - 9 * D });
  const R = (mesaId, mesaOwner, u, status, at) => st.pedidos.push({ id: mesaId + '_' + u, mesaId, mesaOwner, uid: u, status, at });
  R('m1', 'u-marina', 'u-tomas', 'in', now - 2 * D); R('m1', 'u-marina', 'u-leo', 'in', now - 3 * D); R('m1', 'u-marina', 'demo-me', 'in', now - 5 * D);
  R('m6', 'demo-me', 'u-tomas', 'pending', now - H); R('m6', 'demo-me', 'u-leo', 'in', now - 3 * D);
  ['u-tomas', 'u-leo', 'u-iris', 'u-caio'].forEach(u => R('m8', 'u-marina', u, 'in', now - D)); // m8 lotada: demo da lista de espera
  const F = (from, to, status) => st.amizades.push({ id: from + '_' + to, from, to, users: [from, to], status, at: now - D });
  F('u-marina', 'demo-me', 'accepted'); F('u-bia', 'demo-me', 'accepted'); F('u-tomas', 'demo-me', 'pending');
  const Mg = (id, from, to, text, ts) => st.mensagens.push({ id, from, to, users: [from, to], text, ts });
  Mg('a1', 'u-marina', 'demo-me', 'Oi! Terça tem lugar na mesa do Farol. Quer vir?', now - 5 * H);
  Mg('a2', 'demo-me', 'u-marina', 'Quero sim! Já tô dentro da lista.', now - 4 * H);
  Mg('a3', 'u-bia', 'demo-me', 'Vi que você joga Tormenta20 também. Bora combinar uma mesa?', now - 2 * H);
}

/* ================= mapa (Leaflet + OpenStreetMap) ================= */
let map = null, cluster = null, meMarker = null; const markers = new Map();
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const pinSvg = '<svg viewBox="0 0 24 28" width="34" height="40" aria-hidden="true"><path d="M12 27s9-7.4 9-15a9 9 0 1 0-18 0c0 7.6 9 15 9 15z" fill="var(--p)"/><circle cx="12" cy="12" r="6.4" fill="#fff"/></svg>';
function pinIcon(cls, label) { return L.divIcon({ className: 'mk', html: `<div class="pin ${cls}">${pinSvg}<b>${label}</b></div>`, iconSize: [34, 40], iconAnchor: [17, 40] }); }
function initMap() {
  map = L.map('map', { zoomControl: false, worldCopyJump: true, minZoom: 3, maxZoom: 19 });
  L.tileLayer(TILES, { maxZoom: 19, attribution: ATTR }).addTo(map);
  cluster = L.markerClusterGroup({ maxClusterRadius: 46, showCoverageOnHover: false, iconCreateFunction: c => L.divIcon({ className: 'mk', html: `<div class="cluster">${c.getChildCount()}</div>`, iconSize: [42, 42] }) });
  // Hover no agrupamento também abre o card (o pin "2"/"3" do zoom inicial é
  // cluster, não marcador: sem isto o card só abria depois do clique).
  cluster.on('clustermouseover', e => {
    if (mobile()) return;
    const tables = e.layer.getAllChildMarkers().flatMap(m => (m._g && m._g.tables) || []);
    if (!tables.length) return;
    const day = t => { const d = t.kind === 'rec' ? (t.dows && t.dows.length ? t.dows : [t.dow ?? 7]) : (t.date ? [new Date(t.date + 'T12:00').getDay()] : [7]); return Math.min(...d.map(Number)); };
    tables.sort((a, b) => day(a) - day(b) || String(a.time || '').localeCompare(String(b.time || '')) || String(a.title).localeCompare(String(b.title), 'pt'));
    highlightTables(tables.map(t => t.id), true); showPinCard({ key: 'cluster:' + tables.map(t => t.id).sort().join('+'), cluster: true, head: 'Aventuras por aqui', lat: e.latlng.lat, lng: e.latlng.lng, tables });
  });
  cluster.on('clustermouseout', e => { try { highlightTables(e.layer.getAllChildMarkers().flatMap(m => (m._g && m._g.tables) || []).map(t => t.id), false); } catch (err) {} if (mobile() || !S.pinCard) return; const key = S.pinCard.g.key;
    setTimeout(() => { if (S.pinCard && S.pinCard.g.key === key && !S.pinCard.el.matches(':hover')) hidePinCard(); }, 250); });
  cluster.on('clusterclick', () => hidePinCard());
  map.addLayer(cluster);
  map.on('click', e => { hidePinCard(); if (S.pick) { const cb = S.pick.cb; S.pick = null; endPickUI(); cb(e.latlng.lat, e.latlng.lng); } });
  map.fitBounds([[-33.8, -73.5], [5.3, -34.8]]);
  map.on('move zoom resize', positionPinCard);
  map.on('zoomstart', () => { if (S.pinCard && S.pinCard.g.cluster) hidePinCard(); });
}
function padding() {
  const sz = map.getSize();
  if (mobile()) { const sh = S.sel ? sz.y * .64 : S.sheet === 'open' ? Math.min(sz.y * .76, 640) : 176; return { l: 16, r: 16, t: 72, b: S.view === 'map' ? sh + 24 : 16 }; }
  return { l: S.view === 'map' ? 424 : 16, r: 76, t: 16, b: 16 };
}
function focusOn(lat, lng, z) {
  if (!map) return; z = z || map.getZoom(); const sz = map.getSize(), p = padding();
  const dx = (p.l + (sz.x - p.l - p.r) / 2) - sz.x / 2, dy = (p.t + (sz.y - p.t - p.b) / 2) - sz.y / 2;
  const c = map.unproject(map.project([lat, lng], z).subtract([dx, dy]), z);
  if (reduced()) map.setView(c, z, { animate: false }); else map.flyTo(c, z, { duration: .6 });
}
function pinList() { const ids = new Set(listFor(S.ptab).map(t => t.id)); return filtered().filter(t => hasPlace(t) && ids.has(t.id)); }
function pinCardHTML(g) {
  const rows = g.tables.map(t => { const left = seatsLeft(t);
    return `<button class="pcrow" data-act="sel" data-k="${esc(t.id)}">${coverHTML(t, 'pc')}<span class="pcmain"><b>${esc(t.title)}</b><span>${esc(t.system)} · ${esc(whenText(t))}</span><span class="pcmeta">${left > 0 && t.open !== false ? `<span class="pill ok">${left} ${left === 1 ? 'vaga' : 'vagas'}</span>` : '<span class="pill warn">Lotada</span>'}<span>${esc(nameOf(t.owner))}</span></span></span></button>`; }).join('');
  const head = g.tables.length > 1 ? `<div class="pchead">${ic('map-pin', 's14')}<b>${esc(g.head || g.tables[0].place || 'Mesmo endereço')}</b><span>${g.tables.length} aventuras aqui</span></div>` : '';
  return head + rows;
}
function showPinCard(g) {
  hidePinCard();
  const el = document.createElement('div'); el.id = 'pincard'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Aventuras neste local'); el.innerHTML = pinCardHTML(g) + '<button class="pcclose" data-act="closepin" aria-label="Fechar">×</button>';
  $('#stage').append(el); S.pinCard = { g, el };
  el.addEventListener('mouseleave', () => { if (!mobile()) hidePinCard(); });
  positionPinCard();
}
function positionPinCard() {
  if (!S.pinCard || !map) return;
  const pt = map.latLngToContainerPoint([S.pinCard.g.lat, S.pinCard.g.lng]);
  const el = S.pinCard.el, w = el.offsetWidth || 300, h = el.offsetHeight || 160, sz = map.getSize();
  let x = pt.x + 24, y = pt.y - h / 2;
  if (x + w > sz.x - 12) x = pt.x - w - 24;
  x = Math.max(12, x); y = Math.max(12, Math.min(y, sz.y - h - 12));
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
function hidePinCard() { if (S.pinCard) { S.pinCard.el.remove(); S.pinCard = null; } }
function syncMarkers() {
  if (!map) return; const seen = new Set();
  for (const g of groupByLocation(pinList())) {
    seen.add(g.key);
    const left = g.tables.reduce((sum, t) => sum + (t.open === false ? 0 : seatsLeft(t)), 0);
    const full = left <= 0, fr = g.tables.some(t => friendsIn(t).length > 0), sel = g.tables.some(t => t.id === S.sel);
    const label = g.tables.length > 1 ? g.tables.length : left;
    const sig = [g.tables.map(t => [t.id, seatsLeft(t), t.open, t.title, t.system, t.time, (t.dows || []).join(''), t.date, t.place, t.coverUrl, nameOf(t.owner)].join(':')).join(','), full, sel, fr, g.lat, g.lng].join('|');
    let m = markers.get(g.key);
    const icon = () => pinIcon((full ? 'full ' : '') + (sel ? 'sel ' : '') + (fr ? 'fr' : ''), label);
    if (!m) {
      m = L.marker([g.lat, g.lng], { icon: icon(), title: g.tables.map(t => t.title).join(' · '), alt: g.tables[0].title });
      m._g = g;
      m.on('mouseover', () => { highlightTables(m._g.tables.map(t => t.id), true); if (!mobile()) showPinCard(m._g); });
      m.on('mouseout', () => { highlightTables(m._g.tables.map(t => t.id), false); if (mobile() || !S.pinCard) return; const key = S.pinCard.g.key;
        setTimeout(() => { if (S.pinCard && S.pinCard.g.key === key && !S.pinCard.el.matches(':hover')) hidePinCard(); }, 250); });
      m.on('click', () => { if (mobile() || m._g.tables.length > 1) showPinCard(m._g); else selectTable(m._g.tables[0].id); });
      markers.set(g.key, m); cluster.addLayer(m); m._sig = sig;
    } else { m._g = g; if (m._sig !== sig) { m._sig = sig; m.setLatLng([g.lat, g.lng]); m.setIcon(icon()); } }
    m.setZIndexOffset(sel ? 1000 : 0);
  }
  markers.forEach((m, id) => { if (!seen.has(id)) { cluster.removeLayer(m); markers.delete(id); } });
  if (S.pinCard && S.pinCard.g.cluster) { const ids = new Set(pinList().map(t => t.id));
    if (S.pinCard.g.tables.some(t => !ids.has(t.id))) hidePinCard(); else positionPinCard(); }
  else if (S.pinCard && !seen.has(S.pinCard.g.key)) hidePinCard(); else positionPinCard();
  const l = myLoc();
  if (l) { const city = (me() || {}).locCity; const html = `<div class="mewrap"><div class="mepin"></div><span class="melabel">Você${city ? ' · ' + esc(city) : ''}</span></div>`;
    const icon = L.divIcon({ className: 'mk', html, iconSize: [18, 18], iconAnchor: [9, 9] });
    if (!meMarker) meMarker = L.marker([l.lat, l.lng], { icon, interactive: false, zIndexOffset: -500 }).addTo(map);
    else { meMarker.setLatLng([l.lat, l.lng]); if (meMarker._city !== city) meMarker.setIcon(icon); }
    meMarker._city = city; }
  else if (meMarker) { meMarker.remove(); meMarker = null; }
}
function startPick(label, cb, onCancel) {
  S.pick = { cb, onCancel }; closeModalSilently(); if (S.view !== 'map') go('map'); S.sheet = 'peek'; applySheet();
  $('#mapwrap').classList.add('picking'); $('#banner').innerHTML = `<div class="bn">${ic('map-pin')}<span>${esc(label)}</span><button data-act="cancelpick">Cancelar</button></div>`;
}
function endPickUI() { $('#mapwrap').classList.remove('picking'); renderBanner(); }
function cancelPick() { const p = S.pick; S.pick = null; endPickUI(); if (p && p.onCancel) p.onCancel(); }
function renderBanner() {
  if (S.pick) return; let h = '';
  if (S.demo) h += `<div class="bn soft">${ic('flask-conical', 's14')}<span>Modo demonstração, dados de exemplo</span></div>`;
  if (S.slow) h += `<div class="bn soft">${ic('wifi-off', 's14')}<span>Os dados ainda não responderam. Pode estar desatualizado.</span></div>`;
  if (S.view === 'map' && me() && !S.demo) {
    const stale = locStale(me(), Date.now(), S.leitura && S.leitura.exactLoc);
    if (!myLoc()) h += `<div class="bn">${ic('navigation')}<span>Defina sua posição para ver distâncias</span><button data-act="setpos">Definir</button></div>`;
    else if (stale && !S.locDismissed) h += `<div class="bn">${ic('triangle-alert')}<span>${stale === 'imprecisa' ? 'Sua posição salva é imprecisa e pode estar no bairro errado.' : 'Sua posição salva pode estar antiga ou errada.'} Confira onde o mapa te colocou.</span><button data-act="setpos">Não é aqui? Corrigir</button><button data-act="dismissloc" aria-label="Dispensar aviso">×</button></div>`;
  }
  if (S.view === 'map' && S.alerts.length && !S.alertsDismissed)
    h += S.alerts.slice(0, 2).map(a => `<div class="bn alertbn">${ic('bell')}<span>${esc(a.text)}</span><button data-act="sel" data-k="${esc(a.mesaId)}">Ver</button></div>`).join('')
      + `<div class="bn soft">${S.alerts.length > 2 ? `<span>+${S.alerts.length - 2} aviso(s)</span>` : ''}<button data-act="dismissalerts" style="color:var(--ink2);background:transparent">Dispensar avisos</button></div>`;
  $('#banner').innerHTML = h;
}
function refreshAlerts() {
  if (!me() || S.boot) return;
  const l = myLoc(); S.alerts = computeAlerts({ profile: Object.assign({}, pref(), l ? { lat: l.lat, lng: l.lng } : {}), uid: S.uid, mesas: allTables().filter(isActive), pedidos: S.pedidos, profiles: S.profiles });
}

/* geocodificação (Nominatim, do OpenStreetMap) */
let lastGeo = 0;
async function nominatim(path, params) {
  const wait = Math.max(0, 1100 - (Date.now() - lastGeo)); if (wait) await new Promise(r => setTimeout(r, wait)); lastGeo = Date.now();
  const u = new URL('https://nominatim.openstreetmap.org/' + path);
  u.search = new URLSearchParams(Object.assign({ format: 'jsonv2', 'accept-language': 'pt-BR', addressdetails: '1' }, params));
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('geocode ' + r.status);
  return r.json();
}
async function geocodeStructured(parts) {
  // Consulta montada dos campos com bairro + CEP: no Brasil isso acerta o
  // trecho da rua bem melhor que a busca estruturada pura do Nominatim
  // (testado: "Rua dos Pinheiros, 500, Pinheiros, São Paulo - SP, 05422-030").
  const q = [[parts.street, parts.number].filter(Boolean).join(', '), parts.district,
    [parts.city, parts.uf].filter(Boolean).join(' - '), parts.cep, 'Brasil'].filter(Boolean).join(', ');
  let rows = await nominatim('search', { q, limit: '5', countrycodes: 'br' });
  if (!rows.length && parts.street) {
    rows = await nominatim('search', { street: (parts.number ? parts.number + ' ' : '') + parts.street, city: parts.city || '', country: 'Brasil', limit: '5' });
  }
  const cepDigits = String(parts.cep || '').replace(/\D/g, '');
  const score = x => {
    const a = x.address || {}; let n = 0;
    if (cepDigits && String(a.postcode || '').replace(/\D/g, '') === cepDigits) n += 4;
    if (parts.district && [a.suburb, a.neighbourhood, a.city_district].some(v => v && v.toLowerCase() === parts.district.toLowerCase())) n += 2;
    if (a.house_number) n += 2;
    if (parts.city && [a.city, a.town, a.village].some(v => v && v.toLowerCase() === parts.city.toLowerCase())) n += 1;
    return n;
  };
  return rows.sort((a, b) => score(b) - score(a))
    .map(x => { const a = x.address || {}; return { label: x.display_name, lat: +x.lat, lng: +x.lon, precision: precisionOf(x, parts), address: a, parts: { cep: a.postcode || parts.cep || '', street: a.road || parts.street || '', number: a.house_number || parts.number || '', district: a.suburb || a.neighbourhood || a.city_district || parts.district || '', city: a.city || a.town || a.village || parts.city || '', uf: (a['ISO3166-2-lvl4'] || '').replace('BR-', '') || parts.uf || '' } }; });
}
async function reverseGeocode(lat, lng) {
  const x = await nominatim('reverse', { lat: String(lat), lon: String(lng), zoom: '18' });
  const a = x.address || {};
  return { label: x.display_name || '', parts: { cep: a.postcode || '', street: a.road || '', number: a.house_number || '', district: a.suburb || a.neighbourhood || a.city_district || '', city: a.city || a.town || a.village || '', uf: (a['ISO3166-2-lvl4'] || '').replace('BR-', '') } };
}
async function geoPermissionState() {
  try { if (navigator.permissions && navigator.permissions.query) return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) { /* sem API de permissões */ }
  return null;
}
// GPS robusto: alta precisão, 20 s, posição fresca; se der timeout/sem sinal,
// segunda tentativa acompanhando o sinal (watchPosition) e ficando com a
// melhor leitura. Negado não repete: a causa é permissão, não sinal.
async function geoLocate(onStatus) {
  if (!navigator.geolocation) return { error: 'unsupported' };
  if ((await geoPermissionState()) === 'denied') return { error: 'denied', permission: 'denied' };
  const once = () => new Promise(res => {
    try {
      navigator.geolocation.getCurrentPosition(
        p => res({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        e => res({ error: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    } catch (e) { res({ error: 'unavailable' }); }
  });
  if (onStatus) onStatus('Procurando o GPS… pode levar até 40 segundos em duas tentativas. O endereço completo abaixo funciona enquanto isso — o que você digitar fica guardado.');
  const first = await once();
  if (!first.error || first.error === 'denied') return first;
  if (onStatus) onStatus('Primeira tentativa sem sinal. Tentando de novo, acompanhando o GPS por até 20 segundos…');
  return await new Promise(res => {
    let best = null, done = false;
    const finish = v => { if (done) return; done = true; try { navigator.geolocation.clearWatch(id); } catch (e) {} res(v); };
    const timer = setTimeout(() => finish(best || { error: first.error }), 20000);
    let id;
    try {
      id = navigator.geolocation.watchPosition(
        p => { const c = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
          if (!best || c.accuracy < best.accuracy) best = c;
          if (c.accuracy != null && c.accuracy <= 50) { clearTimeout(timer); finish(c); } },
        e => { if (e.code === 1) { clearTimeout(timer); finish({ error: 'denied', permission: 'denied' }); } },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    } catch (e) { clearTimeout(timer); finish({ error: 'unavailable' }); }
  });
}
const locName = parts => [parts && parts.district, parts && parts.city].filter(Boolean).join(', ') || 'local não identificado';
const locPrivacyNote = 'Endereço exato só você vê; os outros veem só bairro/cidade e uma posição aproximada (cerca de 1 km).';
// Nada é salvo sem a pessoa confirmar o ponto.
async function confirmLocation(cand, source) {
  let parts = cand.parts || null;
  if (!parts) { try { parts = (await reverseGeocode(cand.lat, cand.lng)).parts; } catch (e) { parts = {}; } }
  const acc = cand.accuracy != null ? Math.round(cand.accuracy) : null;
  // Confirmação no mini-mapa, com o endereço editável ao lado: nada salva
  // só com bairro/cidade em texto.
  const d = locDraft();
  d.parts = { cep: parts.cep || '', street: parts.street || '', number: parts.number || '', district: parts.district || '', city: parts.city || '', uf: parts.uf || '' };
  d.lat = cand.lat; d.lng = cand.lng; d.precision = cand.precision || 'manual'; d.accuracy = acc; d.confirmed = false; d.source = source;
  S.locRes = [];
  locationHelp(null, { gpsStatus: `Achei você em ${locName(parts)}${acc != null ? ` (precisão de ±${acc >= 1000 ? (acc / 1000).toFixed(1).replace('.', ',') + ' km' : acc + ' m'} — no computador isso costuma errar o bairro)` : ''}. Confira o pin e o endereço; se a rua/número estiverem errados, corrija e localize de novo antes de salvar.` });
  const mm = $('#locmini'); if (mm) setTimeout(() => mm.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }), 60);
}
async function saveLocation(cand) {
  // Exato primeiro, na leitura do dono (RLS só ele). Se falhar, não salva o
  // público fingindo que guardou o exato.
  try { await writeLeitura(doc => { doc.exactLoc = privateLocationDoc(cand); }); }
  catch (e) { console.error(e); toast('Não consegui guardar sua posição exata agora. Tente de novo.', 'bad'); return false; }
  const ok = await saveMyProfile(publicLocationPatch(cand), `Posição salva: ${locName(cand.parts)}.`);
  if (ok) { S.locDismissed = false; focusOn(cand.lat, cand.lng, 15); refresh(); }
  return ok;
}
/* ---- endereço completo da minha posição (caminho principal) ---- */
function locDraft() {
  if (!S.locDraft) {
    const ex = (S.leitura && S.leitura.exactLoc && S.leitura.exactLoc.addrParts) || {};
    const p = me() || {};
    S.locDraft = { parts: { cep: ex.cep || '', street: ex.street || '', number: ex.number || '', district: ex.district || p.locDistrict || '', city: ex.city || p.locCity || '', uf: ex.uf || '' },
      lat: null, lng: null, precision: '', accuracy: null, confirmed: false, source: 'endereco' };
    S.locRes = [];
  }
  return S.locDraft;
}
function readLocForm() {
  const d = locDraft(), g = id => { const e = $('#' + id); return e ? e.value.trim() : null; }; let v;
  if ((v = g('loc-cep')) != null) d.parts.cep = v; if ((v = g('loc-street')) != null) d.parts.street = v;
  if ((v = g('loc-number')) != null) d.parts.number = v; if ((v = g('loc-district')) != null) d.parts.district = v;
  if ((v = g('loc-city')) != null) d.parts.city = v; if ((v = g('loc-uf')) != null) d.parts.uf = v.toUpperCase();
  return d;
}
const locStatText = () => {
  const d = locDraft();
  if (d.lat == null) return 'Preencha rua, número e cidade e toque em “Localizar endereço”. Nada é aceito sozinho: você escolhe o resultado e confere o pin.';
  const prec = d.precision ? ` Precisão: ${PRECISION_LABEL[d.precision] || d.precision}.` : '';
  return d.confirmed ? `${ic('circle-check', 's14')} Pin conferido.${prec} Arraste para ajustar, se precisar.`
    : `${ic('triangle-alert', 's14')} Confira o pin no mapa (arraste até a sua porta, se precisar) e toque em “É aqui, salvar”.${prec}`;
};
function locResHTML() {
  if (!(S.locRes || []).length) return '';
  const d = locDraft();
  return `<span class="lbl">Resultados — escolha o certo (nada é aceito sozinho)</span>` + S.locRes.map((r, i) =>
    `<button type="button" data-act="locpickres" data-i="${i}" aria-pressed="${d.lat === r.lat && d.lng === r.lng}">${ic('map-pin', 's14')}<span class="sp">${esc(r.label)}</span><span class="pill ${r.precision === 'numero' ? 'ok' : r.precision === 'rua' ? '' : 'warn'}">${PRECISION_LABEL[r.precision]}</span></button>`).join('');
}
function locationHelp(error, opt) {
  opt = opt || {};
  const d = locDraft(), ap = d.parts;
  const info = error ? gpsErrorInfo(error, opt.permission) : null;
  openModal(`<h2>Definir minha posição</h2>
   ${info ? `<div class="card stack" style="gap:6px;border-color:var(--warn)"><b>${ic('triangle-alert', 's14')} ${esc(info.title)}</b><span class="small muted">${esc(info.text)}</span></div>` : ''}
   <p class="muted small">${locPrivacyNote} Com rua e número, o ponto fica exato para você e as distâncias calculam dele.</p>
   <div class="grid2">
     <div class="field"><label for="loc-cep">CEP</label><input class="inp" id="loc-cep" maxlength="9" inputmode="numeric" value="${esc(ap.cep)}" placeholder="00000-000" autocomplete="postal-code"><span class="hint">Preenche rua, bairro e cidade.</span></div>
     <div class="field"><label for="loc-number">Número</label><input class="inp" id="loc-number" maxlength="12" value="${esc(ap.number)}" placeholder="500" autocomplete="off"></div>
   </div>
   <div class="field"><label for="loc-street">Rua / avenida</label><input class="inp" id="loc-street" maxlength="120" value="${esc(ap.street)}" placeholder="Rua dos Pinheiros" autocomplete="street-address"></div>
   <div class="grid2">
     <div class="field"><label for="loc-district">Bairro</label><input class="inp" id="loc-district" maxlength="80" value="${esc(ap.district)}" placeholder="Pinheiros"></div>
     <div class="field"><label for="loc-city">Cidade / UF</label><div class="row" style="gap:8px"><input class="inp sp" id="loc-city" maxlength="80" value="${esc(ap.city)}" placeholder="São Paulo"><input class="inp" id="loc-uf" maxlength="2" style="width:72px;text-transform:uppercase" value="${esc(ap.uf)}" placeholder="SP" aria-label="UF"></div></div>
   </div>
   <div class="row wrap"><button type="button" class="btn primary" id="locGeoBtn" data-act="locsearch">${ic('search', 's14')}Localizar endereço</button>
   <button type="button" class="btn secondary" data-act="locgps" ${opt.gpsBusy ? 'disabled aria-busy="true"' : ''}>${ic(opt.gpsBusy ? 'loader-circle' : 'navigation', 's14' + (opt.gpsBusy ? ' spin' : ''))}${opt.gpsBusy ? 'Procurando o GPS…' : 'Tentar o GPS de novo'}</button>
   <button type="button" class="btn ghost" data-act="locpick">${ic('crosshair', 's14')}Tocar no mapa</button></div>
   <p class="hint" id="loc-gps-status" role="status">${esc(opt.gpsStatus || '')}</p>
   <div class="ares" id="loc-res">${locResHTML()}</div>
   <div class="field"><div id="locmini" aria-label="Mapa para conferir e ajustar sua posição"></div>
     <span class="hint" id="loc-stat">${locStatText()}</span></div>
   <div class="mfoot wrap"><button class="btn secondary" data-act="mclose">Cancelar</button>
   <button class="btn primary" data-act="locsave" ${d.lat == null ? 'disabled' : ''}>${ic('check', 's14')}É aqui, salvar</button></div>`, { keepScroll: opt.keepScroll });
  initLocMini();
  const cepEl = $('#loc-cep');
  if (cepEl) cepEl.addEventListener('blur', () => fillLocFromCep(cepEl.value));
  ['loc-cep','loc-street','loc-number','loc-district','loc-city','loc-uf'].forEach(id => {
    const el = $('#' + id); if (!el) return;
    el.addEventListener('input', () => { S.locGen = (S.locGen || 0) + 1; readLocForm(); const dd = locDraft(); if (dd.lat != null || (S.locRes || []).length) { dd.lat = null; dd.lng = null; dd.precision = ''; dd.confirmed = false; S.locRes = []; locationHelp(error, { keepScroll: true, gpsStatus: ($('#loc-gps-status') || {}).textContent || '' }); const f = $('#' + id); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } } });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); searchLocation(); } });
  });
}
function initLocMini() {
  const el = $('#locmini'); if (!el || typeof L === 'undefined') return;
  const d = locDraft(), has = d.lat != null, ml = myLoc();
  const m = L.map(el, { attributionControl: false }).setView(has ? [d.lat, d.lng] : ml ? [ml.lat, ml.lng] : [-14.2, -51.9], has ? 18 : ml ? 13 : 4);
  const tiles = L.tileLayer(TILES, { maxZoom: 19 }).addTo(m); L.control.attribution({ prefix: false }).addAttribution(ATTR).addTo(m);
  tiles.on('tileerror', () => { const st = $('#loc-stat'); if (st && !S.locTileWarned) { S.locTileWarned = true; st.innerHTML = `${ic('triangle-alert', 's14')} O mapa não carregou (sem conexão com os mapas). O pin continua valendo, mas confira o endereço digitado antes de salvar.`; } });
  let mk = null;
  const moved = (la, lo) => { const dd = locDraft(); dd.lat = la; dd.lng = lo; dd.precision = 'manual'; dd.accuracy = null; dd.confirmed = true; if (!dd.parts.street || !dd.parts.number) dd.source = 'manual';
    const st = $('#loc-stat'); if (st) st.innerHTML = locStatText();
    const sv = document.querySelector('[data-act="locsave"]'); if (sv) sv.disabled = false;
    if (!dd.parts.district || !dd.parts.city) reverseGeocode(la, lo).then(r => { for (const k of ['district', 'city', 'uf']) if (!dd.parts[k] && r.parts[k]) dd.parts[k] = r.parts[k]; }).catch(() => {}); };
  const setMk = (la, lo) => { if (!mk) { mk = L.marker([la, lo], { draggable: true, icon: pinIcon('', '') }).addTo(m); mk.on('dragend', () => { const p = mk.getLatLng(); moved(p.lat, p.lng); }); } else mk.setLatLng([la, lo]); };
  if (has) setMk(d.lat, d.lng);
  m.on('click', e => { setMk(e.latlng.lat, e.latlng.lng); moved(e.latlng.lat, e.latlng.lng); });
  S.locMini = m; S.locMiniSet = (la, lo, z) => { if (S.locMini !== m) return; setMk(la, lo); m.setView([la, lo], z || 18, { animate: false }); };
  setTimeout(() => { if (S.locMini === m) m.invalidateSize(); }, 60);
}
async function fillLocFromCep(raw) {
  const cep = String(raw || '').replace(/\D/g, '');
  if (cep.length !== 8) return;
  const gen = (S.locGen = (S.locGen || 0) + 1);
  try {
    const j = await (await fetch('https://viacep.com.br/ws/' + cep + '/json/')).json();
    if (gen !== S.locGen || !$('#loc-cep') || ($('#loc-cep').value || '').replace(/\D/g, '') !== cep) return; // digitou outra coisa / fechou
    if (j.erro) { toast('CEP não encontrado. Confira ou preencha à mão.', 'bad'); return; }
    readLocForm(); const ap = locDraft().parts;
    ap.cep = j.cep || raw;
    if (j.logradouro) ap.street = j.logradouro;
    if (j.bairro) ap.district = j.bairro;
    if (j.localidade) ap.city = j.localidade;
    if (j.uf) ap.uf = j.uf;
    locationHelp(null, { keepScroll: true });
    const num = $('#loc-number'); if (num && !num.value) num.focus();
  } catch (e) { /* ViaCEP fora do ar: preenchimento manual segue */ }
}
async function searchLocation() {
  const d = readLocForm(), ap = d.parts;
  if (!ap.street || !ap.number || !ap.city) { toast('Para pegar o ponto exato, preencha rua, número e cidade (o CEP ajuda a preencher).', 'bad'); const f = !ap.street ? $('#loc-street') : !ap.number ? $('#loc-number') : $('#loc-city'); if (f) f.focus(); return; }
  const gen = (S.locGen = (S.locGen || 0) + 1); const snap = JSON.stringify(ap);
  const btn = $('#locGeoBtn'); if (btn) { btn.disabled = true; btn.innerHTML = `${ic('loader-circle', 's14 spin')}Buscando`; }
  const box = $('#loc-res'); if (box) box.innerHTML = '<p class="hint">Buscando o endereço…</p>';
  try {
    const rows = await geocodeStructured(ap);
    if (gen !== S.locGen || !$('#loc-res') || JSON.stringify(readLocForm().parts) !== snap) return; // endereço mudou durante a busca
    S.locRes = rows;
    if (!S.locRes.length) { if (box) box.innerHTML = '<p class="hint" style="color:var(--bad)">Não encontrei esse endereço. Confira rua, número e cidade, ou toque no mapa para marcar o pin à mão.</p>'; }
    else { if (box) box.innerHTML = locResHTML(); toast('Escolha o resultado certo na lista.'); }
  } catch (e) { console.error(e); if (box) box.innerHTML = '<p class="hint" style="color:var(--bad)">A busca de endereço não respondeu agora. Tente de novo em instantes ou toque no mapa para marcar o pin.</p>'; }
  if (btn) { btn.disabled = false; btn.innerHTML = `${ic('search', 's14')}Localizar endereço`; }
}
function pickLocRes(i) {
  const r = (S.locRes || [])[i]; if (!r) return;
  const d = readLocForm();
  d.lat = r.lat; d.lng = r.lng; d.precision = r.precision; d.accuracy = null; d.confirmed = false; d.source = 'endereco';
  // O digitado manda; o resultado só completa bairro/cidade/UF vazios.
  for (const k of ['district', 'city', 'uf']) if (!d.parts[k] && r.parts && r.parts[k]) d.parts[k] = r.parts[k];
  locationHelp(null, { keepScroll: true });
  const mm = $('#locmini'); if (mm) setTimeout(() => mm.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }), 60);
  toast(r.precision === 'numero' ? 'Confira o pin e toque em “É aqui, salvar”.' : 'Atenção: sem número exato. Arraste o pin até a sua porta e salve.');
}
async function saveLocDraft() {
  const d = readLocForm();
  if (d.lat == null) { toast('Localize o endereço e escolha o resultado, ou marque o pin no mapa.', 'bad'); return; }
  d.confirmed = true;
  const cand = { lat: d.lat, lng: d.lng, parts: Object.assign({}, d.parts), precision: d.precision, accuracy: d.accuracy, source: d.source || 'endereco' };
  closeModalSilently();
  if (await saveLocation(cand)) { S.locDraft = null; S.locRes = []; if (S.view === 'me') { S.pd = null; renderPage(true); } }
  else locationHelp(null);
}
async function useMyLocation() {
  if (S.gpsBusy) return false;
  S.gpsBusy = true;
  if ($('#loc-cep')) readLocForm(); // guarda o que já foi digitado
  locationHelp(null, { gpsBusy: true, gpsStatus: 'Procurando o GPS…' });
  try {
    const g = await geoLocate(msg => { const st = $('#loc-gps-status'); if (st) st.textContent = msg; });
    if ($('#loc-cep')) readLocForm(); // digitado durante a espera não se perde
    if (M.hidden) { toast(g.error ? 'O GPS não conseguiu desta vez. Abra “Definir minha posição” para tentar de novo ou usar o endereço completo.' : 'O GPS achou você. Abra “Definir minha posição” para conferir e salvar.', g.error ? 'bad' : ''); return !g.error; }
    if (g.error) { locationHelp(g.error, { permission: g.permission }); return false; }
    await confirmLocation(g, 'gps');
    return true;
  } finally { S.gpsBusy = false; }
}
function setPos() { locationHelp(null); }
function pickMyLocation() {
  closeModalSilently();
  startPick('Toque no mapa onde você está', (la, lo) => confirmLocation({ lat: la, lng: lo, precision: 'manual' }, 'manual'), null);
}

/* ================= mesas: filtros e painel ================= */
function filtered() {
  const q = S.f.q.trim().toLowerCase();
  return allTables().filter(isActive).filter(t => {
    if (blockedMe(t.owner)) return false;
    if (S.f.day !== '' && !daysOf(t).includes(+S.f.day)) return false;
    if (S.f.fav && !favOf(t)) return false;
    if (q && !(`${t.title} ${t.system} ${t.place || ''} ${districtOf(t)} ${cityOf(t)} ${nameOf(t.owner)}`.toLowerCase().includes(q))) return false;
    if (S.f.sys && t.system !== S.f.sys) return false;
    if (S.f.open && (seatsLeft(t) <= 0 || t.open === false)) return false;
    if (S.f.novice && !t.novice) return false;
    if (S.f.friends && !friendsIn(t).length) return false;
    return true;
  });
}
const radiusOf = () => S.f.radius != null ? S.f.radius : (pref().prefRadius != null ? pref().prefRadius : 25);
function listFor(tab, ignoreRadius) {
  let l = filtered().filter(t => tab === 'near' ? t.modality !== 'online' : t.modality !== 'presencial');
  if (tab === 'near' && myLoc()) {
    if (!ignoreRadius) l = l.filter(t => withinRadius(t, myLoc(), radiusOf()));
    l.sort((a, b) => (distOf(a.lat, a.lng) ?? 1e9) - (distOf(b.lat, b.lng) ?? 1e9));
  } else l.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return l;
}
function initPanelHead() {
  $('#pHead').innerHTML = `
  <div class="search">${ic('search')}<input id="q" type="search" placeholder="Buscar mesa, sistema, bairro ou cidade" aria-label="Buscar mesas" autocomplete="off"></div>
  <div class="chips" id="chips"></div>
  <div class="tabs" id="ptabs" role="tablist"></div>`;
  $('#q').addEventListener('input', e => { S.f.q = e.target.value; renderList(); syncMarkers(); });
  $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { const v = e.target.value.trim().toLowerCase(); if (!v) return; const c = CITIES.find(c => c[0].toLowerCase().startsWith(v)); if (c) focusOn(c[1], c[2], 11); } });
  $('#q').addEventListener('focus', () => { if (mobile() && S.sheet === 'peek') { S.sheet = 'open'; applySheet(); } });
  $('#pFoot').innerHTML = `<button class="btn primary block" data-act="newT">${ic('plus')}Inscrever uma mesa</button>`;
}
function renderChips() {
  const sysUsed = [...new Set(allTables().map(t => t.system))].sort();
  $('#chips').innerHTML = `
   ${S.ptab === 'near' ? `<select class="chip" id="fradius" aria-label="Raio de busca">${[[5, 'Até 5 km'], [10, 'Até 10 km'], [25, 'Até 25 km'], [50, 'Até 50 km'], [0, 'Todas as distâncias']].map(o => `<option value="${o[0]}" ${radiusOf() === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>` : ''}
   <button class="chip" aria-pressed="${S.f.open}" data-act="f" data-f="open">${ic('armchair', 's14')}Com vagas</button>
   <button class="chip" aria-pressed="${S.f.friends}" data-act="f" data-f="friends">${ic('users', 's14')}Amigos</button>
   <button class="chip" aria-pressed="${S.f.novice}" data-act="f" data-f="novice">${ic('sprout', 's14')}Iniciantes</button>
   <button class="chip" aria-pressed="${S.f.fav}" data-act="f" data-f="fav">${ic('heart', 's14')}Favoritas</button>
   <select class="chip" id="fsys" aria-label="Filtrar por sistema"><option value="">Qualquer sistema</option>${sysUsed.map(s => `<option ${S.f.sys === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
   <select class="chip" id="fday" aria-label="Filtrar por dia da semana"><option value="">Qualquer dia</option>${DAYS_LONG.map((n, i) => `<option value="${i}" ${String(S.f.day) === String(i) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  $('#fsys').onchange = e => { S.f.sys = e.target.value; renderList(); syncMarkers(); };
  $('#fday').onchange = e => { S.f.day = e.target.value; renderList(); syncMarkers(); };
  const fr = $('#fradius'); if (fr) fr.onchange = e => { S.f.radius = +e.target.value; if (me() && !S.demo) savePrefs({ prefRadius: S.f.radius }); renderList(); syncMarkers(); };
}
function renderTabs() {
  const n = listFor('near').length, o = listFor('online').length;
  $('#ptabs').innerHTML = `<button class="tab" role="tab" aria-selected="${S.ptab === 'near'}" data-act="ptab" data-v="near">Perto de você<span>${n}</span></button><button class="tab" role="tab" aria-selected="${S.ptab === 'online'}" data-act="ptab" data-v="online">Online<span>${o}</span></button>`;
}
function tcard(t) {
  const left = seatsLeft(t), full = left <= 0 || t.open === false, d = hasPlace(t) ? distOf(t.lat, t.lng) : null, fr = friendsIn(t);
  const icn = t.modality === 'online' ? 'globe' : t.modality === 'hibrido' ? 'split' : 'map-pin';
  return `<button class="tcard has-cover" data-act="sel" data-k="${esc(t.id)}" data-tid="${esc(t.id)}">
    ${coverHTML(t, 'thumb')}
    <span class="tmain"><b>${esc(t.title)}</b><span class="tsub">${esc(t.system)} · ${esc(whenText(t))}</span>
    <span class="tmeta">${full ? `<span class="pill">${t.open === false ? 'Inscrições fechadas' : 'Lotada'}</span>` : `<span class="pill ok">${left} ${left === 1 ? 'vaga' : 'vagas'}</span>`}
      ${placeLine(t) ? `<span>${esc(placeLine(t))}</span>` : ''}
      ${d != null ? `<span>${fmtKm(d)}</span>` : ''}
      ${favOf(t) ? `<span class="favmark" title="Favorita">${ic('heart', 's14')}</span>` : ''}
      <span>${esc(nameOf(t.owner))}</span>${fr.length ? `<span class="row" style="gap:4px">${avs(fr, 20)}<span class="small" style="color:var(--ok);font-weight:600">amigo${fr.length > 1 ? 's' : ''}</span></span>` : ''}</span></span></button>`;
}
function renderList() {
  if (S.sel && !getT(S.sel)) S.sel = null;
  const p = $('#panel'); const wasDetail = p.classList.contains('detail'); p.classList.toggle('detail', !!S.sel);
  if (S.sel) { renderDetail(); renderTabs(); if (!wasDetail) $('#pBody').scrollTop = 0; return; }
  renderTabs();
  const l = listFor(S.ptab); let h = '';
  if (S.ptab === 'near' && me() && !myLoc() && !S.demo) h += `<div class="card row" style="padding:12px 14px">${ic('navigation')}<span class="sp small">Defina sua posição para ordenar por distância.</span><button class="btn sm secondary" data-act="setpos">Definir</button></div>`;
  if (!l.length) {
    const filt = S.f.q || S.f.sys || S.f.open || S.f.friends || S.f.novice || S.f.day !== '' || S.f.fav;
    const near = S.ptab === 'near' && myLoc() ? nearestOf(listFor('near', true), myLoc()) : null;
    const radius = radiusOf();
    if (S.ptab === 'near' && near && radius && near.km > radius && !filt)
      h += `<div class="empty"><span class="eic">${ic('compass', 's24')}</span><b>Nenhuma mesa em ${radius} km de você</b><p>A mais próxima é “${esc(near.t.title)}”, a ${fmtKm(near.km)}${cityOf(near.t) ? ' em ' + esc(cityOf(near.t)) : ''}. Amplie o raio, inscreva a sua mesa ou convide um narrador da sua região.</p>
      <span class="row wrap" style="justify-content:center"><button class="btn primary sm" data-act="widerradius">Ampliar o raio</button><button class="btn secondary sm" data-act="newT">${ic('plus')}Inscrever mesa</button><button class="btn secondary sm" data-act="inviteapp">${ic('share-2', 's14')}Convidar narrador</button></span></div>`;
    else
      h += `<div class="empty"><span class="eic">${ic(S.ptab === 'near' ? 'compass' : 'globe', 's24')}</span><b>${filt ? 'Nenhuma mesa com esses filtros' : S.ptab === 'near' ? 'Nenhuma mesa inscrita ainda' : 'Nenhuma mesa online ainda'}</b><p>${filt ? 'Limpe os filtros ou busque outro sistema.' : 'Seja o primeiro narrador a marcar uma mesa no mapa — ou convide quem narra na sua região.'}</p><span class="row wrap" style="justify-content:center">${filt ? `<button class="btn secondary sm" data-act="clearf">Limpar filtros</button>` : `<button class="btn primary sm" data-act="newT">${ic('plus')}Inscrever mesa</button><button class="btn secondary sm" data-act="inviteapp">${ic('share-2', 's14')}Convidar narrador</button>`}</span></div>`;
  } else h += l.map(tcard).join('');
  if (S.ptab === 'near' && me() && !S.demo)
    h += `<button type="button" class="switch" data-act="alertnear" aria-pressed="${!!pref().alertNear}"><span class="tr"></span><span><b>Avisar quando surgir mesa perto</b><br><span class="small muted">O aviso aparece aqui dentro da Bússola ao abrir (sem e-mail nem push por enquanto), para mesas novas dentro do raio escolhido.</span></span></button>`;
  $('#pBody').innerHTML = h;
}
function selectTable(id) {
  const t = getT(id); if (!t) return; if (blockedMe(t.owner)) { toast('Você bloqueou o narrador desta mesa. Desbloqueie em Eu › Perfil para ver.', 'bad'); return; } S.sel = id; hidePinCard();
  try { const u = new URL(location.href); u.searchParams.set('mesa', id); history.replaceState(null, '', u); } catch (e) {}
  if (S.view !== 'map') go('map');
  if (mobile()) S.sheet = 'open';
  applySheet(); renderList(); syncMarkers();
  if (hasPlace(t)) focusOn(t.lat, t.lng, Math.max(map.getZoom(), 15));
}
function playerBrief(u) { const p = S.profiles[u] || {}; const ks = Object.keys(p.systems || {}); return ks.length ? esc(ks.slice(0, 2).map(k => `${k} (${LEVELS[p.systems[k]]})`).join(', ')) : 'Sem sistemas informados'; }
function renderDetail() {
  const t = getT(S.sel); if (!t) return; const r = roster(t), left = seatsLeft(t), full = left <= 0; const mine = t.owner === S.uid; const st = myStatus(t);
  const d = hasPlace(t) ? distOf(t.lat, t.lng) : null;
  const statusPill = t.open === false ? `<span class="pill bad">Inscrições fechadas</span>` : full ? `<span class="pill warn">Lotada</span>` : `<span class="pill ok">${left} ${left === 1 ? 'vaga' : 'vagas'} de ${t.slots}</span>`;
  const seats = [];
  r.ok.forEach(u => seats.push(`<div class="seat ${isFriend(u) ? 'fr' : ''}">${avatar(u, 44)}<span>${esc(nameOf(u).split(' ')[0])}</span></div>`));
  for (let i = 0; i < left; i++) seats.push(`<div class="seat free"><span class="av" style="width:44px;height:44px">+</span><span>Livre</span></div>`);
  const fr = friendsIn(t).filter(u => u !== t.owner);
  let cta = '';
  if (mine) cta = `<div class="row"><button class="btn secondary sp" data-act="editT" data-k="${esc(t.id)}">${ic('pencil')}Editar</button><button class="btn secondary sp" data-act="toggleOpen" data-k="${esc(t.id)}">${t.open === false ? 'Reabrir inscrições' : 'Fechar inscrições'}</button></div>`;
  else if (st === 'in') cta = `<div class="card row" style="background:var(--ok-soft);border-color:transparent;color:var(--ok)">${ic('circle-check')}<b class="sp">Você está nesta mesa</b><button class="btn sm ghost" data-act="withdraw" data-k="${esc(t.id)}">Sair</button></div>`;
  else if (st === 'pending') cta = `<div class="card row" style="background:var(--warn-soft);border-color:transparent;color:var(--warn)">${ic('hourglass')}<b class="sp">Pedido enviado, aguardando o narrador</b><button class="btn sm ghost" data-act="withdraw" data-k="${esc(t.id)}">Cancelar</button></div>`;
  else if (st === 'no') cta = `<div class="card row" style="background:var(--bad-soft);border-color:transparent;color:var(--bad)">${ic('circle-x')}<b class="sp">O narrador não pôde aceitar seu pedido</b><button class="btn sm ghost" data-act="request" data-k="${esc(t.id)}">Pedir de novo</button></div>`;
  else if (full && t.open !== false) {
    const pos = waitPosition(S.profiles, t.id, S.uid, S.pedidos);
    cta = pos
      ? `<div class="card row" style="background:var(--warn-soft);border-color:transparent;color:var(--warn)">${ic('hourglass')}<b class="sp">Você é o ${pos}º da lista de espera</b><button class="btn sm ghost" data-act="waitleave" data-k="${esc(t.id)}">Sair da fila</button></div>`
      : `<button class="btn primary block" data-act="waitjoin" data-k="${esc(t.id)}">${ic('hourglass')}Mesa lotada — entrar na lista de espera</button>`;
  }
  else cta = `<button class="btn primary block" data-act="request" data-k="${esc(t.id)}" ${t.open === false ? 'disabled' : ''}>${ic('hand')}${t.open === false ? 'Inscrições fechadas' : 'Pedir uma vaga'}</button>`;
  const manage = mine ? `<div class="sect"><h3>Pedidos de vaga (${r.pending.length})</h3>${r.pending.filter(u => !blockedMe(u)).length ? r.pending.filter(u => !blockedMe(u)).map(u => `<div class="req">${avatar(u, 36)}<div class="sp person"><div><b>${esc(nameOf(u))}</b><span class="small muted">${playerBrief(u)}</span></div></div><button class="btn sm primary" data-act="decide" data-k="${esc(t.id)}" data-u="${esc(u)}" data-y="1" ${full ? 'disabled' : ''}>Aceitar</button><button class="btn sm ghost" data-act="decide" data-k="${esc(t.id)}" data-u="${esc(u)}" data-y="0">Recusar</button></div>`).join('') : `<p class="muted small">Nenhum pedido no momento. Convide jogadores na aba Jogadores.</p>`}${r.ok.length ? `<p class="small muted">Para remover alguém da mesa, abra Eu › Minhas mesas.</p>` : ''}
  ${waitQueue(S.profiles, t.id, S.pedidos).length ? `<h3 style="margin-top:14px">Lista de espera (${waitQueue(S.profiles, t.id, S.pedidos).length})</h3>${waitQueue(S.profiles, t.id, S.pedidos).map((w, i) => `<div class="req"><span class="pill">${i + 1}º</span>${avatar(w.uid, 34)}<div class="sp person"><div><b>${esc(nameOf(w.uid))}</b><span class="small muted">${playerBrief(w.uid)}</span></div></div><button class="iconbtn" data-act="msg" data-u="${esc(w.uid)}" aria-label="Mensagem">${ic('message-circle')}</button></div>`).join('')}<p class="small muted">Quando abrir vaga, o primeiro da fila recebe aviso aqui na Bússola e pode pedir a vaga.</p>` : ''}</div>` : '';
  const fs = friendState(t.owner);
  const exact = S.exactAddr[t.id];
  const seeExact = canSeeExactAddress(t, S.uid, st);
  const exactText = exact ? exact.address : t.address;
  const exactLat = exact ? exact.lat : t.lat, exactLng = exact ? exact.lng : t.lng;
  const where = t.modality !== 'online' ? `<div>${ic('map-pin')}<span><b>${esc(t.place || 'Local da mesa')}</b>${seeExact && exactText ? `<br><span class="muted">${esc(exactText)}</span>` : placeLine(t) ? `<br><span class="muted">${esc([districtOf(t), cityOf(t)].filter(Boolean).join(', '))}</span><br><span class="small muted">${ic('shield', 's14')} Endereço exato só para quem está na mesa.</span>` : ''}${d != null ? `<br><span class="muted">≈ ${fmtKm(d)} de você</span>` : ''}${seeExact && exactLat != null ? `<br><a href="https://www.google.com/maps/dir/?api=1&destination=${exactLat},${exactLng}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600">Como chegar</a>` : ''}</span></div>` : '';
  $('#pBody').innerHTML = `
    <button class="dback" data-act="back">${ic('chevron-left', 's20')}Voltar à lista</button>
    ${coverHTML(t, 'hero')}
    <div class="stack" style="gap:10px"><div class="row wrap"><span class="pill acc">${esc(t.system)}</span><span class="pill teal">${modLabel[t.modality] || ''}</span>${statusPill}${t.novice ? `<span class="pill">Aceita iniciantes</span>` : ''}</div>
    <h2 class="dtitle">${esc(t.title)}</h2></div>
    <div class="meta">
      <div>${ic('calendar')}<span><b>${esc(whenText(t))}</b>${t.dur ? `<br><span class="muted">${t.dur} horas de sessão</span>` : ''}</span></div>
      ${where}
      ${t.modality !== 'presencial' ? `<div>${ic('globe')}<span><b>${esc(t.platform || 'Plataforma a combinar')}</b><br><span class="muted">Jogo online</span></span></div>` : ''}
    </div>
    <div class="sect"><h3>Narrador</h3><div class="person">${avatar(t.owner, 44)}<div><b>${esc(nameOf(t.owner))}</b></div>
      ${mine ? '<span class="pill">Você</span>' : `<button class="iconbtn" data-act="msg" data-u="${esc(t.owner)}" aria-label="Enviar mensagem">${ic('message-circle')}</button>${fs === 'friends' ? `<span class="pill ok">${ic('check', 's14')}Amigo</span>` : fs === 'sent' ? `<span class="pill">Pedido enviado</span>` : `<button class="iconbtn" data-act="friend" data-u="${esc(t.owner)}" aria-label="Adicionar aos amigos">${ic('user-plus')}</button>`}`}</div></div>
    <div class="sect"><h3>Quem está na mesa</h3><div class="seats">${seats.join('') || '<span class="muted small">Sem vagas definidas</span>'}</div>
      ${fr.length ? `<p class="small" style="color:var(--ok);font-weight:600">${fr.map(u => esc(nameOf(u).split(' ')[0])).join(', ')} ${fr.length > 1 ? 'são seus amigos e estão' : 'é seu amigo e está'} nesta mesa.</p>` : ''}</div>
    ${(t.styles || []).length ? `<div class="sect"><h3>Estilo de jogo</h3><div class="tags">${t.styles.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div></div>` : ''}
    ${t.desc ? `<div class="sect"><h3>Sobre a aventura</h3><p style="white-space:pre-wrap;color:var(--ink2)">${esc(t.desc)}</p></div>` : ''}
    ${cta}
    <div class="row wrap">
      <button class="btn secondary sp" data-act="fav" data-k="${esc(t.id)}" aria-pressed="${favOf(t)}">${ic('heart', 's14')}${favOf(t) ? 'Favoritada' : 'Favoritar'}</button>
      <button class="btn secondary sp" data-act="ics" data-k="${esc(t.id)}">${ic('calendar-plus', 's14')}Calendário (.ics)</button>
      <button class="btn secondary sp" data-act="share" data-k="${esc(t.id)}">${ic('share-2', 's14')}Divulgar</button>
    </div>
    ${mine ? '' : `<div class="row wrap"><button class="btn ghost sm" data-act="report" data-u="${esc(t.owner)}" data-k="${esc(t.id)}">${ic('flag', 's14')}Denunciar</button><button class="btn ghost sm" data-act="block" data-u="${esc(t.owner)}">${ic('ban', 's14')}Bloquear narrador</button></div>`}
    ${manage}`;
}
function applySheet() { const p = $('#panel'); p.classList.toggle('peek', mobile() && S.sheet === 'peek' && !S.sel); if (S.view === 'map' && !S.pick) setTimeout(() => { renderBanner(); map && map.invalidateSize(); }, 260); }

/* ================= ações sobre mesas ================= */
async function request(t) {
  const p = me(); if (!p) return;
  if (!(p.roles || {}).p) { saveMyProfile({ roles: Object.assign({}, p.roles, { p: true }) }); toast('Ativamos seu perfil de jogador.'); }
  const id = t.id + '_' + S.uid;
  if (S.pedidos[id] && S.pedidos[id].status === 'no') await del('pedidos', id);
  const ok = await put('pedidos', id, { mesaId: t.id, mesaOwner: t.owner, uid: S.uid, status: 'pending', at: Date.now() });
  if (ok) toast('Pedido enviado ao narrador.');
}
const withdraw = t => del('pedidos', t.id + '_' + S.uid);
function decide(t, u, yes) {
  if (yes && seatsLeft(t) <= 0) { toast('A mesa já está lotada.', 'bad'); return; }
  upd('pedidos', t.id + '_' + u, { status: yes ? 'in' : 'no', decidedAt: Date.now() }).then(ok => ok && toast(yes ? `${nameOf(u).split(' ')[0]} entrou na mesa.` : 'Pedido recusado.'));
}
const toggleOpen = t => upd('mesas', t.id, { open: t.open === false });
function deleteTable(t) {
  confirmDlg('Excluir esta mesa?', `“${t.title}” sai do mapa e os pedidos de vaga deixam de valer. Isso não pode ser desfeito.`, 'Excluir mesa', async () => {
    if (S.sel === t.id) S.sel = null;
    for (const p of Object.values(S.pedidos)) if (p.mesaId === t.id) await del('pedidos', p.id);
    if (await del('mesas', t.id)) toast('Mesa excluída.');
  });
}


/* ================= imagens (perfil e capa) ================= */
// Recorta no centro para a proporção alvo, redimensiona e comprime em JPEG.
async function processImage(file, tw, th) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(file); }
  const scale = Math.max(tw / bmp.width, th / bmp.height);
  const sw = Math.min(bmp.width, tw / scale), sh = Math.min(bmp.height, th / scale);
  const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, tw, th);
  cx.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, tw, th);
  const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.82));
  return { blob, dataUrl: cv.toDataURL('image/jpeg', 0.82) };
}
const uploadErrMsg = e => /bucket|not found|404/i.test((e && (e.message || e.error || '')) + '')
  ? 'O armazenamento de imagens ainda não foi ligado (falta a migration do bucket). Sua foto não foi enviada e o formulário continua aqui: salve sem foto ou tente depois.'
  : 'Não consegui enviar a imagem agora. O formulário continua aqui; tente de novo.';
async function uploadImage(kind, blob) {
  if (S.demo) { // demo: fica local, sem backend
    return await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  }
  if (!B.uploadImage) throw new Error('bucket de imagens indisponível');
  return B.uploadImage(kind, blob);
}

/* formulário de mesa */
const blankDraft = () => ({ id: null, title: '', system: 'D&D 5e', systemOther: '', kind: 'rec', date: '', time: '20:00', dows: [5], dur: 4, freq: 'w', modality: 'presencial', place: '', address: '', addrLabel: '', addrParts: { cep: '', street: '', number: '', district: '', city: '', uf: '' }, geoPrecision: '', addrConfirmed: false, lat: null, lng: null, platform: '', slots: 4, novice: false, styles: [], desc: '', open: true, coverUrl: '' });
function openTableForm(t) {
  if (!me()) return;
  if (t && t.exactPrivate && !S.demo && (!S.exactLoaded || S.exactLoadError || !S.exactAddr[t.id])) { toast('Não consegui carregar o endereço privado desta mesa. Editar agora poderia apagar rua e número guardados; tente de novo em instantes.', 'bad'); loadExactAddresses(); return; }
  if (t) {
    const d = Object.assign(blankDraft(), clone(t));
    d.addrParts = Object.assign(blankDraft().addrParts, t.addrParts || {});
    const ex = S.exactAddr[t.id];
    if (ex) { d.addrParts = Object.assign(d.addrParts, ex.addrParts || {}); if (ex.address) d.address = ex.address; if (ex.lat != null) { d.lat = ex.lat; d.lng = ex.lng; } }
    if (!t.dows) d.dows = t.dow != null ? [+t.dow] : [5];
    d.dur = t.dur || 4;
    if (!SYSTEMS.includes(d.system)) { d.systemOther = d.system; d.system = 'Outro'; }
    d.addrConfirmed = d.lat != null; // aventura antiga: pin existente vale, sem perder lat/lng
    S.draft = d;
  } else if (!S.draft) S.draft = blankDraft();
  S.geoRes = []; S.geoSuggest = null; renderTableForm();
}
const addrTextOf = p => [[p.street, p.number].filter(Boolean).join(', '), p.district, [p.city, p.uf].filter(Boolean).join('/')].filter(Boolean).join(', ');
function coverFieldHTML(d) {
  const src = d.coverPreview || d.coverUrl;
  return `<div class="field"><span class="lbl">Foto da aventura</span>
   <div class="imgpick">${src ? `<img src="${esc(src)}" alt="Prévia da capa">` : `<span class="imgempty">${ic('image', 's24')}<span>Sem foto: aparece uma capa padrão do sistema</span></span>`}
   <span class="row wrap"><label class="btn secondary sm">${ic('camera', 's14')}${src ? 'Trocar foto' : 'Escolher foto'}<input type="file" id="tf-cover" accept="image/*" class="vh"></label>
   ${src ? `<button type="button" class="btn ghost sm" data-act="coverrm">Remover</button>` : ''}</span></div>
   <span class="hint">A foto é recortada em 16:9 e comprimida aqui no aparelho antes de enviar.</span></div>`;
}
function renderTableForm(keep) {
  const d = S.draft; const pres = d.modality !== 'online', onl = d.modality !== 'presencial';
  const ap = d.addrParts;
  const seg = (name, opts, val) => `<div class="seg" role="group">${opts.map(o => `<button type="button" data-act="dseg" data-n="${name}" data-v="${o[0]}" aria-pressed="${String(val) === String(o[0])}">${o[1]}</button>`).join('')}</div>`;
  openModal(`
   <h2>${d.id ? 'Editar mesa' : 'Inscrever uma mesa'}</h2>
   <div class="field"><label for="tf-title">Nome da aventura</label><input class="inp" id="tf-title" maxlength="80" value="${esc(d.title)}" placeholder="Ex.: A Cripta do Rei Esquecido" autofocus></div>
   ${coverFieldHTML(d)}
   <div class="grid2"><div class="field"><label for="tf-system">Sistema</label><select class="inp" id="tf-system">${SYSTEMS.map(s => `<option ${d.system === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
   <div class="field"><label for="tf-slots">Vagas para jogadores</label><input class="inp" id="tf-slots" type="number" min="1" max="12" value="${d.slots}"></div></div>
   ${d.system === 'Outro' ? `<div class="field"><label for="tf-sysother">Qual sistema?</label><input class="inp" id="tf-sysother" maxlength="40" value="${esc(d.systemOther)}"></div>` : ''}
   <div class="field"><span class="lbl">Quando é jogada</span>${seg('kind', [['rec', 'Campanha recorrente'], ['single', 'Sessão única']], d.kind)}</div>
   ${d.kind === 'single' ? `<div class="grid2"><div class="field"><label for="tf-date">Data</label><input class="inp" id="tf-date" type="date" value="${esc(d.date)}"></div><div class="field"><label for="tf-time">Horário</label><input class="inp" id="tf-time" type="time" value="${esc(d.time)}"></div></div>`
      : `<div class="field"><span class="lbl">Dias da semana (escolha um ou mais)</span><div class="tags">${DAYS_LONG.map((n, i) => `<button type="button" class="chip" aria-pressed="${d.dows.includes(i)}" data-act="ddow" data-v="${i}">${DAYS[i]}</button>`).join('')}</div></div>
   <div class="field"><label for="tf-time">Horário (o mesmo em todos os dias)</label><input class="inp" id="tf-time" type="time" value="${esc(d.time)}" style="max-width:200px"></div>
   <div class="field"><span class="lbl">Frequência</span>${seg('freq', [['w', 'Semanal'], ['q', 'Quinzenal'], ['m', 'Mensal']], d.freq)}</div>`}
   <div class="field" style="max-width:260px"><label for="tf-dur">Duração de cada sessão</label><select class="inp" id="tf-dur">${[2, 3, 4, 5, 6, 8].map(h => `<option value="${h}" ${+d.dur === h ? 'selected' : ''}>${h} horas</option>`).join('')}</select></div>
   <div class="field"><span class="lbl">Modalidade</span>${seg('modality', [['presencial', 'Presencial'], ['online', 'Online'], ['hibrido', 'Híbrido']], d.modality)}</div>
   ${pres ? `<div class="field"><label for="tf-place">Nome do local</label><input class="inp" id="tf-place" maxlength="90" value="${esc(d.place)}" placeholder="Ex.: Ludus Café, Loja Guilda do Dado, casa do Thiago"></div>
   <div class="grid2">
     <div class="field"><label for="tf-cep">CEP</label><input class="inp" id="tf-cep" maxlength="9" inputmode="numeric" value="${esc(ap.cep)}" placeholder="00000-000" autocomplete="postal-code"><span class="hint">Preenche rua, bairro e cidade.</span></div>
     <div class="field"><label for="tf-number">Número</label><input class="inp" id="tf-number" maxlength="12" value="${esc(ap.number)}" placeholder="500"></div>
   </div>
   <div class="field"><label for="tf-street">Rua / avenida</label><input class="inp" id="tf-street" maxlength="120" value="${esc(ap.street)}" placeholder="Rua dos Pinheiros" autocomplete="street-address"></div>
   <div class="grid2">
     <div class="field"><label for="tf-district">Bairro</label><input class="inp" id="tf-district" maxlength="80" value="${esc(ap.district)}" placeholder="Pinheiros"></div>
     <div class="field"><label for="tf-city">Cidade / UF</label><div class="row" style="gap:8px"><input class="inp sp" id="tf-city" maxlength="80" value="${esc(ap.city)}" placeholder="São Paulo"><input class="inp" id="tf-uf" maxlength="2" style="width:72px;text-transform:uppercase" value="${esc(ap.uf)}" placeholder="SP"></div></div>
   </div>
   ${!ap.street && d.address ? `<p class="hint">Endereço antigo guardado: “${esc(d.address)}”. Preencha os campos acima para melhorar a precisão; o pin atual não se perde.</p>` : ''}
   <div class="row wrap"><button type="button" class="btn secondary" id="geoBtn" data-act="geo">${ic('search', 's14')}Localizar endereço</button>
   <span class="hint">Rua, número e CEP só aparecem para você e para quem for aceito na mesa; os demais veem bairro, cidade e distância aproximada. Se é casa de alguém, prefira ponto de encontro público.</span></div>
   <div class="ares" id="ares">${geoResHTML()}</div>
   <div class="field"><div id="mini" aria-label="Mapa para conferir e ajustar o local"></div>
     <div class="row wrap"><span class="hint sp" id="astat">${astatText()}</span>
     ${d.lat != null && !d.addrConfirmed ? `<button type="button" class="btn primary sm" data-act="addrconfirm">${ic('check', 's14')}Confirmar este local</button>` : ''}
     <button type="button" class="btn ghost sm" data-act="gpsT">${ic('navigation', 's14')}Usar onde estou</button></div>
     <div id="geosuggest">${geoSuggestHTML()}</div></div>` : ''}
   ${onl ? `<div class="field"><label for="tf-plat">Plataforma</label><input class="inp" id="tf-plat" maxlength="60" value="${esc(d.platform)}" placeholder="Discord, Roll20, Foundry, Meet..."></div>` : ''}
   <div class="field"><span class="lbl">Estilo de jogo</span><div class="tags">${STYLES.map(s => `<button type="button" class="chip" aria-pressed="${d.styles.includes(s)}" data-act="dstyle" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
   <button type="button" class="switch" data-act="dnovice" aria-pressed="${d.novice}"><span class="tr"></span><span><b>Aceita iniciantes</b><br><span class="small muted">Quem nunca jogou também pode pedir vaga.</span></span></button>
   <div class="field"><label for="tf-desc">Sobre a aventura</label><textarea class="inp" id="tf-desc" maxlength="600" placeholder="Tom, ambientação, o que os jogadores precisam levar...">${esc(d.desc)}</textarea></div>
   <div class="mfoot"><button class="btn secondary" data-act="mclose">Cancelar</button><button class="btn primary" data-act="saveT">${d.id ? 'Salvar alterações' : 'Inscrever mesa'}</button></div>`, { keepScroll: keep });
  if (pres) initMini();
  const cepEl = $('#tf-cep');
  if (cepEl) cepEl.addEventListener('blur', () => fillFromCep(cepEl.value));
  ['tf-cep','tf-street','tf-number','tf-district','tf-city','tf-uf'].forEach(id => {
    const el = $('#' + id); if (!el) return;
    el.addEventListener('input', () => { readDraft(); if (d.addrConfirmed || S.geoRes.length) { d.addrConfirmed = false; S.geoRes = []; refreshAddrUI(); const b = document.querySelector('[data-act="addrconfirm"]'); if (!b && d.lat != null) renderTableForm(true); } });
  });
  const coverEl = $('#tf-cover');
  if (coverEl) coverEl.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const img = await processImage(f, 1280, 720); readDraft(); d.coverBlob = img.blob; d.coverPreview = img.dataUrl; renderTableForm(true); }
    catch (err) { toast('Não consegui ler essa imagem. Tente outra.', 'bad'); }
  });
}
async function fillFromCep(raw) {
  const cep = String(raw || '').replace(/\D/g, '');
  if (cep.length !== 8 || !S.draft) return;
  try {
    const r = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
    const j = await r.json();
    if (j.erro) { toast('CEP não encontrado. Confira ou preencha à mão.', 'bad'); return; }
    readDraft(); const ap = S.draft.addrParts;
    ap.cep = j.cep || raw;
    if (j.logradouro) ap.street = j.logradouro;
    if (j.bairro) ap.district = j.bairro;
    if (j.localidade) ap.city = j.localidade;
    if (j.uf) ap.uf = j.uf;
    S.draft.addrConfirmed = false; S.geoRes = [];
    renderTableForm(true);
    const num = $('#tf-number'); if (num && !num.value) num.focus();
  } catch (e) { /* ViaCEP fora do ar: preenchimento manual segue */ }
}
const astatText = () => {
  const d = S.draft;
  if (d.lat == null) return 'Preencha o endereço e toque em Localizar, ou toque no mapa para marcar o pin.';
  const prec = d.geoPrecision ? ` Precisão: ${PRECISION_LABEL[d.geoPrecision] || d.geoPrecision}.` : '';
  if (!d.addrConfirmed) return `${ic('triangle-alert', 's14')} Confira o pin no mapa (arraste até a porta, se precisar) e toque em “Confirmar este local”.${prec}`;
  return `${ic('circle-check', 's14')} Local confirmado.${prec} Arraste o pin para ajustar.`;
};
function geoResHTML() {
  if (!S.geoRes.length) return '';
  return `<span class="lbl">Resultados — escolha o certo (nada é aceito sozinho)</span>` + S.geoRes.map((r, i) =>
    `<button type="button" data-act="geopick" data-i="${i}" aria-pressed="${S.draft && S.draft.lat === r.lat && S.draft.lng === r.lng}">${ic('map-pin', 's14')}<span class="sp">${esc(r.label)}</span><span class="pill ${r.precision === 'numero' ? 'ok' : r.precision === 'rua' ? '' : 'warn'}">${PRECISION_LABEL[r.precision]}</span></button>`).join('');
}
function geoSuggestHTML() {
  if (!S.geoSuggest) return '';
  return `<div class="card row wrap" style="padding:10px 12px"><span class="small sp">Pelo pin, o endereço parece ser: <b>${esc(addrTextOf(S.geoSuggest.parts) || S.geoSuggest.label)}</b>. Usar esses dados? O que você digitou só muda se aceitar.</span><button type="button" class="btn sm secondary" data-act="geoapply">Usar</button><button type="button" class="btn sm ghost" data-act="geodismiss">Manter o meu</button></div>`;
}
function refreshAddrUI() {
  const a = $('#astat'); if (a) a.innerHTML = astatText();
  const ar = $('#ares'); if (ar) ar.innerHTML = geoResHTML();
  const gs = $('#geosuggest'); if (gs) gs.innerHTML = geoSuggestHTML();
}
function initMini() {
  const el = $('#mini'); if (!el || typeof L === 'undefined') return; const d = S.draft; const has = d.lat != null; const ml = myLoc();
  const m = L.map(el, { attributionControl: false }).setView(has ? [d.lat, d.lng] : ml ? [ml.lat, ml.lng] : [-14.2, -51.9], has ? 18 : ml ? 13 : 4);
  L.tileLayer(TILES, { maxZoom: 19 }).addTo(m); L.control.attribution({ prefix: false }).addAttribution(ATTR).addTo(m);
  let mk = null;
  const moved = (la, lo) => {
    d.lat = la; d.lng = lo; d.geoPrecision = 'manual'; d.addrConfirmed = true; d.addrLabel = '';
    refreshAddrUI();
    reverseGeocode(la, lo).then(r => { S.geoSuggest = r; refreshAddrUI(); }).catch(() => {});
  };
  const setMk = (la, lo) => { if (!mk) { mk = L.marker([la, lo], { draggable: true, icon: pinIcon('', '') }).addTo(m); mk.on('dragend', () => { const p = mk.getLatLng(); moved(p.lat, p.lng); }); } else mk.setLatLng([la, lo]); };
  if (has) setMk(d.lat, d.lng);
  m.on('click', e => { setMk(e.latlng.lat, e.latlng.lng); moved(e.latlng.lat, e.latlng.lng); });
  S.mini = m; S.miniSet = (la, lo, z) => { if (S.mini !== m) return; setMk(la, lo); m.setView([la, lo], z || 18, { animate: false }); };
  setTimeout(() => { if (S.mini === m) m.invalidateSize(); }, 60);
}
function readDraft() {
  const d = S.draft; if (!d) return; const g = id => { const e = $('#' + id); return e ? e.value : null; }; let v;
  if ((v = g('tf-title')) != null) d.title = v; if ((v = g('tf-system')) != null) d.system = v; if ((v = g('tf-sysother')) != null) d.systemOther = v;
  if ((v = g('tf-slots')) != null) d.slots = clamp(parseInt(v, 10) || 1, 1, 12); if ((v = g('tf-date')) != null) d.date = v; if ((v = g('tf-time')) != null) d.time = v;
  if ((v = g('tf-dur')) != null) d.dur = +v; if ((v = g('tf-place')) != null) d.place = v;
  const ap = d.addrParts;
  if ((v = g('tf-cep')) != null) ap.cep = v.trim(); if ((v = g('tf-street')) != null) ap.street = v.trim();
  if ((v = g('tf-number')) != null) ap.number = v.trim(); if ((v = g('tf-district')) != null) ap.district = v.trim();
  if ((v = g('tf-city')) != null) ap.city = v.trim(); if ((v = g('tf-uf')) != null) ap.uf = v.trim().toUpperCase();
  if ((v = g('tf-plat')) != null) d.platform = v; if ((v = g('tf-desc')) != null) d.desc = v;
}
async function doGeocode() {
  readDraft(); const d = S.draft; const ap = d.addrParts;
  if (!ap.street && !ap.cep && !ap.city) { toast('Preencha pelo menos rua e cidade (ou o CEP).', 'bad'); return; }
  const btn = $('#geoBtn'); btn.disabled = true; btn.innerHTML = `${ic('loader-circle', 's14 spin')}Buscando`;
  try {
    S.geoRes = await geocodeStructured(ap);
    if (!S.geoRes.length) $('#ares').innerHTML = `<p class="hint" style="color:var(--bad)">Não encontrei esse endereço. Confira rua, número e cidade, ou toque no mapa para marcar o pin à mão.</p>`;
    else { $('#ares').innerHTML = geoResHTML(); toast('Escolha o resultado certo na lista.'); }
  } catch (e) { console.error(e); $('#ares').innerHTML = `<p class="hint" style="color:var(--bad)">A busca de endereço não respondeu agora. Tente de novo em instantes ou toque no mapa para marcar o pin.</p>`; }
  btn.disabled = false; btn.innerHTML = `${ic('search', 's14')}Localizar endereço`;
}
function pickGeo(i) {
  const r = S.geoRes[i]; if (!r) return; readDraft(); const d = S.draft;
  d.lat = r.lat; d.lng = r.lng; d.addrLabel = r.label; d.geoPrecision = r.precision; d.addrConfirmed = false;
  if (S.miniSet) S.miniSet(r.lat, r.lng, 18);
  renderTableForm(true);
  toast(r.precision === 'numero' ? 'Confira o pin e confirme o local.' : 'Atenção: sem número exato. Arraste o pin até a porta e confirme.');
}
function toMin(t) { const m = /^(\d+):(\d+)/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
function daysOf(t) { return t.kind === 'rec' ? (t.dows && t.dows.length ? t.dows : t.dow != null ? [t.dow] : []).map(Number) : (t.date ? [new Date(t.date + 'T12:00').getDay()] : []); }
function conflicts(item, selfId) {
  const s1 = toMin(item.time); if (s1 == null) return []; const e1 = s1 + (item.dur || 4) * 60;
  return allTables().filter(t => t.owner === S.uid && t.id !== selfId && isActive(t) && t.open !== false).filter(t => {
    const s2 = toMin(t.time); if (s2 == null) return false; const e2 = s2 + (t.dur || 4) * 60;
    if (!(s1 < e2 && s2 < e1)) return false;
    if (item.kind === 'single' && t.kind === 'single') return item.date === t.date;
    const d2 = daysOf(t); return daysOf(item).some(x => d2.includes(x));
  });
}
async function saveDraft(forceDay, forceTime) {
  if (S.saving) return; S.saving = true;
  try { await saveDraftInner(forceDay, forceTime); } finally { S.saving = false; }
}
async function saveDraftInner(forceDay, forceTime) {
  readDraft(); const d = S.draft; const sys = d.system === 'Outro' ? d.systemOther.trim() : d.system;
  const err = m => { toast(m, 'bad'); };
  if (d.title.trim().length < 3) return err('Dê um nome à aventura (mínimo 3 letras).');
  if (!sys) return err('Informe o sistema da mesa.');
  if (d.kind === 'single' && !d.date) return err('Escolha a data da sessão.');
  if (d.kind === 'rec' && !d.dows.length) return err('Escolha pelo menos um dia da semana.');
  if (!d.time) return err('Informe o horário.');
  if (d.modality !== 'online' && !d.address && (!d.addrParts.city || (!d.addrParts.street && !d.addrParts.district))) return err('Preencha rua (ou bairro) e cidade do endereço.');
  if (d.modality !== 'online' && d.lat == null) return err('Localize o endereço e escolha o resultado, ou marque o pin no mapa.');
  if (d.modality !== 'online' && !d.addrConfirmed) return err('Confira o pin no mapa e toque em “Confirmar este local” antes de salvar.');
  const id = d.id || ('t' + uid8()); const old = d.id ? (S.mesas[d.id] || {}) : {};
  const ap = d.addrParts;
  const item = { owner: S.uid, title: d.title.trim(), system: sys, kind: d.kind, date: d.kind === 'single' ? d.date : null, time: d.time || '', dows: d.kind === 'rec' ? d.dows.slice().sort((a, b) => a - b) : null, dur: +d.dur || 4, freq: d.kind === 'rec' ? d.freq : null, modality: d.modality, place: d.modality !== 'online' ? d.place.trim() : '', address: d.modality !== 'online' ? (addrTextOf(ap) || d.address || '') : '', addrParts: d.modality !== 'online' ? Object.assign({}, ap) : null, geoPrecision: d.modality !== 'online' ? (d.geoPrecision || '') : '', addrLabel: d.modality !== 'online' ? (d.addrLabel || '') : '', lat: d.modality !== 'online' ? d.lat : null, lng: d.modality !== 'online' ? d.lng : null, platform: d.modality !== 'presencial' ? d.platform.trim() : '', slots: d.slots, novice: !!d.novice, styles: d.styles.slice(), desc: d.desc.trim(), open: d.open !== false, coverUrl: d.coverUrl || '', createdAt: old.createdAt || Date.now(), updatedAt: Date.now() };
  // Chaves do local ANTES do conflito: mesa existente sanitizada (sem rua,
  // pin arredondado) precisa casar com a nova pelo endereço, não pela distância.
  if (item.modality !== 'online') {
    const hash = async txt => { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bussola-place:' + txt)); return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); };
    try {
      const canonical = placeTextOf(ap);
      const legacy = [ap.street, ap.number, ap.district, ap.city, ap.uf, ap.cep].filter(Boolean).join(' ')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      item.placeKeys = [...new Set([canonical && await hash(canonical), legacy && await hash(legacy)].filter(Boolean))];
      item.placeKey = item.placeKeys[0] || old.placeKey || '';
    } catch (e) { item.placeKey = old.placeKey || ''; item.placeKeys = old.placeKeys || (old.placeKey ? [old.placeKey] : []); }
  }
  // mesmo endereço, mesmo dia: bloqueia (quinzenal/mensal só avisa)
  const dc = dayConflicts(item, allTables().filter(isActive), d.id);
  if (dc.block.length) {
    openModal(`<div class="row" style="gap:12px;align-items:flex-start"><span class="tico" style="background:var(--bad-soft);color:var(--bad)">${ic('triangle-alert', 's20')}</span><div><h2>Esse dia já tem aventura neste endereço</h2><p class="muted" style="margin-top:6px">No mesmo local, cada dia comporta uma aventura:</p></div></div>
    <div class="stack" style="gap:8px">${dc.block.map(x => `<div class="req"><div class="sp"><b>${esc(x.t.title)}</b><div class="small muted">${x.days.map(n => DAYS_LONG[n]).join(', ')} · narra ${esc(nameOf(x.t.owner))} · ${esc(whenText(x.t))}</div></div></div>`).join('')}</div>
    <p class="muted small">Escolha outro dia da semana ou outro endereço. Dias diferentes no mesmo local são bem-vindos: elas dividem o mesmo pin no mapa.</p>
    <div class="mfoot"><button class="btn primary" data-act="backform">Voltar e ajustar</button></div>`, { onClose: () => renderTableForm(true) });
    return;
  }
  if (!forceDay && dc.warn.length) {
    openModal(`<div class="row" style="gap:12px;align-items:flex-start"><span class="tico" style="background:var(--warn-soft);color:var(--warn)">${ic('triangle-alert', 's20')}</span><div><h2>Pode chocar neste endereço</h2><p class="muted" style="margin-top:6px">Já existe aventura neste local no mesmo dia da semana, mas quinzenal/mensal pode alternar:</p></div></div>
    <div class="stack" style="gap:8px">${dc.warn.map(x => `<div class="req"><div class="sp"><b>${esc(x.t.title)}</b><div class="small muted">${x.days.map(n => DAYS_LONG[n]).join(', ')} · ${esc(whenText(x.t))}</div></div></div>`).join('')}</div>
    <p class="muted small">Se as semanas não baterem, pode salvar. Combine com o outro narrador para não colidir na porta.</p>
    <div class="mfoot"><button class="btn secondary" data-act="backform">Voltar e ajustar</button><button class="btn primary" data-act="forcesave-day">Salvar assim mesmo</button></div>`, { onClose: () => renderTableForm(true) });
    return;
  }
  if (!forceTime) {
    const c = conflicts(item, d.id);
    if (c.length) {
      openModal(`<div class="row" style="gap:12px;align-items:flex-start"><span class="tico" style="background:var(--warn-soft);color:var(--warn)">${ic('triangle-alert', 's20')}</span><div><h2>Horário repetido</h2><p class="muted" style="margin-top:6px">Você já tem ${c.length > 1 ? 'mesas' : 'uma mesa'} no mesmo dia e horário:</p></div></div>
      <div class="stack" style="gap:8px">${c.map(t => `<div class="req"><div class="sp"><b>${esc(t.title)}</b><div class="small muted">${esc(whenText(t))} · ${t.dur || 4} h</div></div></div>`).join('')}</div>
      <p class="muted small">Você pode salvar assim mesmo, por exemplo se as mesas alternam de semana, ou voltar e mudar o horário.</p>
      <div class="mfoot"><button class="btn secondary" data-act="backform">Voltar e ajustar</button><button class="btn primary" data-act="forcesave-time">Salvar assim mesmo</button></div>`, { onClose: () => renderTableForm(true) });
      return;
    }
  }
  // foto nova: envia antes de salvar; se o armazenamento falhar, o formulário fica
  if (d.coverBlob) {
    try { item.coverUrl = await uploadImage('aventura', d.coverBlob); }
    catch (e) { console.error(e); toast(uploadErrMsg(e), 'bad'); return; }
  }
  const wasNew = !d.id; const p = me();
  if (!(p.roles || {}).n) saveMyProfile({ roles: Object.assign({}, p.roles, { n: true }) });
  // Privacidade: o registro público nasce sanitizado (bairro/cidade + pin
  // ~1 km + placeKey opaco); o exato vai só para a tabela privada. Sem a
  // migration, restaura o legado e avisa — nunca republica em silêncio.
  const exact = item.modality !== 'online' ? { address: item.address, addrParts: item.addrParts, addrLabel: item.addrLabel, lat: item.lat, lng: item.lng } : null;
  if (exact && !S.demo) {
    item.address = ''; item.addrLabel = '';
    item.addrParts = { cep: '', street: '', number: '', district: ap.district, city: ap.city, uf: ap.uf };
    item.lat = round2(item.lat); item.lng = round2(item.lng);
  }
  const okSave = await put('mesas', id, item); if (!okSave) return;
  if (!S.demo) {
    if (exact) {
      try {
        await B.set('enderecos', id, Object.assign({ mesaId: id, owner: S.uid }, exact));
        await B.update('mesas', id, { exactPrivate: true });
      } catch (e) {
        // Nunca republica o exato no registro público, nem em falha transitória:
        // a mesa fica sanitizada e o narrador edita de novo para guardar o exato.
        console.warn('endereço privado não guardado', e);
        await B.update('mesas', id, { exactPrivate: false }).catch(() => {});
        toast('Mesa salva sem o endereço exato (não consegui guardá-lo no cofre agora). Edite a mesa e salve de novo para registrar rua e número; nada exato foi publicado.', 'bad');
      }
    } else {
      try { await B.del('enderecos', id); } catch (e) { /* sem migration ou sem linha */ }
    }
  }
  if (old.coverUrl && old.coverUrl !== item.coverUrl && B.removeImage) B.removeImage(old.coverUrl).catch(() => {});
  S.draft = null; closeModalSilently();
  toast(wasNew ? 'Mesa inscrita. Já aparece no mapa.' : 'Mesa atualizada.');
  go('map'); setTimeout(() => selectTable(id), 120);
}

/* ================= divulgar ================= */
const shareState = { t: null, blob: null, url: null, gen: 0 };
function shareLink(t) { const u = new URL(location.origin + location.pathname); if (S.demo) u.searchParams.set('demo', '1'); return mesaLink(u.toString(), t.id); }
function captionOf(t) { if (shareState.invite) return inviteCaption(); return shareCaption(t, { when: whenText(t), seats: t.open === false ? 0 : seatsLeft(t), placeLine: t.modality === 'online' ? 'Online · ' + (t.platform || 'plataforma a combinar') : placeLine(t), link: shareLink(t) }); }
async function openShare(t) {
  shareState.t = t; shareState.invite = false; shareState.blob = null; const gen = ++shareState.gen;
  const link = shareLink(t), cap = captionOf(t), enc = encodeURIComponent;
  openModal(`<h2>Divulgar “${esc(t.title)}”</h2>
   <p class="muted" id="shareNote">Card pronto para postar (1080×1350, formato que funciona no feed e nos stories) com ${t.coverUrl ? 'a capa da aventura' : 'arte da Bússola'}, descrição curta e link direto para esta aventura na Bússola de Aventuras.</p>
   <div class="shareprev" id="sharePrev"><span class="muted small">Gerando o card…</span></div>
   <div class="field"><label for="shareCap">Legenda pronta</label><textarea class="inp" id="shareCap" rows="7" readonly>${esc(cap)}</textarea></div>
   <div class="sharegrid">
     <button class="btn primary" data-act="sharenative">${ic('share-2', 's14')}Compartilhar</button>
     <button class="btn secondary" data-act="sharedl">${ic('download', 's14')}Baixar imagem</button>
     <button class="btn secondary" data-act="sharecopy">${ic('copy', 's14')}Copiar legenda</button>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://wa.me/?text=${enc(cap)}">WhatsApp</a>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${enc(link)}&quote=${enc(cap)}">Facebook</a>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${enc(cap)}">X</a>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://t.me/share/url?url=${enc(link)}&text=${enc(cap)}">Telegram</a>
     <button class="btn secondary" data-act="shareinsta">Instagram</button>
   </div>
   <p class="hint">Instagram não aceita postagem pela web: o botão baixa a imagem e copia a legenda para você colar no app.</p>
   <div class="mfoot"><button class="btn secondary" data-act="mclose">Fechar</button></div>`);
  try {
    const drawn = await drawShareCard(t);
    if (gen !== shareState.gen) return;
    shareState.blob = drawn.blob;
    const note = $('#shareNote');
    if (note && t.coverUrl && !drawn.drewCover) note.textContent = 'Não consegui carregar a capa da aventura agora, então o card saiu com a arte da Bússola. A descrição curta e o link direto vão junto.';
    if (shareState.url) URL.revokeObjectURL(shareState.url);
    shareState.url = URL.createObjectURL(shareState.blob);
    const prev = $('#sharePrev'); if (prev) prev.innerHTML = `<img src="${shareState.url}" alt="Card de divulgação de ${esc(t.title)}">`;
  } catch (e) { console.error(e); const prev = $('#sharePrev'); if (prev) prev.innerHTML = '<span class="muted small">Não consegui gerar a imagem agora; a legenda e os atalhos funcionam.</span>'; }
}
function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean); let line = '', lines = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); y += lh; lines++; if (lines >= maxLines) return y; line = w; }
    else line = test;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
async function drawShareCard(t) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#26231f'; ctx.fillRect(0, 0, W, H);
  // capa (ou fallback dourado com bússola). Carrega via fetch→blob: funciona
  // same-origin e no bucket público (CORS liberado) e não depende de
  // crossOrigin nem da dimensão intrínseca de SVG sem width/height.
  let drew = false;
  if (t.coverUrl) {
    let objUrl = null;
    try {
      const r = await fetch(t.coverUrl, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!r.ok) throw new Error('capa ' + r.status);
      objUrl = URL.createObjectURL(await r.blob());
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = objUrl; });
      const iw = img.naturalWidth || 1200, ih = img.naturalHeight || 675;
      const scale = Math.max(W / iw, 620 / ih), dw = iw * scale, dh = ih * scale;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 620); ctx.clip();
      ctx.drawImage(img, (W - dw) / 2, (620 - dh) / 2, dw, dh); ctx.restore(); drew = true;
    } catch (e) { console.warn('capa do card não carregou', e); }
    finally { if (objUrl) URL.revokeObjectURL(objUrl); }
  }
  if (!drew) {
    const g = ctx.createLinearGradient(0, 0, W, 620); g.addColorStop(0, '#3a2f1f'); g.addColorStop(1, '#1a1712');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 620);
    try { const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'icon.svg'; }); ctx.drawImage(img, W / 2 - 170, 120, 340, 340); } catch (e) {}
    ctx.fillStyle = '#e8dcc4'; ctx.font = '600 44px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(t.system || '', W / 2, 540); ctx.textAlign = 'left';
  }
  const fade = ctx.createLinearGradient(0, 420, 0, 700); fade.addColorStop(0, 'rgba(38,35,31,0)'); fade.addColorStop(1, '#26231f');
  ctx.fillStyle = fade; ctx.fillRect(0, 420, W, 280);
  let y = 716;
  const trunc = (txt, maxW) => { txt = String(txt || ''); if (ctx.measureText(txt).width <= maxW) return txt; while (txt && ctx.measureText(txt + '…').width > maxW) txt = txt.slice(0, -1); return txt + '…'; };
  ctx.fillStyle = '#c9a45c'; ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(trunc((t.system + ' · ' + (modLabel[t.modality] || '')).toUpperCase(), W - 144), 72, y); y += 30;
  ctx.fillStyle = '#f6f5f1'; ctx.font = '700 76px Georgia, serif';
  y = wrapText(ctx, t.title, 72, y + 64, W - 144, 84, 2) + 18;
  ctx.font = '500 40px system-ui, sans-serif'; ctx.fillStyle = '#e8dcc4';
  ctx.fillText(trunc(t.id === 'convite' ? '🎲 Mesas de RPG perto de você' : '📅 ' + whenText(t), W - 144), 72, y); y += 58;
  const pl = t.modality === 'online' ? 'Online · ' + (t.platform || 'plataforma a combinar') : placeLine(t);
  if (pl) { ctx.fillText(trunc('📍 ' + pl, W - 144), 72, y); y += 58; }
  const left = t.open === false ? 0 : seatsLeft(t);
  ctx.fillStyle = left > 0 ? '#4fcb92' : '#e6b450'; ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText(t.id === 'convite' ? '🧭 Inscreva sua mesa, é grátis' : left > 0 ? `🎲 ${left} ${left === 1 ? 'vaga aberta' : 'vagas abertas'}` : '🎲 Mesa lotada no momento', 72, y); y += 66;
  const d = shortDesc(t, 180);
  const room = Math.max(0, Math.floor((H - 190 - y) / 48));
  if (d && room > 0) { ctx.fillStyle = '#cfc8ba'; ctx.font = '400 36px system-ui, sans-serif'; y = wrapText(ctx, d, 72, y, W - 144, 48, Math.min(3, room)); }
  ctx.fillStyle = '#c9a45c'; ctx.fillRect(72, H - 148, W - 144, 3);
  ctx.fillStyle = '#f6f5f1'; ctx.font = '700 38px Georgia, serif';
  ctx.fillText('🧭 Bússola de Aventuras', 72, H - 92);
  ctx.fillStyle = '#a8a196'; ctx.font = '400 30px system-ui, sans-serif';
  ctx.fillText(trunc((t.id === 'convite' ? 'Entre: ' : 'Peça sua vaga: ') + (t.id === 'convite' ? location.origin + location.pathname : shareLink(t)).replace(/^https?:\/\//, ''), W - 144), 72, H - 44);
  const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
  if (!blob) throw new Error('canvas sem blob');
  return { blob, drewCover: drew };
}
async function copyCaption() {
  const cap = captionOf(shareState.t);
  try { await navigator.clipboard.writeText(cap); toast('Legenda copiada.'); return true; }
  catch (e) { const ta = $('#shareCap'); if (ta) { ta.select(); document.execCommand('copy'); toast('Legenda copiada.'); return true; } return false; }
}
function downloadCard() {
  if (!shareState.blob) { toast('A imagem ainda está sendo gerada.', 'bad'); return false; }
  const a = document.createElement('a'); a.href = shareState.url;
  a.download = 'bussola-' + shareState.t.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + '.png';
  a.click(); return true;
}

/* ================= confiança, favoritos, espera, convite ================= */
async function toggleFav(t) {
  const favs = (pref().favorites || []).slice(); const i = favs.indexOf(t.id);
  const favMeta = Object.assign({}, pref().favMeta || {});
  if (i < 0) { favs.push(t.id); favMeta[t.id] = { at: Date.now(), left: seatsLeft(t) }; } else { favs.splice(i, 1); delete favMeta[t.id]; }
  if (await savePrefs({ favorites: favs, favMeta }, i < 0 ? 'Mesa favoritada. Avisamos aqui se abrir vaga nova.' : 'Removida das favoritas.')) refresh();
}
async function waitJoin(t) {
  const wl = (me().waitlist || []).filter(w => w.mesaId !== t.id); wl.push({ mesaId: t.id, at: Date.now() });
  if (await saveMyProfile({ waitlist: wl }, 'Você entrou na lista de espera.')) refresh();
}
async function waitLeave(t) {
  const wl = (me().waitlist || []).filter(w => w.mesaId !== t.id);
  if (await saveMyProfile({ waitlist: wl }, 'Você saiu da lista de espera.')) refresh();
}
function downloadIcs(t) {
  const seeExact = canSeeExactAddress(t, S.uid, myStatus(t));
  const location = t.modality === 'online' ? 'Online · ' + (t.platform || 'plataforma a combinar')
    : seeExact && (S.exactAddr[t.id] || {}).address ? S.exactAddr[t.id].address : placeLine(t);
  const text = icsText(t, { location, link: shareLink(t) });
  if (!text) { toast('Esta mesa não tem próxima sessão marcada.', 'bad'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  a.download = 'bussola-' + t.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + '.ics';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(t.freq === 'q' || t.freq === 'm' ? 'Calendário baixado. Confira a data: mesa quinzenal/mensal é ancorada na criação e pode estar deslocada.' : 'Arquivo de calendário baixado, com lembrete 3 h antes.');
}
function reportDlg(u, mesaId) {
  S.reportTarget = { u, mesaId };
  openModal(`<h2>Denunciar ${esc(nameOf(u))}</h2>
   <p class="muted">Conte o que aconteceu. A denúncia fica registrada para a administração da Bússola; a pessoa não é avisada.</p>
   <div class="field"><label for="rep-reason">Motivo</label><select class="inp" id="rep-reason"><option>Conteúdo ofensivo ou assédio</option><option>Endereço/mesa falsa</option><option>Spam ou golpe</option><option>Outro</option></select></div>
   <div class="field"><label for="rep-text">Detalhes</label><textarea class="inp" id="rep-text" maxlength="600" placeholder="O que aconteceu?"></textarea></div>
   <div class="mfoot"><button class="btn secondary" data-act="mclose">Cancelar</button><button class="btn danger" data-act="reportsend">${ic('flag', 's14')}Enviar denúncia</button></div>`);
}
async function sendReport() {
  const { u, mesaId } = S.reportTarget || {};
  const rec = { reporter: S.uid, targetUid: u, mesaId: mesaId || null, reason: ($('#rep-reason') || {}).value || '', text: (($('#rep-text') || {}).value || '').trim(), at: Date.now() };
  let ok = false;
  try { await B.add('denuncias', rec); ok = true; } catch (e) { console.warn('denuncias indisponível', e); }
  if (!ok) toast('A caixa de denúncias ainda não foi ligada (falta a migration), então nada foi registrado. Você pode bloquear a pessoa agora.', 'bad');
  else toast('Denúncia registrada. Obrigado por avisar.');
  if (ok) closeModalSilently();
}
function blockUser(u) {
  confirmDlg('Bloquear ' + nameOf(u) + '?', 'As mesas, o perfil e as mensagens dessa pessoa somem para você. Dá para desbloquear em Eu › Perfil.', 'Bloquear', async () => {
    const blocked = [...new Set((pref().blocked || []).concat([u]))];
    S.amizades.filter(d => d.users.includes(u)).forEach(d => del('amizades', d.id));
    if (await savePrefs({ blocked }, nameOf(u) + ' bloqueado.')) { S.sel = null; S.chat = null; go('map'); refresh(); }
  });
}
async function unblockUser(u) {
  const blocked = (pref().blocked || []).filter(x => x !== u);
  if (await savePrefs({ blocked }, nameOf(u) + ' desbloqueado.')) { S.pd = null; refresh(); }
}
// Convite para narradores: reusa o card/legenda do divulgar.
function inviteCaption() {
  const link = location.origin + location.pathname;
  return ['🧭 Você narra RPG? Inscreva sua mesa na Bússola de Aventuras!',
    'Jogadores da sua região veem a mesa no mapa, pedem vaga e combinam tudo por mensagem. Grátis, com login Google.',
    '', 'Entre e marque sua mesa: ' + link].join('\n');
}
function openInvite() {
  const fake = { id: 'convite', title: 'Narra RPG? Marque sua mesa', system: 'Bússola de Aventuras', modality: 'presencial', place: 'Perto de você', addrParts: { district: '', city: '' }, desc: 'Jogadores da sua região encontram sua mesa no mapa e pedem vaga.', open: true, slots: 1, kind: 'rec', dows: [6], time: '15:00', coverUrl: '' };
  shareState.t = fake; shareState.invite = true; shareState.blob = null;
  const cap = inviteCaption(), enc = encodeURIComponent, link = location.origin + location.pathname;
  openModal(`<h2>Convidar narradores</h2>
   <p class="muted">A Bússola só funciona com mesas de verdade. Mande este convite para quem narra na sua região.</p>
   <div class="shareprev" id="sharePrev"><span class="muted small">Gerando o card…</span></div>
   <div class="field"><label for="shareCap">Legenda pronta</label><textarea class="inp" id="shareCap" rows="6" readonly>${esc(cap)}</textarea></div>
   <div class="sharegrid">
     <button class="btn primary" data-act="invitenative">${ic('share-2', 's14')}Compartilhar</button>
     <button class="btn secondary" data-act="sharedl">${ic('download', 's14')}Baixar imagem</button>
     <button class="btn secondary" data-act="invitecopy">${ic('copy', 's14')}Copiar legenda</button>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://wa.me/?text=${enc(cap)}">WhatsApp</a>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${enc(link)}&quote=${enc(cap)}">Facebook</a>
     <a class="btn secondary" target="_blank" rel="noopener" href="https://t.me/share/url?url=${enc(link)}&text=${enc(cap)}">Telegram</a>
     <button class="btn secondary" data-act="inviteinsta">Instagram</button>
   </div>
   <div class="mfoot"><button class="btn secondary" data-act="mclose">Fechar</button></div>`);
  const gen = ++shareState.gen;
  drawShareCard(fake).then(drawn => {
    if (gen !== shareState.gen) return;
    shareState.blob = drawn.blob;
    if (shareState.url) URL.revokeObjectURL(shareState.url);
    shareState.url = URL.createObjectURL(drawn.blob);
    const prev = $('#sharePrev'); if (prev) prev.innerHTML = `<img src="${shareState.url}" alt="Card de convite da Bússola de Aventuras">`;
  }).catch(() => { const prev = $('#sharePrev'); if (prev) prev.innerHTML = '<span class="muted small">Não consegui gerar a imagem agora; a legenda funciona.</span>'; });
}

/* ================= amigos e mensagens ================= */
function addFriend(u) {
  const st = friendState(u);
  if (st === 'received') { const d = S.amizades.find(x => x.from === u && x.to === S.uid); if (d) upd('amizades', d.id, { status: 'accepted' }).then(ok => ok && toast(`Agora você e ${nameOf(u).split(' ')[0]} são amigos.`)); return; }
  if (st) return;
  put('amizades', S.uid + '_' + u, { from: S.uid, to: u, users: [S.uid, u], status: 'pending', at: Date.now() }).then(ok => ok && toast('Pedido de amizade enviado.'));
}
function removeFriend(u) { confirmDlg('Desfazer amizade?', `Você e ${nameOf(u)} deixam de ver as mesas um do outro na aba Amigos.`, 'Desfazer', () => { S.amizades.filter(d => d.users.includes(u)).forEach(d => del('amizades', d.id)); }); }
function ignoreReq(u) { S.amizades.filter(d => d.from === u && d.to === S.uid).forEach(d => del('amizades', d.id)); }
const allMsgs = () => S.mensagens.slice().sort((a, b) => a.ts - b.ts);
const lastRead = () => S.leitura.lastRead || {};
function threads() { const map = {}; for (const m of allMsgs()) { const peer = m.from === S.uid ? m.to : m.from; if (blockedMe(peer)) continue; const th = map[peer] = map[peer] || { peer, last: m, unread: 0 }; th.last = m; if (m.from !== S.uid && m.ts > (lastRead()[peer] || 0)) th.unread++; } return Object.values(map).sort((a, b) => b.last.ts - a.last.ts); }
const unreadTotal = () => threads().reduce((s, t) => s + t.unread, 0);
function sendMsg(to, text, inv) {
  text = (text || '').trim(); if (!text && !inv) return Promise.resolve(false);
  const m = { from: S.uid, to, users: [S.uid, to], text: text.slice(0, 1000), ts: Date.now() }; if (inv) m.inv = inv;
  return add('mensagens', m);
}
let readGuard = 0;
function markRead(peer) {
  const th = allMsgs().filter(m => m.from === peer); if (!th.length) return; const last = th[th.length - 1].ts;
  const cur = lastRead(); if ((cur[peer] || 0) >= last || readGuard >= last) return; readGuard = last;
  if (!S.got.leitura && !S.demo) return;
  writeLeitura(doc => { doc.lastRead = Object.assign({}, doc.lastRead || {}, { [peer]: last }); }).catch(() => {});
}
function inviteDlg(u) {
  const mine = allTables().filter(t => t.owner === S.uid && isActive(t));
  if (!mine.length) { openModal(`<h2>Você ainda não tem mesas</h2><p class="muted">Inscreva uma mesa para poder convidar jogadores para ela.</p><div class="mfoot"><button class="btn secondary" data-act="mclose">Fechar</button><button class="btn primary" data-act="newT">Inscrever mesa</button></div>`); return; }
  openModal(`<h2>Convidar ${esc(nameOf(u))}</h2><p class="muted">Escolha a mesa. O convite vai como mensagem e a pessoa pode pedir a vaga direto.</p><div class="stack" style="gap:8px">${mine.map(t => `<button class="tcard" data-act="sendinv" data-u="${esc(u)}" data-k="${esc(t.id)}"><span class="tico">${ic('scroll-text', 's20')}</span><span class="tmain"><b>${esc(t.title)}</b><span class="tsub">${esc(t.system)} · ${esc(whenText(t))}</span></span></button>`).join('')}</div><div class="mfoot"><button class="btn secondary" data-act="mclose">Cancelar</button></div>`);
}

/* ================= navegação ================= */
const NAV = [['map', 'Mapa', 'map'], ['players', 'Jogadores', 'dices'], ['friends', 'Amigos', 'users'], ['chat', 'Mensagens', 'message-circle'], ['me', 'Eu', 'circle-user-round']];
function renderNav() {
  $('#nav').innerHTML = `<a class="brand" href="../../" title="Voltar ao site Aventuras Inacabadas"><img src="icon.svg" alt="Bússola de Aventuras"></a>` + NAV.map(n => {
    let b = 0; if (n[0] === 'map' && !S.alertsDismissed) b = S.alerts.length; if (n[0] === 'chat') b = unreadTotal(); if (n[0] === 'friends') b = incoming().length; if (n[0] === 'me') b = myPending();
    return `<button class="nv" data-act="nav" data-v="${n[0]}" ${S.view === n[0] ? 'aria-current="page"' : ''}>${ic(n[2])}<span>${n[1]}</span>${b ? `<span class="dot">${b}</span>` : ''}</button>`;
  }).join('');
}
function myPending() { return allTables().filter(t => t.owner === S.uid && isActive(t)).reduce((s, t) => s + roster(t).pending.length, 0); }
function go(v) {
  S.view = v; const isMap = v === 'map';
  $('#page').hidden = isMap; $('#panel').hidden = !isMap; $('.ctrls').hidden = !isMap;
  if (isMap) { renderBanner(); requestAnimationFrame(() => { map.invalidateSize(); syncMarkers(); }); }
  else { $('#banner').innerHTML = ''; renderPage(true); }
  renderNav();
}
function refresh() {
  refreshAlerts();
  renderNav();
  if (S.view === 'map') { renderChips(); renderList(); syncMarkers(); renderBanner(); }
  else renderPage(false);
}
function renderPage(fresh) {
  const p = $('#page');
  if (S.view === 'players') p.innerHTML = pagePlayers();
  else if (S.view === 'friends') { if (fresh || !$('#fsearch')) p.innerHTML = pageFriends(); else { $('#fmain').innerHTML = friendsMain(); $('#fres').innerHTML = friendsResults(); } }
  else if (S.view === 'chat') { if (fresh || !$('#chatroot')) p.innerHTML = pageChat(); else refreshChat(); }
  else if (S.view === 'me') { if (fresh) S.pd = null; if (fresh || !$('#meroot')) p.innerHTML = pageMe(); else if (S.tab !== 'perfil') $('#mebody').innerHTML = meBody(); }
  if (fresh) p.scrollTop = 0;
  if (S.view === 'chat') afterChat();
}

/* ---- jogadores ---- */
function pageHead(t, sub, extra) { return `<div class="ph"><div class="sp"><h1>${t}</h1><p>${sub}</p></div>${extra || ''}</div>`; }
function playersList() {
  const f = S.pf;
  return Object.keys(S.profiles).filter(u => {
    const p = S.profiles[u]; if (u === S.uid || blockedMe(u) || !(p.roles || {}).p || p.lookingForGame === false) return false;
    const sy = p.systems || {};
    if (f.sys && !sy[f.sys]) return false;
    if (f.lvl) { const need = +f.lvl; if (f.sys) { if (sy[f.sys] < need) return false; } else if (!Object.values(sy).some(l => l >= need)) return false; }
    if (f.style && !(p.styles || []).includes(f.style)) return false;
    if (f.day !== '' && !(p.avail || []).some(a => a.startsWith(f.day + '-'))) return false;
    return true;
  }).sort((a, b) => { const pa = S.profiles[a], pb = S.profiles[b]; const da = distOf(pa.lat, pa.lng), db = distOf(pb.lat, pb.lng); if (da != null && db != null) return da - db; return nameOf(a).localeCompare(nameOf(b), 'pt'); });
}
function weekHTML(av) { av = av || []; return `<div class="week">${DAYS.map((d, i) => `<div title="${DAYS_LONG[i]}"><span>${d[0]}</span>${PERIODS.map(p => `<i class="${av.includes(i + '-' + p[0]) ? 'on' : ''}"></i>`).join('')}</div>`).join('')}</div>`; }
function playerCard(u) {
  const p = S.profiles[u], d = distOf(p.lat, p.lng), fs = friendState(u), fr = fs === 'friends'; const sy = p.systems || {};
  return `<article class="card pcard"><div class="person">${avatar(u, 48)}<div><b>${esc(p.name)}</b><span class="small muted">${d != null ? 'a ' + fmtKm(d) : 'Localização não informada'}</span></div></div>
   ${(fr || (p.roles || {}).n) ? `<div class="row wrap" style="margin-top:-6px">${fr ? `<span class="pill ok">${ic('check', 's14')}Amigo</span>` : ''}${(p.roles || {}).n ? `<span class="pill acc">Também narra</span>` : ''}</div>` : ''}
   ${p.bio ? `<p class="muted" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(p.bio)}</p>` : ''}
   ${Object.keys(sy).length ? `<div class="syslist">${Object.keys(sy).map(k => `<span class="sys">${esc(k)}${lvBars(sy[k])}</span>`).join('')}</div>` : ''}
   ${(p.styles || []).length ? `<div class="tags">${p.styles.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>` : ''}
   <div><div class="lbl" style="margin-bottom:6px">Disponibilidade</div>${weekHTML(p.avail)}</div>
   <div class="row wrap" style="margin-top:auto"><button class="btn sm primary" data-act="invite" data-u="${esc(u)}">${ic('send', 's14')}Convidar</button><button class="btn sm secondary" data-act="msg" data-u="${esc(u)}">${ic('message-circle', 's14')}Mensagem</button>${fr ? '' : fs === 'sent' ? `<span class="small muted">Pedido enviado</span>` : `<button class="btn sm ghost" data-act="friend" data-u="${esc(u)}">${ic('user-plus', 's14')}${fs === 'received' ? 'Aceitar amizade' : 'Adicionar'}</button>`}</div></article>`;
}
function pagePlayers() {
  const l = playersList(), f = S.pf; const used = new Set(); Object.values(S.profiles).forEach(p => Object.keys(p.systems || {}).forEach(k => used.add(k)));
  const sel = (id, label, opts, val) => `<select class="chip" id="${id}" aria-label="${label}"><option value="">${label}</option>${opts.map(o => `<option value="${esc(o[0])}" ${String(val) === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  return `<div class="pw" id="playersroot">${pageHead('Jogadores', 'Quem está procurando mesa. Filtre por sistema, nível, estilo e dia da semana, e convide para a sua mesa.')}
   <div class="chips" style="flex-wrap:wrap">${sel('pf-sys', 'Qualquer sistema', [...used].sort().map(s => [s, s]), f.sys)}${sel('pf-lvl', 'Qualquer nível', [[1, 'A partir de iniciante'], [2, 'A partir de intermediário'], [3, 'Só avançado']], f.lvl)}${sel('pf-style', 'Qualquer estilo', STYLES.map(s => [s, s]), f.style)}${sel('pf-day', 'Qualquer dia', DAYS_LONG.map((n, i) => [i, n]), f.day)}${(f.sys || f.lvl || f.style || f.day !== '') ? `<button class="chip" data-act="clearpf">Limpar</button>` : ''}</div>
   ${l.length ? `<div class="pgrid">${l.map(playerCard).join('')}</div>` : `<div class="empty card"><span class="eic">${ic('users', 's24')}</span><b>Nenhum jogador com esse perfil</b><p>Tente remover um filtro. Jogadores aparecem aqui quando ativam “aceito convites” no perfil.</p></div>`}</div>`;
}

/* ---- amigos ---- */
function friendActivity() { return allTables().filter(isActive).filter(t => !blockedMe(t.owner)).map(t => ({ t, fr: friendsIn(t) })).filter(x => x.fr.length); }
function friendsMain() {
  const inc = incoming(), fl = friendIds().filter(u => !blockedMe(u)), act = friendActivity(); let h = '';
  if (inc.length) h += `<section class="sect"><h3>Pedidos de amizade</h3><div class="stack" style="gap:8px">${inc.map(u => `<div class="card row">${avatar(u, 40)}<div class="sp person"><div><b>${esc(nameOf(u))}</b></div></div><button class="btn sm primary" data-act="friend" data-u="${esc(u)}">Aceitar</button><button class="btn sm ghost" data-act="ignorereq" data-u="${esc(u)}">Ignorar</button></div>`).join('')}</div></section>`;
  h += `<section class="sect"><h3>O que seus amigos estão jogando</h3>${act.length ? `<div class="pgrid">${act.map(({ t, fr }) => { const r = roster(t), left = seatsLeft(t); const others = [t.owner].concat(r.ok).filter((u, i, a) => a.indexOf(u) === i); return `<article class="card pcard"><div class="row wrap">${avs(fr, 28)}<span class="small" style="font-weight:600;color:var(--ok)">${fr.map(u => esc(nameOf(u).split(' ')[0])).join(', ')} ${fr.length > 1 ? 'estão' : 'está'} nesta mesa</span></div>
    <div><b style="font-size:16px">${esc(t.title)}</b><div class="muted small">${esc(t.system)} · ${esc(whenText(t))}</div></div>
    <div class="row wrap"><span class="small muted">Na mesa:</span>${others.map(u => `<span class="row" style="gap:6px">${avatar(u, 24)}<span class="small">${esc(nameOf(u).split(' ')[0])}${u === t.owner ? ' <span class="muted">(narra)</span>' : ''}</span></span>`).join('')}</div>
    <div class="row"><span class="pill ${left ? 'ok' : 'warn'}">${left ? left + (left === 1 ? ' vaga' : ' vagas') : 'Lotada'}</span><span class="sp"></span><button class="btn sm secondary" data-act="sel" data-k="${esc(t.id)}">Ver no mapa</button></div></article>`; }).join('')}</div>`
    : `<div class="empty card"><span class="eic">${ic('swords', 's24')}</span><b>${fl.length ? 'Seus amigos ainda não estão em nenhuma mesa' : 'Você ainda não tem amigos por aqui'}</b><p>${fl.length ? 'Quando um amigo narrar ou entrar em uma mesa, ela aparece aqui.' : 'Adicione jogadores e narradores para ver onde eles estão jogando.'}</p></div>`}</section>`;
  h += `<section class="sect"><h3>Seus amigos (${fl.length})</h3>${fl.length ? `<div class="stack" style="gap:8px">${fl.map(u => { const nar = allTables().filter(t => t.owner === u && isActive(t)).length, inn = allTables().filter(t => isActive(t) && roster(t).ok.includes(u)).length; return `<div class="card row">${avatar(u, 40)}<div class="sp person"><div><b>${esc(nameOf(u))}</b><span class="small muted">${nar ? `Narra ${nar} ${nar > 1 ? 'mesas' : 'mesa'}` : ''}${nar && inn ? ' · ' : ''}${inn ? `Joga em ${inn} ${inn > 1 ? 'mesas' : 'mesa'}` : ''}${!nar && !inn ? 'Sem mesa no momento' : ''}</span></div></div><button class="iconbtn" data-act="msg" data-u="${esc(u)}" aria-label="Enviar mensagem">${ic('message-circle')}</button><button class="iconbtn" data-act="unfriend" data-u="${esc(u)}" aria-label="Desfazer amizade">${ic('user-minus')}</button></div>`; }).join('')}</div>` : `<p class="muted">Nenhum amigo ainda.</p>`}</section>`;
  return h;
}
function friendsResults() {
  const q = S.fq.trim().toLowerCase();
  const l = Object.keys(S.profiles).filter(u => u !== S.uid && !blockedMe(u) && !isFriend(u) && (!q || nameOf(u).toLowerCase().includes(q))).slice(0, 12);
  if (!l.length) return `<p class="muted">Ninguém encontrado.</p>`;
  return `<div class="stack" style="gap:8px">${l.map(u => { const fs = friendState(u); return `<div class="card row">${avatar(u, 40)}<div class="sp person"><div><b>${esc(nameOf(u))}</b><span class="small muted">${[(S.profiles[u].roles || {}).n ? 'Narrador' : '', (S.profiles[u].roles || {}).p ? 'Jogador' : ''].filter(Boolean).join(' e ')}</span></div></div>${fs === 'sent' ? `<span class="small muted">Pedido enviado</span>` : `<button class="btn sm secondary" data-act="friend" data-u="${esc(u)}">${ic('user-plus', 's14')}${fs === 'received' ? 'Aceitar' : 'Adicionar'}</button>`}</div>`; }).join('')}</div>`;
}
function pageFriends() {
  return `<div class="pw">${pageHead('Amigos', 'Veja o que sua turma está jogando e quem mais está nas mesas dela.')}
  <div id="fmain" class="stack" style="gap:28px">${friendsMain()}</div>
  <section class="sect"><h3>Encontrar pessoas</h3><div class="search">${ic('search')}<input class="inp" id="fsearch" style="padding-left:42px" placeholder="Buscar por nome" value="${esc(S.fq)}" autocomplete="off"></div><div id="fres">${friendsResults()}</div></section></div>`;
}

/* ---- mensagens ---- */
function chatListHTML() {
  const th = threads();
  return th.length ? th.map(t => `<button class="cl" data-act="openchat" data-u="${esc(t.peer)}" ${S.chat === t.peer ? 'aria-current="true"' : ''}>${avatar(t.peer, 44)}<div><b>${esc(nameOf(t.peer))}</b><span class="pv">${t.last.from === S.uid ? 'Você: ' : ''}${esc(t.last.inv ? 'Convite para uma mesa' : t.last.text)}</span></div>${t.unread ? `<span class="un">${t.unread}</span>` : ''}</button>`).join('') : `<div class="empty"><span class="eic">${ic('message-circle', 's24')}</span><b>Nenhuma conversa</b><p>Combine jogos com narradores e jogadores.</p></div>`;
}
function bubbleHTML(m) {
  const mine = m.from === S.uid; const tm = new Date(m.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (m.inv) {
    const t = getT(m.inv.id);
    return `<div class="invc ${mine ? 'mine' : ''}"><span class="lbl">${mine ? 'Você convidou' : 'Convite para mesa'}</span><b>${esc(t ? t.title : m.inv.title)}</b>${t ? `<span class="small muted">${esc(t.system)} · ${esc(whenText(t))}</span><button class="btn sm primary" data-act="sel" data-k="${esc(t.id)}">Ver mesa</button>` : `<span class="small muted">Esta mesa não existe mais.</span>`}<span class="small muted">${tm}</span></div>`;
  }
  return `<div class="bub ${mine ? 'mine' : ''}">${esc(m.text)}<time>${tm}</time></div>`;
}
const thread = () => allMsgs().filter(m => (m.from === S.uid && m.to === S.chat) || (m.from === S.chat && m.to === S.uid));
function pageChat() {
  return `<div id="chatroot" class="chat ${S.chat ? 'has-peer' : ''}" style="height:100%">
   <section class="clist"><header><h1>Mensagens</h1><button class="btn sm secondary" data-act="newchat">${ic('square-pen', 's14')}Nova</button></header><div class="cl-items" id="cl-items">${chatListHTML()}</div></section>
   <section class="cthread" id="cthread">${S.chat ? threadShell() : `<div class="empty" style="margin:auto"><span class="eic">${ic('messages-square', 's24')}</span><b>Escolha uma conversa</b><p>Ou comece uma nova para combinar uma mesa.</p></div>`}</section></div>`;
}
function threadShell() {
  const u = S.chat; const fs = friendState(u);
  return `<header><button class="iconbtn" data-act="chatback" aria-label="Voltar">${ic('chevron-left')}</button>${avatar(u, 40)}<div class="sp person"><div><b>${esc(nameOf(u))}</b><span class="small muted">${fs === 'friends' ? 'Amigo' : ''}</span></div></div>${fs === 'friends' || fs === 'sent' ? '' : `<button class="btn sm secondary" data-act="friend" data-u="${esc(u)}">${ic('user-plus', 's14')}Adicionar</button>`}<button class="btn sm secondary" data-act="invite" data-u="${esc(u)}">${ic('send', 's14')}Convidar</button></header>
  <div id="msgs">${thread().map(bubbleHTML).join('') || `<p class="muted small" style="margin:auto">Diga oi e combine o jogo.</p>`}</div>
  <form class="composer" id="composer"><textarea id="mtext" rows="1" maxlength="1000" placeholder="Escreva uma mensagem" aria-label="Mensagem"></textarea><button class="btn primary" type="submit" aria-label="Enviar">${ic('send')}</button></form>`;
}
function refreshChat() {
  const r = $('#chatroot'); if (!r) return; $('#cl-items').innerHTML = chatListHTML();
  if (S.chat) { const box = $('#msgs'); if (box) { const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80; box.innerHTML = thread().map(bubbleHTML).join('') || `<p class="muted small" style="margin:auto">Diga oi e combine o jogo.</p>`; if (near) box.scrollTop = box.scrollHeight; } }
  afterChat();
}
function afterChat() { if (S.chat && S.view === 'chat') markRead(S.chat); }
function openChat(u) {
  S.chat = u; readGuard = 0;
  if (S.view !== 'chat') go('chat');
  else { $('#chatroot').classList.add('has-peer'); $('#cthread').innerHTML = threadShell(); $('#cl-items').innerHTML = chatListHTML(); }
  const b = $('#msgs'); if (b) b.scrollTop = b.scrollHeight;
  const ta = $('#mtext'); if (ta && !mobile()) ta.focus();
  markRead(u);
}
function newChatDlg() {
  const ppl = Object.keys(S.profiles).filter(u => u !== S.uid && !blockedMe(u)).sort((a, b) => (isFriend(b) - isFriend(a)) || nameOf(a).localeCompare(nameOf(b), 'pt'));
  openModal(`<h2>Nova conversa</h2><div class="stack" style="gap:8px">${ppl.length ? ppl.map(u => `<button class="cl" style="border:1px solid var(--line);border-radius:12px" data-act="openchat" data-u="${esc(u)}">${avatar(u, 40)}<div><b>${esc(nameOf(u))}</b><span class="pv">${isFriend(u) ? 'Amigo' : [(S.profiles[u].roles || {}).n ? 'Narrador' : '', (S.profiles[u].roles || {}).p ? 'Jogador' : ''].filter(Boolean).join(' e ')}</span></div></button>`).join('') : `<p class="muted">Ainda não há outras pessoas na Bússola.</p>`}</div><div class="mfoot"><button class="btn secondary" data-act="mclose">Fechar</button></div>`);
}

/* ---- eu ---- */
function ensurePd() { if (!S.pd) { S.pd = clone(me()); delete S.pd.id; } const d = S.pd; d.roles = d.roles || {}; d.systems = d.systems || {}; d.styles = d.styles || []; d.avail = d.avail || []; return d; }
function pageMe() {
  const p = me() || {}; const mt = allTables().filter(t => t.owner === S.uid).length; const ms = Object.values(S.pedidos).filter(x => x.uid === S.uid).length;
  const tabs = [['perfil', 'Perfil'], ['mesas', 'Minhas mesas (' + mt + ')'], ['insc', 'Minhas inscrições (' + ms + ')']];
  return `<div class="pw" id="meroot">${pageHead(esc(p.name || 'Meu perfil'), esc(S.user && S.user.email ? 'Conectado como ' + S.user.email : 'Seu perfil, suas mesas e os pedidos de vaga.'), `<button class="btn primary" data-act="newT">${ic('plus')}Inscrever mesa</button>`)}
  <div class="ptabs" id="metabs">${tabs.map(t => `<button class="tab" role="tab" aria-selected="${S.tab === t[0]}" data-act="metab" data-v="${t[0]}">${t[1]}</button>`).join('')}</div><div id="mebody">${meBody()}</div></div>`;
}
const meBody = () => S.tab === 'perfil' ? profileForm() : S.tab === 'mesas' ? myTablesHTML() : mySignupsHTML();
function profileForm() {
  const d = ensurePd(), r = d.roles; const sysOpts = SYSTEMS.filter(s => s !== 'Outro' && !d.systems[s]);
  const photoSrc = d.photoPreview || d.photoUrl;
  return `<form id="pform" class="stack" style="gap:24px;max-width:720px" autocomplete="off">
  <section class="card stack">
   <div class="field"><span class="lbl">Foto de perfil (narrador e jogador)</span>
    <div class="imgpick">${photoSrc ? `<img class="round" src="${esc(photoSrc)}" alt="Prévia da foto de perfil">` : avatar(S.uid, 72)}
    <span class="row wrap"><label class="btn secondary sm">${ic('camera', 's14')}${photoSrc ? 'Trocar foto' : 'Escolher foto'}<input type="file" id="pf-photo" accept="image/*" class="vh"></label>
    ${photoSrc ? `<button type="button" class="btn ghost sm" data-act="photorm">Remover</button>` : ''}</span></div>
    <span class="hint">Recortada em quadrado e comprimida no aparelho. Sem foto, aparecem suas iniciais.</span></div>
   <div class="field"><label for="pf-name">Nome de jogador</label><input class="inp" id="pf-name" maxlength="40" value="${esc(d.name)}"></div>
   <div class="card stack" style="gap:8px">
     <b>${ic('map-pin', 's14')} Minha posição</b>
     <span class="small muted">${d.lat != null ? `Você · ${esc([d.locDistrict, d.locCity].filter(Boolean).join(', ') || 'posição salva sem bairro/cidade')}${d.locAt ? ' · definida em ' + new Date(d.locAt).toLocaleDateString('pt-BR') : ' · sem data registrada, pode estar errada'}${d.locAccuracy != null ? ' · precisão ±' + (d.locAccuracy >= 1000 ? (d.locAccuracy / 1000).toFixed(1).replace('.', ',') + ' km' : d.locAccuracy + ' m') : ''}.` : 'Nenhuma posição definida: sem ela não dá para ordenar por distância.'} ${(S.leitura && S.leitura.exactLoc && S.leitura.exactLoc.addrParts && S.leitura.exactLoc.addrParts.street) ? `Endereço exato guardado só para você: ${esc(addrTextOf(S.leitura.exactLoc.addrParts))}. ` : ''}Endereço exato só você vê; os outros veem só bairro/cidade e uma posição aproximada (cerca de 1 km).</span>
     <div class="row wrap"><button type="button" class="btn primary sm" data-act="locfix">${ic('map-pin', 's14')}Endereço completo (rua e número)</button><button type="button" class="btn secondary sm" data-act="gps">${ic('navigation', 's14')}Tentar o GPS de novo</button><button type="button" class="btn ghost sm" data-act="pickme">${ic('crosshair', 's14')}Tocar no mapa</button></div>
     <button type="button" class="switch" data-act="alertnear" aria-pressed="${!!pref().alertNear}"><span class="tr"></span><span><b>Avisar quando surgir mesa perto</b><br><span class="small muted">Aviso dentro da Bússola ao abrir, no raio escolhido no mapa.</span></span></button>
   </div>
   <div class="field"><label for="pf-bio">Sobre você</label><textarea class="inp" id="pf-bio" maxlength="240" placeholder="Seu jeito de jogar, o que busca numa mesa...">${esc(d.bio)}</textarea></div></section>
  <section class="stack"><span class="lbl">Como você participa</span><div class="grid2"><button type="button" class="opt" data-act="role" data-r="n" aria-pressed="${!!r.n}">${ic('scroll-text')}<span><b>Narrador</b><span>Inscreve mesas e recebe pedidos de vaga.</span></span></button><button type="button" class="opt" data-act="role" data-r="p" aria-pressed="${!!r.p}">${ic('dices')}<span><b>Jogador</b><span>Procura mesa e pode ser convidado.</span></span></button></div></section>
  ${r.p ? `<section class="card stack"><div><b style="font-size:16px">Perfil de jogador</b><p class="muted small">Isto aparece para os narradores na aba Jogadores.</p></div>
   <button type="button" class="switch" data-act="looking" aria-pressed="${d.lookingForGame !== false}"><span class="tr"></span><span><b>Aceito ser chamado por narradores</b><br><span class="small muted">Desligue para sumir da lista de jogadores.</span></span></button>
   <div class="field"><span class="lbl">Sistemas que sabe jogar</span><div class="stack" style="gap:8px">${Object.keys(d.systems).map(s => `<div class="req"><b class="sp">${esc(s)}</b><div class="seg">${[1, 2, 3].map(l => `<button type="button" data-act="syslv" data-s="${esc(s)}" data-l="${l}" aria-pressed="${d.systems[s] === l}">${LEVELS[l]}</button>`).join('')}</div><button type="button" class="iconbtn" data-act="sysrm" data-s="${esc(s)}" aria-label="Remover ${esc(s)}">${ic('x')}</button></div>`).join('') || '<p class="muted small">Nenhum sistema ainda.</p>'}</div>
    ${sysOpts.length ? `<div class="row"><select class="inp" id="pf-addsys" aria-label="Adicionar sistema">${sysOpts.map(s => `<option>${esc(s)}</option>`).join('')}</select><button type="button" class="btn secondary" data-act="sysadd">${ic('plus', 's14')}Adicionar</button></div>` : ''}</div>
   <div class="field"><span class="lbl">Estilo de jogo que prefere</span><div class="tags">${STYLES.map(s => `<button type="button" class="chip" aria-pressed="${d.styles.includes(s)}" data-act="pstyle" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
   <div class="field"><span class="lbl">Dias e horários disponíveis</span><div class="availgrid"><span></span>${DAYS.map(x => `<span style="text-align:center">${x}</span>`).join('')}${PERIODS.map(pe => `<span>${pe[1]}</span>${DAYS.map((x, i) => `<button type="button" data-act="avail" data-c="${i}-${pe[0]}" aria-pressed="${d.avail.includes(i + '-' + pe[0])}" aria-label="${DAYS_LONG[i]}, ${pe[1]}"></button>`).join('')}`).join('')}</div></div></section>` : ''}
  ${r.n ? `<section class="card stack"><div><b style="font-size:16px">Perfil de narrador</b><p class="muted small">Inscreva suas mesas e convide outros narradores: quanto mais mesa real, mais a Bússola funciona.</p></div>
   <div class="row wrap"><button type="button" class="btn primary sm" data-act="newT">${ic('plus', 's14')}Inscrever mesa</button><button type="button" class="btn secondary sm" data-act="inviteapp">${ic('share-2', 's14')}Convidar narradores</button></div></section>` : ''}
  ${(pref().blocked || []).length ? `<section class="card stack"><div><b style="font-size:16px">Pessoas bloqueadas</b><p class="muted small">Elas não aparecem para você em mesas, jogadores nem mensagens.</p></div>
   ${(pref().blocked || []).map(u => `<div class="req">${avatar(u, 34)}<b class="sp">${esc(nameOf(u))}</b><button type="button" class="btn sm secondary" data-act="unblock" data-u="${esc(u)}">Desbloquear</button></div>`).join('')}</section>` : ''}
  <div class="row wrap"><button type="submit" class="btn primary">Salvar perfil</button><span class="sp"></span><button type="button" class="btn ghost" data-act="signout">${ic('log-out', 's14')}Sair da conta</button></div></form>`;
}
function readPf() { const d = ensurePd(); const g = id => { const e = $('#' + id); return e ? e.value : null; }; let v; if ((v = g('pf-name')) != null) d.name = v; if ((v = g('pf-bio')) != null) d.bio = v; }
function rerenderPf() { readPf(); const y = $('#page').scrollTop; $('#mebody').innerHTML = profileForm(); $('#page').scrollTop = y; }
async function saveProfile() {
  readPf(); const d = ensurePd(); const name = d.name.trim();
  if (name.length < 2) { toast('Escolha um nome com pelo menos 2 letras.', 'bad'); return; }
  if (!d.roles.n && !d.roles.p) { toast('Escolha ser narrador, jogador ou os dois.', 'bad'); return; }
  if (d.photoBlob) {
    try { d.photoUrl = await uploadImage('perfil', d.photoBlob); d.photoBlob = null; d.photoPreview = ''; }
    catch (e) { console.error(e); toast(uploadErrMsg(e), 'bad'); return; }
  }
  const out = clone(d); delete out.photoBlob; delete out.photoPreview; delete out.blocked; delete out.favorites; delete out.favMeta; delete out.alertNear; delete out.prefRadius; delete out.seenAlerts; delete out.lastSeenAt; delete out.reports; delete out.exactLoc; delete out.addrParts; delete out.address; delete out.locAddress; out.waitlist = (me() || {}).waitlist || [];
  out.name = name; out.updatedAt = Date.now(); const cur = me() || {}; for (const k of ['lat', 'lng', 'locCity', 'locDistrict', 'locAccuracy', 'locSource', 'locAt']) { if (cur[k] != null) out[k] = cur[k]; else delete out[k]; } if (out.lat != null) { out.lat = round2(out.lat); out.lng = round2(out.lng); }
  const oldPhoto = (me() || {}).photoUrl;
  put('profiles', S.uid, out).then(ok => { if (ok) { if (oldPhoto && oldPhoto !== out.photoUrl && B.removeImage) B.removeImage(oldPhoto).catch(() => {}); toast('Perfil salvo.'); S.pd = null; $('#page').querySelector('h1').textContent = name; } });
}
function myTablesHTML() {
  const l = allTables().filter(t => t.owner === S.uid).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!l.length) return `<div class="empty card"><span class="eic">${ic('scroll-text', 's24')}</span><b>Você ainda não inscreveu mesas</b><p>Marque uma mesa no mapa para os jogadores da sua região encontrarem. Você pode ter quantas quiser.</p><button class="btn primary" data-act="newT">${ic('plus')}Inscrever mesa</button></div>`;
  return `<div class="stack">${l.map(t => { const r = roster(t), left = seatsLeft(t); return `<article class="card stack" style="gap:14px">${coverHTML(t, 'hero')}<div class="row wrap"><div class="sp"><b style="font-size:17px">${esc(t.title)}</b><div class="muted small">${esc(t.system)} · ${esc(whenText(t))} · ${modLabel[t.modality]}${!isActive(t) ? ' · já aconteceu' : ''}</div></div>${t.open === false ? '<span class="pill bad">Inscrições fechadas</span>' : `<span class="pill ${left ? 'ok' : 'warn'}">${left ? left + (left === 1 ? ' vaga' : ' vagas') : 'Lotada'}</span>`}</div>
   ${r.pending.length ? `<div class="sect"><h3>Aguardando resposta (${r.pending.length})</h3>${r.pending.map(u => `<div class="req">${avatar(u, 34)}<div class="sp person"><div><b>${esc(nameOf(u))}</b><span class="small muted">${playerBrief(u)}</span></div></div><button class="btn sm primary" data-act="decide" data-k="${esc(t.id)}" data-u="${esc(u)}" data-y="1" ${left ? '' : 'disabled'}>Aceitar</button><button class="btn sm ghost" data-act="decide" data-k="${esc(t.id)}" data-u="${esc(u)}" data-y="0">Recusar</button><button class="iconbtn" data-act="msg" data-u="${esc(u)}" aria-label="Mensagem">${ic('message-circle')}</button></div>`).join('')}</div>` : ''}
   <div class="sect"><h3>Na mesa (${r.ok.length}/${t.slots})</h3>${r.ok.length ? `<div class="row wrap">${r.ok.map(u => `<span class="row req" style="padding:6px 8px 6px 6px;gap:8px">${avatar(u, 28)}<span>${esc(nameOf(u))}</span><button class="iconbtn" style="width:28px;height:28px" data-act="decide" data-k="${esc(t.id)}" data-u="${esc(u)}" data-y="0" aria-label="Remover ${esc(nameOf(u))}">${ic('x', 's14')}</button></span>`).join('')}</div>` : `<p class="muted small">Ninguém confirmado ainda.</p>`}</div>
   <div class="row wrap"><button class="btn sm secondary" data-act="sel" data-k="${esc(t.id)}">${ic('map-pin', 's14')}Ver no mapa</button><button class="btn sm secondary" data-act="editT" data-k="${esc(t.id)}">${ic('pencil', 's14')}Editar</button><button class="btn sm secondary" data-act="toggleOpen" data-k="${esc(t.id)}">${t.open === false ? 'Reabrir inscrições' : 'Fechar inscrições'}</button><button class="btn sm secondary" data-act="share" data-k="${esc(t.id)}">${ic('share-2', 's14')}Divulgar</button><span class="sp"></span><button class="btn sm danger" data-act="delT" data-k="${esc(t.id)}">${ic('trash-2', 's14')}Excluir</button></div></article>`; }).join('')}</div>`;
}
function mySignupsHTML() {
  const l = allTables().filter(t => myStatus(t));
  if (!l.length) return `<div class="empty card"><span class="eic">${ic('hand', 's24')}</span><b>Você ainda não pediu vaga em nenhuma mesa</b><p>Abra o mapa, escolha uma mesa e peça sua vaga.</p><button class="btn primary" data-act="nav" data-v="map">Abrir o mapa</button></div>`;
  const lab = { in: ['ok', 'Confirmado'], pending: ['warn', 'Aguardando'], no: ['bad', 'Não aceito'] };
  return `<div class="stack">${l.map(t => { const s = myStatus(t); return `<article class="card row wrap"><div class="sp"><b style="font-size:16px">${esc(t.title)}</b><div class="muted small">${esc(t.system)} · ${esc(whenText(t))} · narra ${esc(nameOf(t.owner))}</div></div><span class="pill ${lab[s][0]}">${lab[s][1]}</span><button class="btn sm secondary" data-act="sel" data-k="${esc(t.id)}">Ver mesa</button>${s !== 'no' ? `<button class="btn sm ghost" data-act="withdraw" data-k="${esc(t.id)}">${s === 'in' ? 'Sair' : 'Cancelar'}</button>` : ''}</article>`; }).join('')}</div>`;
}

/* ---- boas-vindas ---- */
const ob = { name: '', n: false, p: true };
function onboarding() {
  openModal(`<div class="row" style="gap:14px"><img src="icon.svg" alt="" width="52" height="52" style="border-radius:12px"><div><h2>Bem-vindo à Bússola de Aventuras</h2><p class="muted">Encontre mesas perto de você, ou monte a sua.</p></div></div>
   <div class="field"><label for="ob-name">Como quer ser chamado?</label><input class="inp" id="ob-name" maxlength="40" value="${esc(ob.name)}" placeholder="Seu nome de jogador" autofocus></div>
   <div class="field"><span class="lbl">Você é</span><div class="grid2"><button type="button" class="opt" data-act="obrole" data-r="n" aria-pressed="${ob.n}">${ic('scroll-text')}<span><b>Narrador</b><span>Quero inscrever mesas.</span></span></button><button type="button" class="opt" data-act="obrole" data-r="p" aria-pressed="${ob.p}">${ic('dices')}<span><b>Jogador</b><span>Quero achar mesa.</span></span></button></div><span class="small muted">Dá para ser os dois, e mudar depois. Depois você define sua posição pelo endereço completo ou pelo GPS, para mostrar as mesas mais perto de você.</span></div>
   <div class="mfoot"><button class="btn primary block" data-act="obsave">Entrar na Bússola</button></div>`, { lock: true, keepScroll: true });
}
function saveOnboarding() {
  ob.name = ($('#ob-name') || {}).value || '';
  if (ob.name.trim().length < 2) { toast('Escolha um nome com pelo menos 2 letras.', 'bad'); return; }
  if (!ob.n && !ob.p) { toast('Escolha ser narrador, jogador ou os dois.', 'bad'); return; }
  const prof = { name: ob.name.trim(), roles: { n: ob.n, p: ob.p }, bio: '', lookingForGame: true, systems: {}, styles: [], avail: [], createdAt: Date.now() };
  put('profiles', S.uid, prof).then(ok => { if (!ok) return; modalLock = false; closeModalSilently(); toast('Perfil criado. Boa jornada!'); locationHelp(null); if (ob.p) setTimeout(() => toast('Complete seus sistemas e horários em Eu › Perfil.'), 2200); });
}

/* ================= eventos ================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, d = b.dataset;
  switch (a) {
    case 'nav': go(d.v); break;
    case 'sel': if (!M.hidden) closeModalSilently(); selectTable(d.k); break;
    case 'back': S.sel = null; try { const u = new URL(location.href); u.searchParams.delete('mesa'); history.replaceState(null, '', u); } catch (e) {} renderList(); syncMarkers(); if (mobile()) applySheet(); break;
    case 'closepin': hidePinCard(); break;
    case 'sheet': S.sheet = S.sheet === 'peek' ? 'open' : 'peek'; applySheet(); break;
    case 'zin': map.zoomIn(); break; case 'zout': map.zoomOut(); break;
    case 'locate': { const l = myLoc(); if (l) focusOn(l.lat, l.lng, Math.max(map.getZoom(), l.exact ? 15 : 13)); else setPos(); break; }
    case 'setpos': setPos(); break;
    case 'cancelpick': cancelPick(); break;
    case 'ptab': S.ptab = d.v; S.sel = null; renderList(); syncMarkers(); break;
    case 'f': S.f[d.f] = !S.f[d.f]; renderChips(); renderList(); syncMarkers(); break;
    case 'clearf': S.f = { q: '', sys: '', open: false, friends: false, novice: false, day: '', fav: false, radius: S.f.radius }; { const q = $('#q'); if (q) q.value = ''; } renderChips(); renderList(); syncMarkers(); break;
    case 'newT': if (!me()) break; if (!M.hidden) closeModalSilently(); S.draft = null; openTableForm(); break;
    case 'editT': { const t = getT(d.k); if (t && t.owner === S.uid) openTableForm(t); break; }
    case 'share': { const t = getT(d.k); if (t) openShare(t); break; }
    case 'delT': { const t = getT(d.k); if (t) deleteTable(t); break; }
    case 'toggleOpen': { const t = getT(d.k); if (t) toggleOpen(t); break; }
    case 'request': { const t = getT(d.k); if (t) request(t); break; }
    case 'withdraw': { const t = getT(d.k); if (t) withdraw(t); break; }
    case 'decide': { const t = getT(d.k); if (t) decide(t, d.u, d.y === '1'); break; }
    case 'mclose': closeModal(); break;
    case 'dseg': readDraft(); S.draft[d.n] = d.v; renderTableForm(true); break;
    case 'dstyle': { readDraft(); const s = S.draft.styles, i = s.indexOf(d.v); i < 0 ? s.push(d.v) : s.splice(i, 1); renderTableForm(true); break; }
    case 'ddow': { readDraft(); const x = S.draft.dows, i = x.indexOf(+d.v); i < 0 ? x.push(+d.v) : x.splice(i, 1); renderTableForm(true); break; }
    case 'dnovice': readDraft(); S.draft.novice = !S.draft.novice; renderTableForm(true); break;
    case 'geo': doGeocode(); break;
    case 'addrconfirm': readDraft(); S.draft.addrConfirmed = true; renderTableForm(true); toast('Local confirmado.'); break;
    case 'geoapply': { if (S.geoSuggest) { readDraft(); for (const [k, v] of Object.entries(S.geoSuggest.parts)) if (v) S.draft.addrParts[k] = v; S.geoSuggest = null; renderTableForm(true); } break; }
    case 'geodismiss': S.geoSuggest = null; refreshAddrUI(); break;
    case 'coverrm': readDraft(); S.draft.coverUrl = ''; S.draft.coverBlob = null; S.draft.coverPreview = ''; renderTableForm(true); break;
    case 'photorm': { const x = ensurePd(); readPf(); x.photoUrl = ''; x.photoBlob = null; x.photoPreview = ''; rerenderPf(); break; }
    case 'geopick': pickGeo(+d.i); break;
    case 'gpsT': { if (S.gpsBusy) break; S.gpsBusy = true; const gb = b; gb.disabled = true; gb.innerHTML = `${ic('loader-circle', 's14 spin')}Procurando o GPS…`;
      geoLocate(msg => toast(msg)).then(g => { S.gpsBusy = false; if (M.hidden || !S.draft) return; if (g.error) { const info = gpsErrorInfo(g.error, g.permission); toast(info.title + '. ' + info.text, 'bad'); renderTableForm(true); return; } readDraft(); const dr = S.draft; dr.lat = g.lat; dr.lng = g.lng; dr.addrLabel = ''; dr.geoPrecision = 'manual'; dr.addrConfirmed = false; if (S.miniSet) S.miniSet(g.lat, g.lng, 18); renderTableForm(true); toast('Confira o pin e confirme o local.'); }); break; }
    case 'saveT': saveDraft(); break;
    case 'forcesave-day': saveDraft(true, false); break;
    case 'forcesave-time': saveDraft(true, true); break;
    case 'backform': renderTableForm(); break;
    case 'sharenative': { const t = shareState.t; if (!t) break;
      const file = shareState.blob ? new File([shareState.blob], 'bussola-aventura.png', { type: 'image/png' }) : null;
      if (navigator.share && file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: captionOf(t), title: t.title }).catch(() => {});
      else if (navigator.share) navigator.share({ text: captionOf(t), url: shareLink(t), title: t.title }).catch(() => {});
      else { downloadCard(); copyCaption(); }
      break; }
    case 'sharedl': downloadCard(); break;
    case 'sharecopy': copyCaption(); break;
    case 'shareinsta': if (downloadCard()) copyCaption().then(() => toast('Imagem baixada e legenda copiada: cole no Instagram.')); break;
    case 'friend': addFriend(d.u); break;
    case 'unfriend': removeFriend(d.u); break;
    case 'ignorereq': ignoreReq(d.u); break;
    case 'msg': case 'openchat': if (!M.hidden) closeModalSilently(); openChat(d.u); break;
    case 'chatback': S.chat = null; $('#chatroot').classList.remove('has-peer'); $('#cl-items').innerHTML = chatListHTML(); $('#cthread').innerHTML = `<div class="empty" style="margin:auto"><span class="eic">${ic('messages-square', 's24')}</span><b>Escolha uma conversa</b></div>`; break;
    case 'newchat': newChatDlg(); break;
    case 'invite': inviteDlg(d.u); break;
    case 'sendinv': { const t = getT(d.k); if (!t) break; closeModalSilently(); sendMsg(d.u, 'Oi! Queria te chamar para a mesa “' + t.title + '”. Dá uma olhada e me diz se rola.', { id: t.id, title: t.title }).then(ok => { if (ok) { toast('Convite enviado.'); openChat(d.u); } }); break; }
    case 'clearpf': S.pf = { sys: '', style: '', day: '', lvl: '' }; renderPage(false); break;
    case 'metab': S.tab = d.v; $('#metabs').querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', String(x.dataset.v === d.v))); $('#mebody').innerHTML = meBody(); break;
    case 'role': { const x = ensurePd(); readPf(); x.roles[d.r] = !x.roles[d.r]; rerenderPf(); break; }
    case 'looking': { const x = ensurePd(); readPf(); x.lookingForGame = x.lookingForGame === false; rerenderPf(); break; }
    case 'alertnear': { const v = !pref().alertNear; savePrefs({ alertNear: v }, v ? 'Aviso ligado: mesas novas no raio aparecem aqui ao abrir.' : 'Aviso desligado.').then(() => refresh()); break; }
    case 'syslv': { const x = ensurePd(); readPf(); x.systems[d.s] = +d.l; rerenderPf(); break; }
    case 'sysrm': { const x = ensurePd(); readPf(); delete x.systems[d.s]; rerenderPf(); break; }
    case 'sysadd': { const x = ensurePd(); readPf(); const s = $('#pf-addsys'); if (s && s.value) { x.systems[s.value] = 1; rerenderPf(); } break; }
    case 'pstyle': { const x = ensurePd(); readPf(); const i = x.styles.indexOf(d.v); i < 0 ? x.styles.push(d.v) : x.styles.splice(i, 1); rerenderPf(); break; }
    case 'avail': { const x = ensurePd(); readPf(); const i = x.avail.indexOf(d.c); i < 0 ? x.avail.push(d.c) : x.avail.splice(i, 1); rerenderPf(); break; }
    case 'gps': readPf(); useMyLocation(); break;
    case 'pickme': readPf(); pickMyLocation(); break;
    case 'signout': B.signOut().then(() => location.reload()); break;
    case 'obrole': ob.name = ($('#ob-name') || {}).value || ''; ob[d.r] = !ob[d.r]; onboarding(); break;
    case 'obsave': saveOnboarding(); break;
    case 'login': doLogin(); break;
    case 'dismissloc': S.locDismissed = true; renderBanner(); break;
    case 'dismissalerts': { S.alertsDismissed = true; const keys = [...new Set((pref().seenAlerts || []).concat(S.alerts.slice(0, 2).map(a => a.key)))].slice(-80); savePrefs({ seenAlerts: keys, lastSeenAt: Date.now() }); S.alerts = []; renderBanner(); renderNav(); break; }
    case 'locconfirm': { const c = S.locCand; if (c) { closeModalSilently(); saveLocation(c).then(() => { if (S.view === 'me') { S.pd = null; renderPage(true); } }); } break; }
    case 'locfix': locationHelp(null); break;
    case 'locgps': useMyLocation(); break;
    case 'locsearch': searchLocation(); break;
    case 'locpick': pickMyLocation(); break;
    case 'locpickres': pickLocRes(+d.i); break;
    case 'locsave': saveLocDraft(); break;
    case 'widerradius': { const steps = [5, 10, 25, 50, 0]; const cur = radiusOf(); S.f.radius = steps[Math.min(steps.length - 1, steps.indexOf(cur) + 1)]; if (me() && !S.demo) savePrefs({ prefRadius: S.f.radius }); renderChips(); renderList(); syncMarkers(); break; }
    case 'inviteapp': openInvite(); break;
    case 'invitecopy': navigator.clipboard && navigator.clipboard.writeText(inviteCaption()).then(() => toast('Legenda copiada.')); break;
    case 'inviteinsta': if (downloadCard()) navigator.clipboard.writeText(inviteCaption()).then(() => toast('Imagem baixada e legenda copiada: cole no Instagram.')); break;
    case 'invitenative': { const file = shareState.blob ? new File([shareState.blob], 'bussola-convite.png', { type: 'image/png' }) : null;
      if (navigator.share && file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: inviteCaption(), title: 'Bússola de Aventuras' }).catch(() => {});
      else if (navigator.share) navigator.share({ text: inviteCaption(), url: location.origin + location.pathname, title: 'Bússola de Aventuras' }).catch(() => {});
      else { downloadCard(); navigator.clipboard && navigator.clipboard.writeText(inviteCaption()); } break; }
    case 'fav': { const t = getT(d.k); if (t) toggleFav(t); break; }
    case 'waitjoin': { const t = getT(d.k); if (t) waitJoin(t); break; }
    case 'waitleave': { const t = getT(d.k); if (t) waitLeave(t); break; }
    case 'ics': { const t = getT(d.k); if (t) downloadIcs(t); break; }
    case 'report': reportDlg(d.u, d.k); break;
    case 'reportsend': sendReport(); break;
    case 'block': blockUser(d.u); break;
    case 'unblock': unblockUser(d.u); break;
  }
});
function highlightTable(id, on) { highlightTables([id], on); }
function highlightTables(ids, on) {
  document.querySelectorAll('.tcard[data-tid]').forEach(el => { if (ids.includes(el.dataset.tid)) el.classList.toggle('hl', on); });
  markers.forEach(m => { if (m._g && m._g.tables.some(t => ids.includes(t.id))) { const el = m.getElement && m.getElement(); const pin = el && el.querySelector('.pin'); if (pin) pin.classList.toggle('hl', on); } });
}
document.addEventListener('mouseover', e => { const c = e.target.closest && e.target.closest('.tcard[data-tid]'); if (c) highlightTable(c.dataset.tid, true); });
document.addEventListener('mouseout', e => { const c = e.target.closest && e.target.closest('.tcard[data-tid]'); if (c && !c.contains(e.relatedTarget)) highlightTable(c.dataset.tid, false); });
document.addEventListener('focusin', e => { const c = e.target.closest && e.target.closest('.tcard[data-tid]'); if (c) highlightTable(c.dataset.tid, true); });
document.addEventListener('focusout', e => { const c = e.target.closest && e.target.closest('.tcard[data-tid]'); if (c) highlightTable(c.dataset.tid, false); });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'pf-photo' && t.files[0]) {
    try { const img = await processImage(t.files[0], 512, 512); const d = ensurePd(); readPf(); d.photoBlob = img.blob; d.photoPreview = img.dataUrl; rerenderPf(); }
    catch (err) { toast('Não consegui ler essa imagem. Tente outra.', 'bad'); }
    return;
  }
  if (t.id === 'pf-sys') S.pf.sys = t.value; else if (t.id === 'pf-lvl') S.pf.lvl = t.value; else if (t.id === 'pf-style') S.pf.style = t.value; else if (t.id === 'pf-day') S.pf.day = t.value; else return;
  renderPage(false);
});
document.addEventListener('input', e => {
  if (e.target.id === 'fsearch') { S.fq = e.target.value; $('#fres').innerHTML = friendsResults(); }
  if (e.target.id === 'mtext') { e.target.style.height = 'auto'; e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'; }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'pform') saveProfile();
  if (e.target.id === 'composer') { const ta = $('#mtext'); const tx = ta.value; if (!tx.trim()) return; ta.value = ''; ta.style.height = 'auto'; sendMsg(S.chat, tx).then(() => { const b = $('#msgs'); if (b) b.scrollTop = b.scrollHeight; }); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'mtext' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#composer').requestSubmit(); }
  if (['tf-street','tf-number','tf-city','tf-cep'].includes(e.target.id) && e.key === 'Enter') { e.preventDefault(); doGeocode(); }
});
matchMedia('(max-width:860px)').addEventListener('change', () => { applySheet(); setTimeout(() => map && map.invalidateSize(), 60); });

async function loadExactAddresses() {
  if (S.demo || !B.watch) return;
  try {
    B.watch('enderecos', rows => { S.exactLoaded = true; S.exactLoadError = false; S.exactAddr = {}; rows.forEach(r => { S.exactAddr[r.mesaId || r.id] = r; }); if (S.sel) renderList(); }, () => { S.exactLoaded = true; S.exactLoadError = true; });
  } catch (e) { /* sem migration: endereço exato segue no jsonb, só escondido na tela */ }
}

/* ================= início, login e dados ================= */
function gate(html) { let g = $('#gate'); if (!g) { g = document.createElement('div'); g.id = 'gate'; g.className = 'gate'; document.body.append(g); } g.innerHTML = `<div class="box">${html}</div>`; $('#boot') && $('#boot').remove(); }
function hideGate() { const g = $('#gate'); if (g) g.remove(); }
const GOOGLE_G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const loginHTML = (extra) => `<img src="icon.svg" alt="">
  <div><h1>Bússola de Aventuras</h1><p style="margin:8px auto 0">Descubra mesas de RPG perto de você, ou inscreva a sua e chame jogadores.</p></div>
  <div class="feat"><div>${ic('map-pin')}<span><b>Mesas no mapa</b><br><span class="small muted">Veja onde tem jogo rolando, com sistema, horário e vagas.</span></span></div><div>${ic('dices')}<span><b>Narradores e jogadores</b><br><span class="small muted">Seja um, o outro ou os dois, e combine tudo por mensagem.</span></span></div><div>${ic('users')}<span><b>Amigos</b><br><span class="small muted">Veja o que sua turma está jogando e quem está na mesa.</span></span></div></div>
  <button class="gbtn" id="gbtn" data-act="login">${GOOGLE_G}Entrar com Google</button>${extra || ''}
  <a class="back" href="../../">${ic('chevron-left', 's14')}Voltar ao site</a>`;
let sbc = null;
async function doLogin() {
  const btn = $('#gbtn'); if (btn) btn.disabled = true;
  try {
    const { error } = await sbc.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href, queryParams: { access_type: 'offline', prompt: 'consent' } } });
    if (error) throw error;
  } catch (e) { if (btn) btn.disabled = false; console.error(e); toast('Não foi possível entrar agora. Tente de novo.', 'bad'); }
}
function onData(coll, rows) {
  if (coll === 'profiles') { S.profiles = {}; rows.forEach(r => { S.profiles[r.id] = r; }); }
  else if (coll === 'mesas') { S.mesas = {}; rows.forEach(r => { S.mesas[r.id] = r; }); }
  else if (coll === 'pedidos') { S.pedidos = {}; rows.forEach(r => { S.pedidos[r.id] = r; }); }
  else if (coll === 'amizades') S.amizades = rows;
  else if (coll === 'mensagens') S.mensagens = rows;
  else if (coll === 'leitura') S.leitura = rows[0] || {};
  const first = !S.got[coll]; S.got[coll] = true;
  if (!S.boot) { if (coll === 'profiles' && first) checkProfile(); if (coll === 'profiles' || coll === 'leitura') roundLegacyProfile(); refresh(); if (coll === 'mesas') resolveDeepMesa(); }
  else if (Object.keys(S.got).length >= 6) finishBoot();
}
function finishBoot() {
  if (!S.boot) return; S.boot = false; clearTimeout(S.slowT); S.slow = Object.keys(S.got).length < 6;
  const bt = $('#boot'); if (bt) bt.remove(); hideGate();
  renderNav(); initPanelHead(); renderChips();
  if (!S.centered) { const l = myLoc(); if (l) { S.centered = true; setTimeout(() => focusOn(l.lat, l.lng, l.exact ? 14 : 12), 50); } }
  go('map'); checkProfile(); roundLegacyProfile(); refresh();
  loadExactAddresses();
    resolveDeepMesa();
}
function resolveDeepMesa() {
  if (!S.deepMesa || S.boot || !getT(S.deepMesa)) return;
  const id = S.deepMesa; S.deepMesa = null; setTimeout(() => selectTable(id), 150);
}
let roundingLegacy = '';
async function roundLegacyProfile() {
  const p = me(); if (!p || S.demo || !S.got.leitura) return;
  const exactLat = p.lat != null && (p.lat !== round2(p.lat) || p.lng !== round2(p.lng));
  const hasAddr = !!(p.address || p.addrParts || p.locAddress);
  if (!exactLat && !hasAddr) return;
  const sig = [p.lat, p.lng, p.address || ''].join('|');
  if (roundingLegacy === sig) return; roundingLegacy = sig;
  try {
    if (exactLat && !(S.leitura && S.leitura.exactLoc))
      await writeLeitura(doc => { if (!doc.exactLoc) doc.exactLoc = { lat: p.lat, lng: p.lng, addrParts: { cep: '', street: '', number: '', district: p.locDistrict || '', city: p.locCity || '', uf: '' }, precision: '', accuracy: p.locAccuracy != null ? p.locAccuracy : null, source: p.locSource || 'manual', at: p.locAt || Date.now() }; });
    await saveMyProfile({ lat: p.lat != null ? round2(p.lat) : null, lng: p.lng != null ? round2(p.lng) : null, address: null, addrParts: null, locAddress: null });
  } catch (e) { console.warn('arredondar perfil legado', e); roundingLegacy = ''; }
}
function checkProfile() { if (!me() && M.hidden && !S.pick) { ob.name = (S.user && S.user.displayName) || ''; onboarding(); } }
function begin() {
  if (!map) initMap();
  S.slowT = setTimeout(() => { S.slow = true; if (S.boot) finishBoot(); else renderBanner(); }, 10000);
  const on = n => B.watch(n, rows => onData(n, rows), () => toast('Perdi a conexão com os dados.', 'bad'));
  ['profiles', 'mesas', 'pedidos', 'amizades', 'mensagens', 'leitura'].forEach(on);
}
async function start() {
  const demo = new URLSearchParams(location.search).has('demo');
  if (demo) { S.demo = true; S.uid = 'demo-me'; B = memoryBackend(S.uid); seedDemo(B); begin(); return; }
  if (!supabaseConfig || !supabaseConfig.url || !supabaseConfig.anonKey) {
    gate(`<img src="icon.svg" alt=""><div><h1>Bússola de Aventuras</h1><p style="margin:8px auto 0">A Bússola ainda não foi conectada ao Supabase, que guarda as contas e as mesas.</p></div>
      <div class="feat"><div>${ic('scroll-text')}<span>O passo a passo está em <b>docs/BUSSOLA.md</b> no repositório do site. Leva uns 10 minutos.</span></div></div>
      <a class="btn secondary" href="?demo=1">Ver com dados de exemplo</a><a class="back" href="../../">${ic('chevron-left', 's14')}Voltar ao site</a>`);
    return;
  }
  try {
    const { createClient } = await import(SB_CDN);
    sbc = createClient(supabaseConfig.url, supabaseConfig.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
    sbc.auth.onAuthStateChange((ev, session) => {
      if (!session) { if (!S.uid) gate(loginHTML()); return; }
      if (S.uid) return;
      const u = session.user, md = u.user_metadata || {};
      S.uid = u.id; S.user = { email: u.email, displayName: md.full_name || md.name || '' };
      B = supabaseBackend(sbc, u.id); const bm = $('#bootMsg'); if (bm) bm.textContent = 'Carregando mesas...'; begin();
    });
  } catch (e) { console.error(e); gate(`<img src="icon.svg" alt=""><div><h1>Sem conexão</h1><p style="margin:8px auto 0">Não consegui carregar o serviço de login. Verifique a internet e tente de novo.</p></div><button class="btn primary" onclick="location.reload()">Tentar de novo</button>`); }
}
start();
