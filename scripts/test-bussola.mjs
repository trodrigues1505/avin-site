// Testes das regras da Bússola de Aventuras: node scripts/test-bussola.mjs
import assert from 'node:assert';
import { normalizeText, addressKey, sameLocation, groupByLocation, dayConflicts, mesaLink, shareCaption, precisionOf, withinRadius, nearestOf, cityOf, locStale, canSeeExactAddress, publicPlace, isBlocked, isFav, waitQueue, waitPosition, nextSession, icsText, computeAlerts, publicLocationPatch, privateLocationDoc, ownLocation, gpsErrorInfo, placeTextOf } from '../public/apps/bussola/rules.js';

let n = 0; const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const T = (id, extra) => Object.assign({ id, title: id, system: 'D&D 5e', kind: 'rec', dows: [1], freq: 'w', time: '20:00', modality: 'presencial', lat: -23.5667, lng: -46.6925, address: 'Rua dos Pinheiros, 500, Pinheiros, São Paulo' }, extra);

// normalização
ok(normalizeText('Avenida Paulista, 1000 — São Paulo') === 'av paulista 1000 sao paulo', 'normalize avenida/acento');
ok(addressKey({ addrParts: { street: 'Rua A', number: '10', district: 'Centro', city: 'São Paulo', uf: 'SP', cep: '01001-000' } }) === 'r a 10 centro sao paulo sp 01001000', 'addressKey estruturado com CEP');
ok(addressKey({ addrParts: { district: 'Pinheiros', city: 'São Paulo', uf: 'SP' } }) === '', 'só bairro+cidade não vira chave de local');
ok(addressKey({ addrParts: { street: 'Rua Augusta', city: 'São Paulo' } }) === '', 'rua sem número não vira chave de local');
ok(!sameLocation(T('a', { addrParts: { district: 'Pinheiros', city: 'São Paulo' }, address: '' }), T('b', { lat: -23.60, lng: -46.72, addrParts: { district: 'Pinheiros', city: 'São Paulo' }, address: '' })), 'mesmo bairro longe não é mesmo local');
ok(addressKey({ address: 'Rua A, 10' }) === 'r a 10', 'addressKey texto livre antigo');

// mesmo local
ok(sameLocation(T('a'), T('b', { lat: -23.56675, lng: -46.69255, address: 'outro' })), 'pins a <25m = mesmo local');
ok(!sameLocation(T('a'), T('b', { lat: -23.57, lng: -46.70, address: 'Rua B, 1' })), 'longe e endereço diverso != mesmo local');
ok(sameLocation(T('a'), T('b', { lat: -23.60, lng: -46.70 })), 'mesmo endereço normalizado = mesmo local mesmo com pin longe');
ok(!sameLocation(T('a'), T('b', { modality: 'online', lat: null, lng: null })), 'online não tem local');

// agrupamento
const groups = groupByLocation([T('seg', { dows: [1] }), T('ter', { dows: [2] }), T('longe', { lat: -22.97, lng: -43.18, address: 'Av. Atlântica, 1000' }), T('on', { modality: 'online', lat: null })]);
ok(groups.length === 2, 'agrupa mesmo endereço num grupo só');
ok(groups[0].tables.map(t => t.id).join() === 'seg,ter', 'grupo ordenado por dia da semana');

// conflito de dia: recorrente x recorrente
let c = dayConflicts(T('novo', { dows: [2] }), [T('seg'), T('ter', { dows: [2] })], null);
ok(c.block.length === 1 && c.block[0].t.id === 'ter' && c.block[0].days[0] === 2, 'seg+ter no mesmo endereço ok, ter+ter bloqueia');
c = dayConflicts(T('novo', { dows: [3] }), [T('seg'), T('ter', { dows: [2] })], null);
ok(!c.block.length && !c.warn.length, 'dia livre no mesmo endereço passa');
// única x única
const single = (id, date) => T(id, { kind: 'single', date, dows: null, freq: null });
c = dayConflicts(single('novo', '2026-12-28'), [single('outra', '2026-12-28')], null);
ok(c.block.length === 1, 'única x única mesma data bloqueia');
c = dayConflicts(single('novo', '2026-12-29'), [single('outra', '2026-12-28')], null);
ok(!c.block.length, 'única x única datas diferentes passa');
// única x recorrente (2026-12-28 é segunda)
c = dayConflicts(single('novo', '2026-12-28'), [T('seg')], null);
ok(c.block.length === 1 && c.block[0].days[0] === 1, 'única na segunda x recorrente de segunda bloqueia');
// quinzenal/mensal só avisa
c = dayConflicts(T('novo', { dows: [1] }), [T('quinz', { freq: 'q' })], null);
ok(!c.block.length && c.warn.length === 1, 'quinzenal no mesmo dia só avisa');
c = dayConflicts(T('novo', { freq: 'm' }), [T('seg')], null);
ok(!c.block.length && c.warn.length === 1, 'mensal nova no mesmo dia só avisa');
// editar a própria não conflita consigo
c = dayConflicts(T('seg'), [T('seg')], 'seg');
ok(!c.block.length && !c.warn.length, 'própria aventura excluída');
// outro endereço não conflita
c = dayConflicts(T('novo'), [T('longe', { lat: -22.97, lng: -43.18, address: 'Av. Atlântica, 1000' })], null);
ok(!c.block.length, 'mesmo dia em outro endereço passa');

