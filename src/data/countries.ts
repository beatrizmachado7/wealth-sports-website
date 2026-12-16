/**
 * Países — fonte única (código ISO 3166-1 alfa-2 → nomes localizados + bandeira SVG local).
 * Os atletas guardam só os códigos (campo "countries", vários se houver dupla nacionalidade).
 * A bandeira é um SVG simplificado (proporção 3:2), sem emojis. Sem bandeira → mostra só o nome.
 */
export interface CountryDef { code: string; pt: string; en: string; flag?: string }
const F = (inner: string) => `<svg viewBox="0 0 30 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${inner}</svg>`;
export const COUNTRIES: Record<string, CountryDef> = {
  PT: { code: 'PT', pt: 'Portugal', en: 'Portugal', flag: F('<rect width="30" height="20" fill="#d4212b"/><rect width="12" height="20" fill="#0a6b3a"/><circle cx="12" cy="10" r="3.6" fill="#f5c400"/><circle cx="12" cy="10" r="2.1" fill="#fff"/><circle cx="12" cy="10" r="1.1" fill="#d4212b"/>') },
  LT: { code: 'LT', pt: 'Lituânia', en: 'Lithuania', flag: F('<rect width="30" height="7" fill="#f2b705"/><rect y="6.67" width="30" height="6.67" fill="#046a38"/><rect y="13.33" width="30" height="6.67" fill="#c1272d"/>') },
  BR: { code: 'BR', pt: 'Brasil', en: 'Brazil', flag: F('<rect width="30" height="20" fill="#079b3a"/><path d="M15 2.4 27 10 15 17.6 3 10z" fill="#fedf00"/><circle cx="15" cy="10" r="4.1" fill="#1f3e8f"/>') },
  UA: { code: 'UA', pt: 'Ucrânia', en: 'Ukraine', flag: F('<rect width="30" height="10" fill="#2f6bd0"/><rect y="10" width="30" height="10" fill="#ffd500"/>') },
  CA: { code: 'CA', pt: 'Canadá', en: 'Canada', flag: F('<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#d52b1e"/><rect x="22.5" width="7.5" height="20" fill="#d52b1e"/><path d="M15 4l1.5 3 2-.8-.7 4.2 2.2-1.6.5 1.4 1.6-.2-1.6 4.1h-3.2l.4 2.3-1.1-.3v2.6h-1.2v-2.6l-1.1.3.4-2.3H11l-1.6-4.1 1.6.2.5-1.4 2.2 1.6-.7-4.2 2 .8z" fill="#d52b1e"/>') },
  ES: { code: 'ES', pt: 'Espanha', en: 'Spain' },
  FR: { code: 'FR', pt: 'França', en: 'France' },
  AO: { code: 'AO', pt: 'Angola', en: 'Angola' },
  CV: { code: 'CV', pt: 'Cabo Verde', en: 'Cape Verde' },
  MZ: { code: 'MZ', pt: 'Moçambique', en: 'Mozambique' },
  IT: { code: 'IT', pt: 'Itália', en: 'Italy' },
};
export const countryName = (lang: 'pt' | 'en', code: string) => COUNTRIES[code]?.[lang] ?? code;
/** Migração do campo antigo "nacionalidade" (adjetivo PT) → código ISO */
export const NATIONALITY_TO_ISO: Record<string, string> = { Portuguesa: 'PT', Lituana: 'LT', Brasileira: 'BR', Canadiana: 'CA', Ucraniana: 'UA', Espanhola: 'ES', Francesa: 'FR', Angolana: 'AO', 'Cabo-verdiana': 'CV', Moçambicana: 'MZ', Italiana: 'IT' };
