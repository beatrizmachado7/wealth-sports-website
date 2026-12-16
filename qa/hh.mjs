import {chromium} from '@playwright/test';
import fs from 'fs';
const b=await chromium.launch();const S='/tmp/claude-0/s/018013452570/scratchpad/sh/w/';fs.mkdirSync(S,{recursive:true});
const p=await b.newPage({viewport:{width:1440,height:900}});
const slugs=fs.readdirSync('src/assets/cutouts').map(f=>f.slice(0,-5));
for(const s of slugs){const kind=s==='antonio-oliveira'?'treinadores':'atletas';await p.goto(`http://localhost:4321/${kind}/${s}/`);await p.waitForTimeout(1800);await p.screenshot({path:S+s+'.png',clip:{x:0,y:44,width:1440,height:720}});}
const m=await b.newPage({viewport:{width:390,height:844}});await m.goto('http://localhost:4321/atletas/tiago-luis/');await m.waitForTimeout(2200);await m.screenshot({path:S+'_m.png'});
await b.close();console.log(slugs.length);
