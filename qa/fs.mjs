import { chromium } from 'playwright';
const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
await p.goto('http://localhost:4321/',{waitUntil:'networkidle'});
console.log(await p.$$eval('.section-bar h2,.section-intro h2,.about-title',els=>els.map(e=>e.textContent.trim().slice(0,22)+' '+getComputedStyle(e).fontSize+' '+getComputedStyle(e).fontFamily.slice(0,14))));
await b.close();
