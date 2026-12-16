import fs from 'fs';const j=JSON.parse(fs.readFileSync(process.argv[2]));const a=j.audits;
const l=a['largest-contentful-paint-element'].details.items;console.log(l[0].items[0].node.snippet.slice(0,160));
console.log(l[1]?.items.map(i=>i.phase+' '+Math.round(i.timing)).join(' | '));
console.log(a['network-requests'].details.items.filter(i=>i.transferSize>30000).map(i=>[i.url.split('/').pop().slice(0,40),Math.round(i.transferSize/1024)+'KB',Math.round(i.networkRequestTime)+'→'+Math.round(i.networkEndTime)].join(' ')).join('\n'));
console.log('blocking',JSON.stringify(a['render-blocking-insight']?.details?.items?.map(i=>[i.url.split('/').pop(),i.wastedMs])));
