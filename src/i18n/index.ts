import { positionLabel } from '../data/positions';
import { countryName } from '../data/countries';
/* Wealth Sports — internacionalização (PT-PT por defeito, EN em /en/) */
export type Lang = 'pt' | 'en';
export const LANGS: Lang[] = ['pt', 'en'];
export const LOCALE: Record<Lang, string> = { pt: 'pt-PT', en: 'en-GB' };
export const OG_LOCALE: Record<Lang, string> = { pt: 'pt_PT', en: 'en_GB' };

export const ROUTES = {
  home: { pt: '/', en: '/en/' },
  athletes: { pt: '/atletas/', en: '/en/athletes/' },
  coaches: { pt: '/treinadores/', en: '/en/coaches/' },
  about: { pt: '/sobre/', en: '/en/about/' },
  services: { pt: '/servicos/', en: '/en/services/' },
  team: { pt: '/equipa/', en: '/en/team/' },
  news: { pt: '/noticias/', en: '/en/news/' },
  contact: { pt: '/contactos/', en: '/en/contact/' },
  thanks: { pt: '/contactos/obrigado/', en: '/en/contact/thank-you/' },
  privacy: { pt: '/privacidade/', en: '/en/privacy/' },
  cookies: { pt: '/cookies/', en: '/en/cookies/' },
  credits: { pt: '/creditos/', en: '/en/credits/' },
} as const;
export type RouteKey = keyof typeof ROUTES;

export const route = (lang: Lang, key: RouteKey) => ROUTES[key][lang];
export const athletePath = (lang: Lang, slug: string) => `${ROUTES.athletes[lang]}${slug}/`;
export const coachPath = (lang: Lang, slug: string) => `${ROUTES.coaches[lang]}${slug}/`;
export const newsPath = (lang: Lang, slug: string) => `${ROUTES.news[lang]}${slug}/`;

