// Regras puras da Bússola de Aventuras: agrupamento por local, conflito de
// dia no mesmo endereço, normalização e texto de divulgação. Sem DOM, para
// poder testar em Node (scripts/test-bussola.mjs).

export const DAYS_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export function normalizeText(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\b(avenida|av)\b\.?/g, 'av').replace(/\b(rua|r)\b\.?/g, 'r')
    .replace(/\b(alameda|al)\b\.?/g, 'al').replace(/\b(travessa|tv)\b\.?/g, 'tv')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

// Chave de endereço a partir das partes estruturadas ou do texto livre antigo.
export function addressKey(t) {
  // Só rua+número (ou CEP+número) identifica o local. Bairro/cidade ou rua
  // sem número são genéricos demais: fundiriam pins e bloqueariam dia à toa;
  // nesses casos quem decide é a distância do pin (≤25 m).
  const p = t.addrParts || {};
  const cep = String(p.cep || '').replace(/\D/g, '');
  if (p.street && p.number) return normalizeText([p.street, p.number, p.district, p.city, p.uf, cep].filter(Boolean).join(' '));
  if (cep && p.number) return 'cep ' + cep + ' ' + normalizeText(p.number);
  if (!t.addrParts && t.address && /\d/.test(t.address)) return normalizeText(t.address);
  return '';
}