// precisão
ok(precisionOf({ address: { house_number: '500', road: 'Rua dos Pinheiros' } }, { number: '500' }) === 'numero', 'precisão número');
ok(precisionOf({ address: { house_number: '900', road: 'Rua dos Pinheiros' } }, { number: '500' }) === 'rua', 'número diferente não é exato');
ok(precisionOf({ address: { road: 'Rua dos Pinheiros' }, class: 'highway' }) === 'rua', 'precisão rua');
ok(precisionOf({ address: { suburb: 'Pinheiros' } }) === 'bairro', 'precisão bairro');
ok(precisionOf({ address: { city: 'São Paulo' } }) === 'cidade', 'precisão cidade');

// link e legenda
ok(mesaLink('https://trodrigues1505.github.io/avin-site/apps/bussola/?demo=1', 'm1') === 'https://trodrigues1505.github.io/avin-site/apps/bussola/?demo=1&mesa=m1', 'link direto com mesa');
const cap = shareCaption({ title: 'O Farol', system: 'Call of Cthulhu', desc: 'Terror na costa.' }, { when: 'Toda terça-feira · 20:00', seats: 2, placeLine: 'Ludus Café · Pinheiros, São Paulo', link: 'https://x/?mesa=m1' });
ok(cap.includes('O Farol') && cap.includes('2 vagas abertas') && cap.includes('https://x/?mesa=m1') && cap.includes('Bússola de Aventuras'), 'legenda completa');


