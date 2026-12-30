import type { Registry } from './visual.ts';
/** Topo da Homepage: enquadramento de cada fotografia por dispositivo. zoom 100 = fotografia inteira em altura; focusX/focusY = posição em %. */
const fr = (d: number[], t: number[], m: number[]) => { const o = ([zoom, focusX, focusY]: number[]) => ({ zoom, focusX, focusY }); return { desktop: o(d), tablet: o(t), mobile: o(m) }; };
const HERO_FRAMES: [number, ReturnType<typeof fr>][] = [
  [1, fr([140, 100, 0], [100, 50, 0], [100, 50, 0])],
  [2, fr([140, 100, 10], [100, 50, 10], [100, 50, 20])],
  [3, fr([140, 100, 45], [100, 50, 35], [100, 50, 50])],
  [4, fr([140, 100, 50], [100, 50, 35], [100, 50, 50])],
  [5, fr([135, 100, 5], [100, 50, 5], [100, 50, 5])],
  [6, fr([140, 100, 30], [100, 50, 20], [100, 50, 30])],
  [7, fr([140, 100, 60], [100, 50, 45], [100, 50, 60])],
];

/** Inventário real de elementos editáveis por página (identificadores estáveis, não seletores CSS). */
type PageDef = { label: string; route: { pt: string; en: string }; registry: Registry };
const RAW: Record<string, PageDef> = {
  home: {
    label: 'Página inicial',
    route: { pt: '/', en: '/en/' },
    registry: {
      sections: [
        { id: 'hero', label: 'Hero', mode: 'hero' },
        { id: 'hero.headline', label: 'Título do hero (posição)', mode: 'block', forTexts: ['hero.title.top', 'hero.title.main'] },
        { id: 'talent', label: 'Mapa de talentos', mode: 'min' },
        { id: 'about', label: 'A agência', mode: 'min' },
        { id: 'videos', label: 'Vídeos highlights', mode: 'min' },
        { id: 'services', label: 'Serviços', mode: 'min' },
        { id: 'presence', label: 'Presença internacional', mode: 'min' },
        { id: 'news', label: 'Notícias', mode: 'min' },
        { id: 'partners', label: 'Parceiros', mode: 'min' },
        { id: 'social', label: 'Redes sociais', mode: 'min' },
      ],
      images: [{ id: 'hero.image', label: 'Fotografia do hero' }, ...HERO_FRAMES.map(([n, def]) => ({ id: `hero.image.${n}`, label: n === 7 ? 'Fotografia do topo: Miguel Patrício' : `Fotografia ${n} do topo`, def }))],
      links: [{ id: 'talent.link', label: 'Ligação: ver todos os atletas' }, { id: 'about.link', label: 'Ligação: a nossa filosofia' }, { id: 'news.link', label: 'Ligação: todas as notícias' }],
      texts: [
        { id: 'hero.title.top', label: 'Título do hero (linha 1)' },
        { id: 'hero.title.main', label: 'Título do hero (linha 2)' },
        { id: 'talent.title', label: 'Título: Mapa de talentos' }, { id: 'talent.phrase', label: 'Mapa de talentos: frase por baixo do campo' },
        { id: 'about.title.top', label: 'Título: A agência (linha 1)' },
        { id: 'about.title.main', label: 'Título: A agência (linha 2)' },
        { id: 'about.text', label: 'Texto da agência (1)' },
        { id: 'about.text2', label: 'Texto da agência (2)' },
        { id: 'videos.title', label: 'Título: Vídeos' },
        { id: 'services.title', label: 'Título: Serviços' },
        { id: 'news.title', label: 'Título: Notícias' },
        { id: 'partners.title', label: 'Título: Parceiros' },
        { id: 'social.title', label: 'Título: Redes sociais' },
        { id: 'talent.link', label: 'Ligação: ver todos os atletas' },
        { id: 'about.link', label: 'Ligação: a nossa filosofia' },
        { id: 'news.link', label: 'Ligação: todas as notícias' },
        { id: 'presence.label', label: 'Presença internacional (legenda)' },
      ],
    },
  },
  ...Object.fromEntries(([
    ['about', 'A agência', '/sobre/', '/en/about/', [['intro', 'Introdução'], ['ceo', 'Mensagem do CEO'], ['work', 'Como trabalhamos']],
      [['intro.quote', 'Frase de abertura'], ['intro.text', 'Texto de introdução (1)'], ['intro.body', 'Texto de introdução (2): «Colocamos o atleta no centro…»'], ['intro.link', 'Ligação: falar com a agência'], ['ceo.title', 'CEO: título'], ['ceo.text', 'CEO: texto'], ['ceo.author', 'CEO: assinatura (nome)'], ['work.title', 'Título: Como trabalhamos']],
      [{ id: 'values', label: 'Cartões da proposta de valor', itemLabel: 'cartão', section: 'intro', fields: [{ id: 'title', label: 'Título' }, { id: 'text', label: 'Descrição', long: true }], labelField: 'title' },
       { id: 'work', label: 'Passos de «Como trabalhamos»', itemLabel: 'passo', section: 'work', fields: [{ id: 'title', label: 'Título' }, { id: 'text', label: 'Descrição', long: true }], labelField: 'title' }]],
    ['services', 'Serviços', '/servicos/', '/en/services/', [['list', 'Lista de serviços']], [],
      [{ id: 'services', label: 'Serviços', itemLabel: 'serviço', section: 'list', fields: [{ id: 'title', label: 'Título' }, { id: 'text', label: 'Descrição', long: true }], labelField: 'title' }]],
    ['team', 'Equipa', '/equipa/', '/en/team/', [['members', 'Membros da equipa']], [['members.title', 'Título da equipa']],
      [{ id: 'team', label: 'Membros da equipa', itemLabel: 'membro', section: 'members', fields: [{ id: 'name', label: 'Nome' }, { id: 'role', label: 'Cargo' }], image: { label: 'Fotografia' }, labelField: 'name' }]],
    ['contact', 'Contactos', '/contactos/', '/en/contact/', [['details', 'Contactos e formulário']], [['details.title', 'Título dos contactos'], ['form.title', 'Título do formulário'], ['form.help', 'Nota por baixo do formulário'], ['form.name', 'Formulário: «Nome»'], ['form.email', 'Formulário: «E-mail»'], ['form.subject', 'Formulário: «Assunto»'], ['form.phone', 'Formulário: «Telefone»'], ['form.message', 'Formulário: «Mensagem»'], ['form.send', 'Formulário: botão de envio']], []],
    ['news', 'Notícias', '/noticias/', '/en/news/', [['list', 'Lista de notícias']], [['empty.title', 'Sem notícias: título'], ['empty.text', 'Sem notícias: texto']], []],
    ['athletes', 'Atletas', '/atletas/', '/en/athletes/', [['roster', 'Diretório de atletas']], [], []],
  ] as [string, string, string, string, string[][], string[][], any[]][]).map(([id, label, pt, en, secs, texts, lists]) => [id, {
    label, route: { pt, en },
    registry: {
      sections: [{ id: 'hero', label: 'Topo da página', mode: 'min' as const }, { id: 'hero.headline', label: 'Título do topo (posição)', mode: 'block' as const, forTexts: ['hero.top', 'hero.bottom'] }, ...(id === 'about' ? [{ id: 'mark', label: 'Marca de água W', mode: 'block' as const }] : []), ...secs.map(([i, l]) => ({ id: i, label: l, mode: 'min' as const }))],
      images: [{ id: 'hero.image', label: 'Fotografia do topo' }],
      texts: [{ id: 'hero.top', label: 'Título do topo (linha 1)' }, { id: 'hero.bottom', label: 'Título do topo (linha 2, itálico)' }, ...texts.map(([i, l]) => ({ id: i, label: l }))],
      lists,
    },
  }])),
};

