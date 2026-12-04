import { getCollection } from 'astro:content';
import { url } from './url';
import { kindOf } from './library';

export const PAGE_SIZE = 10;

export async function getArticles() {
  // Postagens com data futura ficam fora do site até a data chegar (o build roda de hora em hora).
  const now = Date.now();
  const all = await getCollection('articles', ({ data }) => !data.draft && data.date.valueOf() <= now);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getTools() {
  const all = await getCollection('tools');
  return all.sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pt-BR'));
}

export async function getGames() {
  const all = await getCollection('games');
  return all.sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pt-BR'));
}

export async function getAdventures() {
  const now = Date.now();
  const all = await getCollection('adventures', ({ data }) => !data.draft && data.date.valueOf() <= now);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// Itens da Biblioteca já prontos para exibir. Item com data futura ou rascunho fica fora (acompanha o artigo).
export async function getLibraryItems() {
  const now = Date.now();
  const raw = await getCollection('library', ({ data }) => !data.draft && (!data.date || data.date.valueOf() <= now));
  const articleIds = new Set((await getArticles()).map((a) => a.id));
  return raw
    .map((e) => {
      const d = e.data;
      return {
        id: e.id,
        title: d.title,
        description: d.description,
        kind: kindOf(d.kind),
        system: d.system?.trim() ?? '',
        date: d.date,
        cover: d.cover,
        coverAlt: d.coverAlt ?? '',
        fileHref: d.file ? url(`biblioteca/${d.file}`) : (d.url as string),
        external: !d.file,
        articleHref: d.article && articleIds.has(d.article) ? url(`artigos/${d.article}/`) : '',
      };
    })
    .sort((a, b) => (b.date?.valueOf() ?? 0) - (a.date?.valueOf() ?? 0) || a.title.localeCompare(b.title, 'pt-BR'));
}

// Aventuras = itens da Biblioteca do tipo "Aventura" + aventuras escritas como página (src/content/adventures).
export async function getAdventureCards() {
  const fromLibrary = (await getLibraryItems())
    .filter((i) => i.kind.key === 'aventura')
    .map((i) => ({
      id: `lib-${i.id}`, title: i.title, description: i.description, system: i.system, date: i.date,
      cover: i.cover, coverAlt: i.coverAlt,
      href: i.articleHref || i.fileHref, external: !i.articleHref && i.external,
      pdfHref: i.articleHref ? i.fileHref : '', pdfExternal: i.external,
      cta: i.articleHref ? 'Ver aventura' : 'Baixar PDF',
    }));
  const fromPages = (await getAdventures()).map((a) => ({
    id: `page-${a.id}`, title: a.data.title, description: a.data.description, system: a.data.system?.trim() ?? '', date: a.data.date as Date | undefined,
    cover: a.data.cover, coverAlt: a.data.coverAlt ?? '',
    href: url(`aventuras/${a.id}/`), external: false, pdfHref: '', pdfExternal: false, cta: 'Ler aventura',
  }));
  return [...fromLibrary, ...fromPages].sort((a, b) => (b.date?.valueOf() ?? 0) - (a.date?.valueOf() ?? 0));
}
