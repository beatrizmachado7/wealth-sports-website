/** Estrutura de navegação do Wealth Control (especificação §06). `fase` indica quando o módulo fica funcional; módulos por construir dizem-no abertamente. */
export type Mod = { id: string; label: string; group: string; icon: string; fase?: string; desc: string };

export const GROUPS = ['PRINCIPAL', 'GESTÃO DESPORTIVA', 'CONTEÚDOS', 'SISTEMA'] as const;

export const MODULES: Mod[] = [
  { id: 'visao-geral', label: 'Visão geral', group: 'PRINCIPAL', icon: 'home', desc: 'Resumo do conteúdo do website.' },
  { id: 'editor', label: 'Editor do website', group: 'PRINCIPAL', icon: 'edit', desc: 'Editar o website diretamente: clica num texto, fotografia, botão ou ícone.' },
  { id: 'atletas', label: 'Atletas', group: 'GESTÃO DESPORTIVA', icon: 'user', desc: 'Criar, editar e arquivar atletas.' },
  { id: 'treinadores', label: 'Treinadores', group: 'GESTÃO DESPORTIVA', icon: 'whistle', desc: 'Gerir os treinadores e o respetivo percurso.' },
  { id: 'clubes', label: 'Clubes', group: 'GESTÃO DESPORTIVA', icon: 'shield', desc: 'Biblioteca central de clubes e logótipos em PNG.' },
  { id: 'noticias', label: 'Notícias', group: 'CONTEÚDOS', icon: 'news', desc: 'Criar, editar e arquivar notícias em português e inglês.' },
  { id: 'highlights', label: 'Highlights', group: 'CONTEÚDOS', icon: 'play', desc: 'Vídeos de YouTube associados a atletas e treinadores.' },
  { id: 'fotografias', label: 'Fotografias', group: 'CONTEÚDOS', icon: 'image', desc: 'Biblioteca de fotografias e logótipos (só leitura).' },
  { id: 'equipa', label: 'Equipa', group: 'CONTEÚDOS', icon: 'team', desc: 'Membros da equipa Wealth.' },
  { id: 'parceiros', label: 'Parceiros', group: 'CONTEÚDOS', icon: 'handshake', desc: 'Parceiros e respetivos logótipos.' },
  { id: 'traducoes', label: 'Traduções', group: 'CONTEÚDOS', icon: 'globe', desc: 'O que falta traduzir para inglês.' },
  { id: 'contactos', label: 'Contactos', group: 'CONTEÚDOS', icon: 'mail', desc: 'Onde ver os pedidos recebidos pelo formulário do website.' },
  { id: 'historico', label: 'Histórico', group: 'SISTEMA', icon: 'clock', desc: 'Quem publicou o quê e quando (com ligação ao commit no GitHub).' },
  { id: 'utilizadores', label: 'Utilizadores', group: 'SISTEMA', icon: 'users', desc: 'Quem pode entrar no painel e com que perfil.' },
  { id: 'definicoes', label: 'Definições', group: 'SISTEMA', icon: 'cog', desc: 'Contactos, morada, descrição e SEO da agência. As redes sociais editam-se no editor, clicando nos ícones.' },
];
