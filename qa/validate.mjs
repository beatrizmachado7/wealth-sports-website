import {chromium} from '@playwright/test';
import fs from 'fs';
const lerp=(mn,mx,w)=>Math.min(mx,Math.max(mn,mn+(mx-mn)*(w-390)/1050));
const E={h1:w=>lerp(40,64,w),h2:w=>lerp(30,44,w),h3:w=>lerp(18,22,w),card:w=>lerp(16,18,w),news:w=>lerp(18,22,w),body:w=>lerp(15,16,w),small:w=>lerp(13,14,w)};
const INST=['/atletas/','/sobre/','/servicos/','/equipa/','/noticias/','/contactos/','/en/athletes/','/en/about/','/en/services/','/en/team/','/en/news/','/en/contact/'];
const LEGAL=['/privacidade/','/cookies/','/en/privacy/','/en/cookies/'];
const slugs=fs.readdirSync('src/content/atletas').map(f=>f.replace(/\.md$/,'')).filter(s=>fs.existsSync(`dist/atletas/${s}/index.html`));
const ROLES=[['H1 página','.page-hero h1','h1','Albertus Nova'],['H2 secção','main .section-bar h2, main .section-intro h2, main .contact-details h2','h2','Albertus Nova'],['H3 serviço','main .service-row h2, main .service-row h3','h3','Gotham'],['Nome atleta (cartão)','main .athlete-card h3, main .tm-card h3, main .tm-name','card','Gotham'],['Nome equipa','main .team-card h3','card','Gotham'],['Título notícia','main .news-card h2, main .news-card h3','news','Gotham'],['Título vídeo','main .video-card h3','h3','Gotham'],['Texto corrido','main .text-panel p, main .prose p:not(:first-child)','body','Gotham'],['Texto de apoio','main .service-row p, main .news-card p','small','Gotham']];
const b=await chromium.launch();const typ=['Página,Viewport,Componente,Tamanho esperado (px),Tamanho calculado (px),Família,Resultado'];
const lay=['Página,Viewport,Altura do topo (px),Posição do título x (px),Distância do título ao fundo do topo (px),Margem lateral esperada (px),Margem lateral real (px),Altura mínima esperada (px),Resultado'];
let fail=0,total=0;
for(const w of [1440,390,768,1920]){const p=await b.newPage({viewport:{width:w,height:900}});
 for(const path of ['/','/sobre/','/servicos/','/equipa/','/noticias/','/contactos/','/atletas/','/privacidade/','/en/','/en/news/']){await p.goto('http://localhost:4321'+path);await p.evaluate(()=>document.fonts.ready);
  for(const [name,sel,k,fam] of ROLES){const rows=await p.evaluate(s=>{const seen=new Map();[...document.querySelectorAll(s)].forEach(e=>{const c=getComputedStyle(e);seen.set(c.fontFamily.split(',')[0].replace(/"/g,'')+'|'+parseFloat(c.fontSize).toFixed(2),1)});return [...seen.keys()]},sel);
   for(const r of rows){const [f,s]=r.split('|');const ok=f===fam&&Math.abs(+s-E[k](w))<=.6;total++;if(!ok)fail++;typ.push(`${path},${w},${name},${E[k](w).toFixed(2)},${s},${f},${ok?'PASS':'FAIL'}`);}}}
 for(const path of [...INST,...LEGAL]){await p.goto('http://localhost:4321'+path);await p.waitForTimeout(200);
  const o=await p.evaluate(()=>{const h=document.querySelector('.page-hero').getBoundingClientRect(),t=document.querySelector('.page-hero h1').getBoundingClientRect();return {hh:h.height,x:t.left,pad:h.bottom-t.bottom}});
  const exp=Math.max(lerp(20,50,w),(w-1340)/2),legal=LEGAL.includes(path),minH=legal?lerp(240,290,w)*0+ (w>=1440?290:w>=390?240:240):lerp(360,460,w);
  const ok=Math.abs(o.x-exp)<=1&&o.hh+.5>=(legal?(w>=1024?290:240)-12:lerp(360,460,w));total++;if(!ok)fail++;
  lay.push(`${path},${w},${o.hh.toFixed(1)},${o.x.toFixed(1)},${o.pad.toFixed(1)},${exp.toFixed(1)},${o.x.toFixed(1)},${legal?'compacto':lerp(360,460,w).toFixed(1)},${ok?'PASS':'FAIL'}`);}
 for(const s of slugs){await p.goto(`http://localhost:4321/atletas/${s}/`);const v=await p.evaluate(()=>{const e=document.querySelector('.profile-name'),c=getComputedStyle(e);return {s:parseFloat(c.fontSize),f:c.fontFamily.split(',')[0].replace(/"/g,''),x:e.getBoundingClientRect().left,h:document.querySelector('.profile-hero').getBoundingClientRect().height}});
  const ok=Math.abs(v.s-E.h1(w))<=.6&&v.f==='Albertus Nova';total++;if(!ok)fail++;typ.push(`/atletas/${s}/,${w},Nome do atleta (perfil),${E.h1(w).toFixed(2)},${v.s.toFixed(2)},${v.f},${ok?'PASS':'FAIL'}`);}
 await p.close();}
fs.writeFileSync('docs/design-system/visual-consistency-correction/TYPOGRAPHY-COMPARISON.csv',typ.join('\n')+'\n');
fs.writeFileSync('docs/design-system/visual-consistency-correction/LAYOUT-COMPARISON.csv',lay.join('\n')+'\n');
console.log('verificações',total,'falhas',fail);await b.close();
