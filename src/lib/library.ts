// Tipos de material da Biblioteca. O editor usa a mesma lista (public/editor/editor.js, KINDS).
export const KINDS = [
  { key: 'aventura', label: 'Aventura', plural: 'Aventuras' },
  { key: 'livro', label: 'Livro', plural: 'Livros' },
  { key: 'personagens', label: 'Personagens prontos', plural: 'Personagens prontos' },
  { key: 'ficha', label: 'Ficha', plural: 'Fichas' },
  { key: 'suplemento', label: 'Suplemento', plural: 'Suplementos' },
  { key: 'mapa', label: 'Mapa ou handout', plural: 'Mapas e handouts' },
  { key: 'outro', label: 'Outro', plural: 'Outros' },
] as const;

export type Kind = (typeof KINDS)[number];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Valores antigos ("PDF", "recurso"...) caem em "Outro".
export function kindOf(label: string): Kind {
  const n = norm(label || '');
  return KINDS.find((k) => k.key === n || norm(k.label) === n || norm(k.plural) === n) ?? KINDS[KINDS.length - 1];
}
