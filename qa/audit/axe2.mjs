import { chromium } from 'playwright';import { AxeBuilder } from '@axe-core/playwright';import fs from 'fs';
const routes=['/','/en/','/atletas/','/en/athletes/','/atletas/anton-fisun/','/atletas/tiago-luis/','/treinadores/antonio-oliveira/','/en/coaches/antonio-oliveira/','/servicos/','/en/services/','/sobre/','/equipa/','/noticias/','/contactos/','/en/contact/','/privacidade/','/cookies/','/en/privacy/','/en/404/','/contactos/obrigado/'];
const b=await chromium.launch();const out=[];
for(const w of [1440,390]){const c=await b.newContext({viewport:{width:w,height:900}});const p=await c.newPage();
for(const u of routes){const r=await p.goto('http://localhost:4321'+u,{waitUntil:'networkidle'});if(r.status()>=400){out.push({w,u,status:r.status()});continue}
await p.waitForTimeout(2500);
const a=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
out.push({w,u,v:a.violations.map(v=>({id:v.id,imp:v.impact,n:v.nodes.length,s:v.nodes[0].target.join(' ').slice(0,90),d:(v.nodes[0].any[0]?.message||'').slice(0,120)})),inc:a.incomplete.length});}
await c.close();}
fs.writeFileSync('docs/qa/phase-01-2a/reports/axe-stable-after.json',JSON.stringify(out,null,1));
out.forEach(o=>console.log(o.w,o.u,o.status||'',(o.v||[]).map(v=>v.id+'x'+v.n+' '+v.s+' '+v.d).join(' | ')));
await b.close();
