/**
 * Definição declarativa dos módulos de conteúdo do portal (usada pelo servidor e pelo painel).
 * O servidor valida SEMPRE com estas definições; o painel só as usa para desenhar os formulários.
 */
export type FieldType = 'text' | 'textarea' | 'markdown' | 'number' | 'date' | 'select' | 'bool' | 'url' | 'email' | 'image' | 'athletes' | 'list';

export interface ImageSpec {
  /** pasta no repositório onde o ficheiro é guardado */
  dir: string;
  /** prefixo guardado no conteúdo (relativo ao ficheiro de conteúdo ou caminho público) */
  ref: string;
  /** foto → JPEG otimizado; logo → PNG com fundo transparente, aparado e centrado */
  kind: 'photo' | 'logo';
}
export interface Field {
  key: string;
  label: string;
  type: FieldType;
  req?: boolean;
  options?: string[];
  max?: number;
  hint?: string;
  ph?: string;
  fields?: Field[]; // itens de listas
  image?: ImageSpec;
  section?: string; // documentos: separa os campos pelos módulos (Definições, Contactos, …)
  readonly?: boolean;
}

export interface CollectionDef {
  kind: 'collection';
  id: string;
  label: string;
  singular: string;
  dir: string;
  format: 'md' | 'json';
  fields: Field[];
  body?: { label: string };
  titleKey: string;
  columns: string[];
  sortKey: string;
  sortDesc?: boolean;
  /** prefixo do identificador (ex.: ano-mês nas notícias) */
  idPrefixKey?: 'date';
}
export interface DocumentDef {
  kind: 'document';
  id: string;
  label: string;
  file: string;
  fields: Field[];
}

const PHOTO = (dir: string): ImageSpec => ({ dir: `src/assets/uploads/${dir}`, ref: `../../assets/uploads/${dir}/`, kind: 'photo' });
const t = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, type: 'text', ...o });
const ta = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, type: 'textarea', ...o });

export const NEWS_TYPES = ['Notícia', 'Convocatória', 'Transferência', 'Renovação', 'Marco de carreira'];

export const COLLECTIONS: CollectionDef[] = [
  {
    kind: 'collection', id: 'noticias', label: 'Notícias', singular: 'notícia', dir: 'src/content/noticias/', format: 'md', titleKey: 'title', columns: ['date', 'type'], sortKey: 'date', sortDesc: true, idPrefixKey: 'date',
    body: { label: 'Texto da notícia (PT)' },
    fields: [
      t('title', 'Título', { req: true, max: 200 }),
      { key: 'date', label: 'Data', type: 'date', req: true },
      { key: 'type', label: 'Tipo', type: 'select', options: NEWS_TYPES },
      ta('excerpt', 'Resumo', { req: true, max: 400, hint: 'Aparece nas listas e partilhas.' }),
      { key: 'cover', label: 'Imagem de capa', type: 'image', image: PHOTO('noticias') },
      { key: 'athletes', label: 'Atletas relacionados', type: 'athletes' },
      t('sourceName', 'Fonte (nome)', { max: 120 }),
      { key: 'sourceUrl', label: 'Fonte (ligação)', type: 'url' },
      t('titleEn', 'Título (EN)', { max: 200 }),
      ta('excerptEn', 'Resumo (EN)', { max: 400 }),
      { key: 'bodyEn', label: 'Texto (EN)', type: 'markdown' },
    ],
  },
  {
    kind: 'collection', id: 'equipa', label: 'Equipa', singular: 'membro da equipa', dir: 'src/content/equipa/', format: 'json', titleKey: 'name', columns: ['role', 'order'], sortKey: 'order',
    fields: [
      t('name', 'Nome', { req: true, max: 120 }),
      t('role', 'Função (PT)', { req: true, max: 120 }),
      t('roleEn', 'Função (EN)', { max: 120 }),
      { key: 'photo', label: 'Fotografia', type: 'image', image: PHOTO('equipa') },
      { key: 'email', label: 'E-mail', type: 'email' },
      { key: 'order', label: 'Ordem na lista', type: 'number', hint: 'Menor número aparece primeiro.' },
    ],
  },
  {
    kind: 'collection', id: 'treinadores', label: 'Treinadores', singular: 'treinador', dir: 'src/content/treinadores/', format: 'md', titleKey: 'name', columns: ['club', 'nationality'], sortKey: 'name',
    body: { label: 'Biografia (PT)' },
    fields: [
      t('name', 'Nome', { req: true, max: 120 }),
      t('nationality', 'Nacionalidade', { max: 80 }),
      t('club', 'Clube atual', { max: 120 }),
      t('competition', 'Competição atual', { max: 120 }),
      { key: 'birthDate', label: 'Data de nascimento', type: 'date' },
      { key: 'photo', label: 'Fotografia', type: 'image', image: PHOTO('treinadores') },
      t('photoAlt', 'Texto alternativo da fotografia', { max: 200 }),
      { key: 'links.transfermarkt', label: 'Perfil Transfermarkt', type: 'url' },
      { key: 'links.zerozero', label: 'Perfil zerozero', type: 'url' },
      { key: 'links.instagram', label: 'Instagram', type: 'url' },
      { key: 'featured', label: 'Em destaque', type: 'bool' },
      { key: 'order', label: 'Ordem na lista', type: 'number' },
      { key: 'bioEn', label: 'Biografia (EN)', type: 'markdown' },
    ],
  },
  {
    kind: 'collection', id: 'clubes', label: 'Clubes', singular: 'clube', dir: 'src/content/clubes/', format: 'json', titleKey: 'name', columns: ['country'], sortKey: 'name',
    fields: [
      t('name', 'Nome do clube', { req: true, max: 120, hint: 'Igual ao nome usado no campo «Clube atual» dos atletas.' }),
      t('country', 'País', { max: 80 }),
      { key: 'logo', label: 'Logótipo', type: 'image', image: { dir: 'src/assets/uploads/clubes', ref: '../../assets/uploads/clubes/', kind: 'logo' }, hint: 'Qualquer PNG, JPG ou WEBP. É convertido automaticamente em PNG com fundo transparente, aparado e centrado.' },
    ],
  },
  {
    kind: 'collection', id: 'paginas', label: 'Páginas legais', singular: 'página', dir: 'src/content/paginas/', format: 'md', titleKey: 'title', columns: [], sortKey: 'title',
    body: { label: 'Conteúdo da página' },
    fields: [t('title', 'Título', { req: true, max: 200 }), t('updated', 'Última atualização (texto)', { max: 60 })],
  },
];

