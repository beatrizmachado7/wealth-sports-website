/**
 * Ordem dos atletas no site (página Atletas, Mapa de Talentos e navegação entre perfis). Fonte única: src/data/ordem-atletas.json,
 * gerida no painel em Atletas → «Ordenar atletas» (lista «ordem»). A lista «alas» só define a ordem dentro de ALAS, no Mapa de Talentos. Quem não estiver na lista vem depois, pela regra antiga (destacado, ordem, nome).
 */
export interface Ordenavel { id: string; name: string; order?: number; featured?: boolean }
export function sortAtletas<T>(items: T[], ordem: string[], get: (x: T) => Ordenavel): T[] {
  const pos = new Map(ordem.map((id, i) => [id, i]));
  const at = (id: string) => pos.get(id) ?? Number.MAX_SAFE_INTEGER;
  return [...items].sort((x, y) => {
    const a = get(x), b = get(y);
    return at(a.id) - at(b.id) || Number(b.featured ?? false) - Number(a.featured ?? false) || (a.order ?? 100) - (b.order ?? 100) || a.name.localeCompare(b.name, 'pt') || a.id.localeCompare(b.id);
  });
}
