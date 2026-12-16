import { chromium } from 'playwright';
const base=process.argv[2];const N=+process.argv[3]||20;
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});const p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,90)));p.on('console',m=>m.type()==='error'&&errs.push('console:'+m.text().slice(0,90)));
await p.goto(base+'/atletas/',{waitUntil:'networkidle'});await p.waitForTimeout(1200);
let done=0;
for(let i=0;i<N;i++){
  const cards=p.locator('.athlete-card:visible');const n=await cards.count();
  const card=cards.nth(i%Math.min(n,8));await card.scrollIntoViewIfNeeded();
  const mode=i%4;
  await card.click({noWaitAfter:true});
  if(mode===0){await p.waitForURL(/\/atletas\/.+\//);await p.waitForTimeout(900);await p.goBack().catch(()=>{});}
  else if(mode===1){await p.waitForTimeout(80);await p.goBack().catch(()=>{});}          // volta rápida a meio da transição
  else if(mode===2){await p.waitForURL(/\/atletas\/.+\//);await p.goBack().catch(()=>{});await p.waitForTimeout(30);await p.goForward().catch(()=>{});await p.waitForTimeout(100);await p.goBack().catch(()=>{});}
  else {await p.waitForTimeout(200);await p.locator('a[href="/atletas/"]').first().click({noWaitAfter:true}).catch(()=>{});await p.waitForTimeout(150);}
  await p.waitForLoadState('load').catch(()=>{});await p.waitForTimeout(900);
  if(!/\/atletas\/$/.test(p.url()))await p.goto(base+'/atletas/',{waitUntil:'networkidle'});
  await p.waitForTimeout(400);done++;
}
console.log(base,'sequências',done,'erros',errs.length,[...new Set(errs)]);
await b.close();
