import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

// Datas: "2026-11-10" vale como 00:00 de Brasília; "2026-11-10T09:00:00-03:00" (entre aspas) vale como escrito.
// O YAML converte datas sem aspas para meia-noite UTC, por isso somamos 3 h nesse caso.
const dateField = z.preprocess((v) => {
  if (v instanceof Date) {
    const midnightUTC = v.getUTCHours() + v.getUTCMinutes() + v.getUTCSeconds() + v.getUTCMilliseconds() === 0;
    return midnightUTC ? new Date(v.getTime() + 3 * 3600 * 1000) : v;
  }
  if (typeof v === 'string') return /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? new Date(v.trim() + 'T00:00:00-03:00') : new Date(v);
  return v;
}, z.date());

const articles = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/articles' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      date: dateField,
      updated: z.coerce.date().optional(),
      author: z.string().default('Thiago Rodrigues'),
      category: z.string(),
      tags: z.array(z.string()).default([]),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      draft: z.boolean().default(false),
      // Rastreio da migração a partir do Blogger
      originalUrl: z.string().url().optional(),
    }),
});

const tools = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/tools' }),
  schema: ({ image }) => z.object({
    name: z.string(),
    description: z.string(),
    category: z.string(),
    // Em qual seção da página Na mesa o item mora: Ferramentas (pro
    // narrador/jogador) ou Jogos (pra jogar / achar grupo).
    section: z.enum(['ferramentas', 'jogos']).default('ferramentas'),
    system: z.string().optional(), // ex.: Maytréia; aparece no selo do card (se faltar, usa a categoria)
    cover: image().optional(),
    coverAlt: z.string().optional(),
    icon: z.enum(['dice', 'scroll', 'map', 'book', 'sword', 'hammer']).default('dice'),
    // Pasta dentro de public/apps/ ... ou URL externa
    folder: z.string().optional(),
    externalUrl: z.string().url().optional(),
    featured: z.boolean().default(false),
    demo: z.boolean().default(false),
    needsBackend: z.boolean().default(false),
    fullscreen: z.boolean().default(false), // login e mapa funcionam melhor em página própria: mostra só o botão "Abrir"
    order: z.number().default(100),
  }),
});

// Jogos digitais (tabuleiro, aventura-solo etc.). Cada jogo é um .json aqui;
// o jogo em si vive em public/jogos/<folder>/ (aparece em /jogos/<folder>/) ou em um endereço externo.
const games = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/games' }),
  schema: ({ image }) =>
    z
      .object({
        name: z.string(),
        description: z.string(),
        kind: z.string(), // ex.: Dedução, Tabuleiro digital, Aventura-solo
        players: z.string().default('1 jogador'),
        duration: z.string().optional(),
        credit: z.string().optional(), // autoria / homenagem, aparece discreta no card
        cover: image().optional(),
        coverAlt: z.string().optional(),
        icon: z.enum(['dice', 'scroll', 'map', 'book', 'sword', 'hammer']).default('dice'), // usado se não houver capa
        // Pasta dentro de public/jogos/ ... ou URL externa
        folder: z.string().optional(),
        externalUrl: z.string().url().optional(),
        order: z.number().default(100),
      })
      .refine((d) => d.folder || d.externalUrl, { message: 'Informe "folder" (pasta em public/jogos/) ou "externalUrl".' }),
});

const adventures = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/adventures' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      system: z.string().optional(),
      date: dateField,
      cover: image().optional(),
      coverAlt: z.string().optional(),
      draft: z.boolean().default(false),
    }),
});

// Biblioteca: todo PDF/arquivo para baixar. Criado pelo editor (ao classificar o PDF de um artigo ou direto na Biblioteca).
// "file" = arquivo em public/biblioteca/; "url" = link externo (ex.: Google Drive).
const library = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/library' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        description: z.string().default(''),
        kind: z.string(), // ver KINDS em src/lib/library.ts
        system: z.string().optional(), // ex.: Maytréia, 3D&T
        file: z.string().optional(),
        url: z.string().url().optional(),
        date: dateField.optional(),
        article: z.string().optional(), // endereço do artigo de origem
        cover: image().optional(),
        coverAlt: z.string().optional(),
        draft: z.boolean().default(false),
      })
      .refine((d) => d.file || d.url, { message: 'Informe "file" (arquivo em public/biblioteca/) ou "url".' }),
});

export const collections = { articles, tools, games, adventures, library };
