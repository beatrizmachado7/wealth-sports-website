/**
 * Posições — fonte única. A base de dados guarda o rótulo PT (campos "position" e "otherPositions");
 * daqui saem a tradução EN, o grupo dos filtros e as bolinhas do Mapa de Talentos e do campo pequeno do perfil.
 */
export type GroupKey = 'Guarda-redes' | 'Defesas' | 'Alas' | 'Médios' | 'Extremos' | 'Avançados';

/** Bolinhas do campo (desenho aprovado a 28 dez 2026). Campo horizontal 105 × 68, ataque da esquerda para a direita:
 *  a «esquerda» do jogador é o topo do desenho. `pt`/`en` = sigla; o nome completo é o da posição com a mesma chave. */
export const SPOTS = [
  { key: 'GR', pt: 'GR', en: 'GK', x: 5.4, y: 34 },
  { key: 'LE', pt: 'LE', en: 'LB', x: 29.5, y: 8.9 },
  { key: 'DCE', pt: 'DCE', en: 'LCB', x: 22.7, y: 22.2 },
  { key: 'DCD', pt: 'DCD', en: 'RCB', x: 22.7, y: 45.8 },
  { key: 'LD', pt: 'LD', en: 'RB', x: 29.5, y: 59.1 },
  { key: 'LWB', pt: 'ALA', en: 'WB', x: 49, y: 5.6 },
  { key: 'RWB', pt: 'ALA', en: 'WB', x: 49, y: 62.4 },
  { key: 'MDC', pt: 'MD', en: 'DM', x: 43.5, y: 34 },
  { key: 'MC', pt: 'MC', en: 'CM', x: 52.7, y: 47.5 },
  { key: 'B2B', pt: 'B2B', en: 'B2B', x: 57.9, y: 22.2 },
  { key: 'MO', pt: 'MO', en: 'AM', x: 64.8, y: 35 },
  { key: 'EE', pt: 'EE', en: 'LW', x: 72.6, y: 6.8 },
  { key: 'ED', pt: 'ED', en: 'RW', x: 72.6, y: 61.2 },
  { key: 'AV', pt: 'AV', en: 'FW', x: 81.5, y: 27.3 },
  { key: 'PL', pt: 'PL', en: 'ST', x: 85.5, y: 40.8 },
] as const;
export type SpotKey = (typeof SPOTS)[number]['key'];

/** `spots` = bolinhas onde a posição aparece. As posições sem lado (Defesa Central, Lateral, Ala, Extremo) aparecem nos dois lados. */
export interface PositionDef { key: string; pt: string; en: string; group: GroupKey; spots: SpotKey[] }

export const POSITIONS: PositionDef[] = [
  { key: 'GR', pt: 'Guarda-Redes', en: 'Goalkeeper', group: 'Guarda-redes', spots: ['GR'] },
  { key: 'DC', pt: 'Defesa Central', en: 'Centre-back', group: 'Defesas', spots: ['DCE', 'DCD'] },
  { key: 'DCE', pt: 'Defesa Central Esquerdo', en: 'Left centre-back', group: 'Defesas', spots: ['DCE'] },
  { key: 'DCD', pt: 'Defesa Central Direito', en: 'Right centre-back', group: 'Defesas', spots: ['DCD'] },
  { key: 'L', pt: 'Lateral', en: 'Full-back', group: 'Defesas', spots: ['LE', 'LD'] },
  { key: 'LE', pt: 'Lateral Esquerdo', en: 'Left-back', group: 'Defesas', spots: ['LE'] },
  { key: 'LD', pt: 'Lateral Direito', en: 'Right-back', group: 'Defesas', spots: ['LD'] },
  { key: 'WB', pt: 'Ala', en: 'Wing-back', group: 'Alas', spots: ['LWB', 'RWB'] },
  { key: 'LWB', pt: 'Ala Esquerdo', en: 'Left wing-back', group: 'Alas', spots: ['LWB'] },
  { key: 'RWB', pt: 'Ala Direito', en: 'Right wing-back', group: 'Alas', spots: ['RWB'] },
  { key: 'MDC', pt: 'Médio Defensivo', en: 'Defensive midfielder', group: 'Médios', spots: ['MDC'] },
  { key: 'MC', pt: 'Médio Centro', en: 'Central midfielder', group: 'Médios', spots: ['MC'] },
  { key: 'B2B', pt: 'Box-to-Box', en: 'Box-to-box', group: 'Médios', spots: ['B2B'] },
  { key: 'M', pt: 'Médio', en: 'Midfielder', group: 'Médios', spots: ['MC'] },
  { key: 'MO', pt: 'Médio Ofensivo', en: 'Attacking midfielder', group: 'Médios', spots: ['MO'] },
  { key: 'E', pt: 'Extremo', en: 'Winger', group: 'Extremos', spots: ['EE', 'ED'] },
  { key: 'EE', pt: 'Extremo Esquerdo', en: 'Left winger', group: 'Extremos', spots: ['EE'] },
  { key: 'ED', pt: 'Extremo Direito', en: 'Right winger', group: 'Extremos', spots: ['ED'] },
  { key: 'AV', pt: 'Avançado', en: 'Forward', group: 'Avançados', spots: ['AV'] },
  { key: 'PL', pt: 'Ponta de Lança', en: 'Striker', group: 'Avançados', spots: ['PL'] },
];
export const POSITION_LABELS = POSITIONS.map((p) => p.pt) as [string, ...string[]];
export const positionOf = (pt?: string) => POSITIONS.find((p) => p.pt.toLowerCase() === (pt ?? '').trim().toLowerCase());
export const positionLabel = (lang: 'pt' | 'en', pt?: string) => { const p = positionOf(pt); return p ? p[lang] : pt ?? ''; };
export const spotsOf = (pt?: string): readonly SpotKey[] => positionOf(pt)?.spots ?? [];
/** Grupos (filtros da página Atletas) de um atleta: o da posição 1 em primeiro lugar, depois os das posições 2 e 3. */
export const gruposDe = (d: { position?: string; otherPositions?: string[]; group?: string }): string[] => [...new Set([positionOf(d.position)?.group ?? d.group, ...(d.otherPositions ?? []).map((p) => positionOf(p)?.group)].filter((g): g is GroupKey => !!g))];
