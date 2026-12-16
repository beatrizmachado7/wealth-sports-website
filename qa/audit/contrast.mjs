import { chromium } from 'playwright';import { AxeBuilder } from '@axe-core/playwright';
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
for(const u of ['/atletas/anton-fisun/','/atletas/']){await p.goto('http://localhost:4321'+u,{waitUntil:'networkidle'});
const a=await new AxeBuilder({page:p}).withRules(['color-contrast']).options({resultTypes:['violations']}).analyze();
console.log(u,a.violations.length);for(const v of a.violations)for(const n of v.nodes.slice(0,3))console.log(u,n.target.join(' '),n.any[0]?.data?.fgColor,n.any[0]?.data?.bgColor,n.any[0]?.data?.contrastRatio,n.any[0]?.data?.fontSize);}
await b.close();
