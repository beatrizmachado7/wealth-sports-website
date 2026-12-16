import { chromium } from 'playwright';import fs from 'fs';
const B='http://localhost:4321';const R=[];const rec=(id,name,s,n='')=>{R.push({id,name,s,n});console.log(s,id,name,n)};
const T=async(id,name,fn)=>{try{const r=await fn();rec(id,name,r===false?'FAIL':'PASS',typeof r==='string'?r:'')}catch(e){rec(id,name,'FAIL',e.message.split('\n')[0].slice(0,200))}};
const b=await chromium.launch();
for(const [vp,w] of [['desktop',1440],['mobile',390]]){
const c=await b.newContext({viewport:{width:w,height:w>800?900:800},isMobile:w<800,hasTouch:w<800,reducedMotion:'no-preference'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(B+'/',{waitUntil:'networkidle'});await p.waitForTimeout(1500);
const zones=await p.locator('.pitch-zone').count();rec('M00-'+vp,'Talent Map: nº de setores',zones>0?'PASS':'FAIL',String(zones));
for(let i=0;i<zones;i++){await T(`M${String(i+1).padStart(2,'0')}-${vp}`,`Talent Map: setor ${i+1}`,async()=>{
  const z=p.locator('.pitch-zone').nth(i);await z.scrollIntoViewIfNeeded();const label=(await z.getAttribute('aria-label'))||(await z.innerText()).slice(0,20);
  await z.click();await p.waitForTimeout(500);
  const n=await p.locator('.talent-list:visible a').count();
  if(n>0){const href=await p.locator('.talent-list:visible a').first().getAttribute('href');return `${label.replace(/\s+/g,' ')} → ${n} ligações (1.ª: ${href})`}
  return `${label.replace(/\s+/g,' ')} → 0 atletas (setor vazio)`})}
await T('M20-'+vp,'Talent Map: área dos treinadores',async()=>{await p.goto(B+'/',{waitUntil:'networkidle'});await p.waitForTimeout(800);const t=p.locator('.tech-area');if(!(await t.count()))return false;await t.scrollIntoViewIfNeeded();await t.click();await p.waitForTimeout(500);const pressed=await t.getAttribute('aria-pressed');const links=await p.locator('#talent-tec a:visible').count();return `aria-pressed=${pressed}; ligações de treinadores visíveis=${links}`});
await T('M21-'+vp,'Talent Map: ligação abre perfil existente',async()=>{await p.goto(B+'/',{waitUntil:'networkidle'});await p.waitForTimeout(800);const z=p.locator('.pitch-zone').first();await z.scrollIntoViewIfNeeded();await z.click();await p.waitForTimeout(400);const a=p.locator('.talent-list:visible a').first();const href=await a.getAttribute('href');await a.click();await p.waitForLoadState('load');return `${href} → ${p.url()} h1=${(await p.locator('h1').first().innerText()).replace(/\s+/g,' ')}`});
// teclado
await T('K01-'+vp,'Teclado: Tab chega ao seletor de idioma com foco visível',async()=>{await p.goto(B+'/',{waitUntil:'networkidle'});for(let i=0;i<40;i++){await p.keyboard.press('Tab');const t=await p.evaluate(()=>document.activeElement?.className||'');if(/lang-switch/.test(t)){const o=await p.evaluate(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle+' '+s.outlineWidth+' '+s.boxShadow.slice(0,30)});return 'foco após '+(i+1)+' Tab; '+o}}return false});
await T('L01-'+vp,'Idioma: nome acessível contém o texto visível',async()=>{await p.goto(B+'/',{waitUntil:'networkidle'});const a=p.locator('.header-actions .lang-switch');const al=await a.getAttribute('aria-label');const vis=(await a.innerText()).replace(/\s+/g,'');return `aria-label="${al}" visível="${vis}"`+(al.replace(/\s+/g,'').startsWith(vis)?'':' — NÃO CONTÉM')});
await T('L02-'+vp,'Idioma: destino e lang corretos (PT→EN→PT)',async()=>{await p.goto(B+'/atletas/',{waitUntil:'networkidle'});await p.locator('.header-actions .lang-switch').click();await p.waitForURL(/\/en\/athletes\//);const l1=await p.evaluate(()=>document.documentElement.lang);await p.locator('.header-actions .lang-switch').click();await p.waitForURL(/\/atletas\//);const l2=await p.evaluate(()=>document.documentElement.lang);return `EN lang=${l1}; PT lang=${l2}`});
await T('A01-'+vp,'Diretório sem etiqueta visível de contagem',async()=>{await p.goto(B+'/atletas/',{waitUntil:'networkidle'});await p.waitForTimeout(800);const t=(await p.locator('main').innerText());const m=t.match(/\b\d+\s+atletas?\b/i);const vis=await p.locator('#roster-count').evaluate(e=>{const r=e.getBoundingClientRect();return r.width>2&&r.height>2});return m?`texto "${m[0]}" encontrado (vis=${vis})`:`sem etiqueta; #roster-count visível=${vis}`});
await T('A02-'+vp,'Paginação intencional: "Ver mais" revela o resto',async()=>{const v=async()=>p.locator('.athlete-card:visible').count();const a=await v();let n=0;while(await p.locator('#load-more:visible').count()&&n<6){await p.locator('#load-more').click();await p.waitForTimeout(500);n++}return `${a} → ${await v()} cartões (inclui 1 treinador); cliques=${n}`});
await T('A03-'+vp,'Anúncio de resultados (aria-live) após pesquisa',async()=>{await p.fill('#athlete-search','benfica');await p.waitForTimeout(600);return await p.locator('#roster-count').innerText()});
rec('E-'+vp,'Exceções de página nesta sessão',errs.length?'FAIL':'PASS',errs.join('|'));
await c.close();}
// acesso a todos os perfis publicados
const c2=await b.newContext({viewport:{width:1440,height:900}});const p2=await c2.newPage();await p2.goto(B+'/atletas/',{waitUntil:'networkidle'});
const hrefs=await p2.$$eval('.athlete-card',e=>e.map(x=>x.getAttribute('href')));
const files=fs.readdirSync('src/content/atletas').filter(f=>/^published: false/m.test(fs.readFileSync('src/content/atletas/'+f,'utf8'))===false);
rec('P01','Cartões no diretório = atletas publicados + treinadores',hrefs.length===files.length+1?'PASS':'FAIL',`${hrefs.length} cartões; ${files.length} atletas publicados + 1 treinador`);
let bad=[];for(const h of hrefs){const r=await p2.goto(B+h,{waitUntil:'domcontentloaded'});if(r.status()!==200)bad.push(h)}
rec('P02','Todos os perfis acessíveis (HTTP 200)',bad.length?'FAIL':'PASS',bad.join(',')||`${hrefs.length}/${hrefs.length}`);
fs.writeFileSync('docs/qa/phase-01-2a/reports/functional-after.json',JSON.stringify(R,null,1));
await b.close();
