import { chromium } from 'playwright';import { AxeBuilder } from '@axe-core/playwright';
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
for(const [u,wait] of [['/atletas/anton-fisun/',300],['/atletas/anton-fisun/',3000],['/servicos/',300],['/servicos/',3000]]){
await p.goto('http://localhost:4321'+u,{waitUntil:'networkidle'});await p.waitForTimeout(wait);
await p.setViewportSize({width:1920,height:900});await p.setViewportSize({width:1440,height:900});await p.waitForTimeout(wait);
const a=await new AxeBuilder({page:p}).withRules(['color-contrast']).analyze();
console.log(u,wait,a.violations.flatMap(v=>v.nodes.map(n=>n.target.join(' ')+' '+n.any[0]?.data?.contrastRatio+' fg '+n.any[0]?.data?.fgColor+' bg '+n.any[0]?.data?.bgColor)).slice(0,5));}
await b.close();