/** Ordem das páginas no editor: a mesma do menu do website. */
const ORDER = ['home', 'athletes', 'about', 'services', 'team', 'contact', 'news'];
export const PAGES: Record<string, PageDef> = Object.fromEntries(ORDER.filter((k) => RAW[k]).map((k) => [k, RAW[k]]));

/** Cabeçalho e rodapé: partilhados por todas as páginas. O editor junta este registo ao de cada página (ids com prefixo «shell.»). */
export const SHELL_ID = 'shell';
export const SHELL: PageDef = {
  label: 'Cabeçalho e rodapé',
  route: { pt: '/', en: '/en/' },
  registry: {
    sections: [
      { id: 'shell.header', label: 'Cabeçalho', mode: 'min' },
      { id: 'shell.logo', label: 'Logótipo', mode: 'block' },
      ...(['home', 'athletes', 'about', 'services', 'team', 'news'] as const).map((k) => ({ id: `shell.nav.${k}`, label: `Menu: ${({ home: 'Início', athletes: 'Atletas', about: 'A agência', services: 'Serviços', team: 'Equipa', news: 'Notícias' })[k]}`, mode: 'block' as const, forTexts: [`shell.nav.${k}.label`] })),
      { id: 'shell.cta', label: 'Botão de contacto', mode: 'block', forTexts: ['shell.cta.label'] },
      { id: 'shell.footer', label: 'Rodapé', mode: 'min' },
    ],
    images: [],
    links: [{ id: 'shell.cta', label: 'Botão de contacto (cabeçalho)' }],
    texts: [
      ...(['home', 'athletes', 'about', 'services', 'team', 'news'] as const).map((k) => ({ id: `shell.nav.${k}.label`, label: `Menu: ${({ home: 'Início', athletes: 'Atletas', about: 'A agência', services: 'Serviços', team: 'Equipa', news: 'Notícias' })[k]}` })),
      { id: 'shell.cta.label', label: 'Botão de contacto (texto)' },
      { id: 'shell.closing.top', label: 'Chamada final: linha 1' },
      { id: 'shell.closing.accent', label: 'Chamada final: linha 2 (contorno)' },
      { id: 'shell.closing.cta', label: 'Chamada final: botão' },
      { id: 'shell.closing.contacts', label: 'Chamada final: «Contactos»' },
      { id: 'shell.closing.phone', label: 'Chamada final: «Telefone»' },
      { id: 'shell.closing.whatsapp', label: 'Chamada final: «WhatsApp»' },
      { id: 'shell.closing.msg', label: 'Chamada final: «Enviar mensagem»' },
      { id: 'shell.footer.tagline', label: 'Rodapé: frase da marca' },
      { id: 'shell.footer.explore', label: 'Rodapé: título «Explorar»' },
      { id: 'shell.footer.contact', label: 'Rodapé: título «Contactos»' },
      { id: 'shell.footer.presence', label: 'Rodapé: título «Presença»' },
    ],
    lists: [],
  },
};

