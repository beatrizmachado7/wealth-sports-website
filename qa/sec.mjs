import { chromium } from 'playwright';
const [w='1440']=process.argv.slice(2);
const b=await chromium.launch();const c=await b.newContext({viewport:{width:+w,height:900},isMobile:+w<800,hasTouch:+w<800});const p=await c.newPage();
await p.goto('http://localhost:4321/',{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
for(const [n,sel] of [['map','.talent-section'],['video','.video-section'],['serv','.section--dim'],['news','.news-grid']]){
 const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();await p.waitForTimeout(1800);
 await p.evaluate(s=>{document.querySelector('.site-header').style.position='absolute'},0);
 await el.screenshot({path:`/tmp/q/${n}-${w}.jpg`,type:'jpeg',quality:70});}
await b.close();
