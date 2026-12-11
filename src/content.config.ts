import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/** Categorias de vídeo suportadas. Só aparecem no site quando têm conteúdo. */
export const VIDEO_CATEGORIES = ['Highlights', 'Golos', 'Assistências', 'Entrevistas', 'Seleção'] as const;
export const GROUPS = ['Guarda-redes', 'Defesas', 'Médios', 'Avançados'] as const;

const atletas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/atletas' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      position: z.string(),
      group: z.enum(GROUPS),
      nationality: z.string().default(''),
      club: z.string().default(''),
      competition: z.string().default(''),
      birthDate: z.coerce.date().optional(),
      height: z.number().optional(),
      foot: z.string().optional(),
      photo: image().optional(),
      photoAlt: z.string().optional(),
      featured: z.boolean().default(false),
      order: z.number().default(100),
      published: z.boolean().default(true),
      /** arquivado pelo portal: sai das listagens, do mapa e do sitemap (published fica false) */
      archived: z.boolean().default(false),
      /** validar | confirmado — controlo editorial interno, nunca mostrado ao público */
      status: z.enum(['validar', 'confirmado']).default('validar'),
      links: z
        .object({
          transfermarkt: z.string().url().or(z.literal('')).optional(),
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
            date: z.string().optional(),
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
      positionEn: z.string().optional(),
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
      sourceUrl: z.string().url().optional(),
      published: z.boolean().default(true),
      archived: z.boolean().default(false),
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
      archived: z.boolean().default(false),
    }),
});

const paginas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/paginas' }),
  schema: z.object({ title: z.string(), updated: z.string().optional() }),
});

const treinadores = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/treinadores' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      nationality: z.string().default(''),
      club: z.string().default(''),
      competition: z.string().default(''),
      birthDate: z.coerce.date().optional(),
      photo: image().optional(),
      photoAlt: z.string().optional(),
      links: z.object({ transfermarkt: z.string().optional(), zerozero: z.string().optional(), instagram: z.string().optional() }).default({}),
      featured: z.boolean().default(false),
      order: z.number().default(100),
      published: z.boolean().default(true),
      archived: z.boolean().default(false),
      bioEn: z.string().optional(),
    }),
});

const clubes = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/clubes' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      country: z.string().optional(),
      /** PNG com fundo transparente, gerado automaticamente pelo portal */
      logo: image().optional(),
      published: z.boolean().default(true),
      archived: z.boolean().default(false),
    }),
});

export const collections = { atletas, noticias, equipa, paginas, treinadores, clubes };