/** Perfis individuais de atletas e treinadores: o mesmo modelo para todos (ids: atleta-<slug>, treinador-<slug>). */
const profileRegistry = (): Registry => ({
  sections: [{ id: 'hero', label: 'Topo do perfil', mode: 'hero' }, { id: 'hero.headline', label: 'Nome (posição)', mode: 'block', forTexts: ['hero.first', 'hero.rest'] }, { id: 'stats', label: 'Dados do perfil', mode: 'min' }, { id: 'highlights', label: 'Vídeos highlights', mode: 'min' }, { id: 'news', label: 'Notícias do atleta', mode: 'min' }],
  images: [{ id: 'hero.image', label: 'Fotografia' }, { id: 'hero.bg', label: 'Fundo do topo' }],
  texts: [{ id: 'back', label: 'Ligação «voltar»' }, { id: 'hero.first', label: 'Nome (linha 1)' }, { id: 'hero.rest', label: 'Nome (linha 2, contorno)' }, { id: 'cta.highlights', label: 'Botão «ver highlights»' }, { id: 'highlights.title', label: 'Título: vídeos' }, { id: 'news.title', label: 'Título: notícias' }, { id: 'stat.position', label: 'Rótulo: Posição / Função' }, { id: 'stat.club', label: 'Rótulo: Clube' }, { id: 'stat.country', label: 'Rótulo: País' }, { id: 'stat.competition', label: 'Rótulo: Competição' }, { id: 'stat.birth', label: 'Rótulo: Data de nascimento' }, { id: 'stat.height', label: 'Rótulo: Altura' }, { id: 'stat.foot', label: 'Rótulo: Pé preferido' }],
  lists: [],
});
export const PROFILE_ID = /^(atleta|treinador)-([a-z0-9][a-z0-9-]{0,60})$/;
export function profilePage(id: string, label?: string): PageDef | undefined {
  const m = id.match(PROFILE_ID); if (!m) return undefined;
  const coach = m[1] === 'treinador';
  return { label: label ?? m[2], route: coach ? { pt: `/treinadores/${m[2]}/`, en: `/en/coaches/${m[2]}/` } : { pt: `/atletas/${m[2]}/`, en: `/en/athletes/${m[2]}/` }, registry: profileRegistry() };
}
/** Página registada (fixa ou perfil de atleta/treinador). */
export const pageDef = (id: string): PageDef | undefined => (id === SHELL_ID ? SHELL : PAGES[id] ?? profilePage(id));

/** Uma ligação interna guardada com o endereço português passa ao endereço da página inglesa quando o idioma é EN. */
export function localizeHref(href: string, lang: 'pt' | 'en'): string {
  if (lang !== 'en') return href;
  const [path, rest] = [href.split(/[?#]/)[0], href.slice(href.split(/[?#]/)[0].length)];
  const hit = Object.values(PAGES).find((p) => p.route.pt === path);
  return hit ? hit.route.en + rest : href;
}
