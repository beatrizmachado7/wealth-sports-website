import {chromium} from '@playwright/test';
import fs from 'fs';
const routes=['/','/atletas/','/atletas/anton-fisun/','/atletas/arnas-voitinovicius/','/atletas/artiom-sankin/','/treinadores/','/sobre/','/servicos/','/equipa/','/noticias/','/contactos/','/privacidade/','/cookies/','/en/','/en/athletes/','/en/about/','/en/services/','/en/team/','/en/news/','/en/contact/','/en/privacy/','/en/cookies/'];
const b=await chromium.launch();const out={};
for(const W of [1440,390]){const p=await b.newPage({viewport:{width:W,height:900}});
 for(const r of routes){const res=await p.goto('http://localhost:4321'+r);if(!res||res.status()>=400){out[W+r]='HTTP '+(res&&res.status());continue;}
  await p.waitForTimeout(500);
  out[W+r]=await p.evaluate(()=>{const g=(el)=>{if(!el)return null;const c=getComputedStyle(el),r=el.getBoundingClientRect();return {t:(el.textContent||'').trim().slice(0,24),f:c.fontFamily.split(',')[0].replace(/"/g,''),s:c.fontSize,w:c.fontWeight,lh:c.lineHeight,ls:c.letterSpacing,x:Math.round(r.left),wd:Math.round(r.width),y:Math.round(r.top+scrollY),h:Math.round(r.height)}};
  const q=s=>document.querySelector(s);
  const hero=q('.page-hero,.hero,.profile-hero');
  return {h1:g(q('h1')),h2:g(q('main h2')),h3:g(q('main h3')),p:g(q('main p')),shell:g(q('main .shell')),hero:hero?{h:Math.round(hero.getBoundingClientRect().height)}:null,btn:g(q('main .action')),hdr:g(q('.site-header')),ftr:g(q('footer')),ovf:document.documentElement.scrollWidth>innerWidth}});}
 await p.close();}
fs.writeFileSync('qa/audit.json',JSON.stringify(out,null,1));
for(const k in out){const o=out[k];if(typeof o==='string'){console.log(k,o);continue;}console.log(k.padEnd(34),'h1',o.h1?`${o.h1.f}/${o.h1.s}/${o.h1.w}/x${o.h1.x}/y${o.h1.y}`:'-','|h2',o.h2?`${o.h2.f}/${o.h2.s}`:'-','|h3',o.h3?`${o.h3.f}/${o.h3.s}`:'-','|p',o.p?`${o.p.s}/${o.p.lh}`:'-','|shell',o.shell?`${o.shell.x}/${o.shell.wd}`:'-','|hero',o.hero?o.hero.h:'-','|ovf',o.ovf);}
await b.close();