export function distanceM(a, b) {
  if (a.lat == null || b.lat == null) return Infinity;
  const R = 6371000, d = x => x * Math.PI / 180;
  const h = Math.sin(d(b.lat - a.lat) / 2) ** 2 +
    Math.cos(d(a.lat)) * Math.cos(d(b.lat)) * Math.sin(d(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const hasPlace = t => t.modality !== 'online' && t.lat != null;

// Mesmo local: endereço normalizado igual (e não vazio) OU pin a até 25 m.
export function sameLocation(a, b) {
  if (!hasPlace(a) || !hasPlace(b)) return false;
  const ka2 = [a.placeKey, ...(a.placeKeys || [])].filter(Boolean);
  const kb2 = [b.placeKey, ...(b.placeKeys || [])].filter(Boolean);
  if (ka2.length && kb2.length && ka2.some(k => kb2.includes(k))) return true;
  const ka = addressKey(a), kb = addressKey(b);
  if (ka && ka === kb) return true;
  return distanceM(a, b) <= 25;
}

// Agrupa aventuras presenciais/híbridas por local (union-find simples).
export function groupByLocation(tables) {
  const list = tables.filter(hasPlace);
  const parent = list.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++)
    if (sameLocation(list[i], list[j])) parent[find(i)] = find(j);
  const byRoot = new Map();
  list.forEach((t, i) => { const r = find(i); if (!byRoot.has(r)) byRoot.set(r, { tables: [] }); byRoot.get(r).tables.push(t); });
  const groups = [...byRoot.values()];
  for (const g of groups) {
    g.lat = g.tables.reduce((s, t) => s + t.lat, 0) / g.tables.length;
    g.lng = g.tables.reduce((s, t) => s + t.lng, 0) / g.tables.length;
    g.key = g.tables.map(t => t.id).sort().join('+');
    g.tables.sort((a, b) => firstDay(a) - firstDay(b) || String(a.time || '').localeCompare(String(b.time || '')) || String(a.title).localeCompare(String(b.title), 'pt'));
  }
  return groups;
}

export function daysOf(t) {
  if (t.kind === 'rec') return (t.dows && t.dows.length ? t.dows : t.dow != null ? [t.dow] : []).map(Number);
  return t.date ? [new Date(t.date + 'T12:00').getDay()] : [];
}
export function firstDay(t) { const d = daysOf(t); return d.length ? Math.min(...d) : 7; }

const isLooseFreq = t => t.kind === 'rec' && (t.freq === 'q' || t.freq === 'm');

// Conflito de dia no mesmo local. Retorna { block: [{t, days}], warn: [...] }.
// Bloqueia choque certo; quinzenal/mensal envolvido vira aviso (pode alternar).
export function dayConflicts(item, others, selfId) {
  const block = [], warn = [];
  if (!hasPlace(item)) return { block, warn };
  for (const t of others) {
    if (t.id === selfId || !sameLocation(item, t)) continue;
    let days = [];
    if (item.kind === 'single' && t.kind === 'single') {
      if (item.date && item.date === t.date) days = daysOf(item);
    } else {
      days = daysOf(item).filter(d => daysOf(t).includes(d));
    }
    if (!days.length) continue;
    const loose = isLooseFreq(item) || isLooseFreq(t);
    (loose ? warn : block).push({ t, days });
  }
  return { block, warn };
}

export function precisionOf(result, wanted) {
  // result: item do Nominatim com addressdetails; wanted: {street, number}
  const a = (result && result.address) || {};
  const type = result && result.type, cls = result && result.class;
  if (a.house_number && wanted && wanted.number && String(a.house_number) !== String(wanted.number)) return 'rua';
  if (a.house_number) return 'numero';
  if ((type === 'house' || type === 'building') && !(wanted && wanted.number)) return 'numero';
  if (a.road || cls === 'highway') return 'rua';
  if (a.suburb || a.neighbourhood || a.city_district) return 'bairro';
  return 'cidade';
}
export const PRECISION_LABEL = {
  numero: 'Número exato', rua: 'Rua (sem número exato)', bairro: 'Só o bairro', cidade: 'Só a cidade', manual: 'Pin ajustado à mão'
};

export function mesaLink(base, id) {
  const u = new URL(base);
  u.searchParams.set('mesa', id);
  u.hash = '';
  return u.toString();
}

export function shortDesc(t, max = 140) {
  const d = String(t.desc || '').replace(/\s+/g, ' ').trim();
  if (!d) return '';
  return d.length > max ? d.slice(0, max - 1).trimEnd() + '…' : d;
}

export function shareCaption(t, { when, seats, placeLine, link }) {
  const lines = [`🧭 ${t.title} — ${t.system}`, `📅 ${when}`];
  if (placeLine) lines.push(`📍 ${placeLine}`);
  lines.push(seats > 0 ? `🎲 ${seats} ${seats === 1 ? 'vaga aberta' : 'vagas abertas'}` : '🎲 Mesa lotada no momento');
  const d = shortDesc(t);
  if (d) lines.push('', d);
  lines.push('', `Peça sua vaga na Bússola de Aventuras: ${link}`);
  return lines.join('\n');
}

/* ================= levas 1-6: regras puras ================= */

// Distância em km entre dois pontos {lat,lng}.
export const kmBetween = (a, b) => (a && b && a.lat != null && b.lat != null) ? distanceM(a, b) / 1000 : null;

// Leva 2: raio. radius null/0 = todas.
export function withinRadius(t, loc, radiusKm) {
  if (!radiusKm) return true;
  const d = kmBetween(loc, t);
  return d != null && d <= radiusKm;
}
export function nearestOf(tables, loc) {
  let best = null;
  for (const t of tables) { const d = kmBetween(loc, t); if (d != null && (!best || d < best.km)) best = { t, km: d }; }
  return best;
}
export const cityOf = t => (t.addrParts && t.addrParts.city) || (() => {
  const parts = String(t.address || '').split(',').map(x => x.trim()).filter(Boolean)
    .filter(x => !/^\d{5}-?\d{3}$/.test(x) && !/^[A-Z]{2}$/.test(x) && !/\b\d{5}-?\d{3}\b/.test(x));
  return parts.length >= 3 ? parts[parts.length - 1].replace(/\s*[-/]\s*[A-Z]{2}$/, '') : '';
})();
export const districtOf = t => (t.addrParts && t.addrParts.district) || '';

// Leva 1: posição velha ou imprecisa merece aviso.
export function locStale(p, now = Date.now(), exact = null) {
  if (exact && exact.lat != null && (exact.source === 'endereco' || exact.source === 'manual')) return null;
  if (!p || p.lat == null) return exact && exact.lat != null ? null : 'sem-posicao';
  if (!p.locAt) return 'sem-data';
  if (p.locAccuracy != null && p.locAccuracy > 2000) return 'imprecisa';
  if (now - p.locAt > 30 * 24 * 3600e3) return 'antiga';
  return null;
}

// Leva 5: quem pode ver o endereço exato.
export function canSeeExactAddress(t, uid, status) {
  return !!uid && (t.owner === uid || status === 'in');
}
export function publicPlace(t) {
  // O que qualquer logado vê: local nomeado + bairro/cidade, nunca rua/número/CEP.
  const parts = [districtOf(t), cityOf(t)].filter(Boolean).join(', ');
  return [t.place, parts].filter(Boolean).join(' · ');
}

// Leva 5: bloqueio (lista no perfil de quem bloqueou).
export const isBlocked = (profile, uid) => !!(profile && uid && (profile.blocked || []).includes(uid));

// Leva 4/6: favoritos e lista de espera vivem no perfil.
export const isFav = (profile, mesaId) => !!(profile && (profile.favorites || []).includes(mesaId));
export function waitQueue(profiles, mesaId, pedidos) {
  const accepted = new Set(Object.values(pedidos || {}).filter(p => p.mesaId === mesaId && p.status === 'in').map(p => p.uid));
  const q = [];
  for (const [uid, p] of Object.entries(profiles || {}))
    for (const w of (p.waitlist || [])) if (w.mesaId === mesaId && !accepted.has(uid)) q.push({ uid, at: w.at || 0 });
  return q.sort((a, b) => a.at - b.at);
}
export const waitPosition = (profiles, mesaId, uid, pedidos) => { const i = waitQueue(profiles, mesaId, pedidos).findIndex(x => x.uid === uid); return i < 0 ? 0 : i + 1; };

// Leva 6: próxima sessão (Date) de mesa recorrente ou única.
export function nextSession(t, now = new Date()) {
  const [hh, mm] = String(t.time || '20:00').split(':').map(Number);
  if (t.kind === 'single') {
    if (!t.date) return null;
    const d = new Date(t.date + 'T' + (t.time || '20:00') + ':00');
    return d.getTime() >= now.getTime() - (t.dur || 4) * 3600e3 ? d : null;
  }
  const dows = daysOf(t); if (!dows.length) return null;
  const cand = [];
  for (let add = 0; add < 40; add++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, hh || 20, mm || 0);
    if (dows.includes(d.getDay()) && d.getTime() >= now.getTime() - (t.dur || 4) * 3600e3) cand.push(d);
  }
  if (!cand.length) return null;
  if ((t.freq === 'q' || t.freq === 'm') && t.createdAt) {
    // Âncora: primeira ocorrência a partir da criação da mesa.
    const anchor = new Date(t.createdAt); anchor.setHours(hh || 20, mm || 0, 0, 0);
    while (!dows.includes(anchor.getDay())) anchor.setDate(anchor.getDate() + 1);
    if (t.freq === 'q') {
      const hit = cand.find(d => Math.round((d - anchor) / 86400e3) % 14 === 0);
      if (hit) return hit;
    } else {
      const ordinal = Math.ceil(anchor.getDate() / 7);
      const hit = cand.find(d => Math.ceil(d.getDate() / 7) === ordinal);
      if (hit) return hit;
    }
  }
  return cand[0];
}
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export function icsText(t, { location = '', link = '', now = new Date() } = {}) {
  const start = nextSession(t, now); if (!start) return '';
  const end = new Date(start.getTime() + (t.dur || 4) * 3600e3);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aventuras Inacabadas//Bussola de Aventuras//PT-BR',
    'BEGIN:VEVENT', 'UID:bussola-' + t.id + '@aventurasinacabadas', 'DTSTAMP:' + icsDate(now),
    'DTSTART:' + icsDate(start), 'DTEND:' + icsDate(end),
    'SUMMARY:' + icsEsc(t.title + ' (' + t.system + ')')];
  if (t.kind === 'rec' && t.freq !== 'm') {
    const by = daysOf(t).map(d => BYDAY[d]).join(',');
    lines.push('RRULE:FREQ=WEEKLY' + (t.freq === 'q' ? ';INTERVAL=2' : '') + ';BYDAY=' + by);
  }
  if (location) lines.push('LOCATION:' + icsEsc(location));
  const desc = [t.desc || '', link ? 'Bússola de Aventuras: ' + link : ''].filter(Boolean).join('\n');
  if (desc) lines.push('DESCRIPTION:' + icsEsc(desc));
  lines.push('BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc('Hoje tem ' + t.title), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

// Leva 2/4/6: avisos dentro do app ao abrir (sem push/e-mail prometido).
export function computeAlerts({ profile, uid, mesas, pedidos, profiles, now = Date.now() }) {
  const out = []; if (!profile) return out;
  const loc = profile.lat != null ? { lat: profile.lat, lng: profile.lng } : null;
  const radius = profile.prefRadius != null ? profile.prefRadius : 25;
  const seen = new Set(profile.seenAlerts || []);
  const statusOf = t => { const p = (pedidos || {})[t.id + '_' + uid]; return p ? p.status : null; };
  const leftOf = t => Math.max(0, (t.slots || 0) - Object.values(pedidos || {}).filter(p => p.mesaId === t.id && p.status === 'in').length);
  for (const t of mesas || []) {
    if (t.owner === uid || isBlocked(profile, t.owner)) continue;
    const key = 'nova:' + t.id;
    if (profile.alertNear && profile.lastSeenAt && (t.createdAt || 0) > profile.lastSeenAt && !seen.has(key)
      && t.modality !== 'online' && withinRadius(t, loc, radius) && statusOf(t) !== 'in')
      out.push({ key, kind: 'nova', mesaId: t.id, text: `Mesa nova perto de você: “${t.title}”${cityOf(t) ? ' em ' + cityOf(t) : ''}.` });
    const fkey = 'fav:' + t.id;
    const favMeta = (profile.favMeta || {})[t.id];
    if (isFav(profile, t.id) && leftOf(t) > 0 && (!favMeta || leftOf(t) > (favMeta.left || 0)) && t.open !== false && statusOf(t) !== 'in' && statusOf(t) !== 'pending' && !seen.has(fkey + ':' + leftOf(t)))
      out.push({ key: fkey + ':' + leftOf(t), kind: 'fav', mesaId: t.id, text: `Abriu vaga na favorita “${t.title}” (${leftOf(t)} ${leftOf(t) === 1 ? 'vaga' : 'vagas'}).` });
    const wkey = 'espera:' + t.id + ':' + leftOf(t);
    if (waitPosition(profiles, t.id, uid, pedidos) === 1 && leftOf(t) > 0 && t.open !== false && statusOf(t) !== 'in' && !seen.has(wkey))
      out.push({ key: wkey, kind: 'espera', mesaId: t.id, text: `Você é o primeiro da lista de espera de “${t.title}” e abriu vaga. Peça a vaga!` });
  }
  for (const t of mesas || []) {
    const mine = t.owner === uid || statusOf(t) === 'in'; if (!mine) continue;
    const next = nextSession(t, new Date(now)); if (!next) continue;
    const inMs = next.getTime() - now;
    if (inMs > -3600e3 && inMs < 48 * 3600e3) {
      const key = 'sessao:' + t.id + ':' + next.toISOString().slice(0, 10);
      if (!seen.has(key)) out.push({ key, kind: 'sessao', mesaId: t.id, text: `Sessão próxima: “${t.title}” ${next.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })} às ${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}.` });
    }
  }
  return out.slice(0, 5);
}

/* ================= posição exata privada + GPS ================= */

// O perfil público só carrega ~1 km + bairro/cidade. Rua, número e CEP da
// posição da pessoa NUNCA entram aqui: vão só para a leitura do dono.
export const round2 = v => Math.round(v * 100) / 100;
export function publicLocationPatch(cand, now = Date.now()) {
  const p = (cand && cand.parts) || {};
  return {
    lat: round2(cand.lat), lng: round2(cand.lng),
    locCity: p.city || '', locDistrict: p.district || '',
    locAccuracy: cand.accuracy != null ? Math.round(cand.accuracy) : null,
    locSource: cand.source || 'manual', locAt: now
  };
}
// Documento privado (tabela leitura, RLS só do dono): ponto exato + endereço.
export function privateLocationDoc(cand, now = Date.now()) {
  const p = (cand && cand.parts) || {};
  return {
    lat: cand.lat, lng: cand.lng,
    addrParts: { cep: p.cep || '', street: p.street || '', number: p.number || '', district: p.district || '', city: p.city || '', uf: p.uf || '' },
    precision: cand.precision || '', accuracy: cand.accuracy != null ? Math.round(cand.accuracy) : null,
    source: cand.source || 'manual', at: now
  };
}
// Ponto que vale para o dono: exato privado quando existe, senão o público.
export function ownLocation(profile, privateLoc) {
  if (privateLoc && privateLoc.lat != null && privateLoc.lng != null) return { lat: privateLoc.lat, lng: privateLoc.lng, exact: true };
  if (profile && profile.lat != null && profile.lng != null) return { lat: profile.lat, lng: profile.lng, exact: false };
  return null;
}
// Causa do erro de GPS -> texto específico + se vale segunda tentativa.
export function gpsErrorInfo(error, permission) {
  if (error === 'denied' || permission === 'denied') return { kind: 'denied', retry: false,
    title: 'Localização bloqueada no navegador',
    text: 'O navegador está bloqueando a localização deste site. Para liberar: toque no cadeado (ou “aA”) ao lado do endereço, abra as permissões do site e permita Localização. Depois toque em “Tentar o GPS de novo” — ou defina pelo endereço completo abaixo, que pega o ponto exato.' };
  if (error === 'timeout') return { kind: 'timeout', retry: true,
    title: 'O GPS demorou demais',
    text: 'O aparelho não conseguiu fechar a posição a tempo (dentro de casa ou no PC isso é comum). Tentamos de novo com mais tempo; se falhar outra vez, defina pelo endereço completo abaixo — rua e número pegam o ponto exato.' };
  if (error === 'unsupported') return { kind: 'unsupported', retry: false,
    title: 'Este aparelho não oferece localização',
    text: 'Não há GPS/localização disponível aqui. Defina pelo endereço completo abaixo — rua e número pegam o ponto exato — ou toque no mapa.' };
  return { kind: 'unavailable', retry: true,
    title: 'Sem sinal de localização agora',
    text: 'O aparelho não conseguiu se localizar agora (sem sinal ou localização desligada no sistema). Confira se a localização do aparelho está ligada e tente de novo, ou defina pelo endereço completo abaixo.' };
}

// Texto canônico do local (sem CEP: presente/ausente não muda a chave).
export const placeTextOf = ap => normalizeText([ap && ap.street, ap && ap.number, ap && ap.district, ap && ap.city, ap && ap.uf].filter(Boolean).join(' '));
