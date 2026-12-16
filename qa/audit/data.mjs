import fs from 'fs';import path from 'path';
const dir='src/content/atletas';const rows=[];
const get=(t,k)=>{const m=t.match(new RegExp('^'+k+':\\s*(.*)$','m'));return m?m[1].replace(/^"|"$/g,'').trim():''};
for(const f of fs.readdirSync(dir)){const t=fs.readFileSync(path.join(dir,f),'utf8');const fm=t.split('---')[1];const body=t.split('---').slice(2).join('---');
const bioEn=(fm.match(/bioEn:\s*\|\n([\s\S]*?)(?=\n\w+:|$)/)||[,''])[1];
const all=body+'\n'+bioEn;
const o={f,name:get(fm,'name'),pos:get(fm,'position'),club:get(fm,'club'),birth:get(fm,'birthDate'),h:get(fm,'height'),foot:get(fm,'foot'),pub:get(fm,'published'),status:get(fm,'status'),countries:get(fm,'countries'),
 bioPtLen:body.trim().length,bioEnLen:bioEn.trim().length,
 highlights:(fm.match(/^\s+- title:/gm)||[]).length,
 heights:[...new Set([...all.matchAll(/\b(1[,.]\d{2})\s*m\b|(\d{3})\s*cm/g)].map(m=>m[0]))],
 seasons:[...new Set([...all.matchAll(/20\d\d\/\d\d/g)].map(m=>m[0]))],
 years:[...new Set([...all.matchAll(/\b(19[89]\d|200\d)\b/g)].map(m=>m[0]))],
 posWords:[...new Set([...all.matchAll(/m[ée]dio (?:defensivo|ofensivo|centro)|(?:defensive|attacking|central) midfielder|extremo|ponta de lança|avançado|defesa central|lateral|guarda-redes|striker|winger|goalkeeper/gi)].map(m=>m[0].toLowerCase()))],
 placeholder:/em breve|coming soon/i.test(all),
 photo:/photo:/.test(fm),links:(fm.match(/transfermarkt|zerozero|instagram/g)||[]).length,
 videos:[...fm.matchAll(/url:\s*"([^"]+)"/g)].map(m=>m[1]).filter(u=>/youtu/.test(u))};
rows.push(o);}
fs.writeFileSync('docs/qa/phase-01/reports/athletes-data.json',JSON.stringify(rows,null,1));
console.log('n',rows.length);
for(const r of rows)console.log([r.f.replace('.md',''),r.pub,r.pos,r.club||'-',r.birth,r.h,'bio',r.bioPtLen,r.bioEnLen,'hl',r.highlights,'H:'+r.heights.join('/'),'S:'+r.seasons.join('/'),'Y:'+r.years.join('/'),'P:'+r.posWords.join('/'),r.placeholder?'PLACEHOLDER':''].join(' ; '));
const dup=(k)=>{const m={};rows.forEach(r=>{(m[r[k]]=m[r[k]]||[]).push(r.f)});return Object.entries(m).filter(e=>e[0]&&e[1].length>1)};
console.log('dup names',dup('name'));
const v={};rows.forEach(r=>r.videos.forEach(u=>(v[u]=v[u]||[]).push(r.f)));console.log('dup videos',Object.entries(v).filter(e=>e[1].length>1));
