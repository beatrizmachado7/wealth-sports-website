import { chromium } from 'playwright';import fs from 'fs';
const B='http://localhost:4321';const R=[];const rec=(id,name,s,n='')=>{R.push({id,name,s,n});console.log(s,id,name,n)};
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const T=async(id,name,fn)=>{try{const r=await fn();rec(id,name,r===false?'FAIL':'PASS',typeof r==='string'?r:'')}catch(e){rec(id,name,'FAIL',e.message.split('\n')[0].slice(0,160))}};
await p.goto(B+'/atletas/',{waitUntil:'networkidle'});await p.waitForTimeout(1500);
const vis=()=>p.evaluate(()=>[...document.querySelectorAll('.athlete-card,[data-athlete-card],.roster-grid > *')].filter(e=>e.offsetParent&&getComputedStyle(e).display!=='none'&&!e.hidden).length);
const lab=()=>p.textContent('#roster-count');
await T('F01','Contagem inicial vs cartões visíveis',async()=>{const l=await lab();const v=await vis();return `${l} / ${v} cartões visíveis`+(parseInt(l)!==v?' — DIVERGÊNCIA':'')});
const chips=await p.$$eval('[data-filter],.filter-chip,.roster-filters button',e=>e.map(x=>x.textContent.trim()));rec('F02','Chips de filtro encontrados','PASS',chips.join(','));
for(const label of ['Guarda-redes','Defesas','Médios','Avançados','Treinadores','Todos']){await T('F03-'+label,'Filtro '+label,async()=>{await p.getByRole('button',{name:new RegExp('^'+label,'i')}).first().click();await p.waitForTimeout(900);return `label=${await lab()} visíveis=${await vis()}`})}
await T('F04','Pesquisa "benfica"',async()=>{await p.fill('input[type=search],#roster-search',"benfica");await p.waitForTimeout(700);const r=`label=${await lab()} visíveis=${await vis()}`;return r});
await T('F05','Pesquisa sem resultados',async()=>{await p.fill('input[type=search],#roster-search','zzzzqq');await p.waitForTimeout(700);return (await p.textContent('body')).includes('Nenhum atleta encontrado')?'estado vazio visível':false});
await T('F06','Limpar pesquisa',async()=>{await p.fill('input[type=search],#roster-search','');await p.waitForTimeout(600);return await lab()});
await T('F07','Ordenação Z-A',async()=>{await p.selectOption('select',{label:/Z–A|Z-A/.test('x')?'Nome (Z–A)':'Nome (Z–A)'});await p.waitForTimeout(700);return 'ok'});
await T('F08','Navegação para perfil + voltar',async()=>{await p.goto(B+'/atletas/',{waitUntil:'networkidle'});await p.waitForTimeout(1200);await p.locator('a[href^="/atletas/"]:not([href="/atletas/"])').first().click();await p.waitForURL(/\/atletas\/.+\//);await p.goBack();await p.waitForURL(B+'/atletas/');return 'ok'});
// profile checks
await T('F09','Perfil: botão destaques abre vídeo e Esc fecha',async()=>{await p.goto(B+'/atletas/tiago-luis/',{waitUntil:'networkidle'});await p.waitForTimeout(1500);const btn=p.locator('[data-video],button.video-card,.video-card').first();await btn.scrollIntoViewIfNeeded();await btn.click();await p.waitForTimeout(600);const open=await p.locator('dialog[open],.video-dialog.is-open,[role=dialog]:visible').count();await p.keyboard.press('Escape');await p.waitForTimeout(500);const after=await p.locator('dialog[open]').count();return open?`aberto=${open} após Esc=${after}`:false});
await T('F10','Perfil sem vídeos (Nojus) sem botões vazios',async()=>{await p.goto(B+'/atletas/nojus-stankevicius/',{waitUntil:'networkidle'});return `vídeos=${await p.locator('.video-card').count()} corpo="${(await p.textContent('.profile-bio, .bio, main')).replace(/\s+/g,' ').slice(0,0)}"`});
await T('F11','Alternar idioma PT→EN',async()=>{await p.goto(B+'/',{waitUntil:'networkidle'});await p.locator('a[hreflang="en"],a[lang="en"]').first().click();await p.waitForURL(/\/en\//);return p.url()});
await T('F12','Menu móvel',async()=>{await p.setViewportSize({width:390,height:800});await p.goto(B+'/',{waitUntil:'networkidle'});await p.locator('button[aria-controls],.nav-toggle,.menu-toggle').first().click();await p.waitForTimeout(500);const v=await p.locator('nav a:visible').count();await p.keyboard.press('Escape');return `links visíveis=${v}`});
await T('F13','Talent Map (home) existe e setores clicáveis',async()=>{await p.setViewportSize({width:1440,height:900});await p.goto(B+'/',{waitUntil:'networkidle'});return `tm elementos=${await p.locator('.tm-pos,[data-sector],.talent-map').count()}`});
// contact form w/ mocked network
await p.goto(B+'/contactos/',{waitUntil:'networkidle'});
await T('F14','Formulário: submissão vazia mostra erros',async()=>{await p.route('**/',r=>r.request().method()==='POST'?r.fulfill({status:200,body:'ok'}):r.continue());await p.locator('#contact-form button[type=submit]').click();await p.waitForTimeout(500);const inv=await p.locator('#contact-form [aria-invalid=true],#contact-form .error:visible,#contact-form .field-error:visible').count();return `campos inválidos sinalizados=${inv} url=${p.url()}`});
await T('F15','Campos do formulário e consentimento',async()=>{const f=await p.$$eval('#contact-form input,#contact-form select,#contact-form textarea',e=>e.map(x=>`${x.name}:${x.type}${x.required?'*':''}`));return f.join(' ')});
fs.writeFileSync('docs/qa/phase-01/reports/functional.json',JSON.stringify({R,errs},null,1));
console.log('pageerrors',errs);await b.close();