/** Mapas de tradução de dados estruturados (o CMS guarda em PT) */
const GROUPS: Record<string, string> = { Todos: 'All', Treinadores: 'Coaches', 'Guarda-redes': 'Goalkeepers', Defesas: 'Defenders', Alas: 'Wing-backs', 'Médios': 'Midfielders', 'Avançados': 'Forwards' };
const FOOT: Record<string, string> = { Direito: 'Right', Esquerdo: 'Left', Ambos: 'Both', Ambidestro: 'Both' };
const NEWS_TYPES: Record<string, string> = { 'Notícia': 'News', 'Convocatória': 'Call-up', 'Transferência': 'Transfer', 'Renovação': 'Contract renewal', 'Marco de carreira': 'Career milestone' };
const ROLES: Record<string, string> = { CEO: 'CEO', 'Agente FIFA': 'FIFA Agent', 'Sports Manager': 'Sports Manager' };
const COUNTRIES: Record<string, string> = { Portugal: 'Portugal', 'Lituânia': 'Lithuania', Brasil: 'Brazil', 'Canadá': 'Canada' };
const CATEGORIES: Record<string, string> = { Highlights: 'Highlights', Golos: 'Goals', 'Assistências': 'Assists', Entrevistas: 'Interviews', 'Seleção': 'National team' };
const CATEGORIES_PT: Record<string, string> = { Highlights: 'Resumo' };
const COMPETITIONS: Record<string, string> = {
  'Campeonato de Portugal': 'Campeonato de Portugal', 'Campeonato Nacional Sub19': 'U19 National Championship', 'Campeonato Nacional Sub17': 'U17 National Championship',
  'Campeonato Distrital Lisboa Sub16': 'Lisbon District U16 Championship', 'Liga Feminina Sub19': "Women's U19 League", 'Nacional Juniores': 'National Youth Championship',
  'Campeonato de Liga 3': 'Liga 3', 'Liga Next Gen': 'Liga Next Gen (U23)', 'Liga Portugal Meu Super / Liga Next Gen': 'Liga Portugal 2 / Liga Next Gen (U23)', 'Liga Portugal Betclic / Liga Next Gen': 'Liga Portugal Betclic / Liga Next Gen (U23)', 'AF Lisboa Juniores B 2.ª Divisão': 'Lisbon FA U17 2nd Division', 'Liga Portugal Meu Super': 'Liga Portugal 2', 'Campeonato Nacional Sub19 / Liga Next Gen': 'U19 National Championship / Liga Next Gen (U23)', 'Liga Feminina Sub19 / Liga BPI': "Women's U19 League / Liga BPI", 'Campeonato Nacional Sub17 / Sub19': 'U17 / U19 National Championship', 'TOPLYGA / Pirma Lyga': 'TOPLYGA / Pirma Lyga', 'Liga Portugal Betclic / Campeonato Nacional Sub19': 'Liga Portugal Betclic / U19 National Championship', 'AF Lisboa Juniores B Honra': 'Lisbon FA U17 Honour Division', 'AF Bragança Divisão Honra': 'Bragança FA Honour Division',
};
const tr = (m: Record<string, string>) => (lang: Lang, v?: string) => (!v ? '' : lang === 'en' ? m[v] ?? v : v);
export const tPosition = (lang: Lang, v?: string) => positionLabel(lang, v);
export const tCountryCode = (lang: Lang, code: string) => countryName(lang, code);
export const tGroup = tr(GROUPS);
export const tFoot = tr(FOOT);
export const tNewsType = tr(NEWS_TYPES);
export const tRole = tr(ROLES);
export const tCountry = tr(COUNTRIES);
export const tCategory = (lang: Lang, v?: string) => (!v ? '' : lang === 'en' ? CATEGORIES[v] ?? v : CATEGORIES_PT[v] ?? v);
export const tCompetition = tr(COMPETITIONS);
/** Escalões no nome do clube: Sub19 / S19 / Sub 23 → U19 / U23 */
export const tClub = (lang: Lang, v?: string) => (!v ? '' : lang === 'en' ? v.replace(/\b(?:Sub|S) ?(\d{2})\b/g, 'U$1') : v);
const CITIES: Record<string, string> = { 'Lisboa · Porto': 'Lisbon · Porto', Lisboa: 'Lisbon' };
export const tCity = (lang: Lang, v: string) => (lang === 'en' ? CITIES[v] ?? v : v);

