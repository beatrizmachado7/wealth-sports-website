import {chromium} from '@playwright/test';
const ROLES={
 h2:'main .section-bar h2, main .section-intro h2, main .contact-details h2, main .profile-summary h2, main .video-section h2',
 h3svc:'main .service-row h2, main .service-row h3',
 athlete:'main .athlete-card h3, main .tm-card h3, main .tm-name, main .athlete-card .card-name',
 team:'main .team-card h3',
 news:'main .news-card h2, main .news-card h3',
 video:'main .video-card h3, main .video-card h2',
 body:'main .text-panel p, main .prose p:not(:first-child), main .about-second p',
 small:'main .service-row p, main .news-card p, main .value-card p',
 btn:'main .action',
};
const routes=['/','/sobre/','/servicos/','/equipa/','/noticias/','/contactos/','/atletas/','/atletas/tiago-luis/','/privacidade/','/en/','/en/news/'];
const b=await chromium.launch();
for(const W of [1440,390]){const p=await b.newPage({viewport:{width:W,height:900}});
 const agg={};
 for(const r of routes){await p.goto('http://localhost:4321'+r);await p.waitForTimeout(300);
  const o=await p.evaluate((R)=>{const out={};for(const k in R){const els=[...document.querySelectorAll(R[k])];out[k]=[...new Set(els.map(e=>{const c=getComputedStyle(e);return c.fontFamily.split(',')[0].replace(/"/g,'')+'/'+Math.round(parseFloat(c.fontSize)*10)/10+'/'+c.fontWeight}))];}return out},ROLES);
  for(const k in o)for(const v of o[k]){(agg[k]??={})[v]??=[];agg[k][v].push(r)}}
 console.log('=== '+W);for(const k in agg){console.log(k.padEnd(8),Object.entries(agg[k]).map(([v,rs])=>v+' ['+rs.length+(rs.length<4?': '+rs.join(','):'')+']').join('  |  '))}
}
await b.close();
