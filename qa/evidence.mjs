import {chromium} from '@playwright/test';
const B=await chromium.launch();
const PAGES=[['home','/'],['atletas','/atletas/'],['agencia','/sobre/'],['servicos','/servicos/'],['equipa','/equipa/'],['noticias','/noticias/'],['contactos','/contactos/'],['perfil-tiago-luis','/atletas/tiago-luis/'],['perfil-vitor-sao-bento','/atletas/vitor-sao-bento/'],['perfil-nojus-stankevicius','/atletas/nojus-stankevicius/'],['perfil-antonio-oliveira','/treinadores/antonio-oliveira/']];
const D='docs/design-system/visual-consistency-correction/screenshots/';
for(const [env,base] of [['before','http://localhost:4322'],['after','http://localhost:4321']]){
 for(const [W,H,tag] of [[1440,900,'desktop'],[390,844,'mobile']]){
  const ctx=await B.newContext({viewport:{width:W,height:H}});const p=await ctx.newPage();
  for(const [n,u] of PAGES){await p.goto(base+u);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(3500);
   await p.screenshot({path:`${D}${env}/${n}-${tag}.png`});}
  await ctx.close();}}
await B.close();