const MONTHS: Record<Lang, string[]> = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
export function fmtDate(lang: Lang, d?: Date | string | null) {
  if (!d) return '';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getUTCDate()).padStart(2, '0')} ${MONTHS[lang][date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export const UI = {
  pt: {
    skip: 'Ir para o conteúdo', homeLabel: 'Wealth Sports Management — página inicial',
    nav: { home: 'Início', athletes: 'Atletas', about: 'A agência', services: 'Serviços', team: 'Equipa', news: 'Notícias', contact: 'Contactos' },
    navMain: 'Navegação principal', navMobile: 'Menu', openMenu: 'Abrir menu', closeMenu: 'Fechar menu', contactCta: 'Fale connosco',
    social: 'Redes sociais', langSwitch: 'Idioma', langOther: 'English', langOtherShort: 'EN',
    footerTagline: 'Gerimos talentos, impulsionamos carreiras.', explore: 'Explorar', aboutUs: 'Quem somos', contactLabel: 'Contactos', presence: 'Onde estamos',
    talkToUs: 'Fale com a Wealth', whatsapp: 'WhatsApp', whatsappLabel: 'Falar com a Wealth pelo WhatsApp (abre numa nova janela)', privacy: 'Privacidade', cookies: 'Cookies', complaints: 'Livro de Reclamações', credits: 'Créditos fotográficos',
    marquee: ['WEALTH SPORTS MANAGEMENT', 'A WAY OF LIFE'], marqueePause: 'Pausar a faixa animada', marqueePlay: 'Retomar a faixa animada',
    heroCta: 'Conhecer os atletas', heroLink: 'Descobrir a Wealth', slidesLabel: 'Imagens em destaque', slide: 'Imagem',
    featuredTitle: 'MAPA DE TALENTOS', seeAll: 'Ver todos os atletas',
    map: { tech: 'ÁREA TÉCNICA', left: 'corredor esquerdo', right: 'corredor direito', coaches: 'TREINADORES', coachRole: 'Treinador', label: 'Mapa de talentos: escolha um setor do campo para ver os atletas', sectors: 'Setores do campo', hint: 'Escolha uma posição no campo para conhecer os atletas.', profile: 'Ver perfil', noClub: 'Sem clube', empty: 'Sem atletas neste setor de momento.', groups: { 'Guarda-redes': 'GUARDA-REDES', Defesas: 'DEFESAS', 'Médios': 'MÉDIOS', 'Avançados': 'AVANÇADOS', 'Ala/Extremo': 'ALA/EXTREMO' } },
    philosophy: 'A nossa forma de trabalhar', latestHighlights: 'VÍDEOS HIGHLIGHTS',
    servicesTitle: 'TUDO O QUE UMA<br>CARREIRA PRECISA.', servicesText: 'Do contrato à imagem, do rendimento ao futuro: tratamos de tudo para que o atleta se concentre no jogo.',
    presenceLabel: 'Presença internacional', newsTitle: 'NOTÍCIAS WEALTH', newsText: 'Convocatórias, transferências e conquistas — o essencial do universo Wealth.', allNews: 'Ver todas as notícias',
    partnersTitle: 'PARCEIROS',
    followTitle: 'Segue a Wealth de perto', closing: ['A TUA PRÓXIMA JOGADA', 'começa aqui.'], closingCta: 'Falar com a agência',
    roster: { title: 'O NOSSO', accent: 'plantel.', filter: 'Filtrar por posição', search: 'Pesquisar atleta', searchPh: 'Procurar atleta ou clube…', clear: 'Limpar pesquisa', sort: 'Ordenar atletas', sortFeatured: 'Em destaque', sortAz: 'Nome (A–Z)', sortZa: 'Nome (Z–A)', count: (n: number) => `${n} ${n === 1 ? 'resultado' : 'resultados'}`, countInit: (_n: number) => '', noResults: 'Nenhum atleta encontrado', noResultsText: 'Experimente outro nome ou escolha outra posição.', reset: 'Limpar filtros', more: 'Ver mais atletas', meta: 'WEALTH SPORTS / PLANTEL' },
    card: { view: 'Ver perfil', viewHl: 'Ver perfil e vídeos', video: 'vídeo', videos: 'vídeos' },
    profile: { back: 'Voltar aos atletas', seeHl: 'VER HIGHLIGHT', newsHeading: 'NOTÍCIAS', noClub: 'Sem clube', posAlt: (p: string) => `Posição em campo: ${p}`, stats: { position: 'Posição', club: 'Clube', country: 'País', role: 'Função', competition: 'Competição', competitions: 'Competições', birth: 'Nascimento', height: 'Altura', foot: 'Pé preferido' }, personal: 'Dados do atleta', bioMissing: 'Biografia em breve.', achievements: 'Conquistas', hlText: (n: string) => `Vídeos oficiais e lances de jogo de ${n}.`, filterVideos: 'Filtrar vídeos por categoria', all: 'Todos', emptyTitle: 'Vídeos em breve.', emptyText: (n: string) => `Ainda não há vídeos publicados de ${n}. Para mais informações sobre o atleta, contacte a agência.`, contact: 'Contactar a Wealth', desc: (n: string, p: string, c: string) => `${n} — ${p}${c ? `, ${c}` : ''}. Percurso, dados e vídeos de jogo na Wealth Sports Management.` },
    video: { play: 'Ver vídeo', goal: 'Ver golo', dialog: 'Vídeo', close: 'Fechar vídeo', external: 'Abrir no YouTube / plataforma original', consent: 'O vídeo só é carregado a partir da plataforma original quando o abre.', blocked: 'Não é possível mostrar este vídeo aqui. Utilize a ligação abaixo para o ver na plataforma original.' },
    about: { title: 'WEALTH,', accent: 'uma forma de estar.', text: 'Ao lado de cada atleta, em cada momento. Uma representação personalizada, estratégica e comprometida com o sucesso, dentro e fora de campo.', quote: 'O SEU PARCEIRO DE CONFIANÇA NA CARREIRA DESPORTIVA.', intro: 'Na Wealth Sports Management representamos atletas com ambição e ajudamos a transformar potencial em sucesso.', figAlt: 'Rodrigo Freitas, atleta Wealth, em jogo pelo AD Machico', ceoAlt: 'Pedro Maia, CEO da Wealth Sports Management', workTitle: 'DENTRO E FORA<br>DE CAMPO.', workText: 'Construímos carreiras com método, confiança e ambição.', desc: 'Wealth, uma forma de estar. Uma agência sempre ao lado dos atletas: representação personalizada, estratégica e empenhada no sucesso dentro e fora de campo.' },
    servicesPage: { title: 'TUDO O QUE UMA', accent: 'carreira precisa.', text: 'Escolha o rumo certo. Cuidamos de cada etapa da carreira, com soluções completas e especializadas.', desc: 'Gestão de carreira, negociação de contratos, marketing e imagem, apoio jurídico e financeiro, consultoria de rendimento e scouting.' },
    teamPage: { title: 'QUEM ESTÁ', accent: 'ao seu lado.', text: 'Uma equipa experiente e multidisciplinar, que define objetivos claros com cada atleta e o acompanha até os alcançar.', heading: 'AS PESSOAS<br>PRIMEIRO.', desc: 'Conheça a equipa da Wealth Sports Management: experiente, multidisciplinar e dedicada a acompanhar cada atleta.' },
    newsPage: { title: 'NOTÍCIAS', accent: 'WEALTH', text: 'Convocatórias, transferências, renovações e conquistas. Tudo o que marca a carreira dos atletas Wealth.', read: 'Ler mais', emptyTitle: 'Novidades em breve.', emptyText: 'Enquanto preparamos as próximas notícias, acompanhe a Wealth nas redes sociais.', source: 'Fonte', all: 'Todas as notícias', desc: 'Novidades dos atletas da Wealth Sports Management: convocatórias, transferências, renovações e momentos marcantes.' },
    contactPage: { title: 'VAMOS', accent: 'conversar.', text: 'Tem uma proposta, uma dúvida ou um percurso para nos mostrar? Estamos prontos para ouvir.', heading: 'VAMOS FALAR<br />DE FUTEBOL.', intro: 'Preencha o formulário e responderemos com toda a atenção e profissionalismo. Se preferir, utilize os contactos diretos da agência.', formTitle: 'ENVIE-NOS UMA MENSAGEM.', name: 'Nome', namePh: 'O seu nome', email: 'E-mail', subject: 'Assunto', subjects: ['Contacto profissional', 'Representação de atletas', 'Clubes e parcerias', 'Imprensa', 'Pedido de informação'], phone: 'Telefone (opcional)', message: 'Mensagem', messagePh: 'Em que podemos ajudar?', consent: ['Li e aceito a', 'Política de Privacidade', 'e autorizo o tratamento dos meus dados para responder a este pedido.'], send: 'Enviar mensagem', help: 'Campos obrigatórios assinalados com *. A resposta será enviada para o e-mail indicado.', honeypot: 'Não preencher', desc: 'Fale com a Wealth Sports Management.' },
    form: { nome: 'Indique o seu nome.', email: 'Indique um e-mail válido.', telefone: 'Número de telefone inválido.', mensagem: 'A mensagem deve ter pelo menos 10 caracteres.', consentimento: 'Para continuar, aceite a Política de Privacidade.', wait: 'Aguarde alguns segundos antes de enviar outra mensagem.', ok: 'Obrigado! A sua mensagem foi enviada e a equipa da Wealth responderá com a maior brevidade.', err: 'Não foi possível enviar a mensagem. Tente novamente ou escreva para info@wealthsports.pt.' },
    thanks: { title: 'MENSAGEM', accent: 'enviada.', text: 'Obrigado pelo contacto. A equipa da Wealth Sports Management responderá com a maior brevidade.', back: 'Voltar ao início', seo: 'Mensagem enviada' },
    notFound: { title: 'FORA DE', accent: 'jogo.', text: 'Esta página não existe ou mudou de lugar. Volte ao início ou conheça os nossos atletas.', athletes: 'Ver atletas', home: 'Voltar ao início', seo: 'Página não encontrada' },
    legal: { privacy: 'Política de privacidade da Wealth Sports Management, Lda.: que dados recolhemos, para que os usamos e como pode exercer os seus direitos.', cookies: 'Política de cookies da Wealth Sports Management: que cookies o site utiliza, para que servem e como os pode gerir.', updated: 'Última atualização' },
    creditsPage: { title: 'CRÉDITOS', accent: 'fotográficos.', text: '', place: 'Local', author: 'Autor', license: 'Licença', source: 'Fonte', desc: 'Créditos das fotografias utilizadas no website da Wealth Sports Management.' },
    seoHome: 'Agência de atletas e gestão de carreiras',
    heroTitle: ['CARREIRAS QUE', 'FAZEM HISTÓRIA'], aboutHome: ['CADA CARREIRA,', 'um projeto.'], profileTitle: ['PERCURSO', 'e números.'], hlTitle: ['LANCES QUE', 'contam.'], legalTop: { privacy: 'POLÍTICA DE', cookies: 'POLÍTICA DE' }, legalAccent: { privacy: 'privacidade.', cookies: 'cookies.' }, igFollow: 'Seguir no Instagram',
  },
  en: {
    skip: 'Skip to content', homeLabel: 'Wealth Sports Management — home',
    nav: { home: 'Home', athletes: 'Athletes', about: 'The agency', services: 'Services', team: 'Team', news: 'News', contact: 'Contact' },
    navMain: 'Main navigation', navMobile: 'Mobile navigation', openMenu: 'Open menu', closeMenu: 'Close menu', contactCta: 'Contact us',
    social: 'Social media', langSwitch: 'Language', langOther: 'Português', langOtherShort: 'PT',
    footerTagline: 'We manage talent, we drive careers.', explore: 'Explore', aboutUs: 'About us', contactLabel: 'Contact', presence: 'Presence',
    talkToUs: 'Talk to Wealth', whatsapp: 'WhatsApp', whatsappLabel: 'Message Wealth on WhatsApp (opens in a new window)', privacy: 'Privacy', cookies: 'Cookies', complaints: 'Complaints book', credits: 'Photo credits',
    marquee: ['WEALTH SPORTS MANAGEMENT', 'A WAY OF LIFE'], marqueePause: 'Pause the moving banner', marqueePlay: 'Play the moving banner',
    heroCta: 'Explore athletes', heroLink: 'Discover Wealth', slidesLabel: 'Featured images', slide: 'Image',
    featuredTitle: 'TALENT MAP', seeAll: 'See all athletes',
    map: { tech: 'TECHNICAL AREA', left: 'left side', right: 'right side', coaches: 'COACHES', coachRole: 'Coach', label: 'Talent map: choose an area of the pitch to see the athletes', sectors: 'Pitch areas', hint: 'Choose a position on the pitch to meet the athletes.', profile: 'View profile', noClub: 'Without club', empty: 'No athletes in this area at the moment.', groups: { 'Guarda-redes': 'GOALKEEPERS', Defesas: 'DEFENDERS', 'Médios': 'MIDFIELDERS', 'Avançados': 'FORWARDS', 'Ala/Extremo': 'WING-BACK/WINGER' } },
    philosophy: 'Our philosophy', latestHighlights: 'VIDEO HIGHLIGHTS',
    servicesTitle: 'EVERYTHING A<br>CAREER NEEDS.', servicesText: 'From contracts to image, performance to the future: we handle it all so the athlete can focus on the game.',
    presenceLabel: 'International presence', newsTitle: 'WEALTH NEWS', newsText: 'Call-ups, transfers and milestones — the essentials of the Wealth world.', allNews: 'All news',
    partnersTitle: 'PARTNERS',
    followTitle: 'Follow Wealth up close.', closing: ['YOUR NEXT MOVE', 'starts here.'], closingCta: 'Talk to us',
    roster: { title: 'THE', accent: 'squad.', filter: 'Filter by position', search: 'Search athlete', searchPh: 'Search athlete, club...', clear: 'Clear search', sort: 'Sort athletes', sortFeatured: 'Featured', sortAz: 'Name A–Z', sortZa: 'Name Z–A', count: (n: number) => `${n} ${n === 1 ? 'result' : 'results'}`, countInit: (_n: number) => '', noResults: 'No results', noResultsText: 'Try another name or select a different position.', reset: 'Clear filters', more: 'Show more athletes', meta: 'WEALTH SPORTS / PLAYER ROSTER' },
    card: { view: 'View profile', viewHl: 'View profile and highlights', video: 'video', videos: 'videos' },
    profile: { back: 'Back to roster', seeHl: 'WATCH HIGHLIGHT', newsHeading: 'NEWS', noClub: 'Without club', posAlt: (p: string) => `Pitch position: ${p}`, stats: { position: 'Position', club: 'Current club', country: 'Country', role: 'Role', competition: 'Competition', competitions: 'Competitions', birth: 'Date of birth', height: 'Height', foot: 'Preferred foot' }, personal: 'Player details', bioMissing: 'Biography coming soon.', achievements: 'Achievements', hlText: (n: string) => `Official videos and match moments of ${n}.`, filterVideos: 'Filter videos by category', all: 'All', emptyTitle: 'Highlights coming soon.', emptyText: (n: string) => `No official videos have been published for ${n} yet. For enquiries about this athlete, please contact the agency.`, contact: 'Contact Wealth', desc: (n: string, p: string, c: string) => `${n} — ${p}${c ? `, ${c}` : ''}. Profile, career and highlight videos at Wealth Sports Management.` },
    video: { play: 'Play video', goal: 'Watch goal', dialog: 'Video', close: 'Close video', external: 'Watch on the original platform', consent: 'The video is only loaded from the original platform when you open it.', blocked: 'This video cannot be displayed on this page. Use the link below to watch it on the original platform.' },
    about: { title: 'WEALTH,', accent: 'a way of life.', text: 'By every athlete\'s side, at every moment. Personalised, strategic representation committed to success on and off the pitch.', quote: 'YOUR TRUSTED PARTNER IN SPORTS CAREER MANAGEMENT.', intro: 'At Wealth Sports Management, we represent ambitious athletes and help turn potential into success.', figAlt: 'Rodrigo Freitas, Wealth athlete, playing for AD Machico', ceoAlt: 'Pedro Maia, CEO of Wealth Sports Management', workTitle: 'ON AND OFF<br>THE PITCH.', workText: 'We build careers with method, trust and ambition.', desc: 'Wealth, a way of life. An agency always at the service of its athletes: personalised, strategic representation committed to success on and off the pitch.' },
    servicesPage: { title: 'EVERYTHING A', accent: 'career needs.', text: 'Choose the right path. We take care of every stage of the career with complete, specialised solutions.', desc: 'Career management, contract negotiation, marketing and image, legal and financial support, performance consulting and scouting.' },
    teamPage: { title: 'ALWAYS', accent: 'by your side.', text: 'An experienced, multidisciplinary team that sets clear goals with every athlete and stays with them until they reach them.', heading: 'PEOPLE<br>FIRST.', desc: 'Meet the Wealth Sports Management team: experienced, multidisciplinary and dedicated to supporting every athlete.' },
    newsPage: { title: 'WEALTH', accent: 'NEWS', text: 'Call-ups, transfers, renewals and milestones. Everything that shapes the careers of Wealth athletes.', read: 'Read more', emptyTitle: 'News on the way.', emptyText: 'While we prepare the next stories, follow Wealth on social media.', source: 'Source', all: 'All news', desc: 'News from Wealth Sports Management athletes: call-ups, transfers, renewals and career milestones.' },
    contactPage: { title: 'LET\'S', accent: 'talk.', text: 'Got a proposal, a question or a journey to share? We are ready to listen.', heading: "LET'S TALK<br />FOOTBALL.", intro: 'Fill in the form and we will reply with the attention and professionalism you deserve. You can also use the agency’s direct contacts.', formTitle: 'SEND US A MESSAGE.', name: 'Name', namePh: 'Your name', email: 'Email', subject: 'Subject', subjects: ['Professional enquiry', 'Athlete representation', 'Club or partnership', 'Press', 'Information request'], phone: 'Phone (optional)', message: 'Message', messagePh: 'How can we help?', consent: ['I have read and accept the', 'Privacy Policy', 'and authorise the processing of my data to reply to this request.'], send: 'Send message', help: 'Fields marked with * are required. We will reply to the email provided.', honeypot: 'Do not fill in', desc: 'Get in touch with Wealth Sports Management.' },
    form: { nome: 'Please enter your name.', email: 'Please enter a valid email.', telefone: 'Invalid phone number.', mensagem: 'Your message must be at least 10 characters long.', consentimento: 'You must accept the Privacy Policy.', wait: 'Please wait a few seconds before sending another message.', ok: 'Thank you! Your message has been sent. The Wealth team will get back to you as soon as possible.', err: 'Your message could not be sent. Please try again or email info@wealthsports.pt directly.' },
    thanks: { title: 'MESSAGE', accent: 'received.', text: 'Thank you for getting in touch. The Wealth Sports Management team will reply as soon as possible.', back: 'Back to home', seo: 'Message sent' },
    notFound: { title: 'OUT OF', accent: 'play.', text: 'This page doesn\'t exist or has moved. Go back home or meet our athletes.', athletes: 'See athletes', home: 'Back to home', seo: 'Page not found' },
    legal: { privacy: 'Privacy policy of Wealth Sports Management, Lda.: what data we collect, how we use it and how you can exercise your rights.', cookies: 'Cookie policy of Wealth Sports Management: which cookies the website uses, what they are for and how to manage them.', updated: 'Last updated' },
    creditsPage: { title: 'PHOTO', accent: 'credits.', text: '', place: 'Location', author: 'Author', license: 'Licence', source: 'Source', desc: 'Credits for the photographs used on the Wealth Sports Management website.' },
    seoHome: 'Athlete agency and career management',
    heroTitle: ['CAREERS THAT', 'MAKE HISTORY'], aboutHome: ['EVERY CAREER,', 'a project.'], profileTitle: ['JOURNEY', '& numbers.'], hlTitle: ['MOMENTS THAT', 'matter.'], legalTop: { privacy: 'PRIVACY', cookies: 'COOKIE' }, legalAccent: { privacy: 'policy.', cookies: 'policy.' }, igFollow: 'Follow on Instagram',
  },
} as const;
export const t = (lang: Lang) => UI[lang];
