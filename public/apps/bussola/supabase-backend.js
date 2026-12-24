// Camada de dados da Bússola sobre o Supabase (Postgres + RLS + Realtime).
// Cada tabela guarda colunas-chave (usadas pelas regras de acesso) e o restante em "data" (jsonb).
const TABLE = { profiles: 'bussola_profiles', mesas: 'bussola_mesas', pedidos: 'bussola_pedidos', amizades: 'bussola_amizades', mensagens: 'bussola_mensagens', leitura: 'bussola_leitura', denuncias: 'bussola_denuncias', enderecos: 'bussola_enderecos' };
const pk = c => c === 'leitura' ? 'uid' : c === 'enderecos' ? 'mesa_id' : 'id';

export function toRow(c, id, d, uid) {
  switch (c) {
    case 'profiles': return { id, data: d };
    case 'mesas': return { id, owner: d.owner, data: d };
    case 'pedidos': return { id, mesa_id: d.mesaId, mesa_owner: d.mesaOwner, uid: d.uid, status: d.status, data: d };
    case 'amizades': return { id, from_uid: d.from, to_uid: d.to, status: d.status, data: d };
    case 'mensagens': return { from_uid: d.from, to_uid: d.to, ts: d.ts, data: d };
    case 'leitura': return { uid, data: d };
    case 'denuncias': return { reporter: d.reporter, target_uid: d.targetUid, mesa_id: d.mesaId, data: d };
    case 'enderecos': return { mesa_id: id, owner: d.owner, data: d };
  }
  throw new Error('tabela desconhecida ' + c);
}
export function fromRow(c, r) {
  const d = Object.assign({}, r.data || {});
  d.id = c === 'leitura' ? 'leitura' : r.id;
  if (c === 'amizades') { d.from = r.from_uid; d.to = r.to_uid; d.status = r.status; d.users = [r.from_uid, r.to_uid]; }
  if (c === 'mensagens') { d.from = r.from_uid; d.to = r.to_uid; d.ts = Number(r.ts); d.users = [r.from_uid, r.to_uid]; }
  if (c === 'pedidos') { d.mesaId = r.mesa_id; d.mesaOwner = r.mesa_owner; d.uid = r.uid; d.status = r.status; }
  if (c === 'mesas') d.owner = r.owner;
  if (c === 'enderecos') { d.mesaId = r.mesa_id; d.owner = r.owner; }
  if (c === 'denuncias') { d.reporter = r.reporter; d.targetUid = r.target_uid; d.mesaId = r.mesa_id; }
  return d;
}
const must = res => { if (res.error) throw res.error; return res.data; };

export function supabaseBackend(sb, uid) {
  return {
    kind: 'supabase',
    watch(name, cb, err) {
      const t = TABLE[name]; let timer = null, dead = false;
      const load = async () => {
        if (dead) return;
        try { const rows = must(await sb.from(t).select('*')); cb(rows.map(r => fromRow(name, r))); } catch (e) { if (err) err(e); }
      };
      const soon = () => { clearTimeout(timer); timer = setTimeout(load, 150); };
      load();
      const ch = sb.channel('bx-' + name).on('postgres_changes', { event: '*', schema: 'public', table: t }, soon).subscribe();
      const vis = () => { if (document.visibilityState === 'visible') soon(); };
      document.addEventListener('visibilitychange', vis);
      return () => { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); sb.removeChannel(ch); };
    },
    async set(c, id, d) { must(await sb.from(TABLE[c]).upsert(toRow(c, id, d, uid))); },
    async update(c, id, patch) {
      const cur = must(await sb.from(TABLE[c]).select('data').eq(pk(c), id).single());
      const row = toRow(c, id, Object.assign({}, cur.data, patch), uid); delete row.id; delete row.uid;
      must(await sb.from(TABLE[c]).update(row).eq(pk(c), id));
    },
    async del(c, id) { must(await sb.from(TABLE[c]).delete().eq(pk(c), id)); },
    async add(c, d) { must(await sb.from(TABLE[c]).insert(toRow(c, null, d, uid))); },
    async uploadImage(kind, blob) {
      const path = uid + '/' + kind + '-' + Date.now() + '.jpg';
      const { error } = await sb.storage.from('bussola-imagens').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      return sb.storage.from('bussola-imagens').getPublicUrl(path).data.publicUrl;
    },
    async removeImage(url) {
      const marker = '/bussola-imagens/';
      const i = String(url || '').indexOf(marker);
      if (i < 0) return;
      const path = decodeURIComponent(String(url).slice(i + marker.length));
      if (!path.startsWith(uid + '/')) return;
      const { error } = await sb.storage.from('bussola-imagens').remove([path]);
      if (error) throw error;
    },
    signOut: () => sb.auth.signOut()
  };
}