const LIST_ITEM_TEXT = (extra: Field[] = []): Field[] => extra;

export const DOCUMENTS: DocumentDef[] = [
  {
    kind: 'document', id: 'site', label: 'Definições e textos do site', file: 'src/data/site.json',
    fields: [
      t('name', 'Nome da empresa', { section: 'definicoes', req: true, max: 120 }),
      t('legalName', 'Designação legal', { section: 'definicoes', max: 160 }),
      t('nif', 'NIF', { section: 'definicoes', max: 20 }),
      t('tagline', 'Lema (PT)', { section: 'definicoes', max: 200 }),
      ta('description', 'Descrição (PT)', { section: 'definicoes', max: 600 }),
      { key: 'transfermarkt', label: 'Perfil da agência no Transfermarkt', type: 'url', section: 'definicoes' },
      t('youtubeChannelId', 'ID do canal de YouTube', { section: 'definicoes', max: 60, hint: 'Usado para importar vídeos automaticamente.' }),
      { key: 'email', label: 'E-mail de contacto', type: 'email', section: 'contactos' },
      t('phone', 'Telefone (como aparece)', { section: 'contactos', max: 40 }),
      t('phoneHref', 'Telefone (para ligar, só dígitos e +)', { section: 'contactos', max: 24 }),
      { key: 'whatsapp', label: 'Ligação WhatsApp', type: 'url', section: 'contactos' },
      t('address.street', 'Morada', { section: 'contactos', max: 160 }),
      t('address.postalCode', 'Código postal', { section: 'contactos', max: 20 }),
      t('address.city', 'Cidade', { section: 'contactos', max: 80 }),
      t('address.country', 'País', { section: 'contactos', max: 80 }),
      { key: 'presence', label: 'Presença internacional', type: 'list', section: 'contactos', fields: [t('city', 'Cidade', { req: true, max: 80 }), t('country', 'País', { req: true, max: 80 })] },
      { key: 'social.instagram', label: 'Instagram', type: 'url', section: 'contactos' },
      { key: 'social.youtube', label: 'YouTube', type: 'url', section: 'contactos' },
      { key: 'social.facebook', label: 'Facebook', type: 'url', section: 'contactos' },
      { key: 'social.linkedin', label: 'LinkedIn', type: 'url', section: 'contactos' },
      t('home.heroAthlete', 'Atleta em destaque na página inicial (endereço)', { section: 'textos', max: 120 }),
      ta('home.heroText', 'Texto principal da página inicial', { section: 'textos', max: 400 }),
      t('home.aboutTitle', 'Título «Sobre»', { section: 'textos', max: 200 }),
      ta('home.aboutText', 'Texto «Sobre» (1)', { section: 'textos', max: 600 }),
      ta('home.aboutText2', 'Texto «Sobre» (2)', { section: 'textos', max: 600 }),
      t('ceoQuote.title', 'Citação do CEO — título', { section: 'textos', max: 200 }),
      ta('ceoQuote.text', 'Citação do CEO — texto', { section: 'textos', max: 1000 }),
      t('ceoQuote.author', 'Citação do CEO — autor', { section: 'textos', max: 120 }),
      t('en.tagline', 'Lema (EN)', { section: 'traducoes', max: 200 }),
      ta('en.description', 'Descrição (EN)', { section: 'traducoes', max: 600 }),
      ta('en.heroText', 'Texto principal da página inicial (EN)', { section: 'traducoes', max: 400 }),
      t('en.aboutTitle', 'Título «Sobre» (EN)', { section: 'traducoes', max: 200 }),
      ta('en.aboutText', 'Texto «Sobre» (1) (EN)', { section: 'traducoes', max: 600 }),
      ta('en.aboutText2', 'Texto «Sobre» (2) (EN)', { section: 'traducoes', max: 600 }),
      t('en.ceoQuote.title', 'Citação do CEO — título (EN)', { section: 'traducoes', max: 200 }),
      ta('en.ceoQuote.text', 'Citação do CEO — texto (EN)', { section: 'traducoes', max: 1000 }),
      t('en.ceoQuote.author', 'Citação do CEO — autor (EN)', { section: 'traducoes', max: 120 }),
    ],
  },
  {
    kind: 'document', id: 'servicos', label: 'Serviços', file: 'src/data/services.json',
    fields: [{
      key: 'items', label: 'Serviços', type: 'list', section: 'textos', fields: [
        t('id', 'Identificador', { req: true, max: 80, hint: 'Não mudar depois de publicado.' }), t('title', 'Título', { req: true, max: 120 }), t('tag', 'Etiqueta', { max: 60 }), ta('description', 'Descrição', { max: 500 }),
        t('titleEn', 'Título (EN)', { max: 120 }), t('tagEn', 'Etiqueta (EN)', { max: 60 }), ta('descriptionEn', 'Descrição (EN)', { max: 500 }),
      ],
    }],
  },
  {
    kind: 'document', id: 'abordagem', label: 'Abordagem', file: 'src/data/approach.json',
    fields: ['work', 'proposal'].map((k) => ({
      key: k, label: k === 'work' ? 'Como trabalhamos' : 'Proposta de valor', type: 'list' as const, section: 'textos',
      fields: [t('title', 'Título', { req: true, max: 160 }), ta('text', 'Texto', { max: 500 }), t('titleEn', 'Título (EN)', { max: 160 }), ta('textEn', 'Texto (EN)', { max: 500 })],
    })),
  },
  {
    kind: 'document', id: 'parceiros', label: 'Parceiros', file: 'src/data/partners.json',
    fields: [{
      key: 'items', label: 'Parceiros', type: 'list', section: 'parceiros', fields: [
        t('name', 'Nome', { req: true, max: 120 }),
        { key: 'logo', label: 'Logótipo', type: 'image', image: { dir: 'public/parceiros', ref: '/parceiros/', kind: 'logo' } },
        { key: 'url', label: 'Ligação', type: 'url' },
      ],
    }],
  },
];
void LIST_ITEM_TEXT;

export const collectionById = (id: string) => COLLECTIONS.find((c) => c.id === id);
export const documentById = (id: string) => DOCUMENTS.find((d) => d.id === id);

/** Módulos da barra lateral que usam documentos (secções) */
export const DOC_MODULES: Record<string, { label: string; section: string; docs: string[] }> = {
  definicoes: { label: 'Definições', section: 'definicoes', docs: ['site'] },
  contactos: { label: 'Contactos', section: 'contactos', docs: ['site'] },
  traducoes: { label: 'Traduções', section: 'traducoes', docs: ['site'] },
  parceiros: { label: 'Parceiros', section: 'parceiros', docs: ['parceiros'] },
  paginas: { label: 'Páginas', section: 'textos', docs: ['site', 'servicos', 'abordagem'] },
};
