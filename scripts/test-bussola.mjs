// Testes das regras da Bússola de Aventuras: node scripts/test-bussola.mjs
import assert from 'node:assert';
import { normalizeText, addressKey, sameLocation, groupByLocation, dayConflicts, mesaLink, shareCaption, precisionOf } from '../public/apps/bussola/rules.js';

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

console.log(`test-bussola: ${n} verificações OK`);
