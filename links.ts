/**
 * Transfermarkt: o site usa sempre https://www.transfermarkt.com. Só muda o domínio (transfermarkt.pt e www.transfermarkt.pt);
 * caminho, ID, parâmetros e fragmento ficam exatamente iguais. Outros domínios (ex.: zerozero.pt) nunca são tocados.
 */
const PT = /^https?:\/\/(?:www\.)?transfermarkt\.pt(?=[/?#:]|$)(?::\d+)?/i;
export const linkTransfermarkt = (url: string): string => url.replace(PT, 'https://www.transfermarkt.com');
/** O mesmo, em todos os endereços dentro de um HTML (textos de notícias e biografias, rodapé, dados estruturados). */
export const htmlTransfermarkt = (html: string): string => html.replace(/https?:\/\/(?:www\.)?transfermarkt\.pt(?=[/?#"'&<\s\\)]|$)/gi, 'https://www.transfermarkt.com');
