import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { positionOf } from './data/positions';
import { linkTransfermarkt } from './data/links';

/** Categorias de vídeo suportadas. Só aparecem no site quando têm conteúdo. */
export const VIDEO_CATEGORIES = ['Highlights', 'Golos', 'Assistências', 'Entrevistas', 'Seleção'] as const;
export const GROUPS = ['Guarda-redes', 'Defesas', 'Alas', 'Médios', 'Extremos', 'Avançados'] as const;

const atletas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/atletas' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      position: z.string(),
      /** Outras posições em que o atleta também joga (posições 2 e 3; rótulos PT de src/data/positions.ts): Mapa de Talentos e, em segundo plano, perfil */
      otherPositions: z.array(z.string()).default([]),
      /** Só para posições por confirmar; o grupo vem sempre da posição (src/data/positions.ts) */
      group: z.enum(GROUPS).optional(),
      /** Códigos ISO (ex.: ["PT"]); nomes e bandeiras em src/data/countries.ts. Vazio = por confirmar. */
      countries: z.array(z.string().length(2)).default([]),
      /** Foco da fotografia (object-position), ex.: "50% 18%". */
      focus: z.string().optional(),
      focusMobile: z.string().optional(),
      /** true = clube ainda não confirmado → não mostrar clube nem "Sem clube". */
      clubUnknown: z.boolean().default(false),
      club: z.string().default(''),
      competition: z.string().default(''),
      birthDate: z.coerce.date().optional(),
      height: z.number().optional(),
      foot: z.string().optional(),
      photo: image().optional(),
      photoAlt: z.string().optional(),
      /** true = a fotografia foi trocada no painel; o perfil usa-a em vez do recorte antigo (src/assets/cutouts) */
      semRecorte: z.boolean().default(false),
      /** Recorte PNG transparente preparado pela equipa: só no topo do perfil individual. Vazio = imagem habitual do perfil. */
      perfilPng: image().optional(),
      featured: z.boolean().default(false),
      order: z.number().default(100),
      published: z.boolean().default(true),
      /** validar | confirmado — controlo editorial interno, nunca mostrado ao público */
      status: z.enum(['validar', 'confirmado']).default('validar'),
      /** Campos sensíveis a ocultar no perfil público (ex.: atletas menores). Ver docs/qa/phase-01-2a/QA-PRIVACY-REVIEW.md */
      hideFields: z.array(z.enum(['birthDate', 'height', 'foot'])).default([]),
      links: z
        .object({
          transfermarkt: z.string().url().transform(linkTransfermarkt).or(z.literal('')).optional(),
          zerozero: z.string().url().or(z.literal('')).optional(),
          instagram: z.string().url().or(z.literal('')).optional(),
        })
        .default({}),
      achievements: z.array(z.object({ season: z.string().optional(), title: z.string() })).default([]),
      highlights: z
        .array(
          z.object({
            title: z.string(),
            titleEn: z.string().optional(),
            category: z.enum(VIDEO_CATEGORIES).default('Highlights'),
            provider: z.enum(['youtube', 'vimeo', 'vsports', 'file']),
            url: z.string(),
            embed: z.string().optional(),
            /** o painel grava a data sem aspas e o YAML lê-a como Date: aceita os dois formatos (senão a construção do site falhava) */
            date: z.union([z.string(), z.date()]).optional().transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v)),
            thumbnail: image().optional(),
            credit: z.string().optional(),
            published: z.boolean().default(true),
          }),
        )
        .default([]),
      legacyUrl: z.string().optional(),
      bioEn: z.string().optional(),
      /** Nomes usados nos títulos dos vídeos do YouTube (ex.: "MARLON JR"). Por defeito usa o nome do atleta. */
      youtubeAliases: z.array(z.string()).optional(),
    }).transform((d) => ({ ...d, group: (positionOf(d.position)?.group ?? d.group ?? 'Médios') as (typeof GROUPS)[number] })),
});

/** Treinadores — coleção separada dos atletas (sem posição, pé, altura ou vídeos). */
const treinadores = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/treinadores' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: z.string().default('Treinador'),
      roleEn: z.string().default('Manager'),
      club: z.string().default(''),
      clubUnknown: z.boolean().default(false),
      countries: z.array(z.string().length(2)).default([]),
      photo: image().optional(),
      photoAlt: z.string().optional(),
      /** true = a fotografia foi trocada no painel; o perfil usa-a em vez do recorte antigo (src/assets/cutouts) */
      semRecorte: z.boolean().default(false),
      focus: z.string().optional(),
      focusMobile: z.string().optional(),
      order: z.number().default(100),
      published: z.boolean().default(true),
      status: z.enum(['validar', 'confirmado']).default('validar'),
      links: z.object({ zerozero: z.string().url().or(z.literal('')).optional(), transfermarkt: z.string().url().transform(linkTransfermarkt).or(z.literal('')).optional(), instagram: z.string().url().or(z.literal('')).optional() }).default({}),
      bioEn: z.string().optional(),
    }),
});

const noticias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/noticias' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      type: z.enum(['Notícia', 'Convocatória', 'Transferência', 'Renovação', 'Marco de carreira']).default('Notícia'),
      excerpt: z.string(),
      cover: image().optional(),
      athletes: z.array(z.string()).default([]),
      sourceName: z.string().optional(),
      sourceUrl: z.string().url().transform(linkTransfermarkt).optional(),
      published: z.boolean().default(true),
      titleEn: z.string().optional(),
      excerptEn: z.string().optional(),
      bodyEn: z.string().optional(),
    }),
});

const equipa = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/equipa' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: z.string(),
      roleEn: z.string().optional(),
      photo: image().optional(),
      email: z.string().email().optional().or(z.literal('')),
      order: z.number().default(10),
      published: z.boolean().default(true),
    }),
});

const paginas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/paginas' }),
  schema: z.object({ title: z.string(), updated: z.string().optional() }),
});

export const collections = { atletas, treinadores, noticias, equipa, paginas };
