import { chromium } from 'playwright';
const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
await p.goto('http://localhost:4321/',{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
const q=async(sel)=>p.$eval(sel,e=>{const s=getComputedStyle(e);return `${s.fontFamily.split(',')[0]} ${s.fontSize}/${s.lineHeight} w${s.fontWeight} ls${s.letterSpacing}`}).catch(()=>'n/d');
for(const s of ['.hero h1','.section-bar h2','.about-title','.closing-cta h2','.tm-name','.tm-pos','.tm-club','.service-row h3','.news-card h3','.feature-about .right p','.news-card p','.shell']) console.log(s,'|',await q(s));
console.log('shell width',await p.$eval('.shell',e=>e.getBoundingClientRect().width),'padding sec',await p.$eval('.section',e=>getComputedStyle(e).paddingTop));
await b.close();
