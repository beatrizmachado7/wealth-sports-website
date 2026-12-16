#!/bin/bash
# uso: lh.sh <url-path> <nome> <mobile|desktop> <n>  -> mediana de n execuções
cd /home/claude/wealth-clean; OUT=${OUT:-docs/qa/phase-01-2a/reports}
for i in $(seq 1 $4); do
 P=""; [ "$3" = desktop ] && P="--preset=desktop"
 timeout 120 npx -y lighthouse@12 "http://localhost:${PORT:-4321}$1" $P --only-categories=performance --chrome-flags="--headless=new --no-sandbox" --output=json --output-path=$OUT/lh-$2-$3-$i.json --quiet >/dev/null 2>&1
done
node -e '
const fs=require("fs");const r=[];for(let i=1;i<='$4';i++){const j=JSON.parse(fs.readFileSync("'$OUT'/lh-'$2'-'$3'-"+i+".json"));const a=j.audits;r.push({s:Math.round(j.categories.performance.score*100),lcp:a["largest-contentful-paint"].numericValue/1000,cls:a["cumulative-layout-shift"].numericValue,fcp:a["first-contentful-paint"].numericValue/1000,tbt:a["total-blocking-time"].numericValue,kb:a["total-byte-weight"].numericValue/1024})}
const med=k=>r.map(x=>x[k]).sort((a,b)=>a-b)[Math.floor(r.length/2)];
console.log("'$2' '$3'","n="+r.length,"score",r.map(x=>x.s).join("/"),"med LCP",med("lcp").toFixed(2),"CLS",med("cls").toFixed(3),"FCP",med("fcp").toFixed(2),"TBT",Math.round(med("tbt")),"KB",Math.round(med("kb")))'
