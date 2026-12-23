/**
 * Posições — fonte única. A base de dados guarda o rótulo PT (campo "position");
 * daqui saem a tradução EN, o grupo do Mapa de Talentos, os filtros e as coordenadas
 * do campo tático (campo horizontal 105 × 68, ataque da esquerda para a direita:
 * "esquerda" do jogador = topo do desenho).
 */
export type GroupKey = 'Guarda-redes' | 'Defesas' | 'Alas' | 'Médios' | 'Avançados';
export interface PositionDef { key: string; pt: string; en: string; group: GroupKey; x: number; y: number }

export const POSITIONS: PositionDef[] = [
  { key: 'GR', pt: 'Guarda-Redes', en: 'Goalkeeper', group: 'Guarda-redes', x: 7, y: 34 },
  { key: 'DC', pt: 'Defesa Central', en: 'Centre-back', group: 'Defesas', x: 26, y: 34 },
  { key: 'LE', pt: 'Lateral Esquerdo', en: 'Left-back', group: 'Defesas', x: 28, y: 9 },
  { key: 'LD', pt: 'Lateral Direito', en: 'Right-back', group: 'Defesas', x: 28, y: 59 },
  { key: 'LWB', pt: 'Ala Esquerdo', en: 'Left wing-back', group: 'Alas', x: 45, y: 7 },
  { key: 'RWB', pt: 'Ala Direito', en: 'Right wing-back', group: 'Alas', x: 45, y: 61 },
  { key: 'MDC', pt: 'Médio Defensivo', en: 'Defensive midfielder', group: 'Médios', x: 42, y: 34 },
  { key: 'MC', pt: 'Médio Centro', en: 'Central midfielder', group: 'Médios', x: 52, y: 34 },
  { key: 'M', pt: 'Médio', en: 'Midfielder', group: 'Médios', x: 52, y: 34 },
  { key: 'MO', pt: 'Médio Ofensivo', en: 'Attacking midfielder', group: 'Médios', x: 68, y: 34 },
  { key: 'EE', pt: 'Extremo Esquerdo', en: 'Left winger', group: 'Avançados', x: 80, y: 9 },
  { key: 'ED', pt: 'Extremo Direito', en: 'Right winger', group: 'Avançados', x: 80, y: 59 },
  { key: 'PL', pt: 'Ponta de Lança', en: 'Striker', group: 'Avançados', x: 90, y: 34 },
  { key: 'AV', pt: 'Avançado', en: 'Forward', group: 'Avançados', x: 86, y: 34 },
];
export const POSITION_LABELS = POSITIONS.map((p) => p.pt) as [string, ...string[]];
export const positionOf = (pt?: string) => POSITIONS.find((p) => p.pt.toLowerCase() === (pt ?? '').trim().toLowerCase());
export const positionLabel = (lang: 'pt' | 'en', pt?: string) => { const p = positionOf(pt); return p ? p[lang] : pt ?? ''; };
