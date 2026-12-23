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
  if (a.house_number || type === 'house' || type === 'building') return 'numero';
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
