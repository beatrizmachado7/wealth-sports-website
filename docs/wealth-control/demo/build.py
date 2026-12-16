import re,os,shutil,base64,subprocess,json
R='/home/claude/wealth-clean'; O='/home/claude/wealth-demo/out'
shutil.rmtree(O,ignore_errors=True); os.makedirs(O+'/site')
# bundles
subprocess.check_call(['npx','esbuild','/home/claude/wealth-demo/entry.ts','--bundle','--format=iife','--minify','--outfile=/home/claude/wealth-demo/app.js','--define:import.meta.env.DEV=true','--loader:.json=json'],cwd=R)
subprocess.check_call(['npx','esbuild',R+'/src/admin/agent.ts','--bundle','--format=iife','--minify','--outfile='+O+'/site/agent.js'],cwd=R)
# site snapshots
need=set()
for lang,src in [('pt','dist/index.html'),('en','dist/en/index.html')]:
    s=open(R+'/'+src).read()
    s=re.sub(r'<script type="module"[^>]*src="[^"]*"></script>','',s)
    s=re.sub(r'<script type="module">.*?</script>','',s,flags=re.S)
    s=re.sub(r'<script>(?!.*?application/json).*?</script>','',s,flags=re.S) if False else s
    s=re.sub(r'(["\'\s,(])/(_astro|fonts)/',r'\1\2/',s)
    s=s.replace('</body>','<script src="agent.js"></script></body>')
    for m in re.finditer(r'(?<![\w/])(?:_astro|fonts)/[^"\'\s,)>]+',s): need.add(m.group(0).split('?')[0])
    open(f'{O}/site/{lang}.html','w').write(s)
files=[]
mp={}
for i,r in enumerate(sorted(need,key=len,reverse=True)):
    mp[r]='a/%d.%s'%(i,r.rsplit('.',1)[-1])
for lang in ('pt','en'):
    h=open(f'{O}/site/{lang}.html').read()
    for r in sorted(mp,key=len,reverse=True): h=h.replace(r,mp[r])
    open(f'{O}/site/{lang}.html','w').write(h)
for r in sorted(need):
    p=R+'/dist/'+r
    if os.path.exists(p):
        os.makedirs(O+'/site/a',exist_ok=True); shutil.copy(p,O+'/site/'+mp[r]); files.append('site/'+mp[r])
files=['site/pt.html','site/en.html','site/agent.js']+files
json.dump(files,open('/home/claude/wealth-demo/files.json','w'))
# página principal
def b64(p): return base64.b64encode(open(p,'rb').read()).decode()
fonts=''.join(f"@font-face{{font-family:'{fam}';src:url(data:font/woff2;base64,{b64(R+'/public/fonts/'+f)}) format('woff2');font-weight:{w};font-style:{st};font-display:swap}}\n" for fam,f,w,st in [('Gotham','Gotham-Book.woff2',400,'normal'),('Gotham','Gotham-Bold.woff2',700,'normal'),('Albertus Nova','AlbertusNova-Bold.woff2',700,'normal'),('Albertus MT Std','AlbertusMTStd-Italic.woff2',400,'italic'),('Albertus MT Std','AlbertusMTStd-Light.woff2',300,'normal')])
css=open(R+'/src/admin/admin.css').read()
css=re.sub(r"@font-face\{[^}]*\}\n?",'',css)
logo=b64(R+'/src/assets/brand/wealth-logo-gold.png'); logow=b64(R+'/src/assets/brand/wealth-w-gold.png')
ast=open(R+'/src/pages/admin/index.astro').read()
body=ast[ast.index('<div class="shell" id="shell">'):ast.index('<script>import')]
body=body.replace('{logoFull.src}','"data:image/png;base64,'+logo+'"').replace('{logoW.src}','"data:image/png;base64,'+logow+'"')
html=f'''<title>Wealth Control demonstração</title>
<meta name="claude:search" content="Demonstração interativa do painel de administração Wealth Control da Wealth Sports Management: visão geral, editor visual do website com edição direta de textos e fotografias, estilos globais de tipografia e cores. Tudo funciona no navegador e nada é publicado.">
<style>{fonts}{css}
html,body{{height:100%;margin:0}}</style>
{body}
<script>{open('/home/claude/wealth-demo/app.js').read()}</script>
'''
open(O+'/index.html','w').write(html)
print(len(files),'ficheiros',os.path.getsize(O+'/index.html')//1024,'KB index')
