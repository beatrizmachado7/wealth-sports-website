/**
 * Perfil individual (desenho v6, dez 2026): larguras das letras (em), para o nome caber sempre numa linha, por mais comprido que seja.
 * Nome próprio em Albertus Nova Bold (maiúsculas) e apelido em Albertus MT Italic, 15 % maior.
 */
const BOLD: Record<string, number> = {A:.81,B:.62,C:.75,D:.78,E:.57,F:.54,G:.84,H:.81,I:.33,J:.39,K:.76,L:.54,M:1.00,N:.91,O:.95,P:.61,Q:.95,R:.67,S:.56,T:.65,U:.81,V:.80,W:1.04,X:.74,Y:.64,Z:.61};
const ITALIC: Record<string, number> = {A:.56,B:.46,C:.51,D:.57,E:.45,F:.43,G:.60,H:.61,I:.30,J:.31,K:.51,L:.41,M:.75,N:.66,O:.68,P:.46,Q:.68,R:.47,S:.45,T:.46,U:.62,V:.54,W:.69,X:.50,Y:.51,Z:.48,a:.41,b:.44,c:.35,d:.44,e:.36,f:.29,g:.40,h:.43,i:.23,j:.24,k:.39,l:.24,m:.62,n:.43,o:.44,p:.43,q:.44,r:.31,s:.32,t:.27,u:.43,v:.38,w:.50,x:.39,y:.39,z:.35};
const soma = (t: string, m: Record<string, number>) => [...t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((s, c) => s + (m[c] ?? (c === ' ' ? .25 : .6)), 0);
export const larguraNome = (nome: string, apelido: string) => Math.max(soma(nome.toUpperCase(), BOLD), soma(apelido, ITALIC) * 1.15);