// ---- levas 1-6 ----
const franco = { lat: -23.33, lng: -46.73 }; // Franco da Rocha aprox.
const pinheiros = T('perto', { addrParts: { district: 'Pinheiros', city: 'São Paulo', uf: 'SP', street: 'Rua dos Pinheiros', number: '500', cep: '05422-030' } });
ok(withinRadius(pinheiros, { lat: -23.56, lng: -46.66 }, 25), 'raio 25 inclui mesa a ~4 km');
ok(!withinRadius(pinheiros, franco, 25), 'raio 25 exclui mesa a ~27 km');
ok(withinRadius(pinheiros, franco, 0), 'raio 0 = todas');
ok(nearestOf([pinheiros], franco).t.id === 'perto' && nearestOf([pinheiros], franco).km > 20, 'mais próxima com distância (vazio honesto)');
ok(cityOf(pinheiros) === 'São Paulo', 'cidade do cartão');
ok(locStale({ lat: -23.5, lng: -46.6 }) === 'sem-data', 'posição antiga sem data avisa');
ok(locStale({ lat: 1, lng: 1, locAt: Date.now(), locAccuracy: 5000 }) === 'imprecisa', 'precisão >2km avisa');
ok(locStale({ lat: 1, lng: 1, locAt: Date.now() - 31 * 86400e3, locAccuracy: 10 }) === 'antiga', '>30 dias avisa');
ok(locStale({ lat: 1, lng: 1, locAt: Date.now(), locAccuracy: 10 }) === null, 'posição boa não avisa');
ok(canSeeExactAddress({ owner: 'a' }, 'a', null), 'dono vê endereço exato');
ok(canSeeExactAddress({ owner: 'a' }, 'b', 'in'), 'aceito vê endereço exato');
ok(!canSeeExactAddress({ owner: 'a' }, 'b', 'pending'), 'pendente não vê endereço exato');
ok(!canSeeExactAddress({ owner: 'a' }, 'b', null), 'visitante não vê endereço exato');
const pp = publicPlace(Object.assign({ place: 'Ludus Café' }, pinheiros));
ok(pp === 'Ludus Café · Pinheiros, São Paulo' && !/500|05422/.test(pp), 'público = local+bairro/cidade, sem número/CEP');
ok(isBlocked({ blocked: ['x'] }, 'x') && !isBlocked({ blocked: ['x'] }, 'y'), 'bloqueio');
ok(isFav({ favorites: ['m1'] }, 'm1') && !isFav({}, 'm1'), 'favorito');
const profs = { a: { waitlist: [{ mesaId: 'm', at: 2 }] }, b: { waitlist: [{ mesaId: 'm', at: 1 }] }, c: {} };
ok(waitQueue(profs, 'm').map(x => x.uid).join() === 'b,a', 'fila ordenada por chegada');
ok(waitPosition(profs, 'm', 'a') === 2 && waitPosition(profs, 'm', 'c') === 0, 'posição na fila');
// 2026-12-23 é quarta; mesa de terça 20h -> próxima 2026-12-29
const tue = T('ter', { dows: [2], time: '20:00', dur: 3 });
const nx = nextSession(tue, new Date('2026-12-23T12:00:00'));
ok(nx && nx.getDay() === 2 && nx.getDate() === 29, 'próxima sessão recorrente');
const ics = icsText(tue, { location: 'Pinheiros, São Paulo', link: 'https://x/?mesa=ter', now: new Date('2026-12-23T12:00:00') });
ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('RRULE:FREQ=WEEKLY;BYDAY=TU') && ics.includes('VALARM'), 'ics semanal com lembrete');
ok(icsText(T('q', { dows: [2], freq: 'q' }), { now: new Date('2026-12-23T12:00:00') }).includes('INTERVAL=2'), 'ics quinzenal');
ok(!icsText(T('m', { dows: [2], freq: 'm' }), { now: new Date('2026-12-23T12:00:00') }).includes('RRULE'), 'ics mensal só próxima sessão (sem regra errada)');
ok(icsText(single('one', '2026-12-28'), { now: new Date('2026-12-23T12:00:00') }).includes('DTSTART:'), 'ics sessão única');
// alertas
const now = Date.now();
const alerts = computeAlerts({
  profile: { lat: -23.56, lng: -46.66, prefRadius: 25, alertNear: true, lastSeenAt: now - 86400e3, favorites: ['fav1'], waitlist: [{ mesaId: 'wait1', at: 1 }], blocked: ['bad'] },
  uid: 'me',
  mesas: [
    T('nova1', { owner: 'o1', createdAt: now - 3600e3, addrParts: { city: 'São Paulo', district: 'Pinheiros' } }),
    T('fav1', { owner: 'o2', slots: 4, createdAt: now - 9 * 86400e3 }),
    T('wait1', { owner: 'o3', slots: 4, createdAt: now - 9 * 86400e3 }),
    T('bloq', { owner: 'bad', createdAt: now - 3600e3 }),
    T('minha', { owner: 'me', dows: [new Date(now + 86400e3).getDay()], time: '20:00', createdAt: now - 9 * 86400e3 })
  ],
  pedidos: {},
  profiles: { me: { waitlist: [{ mesaId: 'wait1', at: 1 }] } },
  now
});
const kinds = alerts.map(a => a.kind).sort().join(',');
ok(kinds === 'espera,fav,nova,sessao', 'alertas: nova perto + favorita + espera + sessão (bloqueado fora): ' + kinds);


// correções do revisor
ok(sameLocation(T('a', { placeKey: 'k1', lat: -23.57, lng: -46.69 }), T('b', { placeKey: 'k1', lat: -23.56, lng: -46.68 })), 'placeKey igual = mesmo local mesmo com pin arredondado');
ok(sameLocation(T('a', { placeKey: 'k1' }), T('b', { placeKey: 'k2' })), 'placeKey diferente mas pin no mesmo ponto = mesmo local');
ok(!sameLocation(T('a', { placeKey: 'k1', address: 'Rua A, 1' }), T('b', { placeKey: 'k2', address: 'Rua B, 2', lat: -23.60, lng: -46.70 })), 'placeKey e endereço diferentes e longe != mesmo local');
ok(waitQueue(profs, 'm', { m_b: { mesaId: 'm', uid: 'b', status: 'in' } }).map(x => x.uid).join() === 'a', 'aceito sai da fila, próximo assume');
ok(cityOf({ address: 'Rua Secreta 123' }) === '', 'endereço legado sem vírgula não vira cidade');
ok(publicPlace({ place: 'Casa', address: 'Rua Secreta 123' }) === 'Casa', 'rua legada não vaza no público');


