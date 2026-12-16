import re,sys
KEYS=('page-hero','compact-hero','long-hero','dir-hero','hero--dir','hero-fade')
def strip(css):
    cm=[]
    def sc(m): cm.append(m.group(0)); return f'\x00{len(cm)-1}\x00'
    css=re.sub(r'/\*.*?\*/',sc,css,flags=re.S)
    def rule(m):
        sel,body=m.group(1),m.group(2)
        if sel.strip().startswith('@') or sel.strip() in('from','to') or re.match(r'^\s*\d+%',sel): return m.group(0)
        parts=[p for p in sel.split(',')]
        keep=[p for p in parts if not any(k in p for k in KEYS)]
        if len(keep)==len(parts): return m.group(0)
        if not keep: return ''
        lead=re.match(r'\s*',sel).group(0)
        return lead+','.join(k.strip() for k in keep)+'{'+body+'}'
    css=re.sub(r'([^{}]+)\{([^{}]*)\}',rule,css)
    css=re.sub(r'@media[^{}]*\{\s*\}','',css)
    css=re.sub(r'\x00(\d+)\x00',lambda m:cm[int(m.group(1))],css)
    return css
for f in sys.argv[1:]:
    s=open(f).read()
    if f.endswith('system.css'): s=s.replace(':not(.hero--dir)','')
    n=strip(s); open(f,'w').write(n); print(f,len(s),'->',len(n))