// ---- endereço completo + posição exata privada + GPS ----
const cand = { lat: -23.56671, lng: -46.69251, accuracy: 12, source: 'endereco', precision: 'numero',
  parts: { cep: '05422-030', street: 'Rua dos Pinheiros', number: '500', district: 'Pinheiros', city: 'São Paulo', uf: 'SP' } };
const pub = publicLocationPatch(cand, 123);
ok(pub.lat === -23.57 && pub.lng === -46.69, 'público arredondado ~1 km');
ok(pub.locCity === 'São Paulo' && pub.locDistrict === 'Pinheiros' && pub.locSource === 'endereco' && pub.locAt === 123, 'público só bairro/cidade/fonte/data');
ok(!JSON.stringify(pub).match(/Pinheiros, 500|Rua dos|05422|street|number|cep/i), 'rua/número/CEP fora do perfil público');
const priv = privateLocationDoc(cand, 123);
ok(priv.lat === cand.lat && priv.addrParts.street === 'Rua dos Pinheiros' && priv.addrParts.number === '500', 'exato completo só no documento privado');
ok(ownLocation({ lat: -23.57, lng: -46.69 }, priv).exact && ownLocation({ lat: -23.57, lng: -46.69 }, priv).lat === cand.lat, 'dono calcula do exato');
ok(!ownLocation({ lat: -23.57, lng: -46.69 }, null).exact, 'sem exato, dono usa o público');
ok(ownLocation(null, null) === null, 'sem posição = null');
ok(gpsErrorInfo('denied').kind === 'denied' && !gpsErrorInfo('denied').retry && /cadeado/.test(gpsErrorInfo('denied').text), 'GPS negado: causa permissão, sem repetir à toa');
ok(gpsErrorInfo('timeout').retry && /endereço completo/.test(gpsErrorInfo('timeout').text), 'GPS timeout: repete e oferece endereço completo');
ok(gpsErrorInfo('unavailable').kind === 'unavailable' && gpsErrorInfo('unsupported').kind === 'unsupported', 'GPS indisponível/sem suporte distinguidos');
ok(gpsErrorInfo(null, 'denied').kind === 'denied', 'permissão bloqueada detectada antes de tentar');


// correções do revisor separado
ok(placeTextOf({ street: 'Avenida Liberdade', number: '179', district: 'Centro', city: 'Franco da Rocha', uf: 'SP', cep: '07802-190' })
   === placeTextOf({ street: 'Av. Liberdade', number: '179', district: 'Centro', city: 'Franco da Rocha', uf: 'SP' }), 'chave do local ignora CEP e Av./Avenida');
const sanitized = T('existente', { dows: [2], address: '', addrParts: { cep: '', street: '', number: '', district: 'Centro', city: 'Franco da Rocha', uf: 'SP' }, lat: -23.32, lng: -46.73, placeKey: 'k-nova', placeKeys: ['k-nova', 'k-legada'] });
const novaExata = T('nova', { dows: [2], address: 'Avenida Liberdade, 179, Centro, Franco da Rocha', addrParts: { street: 'Avenida Liberdade', number: '179', district: 'Centro', city: 'Franco da Rocha', uf: 'SP' }, lat: -23.3219, lng: -46.7268, placeKey: 'k-nova', placeKeys: ['k-nova'] });
ok(sameLocation(novaExata, sanitized), 'nova exata casa com existente sanitizada pela chave');
ok(dayConflicts(novaExata, [sanitized], null).block.length === 1, 'mesmo local+dia bloqueia mesmo sanitizada');
ok(sameLocation(T('a', { placeKeys: ['k-legada'] }), sanitized), 'chave legada também casa');
ok(cityOf({ address: 'Rua Secreta, 123, Centro, Franco da Rocha, 07802-190' }) === 'Franco da Rocha', 'CEP no fim não vira cidade');
ok(!/07802/.test(publicPlace({ place: 'Casa', address: 'Rua Secreta, 123, Centro, Franco da Rocha, 07802-190' })), 'CEP legado não vaza no público');
ok(precisionOf({ address: { road: 'Rua X' }, class: 'building', type: 'house' }, { number: '500' }) === 'rua', 'house sem número conferido não é número exato');
ok(locStale({ lat: 1, lng: 1, locAt: Date.now() - 90 * 86400e3 }, Date.now(), { lat: 1, lng: 1, source: 'endereco' }) === null, 'endereço exato não fica velho em 30 dias');

console.log(`test-bussola: ${n} verificações OK`);
