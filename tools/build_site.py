#!/usr/bin/env python3
"""Builds the static website from content/ (plain .txt posts + media). Run from the project root: python3 tools/build_site.py
Output: index.html, posts/, channel/, archive/, about/, contact/, search/, privacy/, terms/, search.json, sitemap.xml, feed.xml, robots.txt, 404.html.
Add a post = add a .txt file in content/posts/<channel>/ and run this again. Needs Pillow (thumbnails)."""
import os,re,json,glob,html,shutil,datetime
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT)
BASE='https://sawtulzilzal.github.io';E=html.escape;PER=24
CH={'sawtulzilzal':dict(name='Sawtul Zilzal',handle='sawtulzilzal',blurb='The main channel. Posts, photos and videos as published on Telegram.'),
    'nwo-archive':dict(name='Sawtul Zilzal (NWO Archive)',handle='SawtulZilzal0',blurb='The archive channel. Study documents shared as files.')}
TYPES=[('text','Text','Posts that are mainly written text.'),('photo','Photos','Posts with one or more photos.'),('video','Videos','Posts that had a video (video is on Telegram unless added here).'),('doc','Documents','Posts that shared a file such as a PDF or Word document.'),('quote','Quotes','Posts written as a quotation.'),('fwd','Forwarded','Posts forwarded from another channel or author.')]
def slugify(t):
    t=t.strip()
    if t.isascii():return re.sub(r'[^a-z0-9]+','-',t.lower()).strip('-') or 'general'
    import hashlib;return 'c-'+hashlib.md5(t.lower().encode('utf8')).hexdigest()[:8]   # Bangla names get a short ascii id so every URL stays plain ASCII
MON=['January','February','March','April','May','June','July','August','September','October','November','December']
def fdate(s):y,m,d=s[:10].split('-');return '%d %s %s'%(int(d),MON[int(m)-1],y)
def inline(t):
    t=E(t,quote=False)
    t=re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)',lambda m:'<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>'%(m.group(2),m.group(1)),t)
    t=re.sub(r'(?<!["=>])(https?://[^\s<)]+)',lambda m:'<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>'%(m.group(1),m.group(1)),t)
    t=re.sub(r'\*\*(.+?)\*\*',r'<strong>\1</strong>',t,flags=re.S);t=re.sub(r'(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?!\w)',r'<em>\1</em>',t,flags=re.S);return t
def render(body):
    out=[]
    for blk in re.split(r'\n\s*\n',body.strip()):
        L=blk.split('\n')
        if all(l.startswith('>') for l in L):out.append('<blockquote><p>%s</p></blockquote>'%inline('\n'.join(re.sub(r'^> ?','',l) for l in L)).replace('\n','<br>'))
        elif blk.strip():out.append('<p>%s</p>'%inline(blk).replace('\n','<br>'))
    return '\n'.join(out)
def plain(b):return re.sub(r'\s+',' ',re.sub(r'\*\*|(?<!\w)\*|\*(?!\w)|^> ?|\[([^\]]+)\]\([^)]*\)',lambda m:m.group(1) or '',b,flags=re.M)).strip()
def load():
    P=[]
    for ch in CH:
        for f in sorted(glob.glob('content/posts/%s/*.txt'%ch)):
            s=open(f,encoding='utf8').read();h,_,b=s.partition('\n---\n');H={};miss=[]
            for l in h.split('\n'):
                if ': ' in l or l.endswith(':'):
                    k,_,v=l.partition(':');v=v.strip()
                    if k=='missing':miss.append(v)
                    else:H[k]=v
            slug=os.path.basename(f)[:-4];ph=[x.strip() for x in H.get('photos','').split(',') if x.strip()];fl=[x.strip() for x in H.get('files','').split(',') if x.strip()]
            kind='Photo post' if ph else 'File post' if fl else ('Video post' if any(m.startswith('video') for m in miss) else 'Document post' if miss else 'Post')
            blks=re.split(r'\n\s*\n',b.strip())
            if H.get('title') and blks and '\n' not in blks[0] and plain(blks[0])==H['title'] and len(blks)>1:b='\n\n'.join(blks[1:])
            isq=bool(b.strip()) and all(all(l.startswith('>') for l in blk.split('\n')) for blk in re.split(r'\n\s*\n',b.strip()))
            pl=plain(b);t=H.get('title') or '%s · %s'%(kind,fdate(H['date']))
            P.append(dict(ch=ch,slug=slug,date=H['date'],title=t,hasT=bool(H.get('title')),body=b.strip(),plain=pl,photos=ph,files=fl,miss=miss,tags=[x.strip() for x in H.get('tags','').split(',') if x.strip()],cat=H.get('category','').strip(),types=[k for k,c in (('text',len(plain(b))>0 and not isq),('photo',bool(ph)),('video',any(m.startswith('video') for m in miss)),('doc',bool(fl) or any(not m.startswith('video') for m in miss)),('quote',isq),('fwd',bool(H.get('forwarded_from')))) if c],tg=H.get('telegram',''),fw=H.get('forwarded_from',''),url='/posts/%s/%s/'%(ch,slug),ex=((lambda r:(r[:170]+('…' if len(r)>170 else '')))(pl[len(t.rstrip('…')):].strip(' —-:') if H.get('title') and pl.startswith(t.rstrip('…')) and len(pl)>len(t.rstrip('…'))+3 else pl))))
    P.sort(key=lambda p:p['date'],reverse=True);return P
THEME='<script>(function(){var t=null;try{t=localStorage.getItem("sz-theme")}catch(e){}if(t!=="light"&&t!=="dark")t=(window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches)?"light":"dark";document.documentElement.setAttribute("data-theme",t)})()</script>'
NAV=[('Home','/'),('Posts','/posts/'),('Archive','/archive/'),('About','/about/'),('Contact','/contact/')]
def page(path,title,desc,main,ld=None,cur='',og='/assets/brand/og-image.png',robots='index,follow,max-image-preview:large'):
    url=BASE+path;nav=''.join('<a href="%s"%s>%s</a>'%(h,' aria-current="page"' if n==cur else '',n) for n,h in NAV)
    L=json.dumps(ld,ensure_ascii=False) if ld else ''
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(title)}</title><meta name="description" content="{E(desc)}"><meta name="robots" content="{robots}"><meta name="color-scheme" content="dark light"><meta name="theme-color" content="#0f1115">
<link rel="canonical" href="{url}"><link rel="icon" type="image/png" sizes="32x32" href="/assets/brand/favicon-32.png"><link rel="icon" href="/assets/brand/favicon.ico"><link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png"><link rel="alternate" type="application/rss+xml" title="Sawtul Zilzal" href="/feed.xml">
<meta property="og:type" content="{'article' if ld and ld.get('@type')=='BlogPosting' else 'website'}"><meta property="og:site_name" content="Sawtul Zilzal"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}{og}"><meta name="twitter:card" content="summary_large_image">
{THEME}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Hind+Siliguri:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap"><link rel="stylesheet" href="/assets/site.css">
{('<script type="application/ld+json">'+L+'</script>') if L else ''}</head><body>
<a class="skip" href="#main">Skip to main content</a>
<header><div class="w"><a class="brand" href="/" aria-label="Sawtul Zilzal home"><img src="/assets/brand/logo-mark.png" alt="" width="38" height="38"><b>SAWTUL ZILZAL</b></a><nav aria-label="Main">{nav}</nav><button class="tg" id="tg" type="button" aria-label="Switch colour theme">☀ Light</button></div></header>
<main id="main">{main}</main>
<footer><div class="w"><div>© Sawtul Zilzal. Posts are published as written by their author.</div><div><a href="/search/">Search</a><a href="/feed.xml">RSS</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="https://t.me/sawtulzilzal" target="_blank" rel="noopener">Telegram</a></div></div></footer>
<div id="lb" role="dialog" aria-label="Photo viewer"><button type="button" aria-label="Close">×</button><img alt=""></div>
<script src="/assets/config.js"></script><script src="/assets/site.js"></script></body></html>'''
def card(p):
    th='<div class="th"><img src="/content/media/%s/t/%s" alt="" loading="lazy" width="640" height="400"></div>'%(p['ch'],p['photos'][0]) if p['photos'] else ''
    bd=[]
    if p['photos']:bd.append('%d photo%s'%(len(p['photos']),'s' if len(p['photos'])>1 else ''))
    if p['files']:bd.append('%d file%s'%(len(p['files']),'s' if len(p['files'])>1 else ''))
    if p['miss']:bd.append('video/file on Telegram')
    if p.get('cat'):bd.insert(0,p['cat'])
    return '<a class="pc" href="%s">%s<div class="pb"><div class="meta"><time datetime="%s">%s</time><span class="ch">%s</span></div><h3 lang="bn">%s</h3>%s%s</div></a>'%(p['url'],th,p['date'][:10],fdate(p['date']),E(CH[p['ch']]['name']),E(p['title']),('<p lang="bn">%s</p>'%E(p['ex'])) if p['ex'] and p['hasT'] and p['ex']!=p['title'] else '',('<div class="bd">%s</div>'%' · '.join(bd)) if bd else '')
def w(path,content):
    if path=='/404.html':open(os.path.join(ROOT,'404.html'),'w',encoding='utf8').write(content);return
    d=os.path.join(ROOT,path.strip('/'));os.makedirs(d,exist_ok=True);open(os.path.join(d,'index.html'),'w',encoding='utf8').write(content)
def thumbs(P):
    for p in P:
        for f in p['photos']:
            src='content/media/%s/%s'%(p['ch'],f);dst='content/media/%s/t/%s'%(p['ch'],f)
            if not os.path.exists(dst):
                os.makedirs(os.path.dirname(dst),exist_ok=True);im=Image.open(src).convert('RGB');im.thumbnail((640,640),Image.LANCZOS);im.save(dst,'JPEG',quality=78,optimize=True,progressive=True)
def listing(base,title,desc,items,cur,head,chips=''):
    pages=max(1,-(-len(items)//PER));urls=[]
    for n in range(1,pages+1):
        path=base if n==1 else '%spage/%d/'%(base,n);chunk=items[(n-1)*PER:n*PER]
        pg=''
        if pages>1:
            pg='<nav class="pager" aria-label="Pages">'+''.join(('<span aria-current="page">%d</span>'%i) if i==n else '<a href="%s">%d</a>'%(base if i==1 else '%spage/%d/'%(base,i),i) for i in range(1,pages+1))+'</nav>'
        main='<div class="w"><div class="crumb"><a href="/">Home</a> › %s</div><p class="eyebrow">Posts</p><h1>%s</h1>%s<div class="grid">%s</div>%s</div>'%(E(head),E(head),chips,''.join(card(p) for p in chunk),pg)
        w(path,page(path,title+(' – page %d'%n if n>1 else '')+' | Sawtul Zilzal',desc,main,cur=cur));urls.append(path)
    return urls
def build():
    for d in ('posts','channel','category'):shutil.rmtree(d,ignore_errors=True)   # generated folders: removes pages of deleted posts
    P=load();thumbs(P);urls=['/','/posts/','/archive/','/about/','/contact/','/privacy/','/terms/']
    docs=[(p,m) for p in P if p['ch']=='nwo-archive' for m in p['miss']]
    # home
    lat=''.join(card(p) for p in P[:6]);cnt={c:sum(1 for p in P if p['ch']==c) for c in CH}
    chs=''.join('<div class="cc"><h3>%s</h3><p>%s</p><p><strong>%d posts</strong> on this site</p><a class="btn" href="/channel/%s/">Read the posts</a><a class="btn g" href="https://t.me/%s" target="_blank" rel="noopener">Open on Telegram</a></div>'%(E(v['name']),E(v['blurb']),cnt[k],k,v['handle']) for k,v in CH.items())
    main='<div class="w"><div class="hero"><img src="/assets/brand/logo-mark.png" alt="Sawtul Zilzal emblem" width="150" height="150"><h1>Sawtul Zilzal</h1><p>Posts, photos and study documents from the Sawtul Zilzal channels, collected in one place.</p><a class="btn g" href="/posts/">Read the posts</a><a class="btn" href="https://t.me/sawtulzilzal" target="_blank" rel="noopener">Follow on Telegram</a></div>'+\
      '<section class="s"><div class="sh"><h2>Browse by type</h2></div><div class="types">%s</div></section>'%''.join('<a class="tp" href="/posts/type/%s/"><b>%s</b><span>%d posts</span><small>%s</small></a>'%(k,E(n),sum(1 for p in P if k in p['types']),E(d)) for k,n,d in TYPES if any(k in p['types'] for p in P))+'<section class="s"><div class="sh"><h2>Latest posts</h2><a href="/posts/">All posts →</a></div><div class="grid">%s</div></section>'%lat+'<section class="s"><div class="sh"><h2>The channels</h2></div><div class="ch2">%s</div></section></div>'%chs
    w('/',page('/','Sawtul Zilzal | Posts and study documents','Posts, photos and study documents from the Sawtul Zilzal Telegram channels, collected in one place.',main,{'@context':'https://schema.org','@graph':[{'@type':'WebSite','@id':BASE+'/#site','url':BASE+'/','name':'Sawtul Zilzal','inLanguage':['bn','en']},{'@type':'Organization','@id':BASE+'/#org','name':'Sawtul Zilzal','url':BASE+'/','logo':BASE+'/assets/brand/icon-512.png','sameAs':['https://t.me/sawtulzilzal','https://t.me/SawtulZilzal0']}]},cur='Home'))
    tc={k:sum(1 for p in P if k in p['types']) for k,_,_ in TYPES};cats={}
    for p in P:
        if p['cat']:cats.setdefault(slugify(p['cat']),[p['cat'],[]])[1].append(p)
    def bar(act):
        t='<a class="chip"%s href="/posts/">All <i>%d</i></a>'%(' aria-current="page"' if act=='all' else '',len(P))+''.join('<a class="chip"%s href="/posts/type/%s/">%s <i>%d</i></a>'%(' aria-current="page"' if act=='t:'+k else '',k,E(n),tc[k]) for k,n,_ in TYPES if tc[k])
        r='<div class="chips" role="navigation" aria-label="Post type">%s</div>'%t
        r2=''.join('<a class="chip s"%s href="/channel/%s/">%s</a>'%(' aria-current="page"' if act=='c:'+k else '',k,E(v['name'])) for k,v in CH.items())+''.join('<a class="chip s"%s href="/category/%s/">%s</a>'%(' aria-current="page"' if act=='g:'+k else '',k,E(v[0])) for k,v in sorted(cats.items()))
        return r+'<div class="chips" role="navigation" aria-label="Channel and category">%s</div>'%r2
    urls+=listing('/posts/','All posts','All posts from the Sawtul Zilzal channels, newest first.',P,'Posts','All posts',bar('all'))
    for k,n,d in TYPES:
        if tc[k]:urls+=listing('/posts/type/%s/'%k,n+' posts',d,[p for p in P if k in p['types']],'Posts',n,bar('t:'+k))
    for k,v in CH.items():
        urls+=listing('/channel/%s/'%k,v['name'],v['blurb'],[p for p in P if p['ch']==k],'Posts',v['name'],bar('c:'+k))
    for k,(nm,L) in sorted(cats.items()):
        urls+=listing('/category/%s/'%k,nm,'Posts in the category %s.'%nm,L,'Posts',nm,bar('g:'+k))
    # posts
    for i,p in enumerate(P):
        nx=P[i+1] if i+1<len(P) else None;pv=P[i-1] if i>0 else None
        gal=''
        if p['photos']:gal='<div class="gal%s">%s</div>'%(' one' if len(p['photos'])==1 else '',''.join('<img src="/content/media/%s/%s" alt="Photo %d of %d from this post" loading="lazy">'%(p['ch'],f,n+1,len(p['photos'])) for n,f in enumerate(p['photos'])))
        notes=''
        if p['miss']:notes='<div class="note">This post also had %s on Telegram that is not on this website yet.%s</div>'%(', '.join(sorted({('a video' if m.startswith('video') else 'a file') for m in p['miss']})),(' <a href="%s" target="_blank" rel="noopener">View it on Telegram</a>.'%E(p['tg'])) if p['tg'] else '')
        if p['files']:notes+='<div class="att"><h2>Attachments</h2>'+''.join('<a href="/content/files/%s/%s" download>%s<small>%s</small></a>'%(p['ch'],E(f),E(re.sub(r'^\d{4}-\d\d-\d\d-w\d+-','',f)),E(f.rsplit('.',1)[-1].upper() if '.' in f else 'FILE')) for f in p['files'])+'</div>'
        fw='<p class="note">Forwarded from %s.</p>'%E(p['fw']) if p['fw'] else ''
        tg=''.join('<a href="/search/?q=%s">%s</a>'%(E(t.lstrip('#')),E(t)) for t in p['tags'])
        pn='<div class="pn">%s%s</div>'%('<a href="%s"><small>← Newer</small>%s</a>'%(pv['url'],E(pv['title'][:70])) if pv else '<span></span>','<a class="r" href="%s"><small>Older →</small>%s</a>'%(nx['url'],E(nx['title'][:70])) if nx else '')
        main='<div class="w"><div class="crumb"><a href="/">Home</a> › <a href="/posts/">Posts</a> › %s</div><article class="post"><div class="meta" style="color:var(--mu)"><time datetime="%s">%s</time> · <a href="/channel/%s/">%s</a></div><h1 lang="bn">%s</h1>%s<div class="body" lang="bn">%s</div>%s%s<div class="tags">%s</div>%s%s</article></div>'%(E(p['title'][:60]),p['date'][:10],fdate(p['date']),p['ch'],E(CH[p['ch']]['name']),E(p['title']),gal,render(p['body']),fw,notes,tg,('<p><a class="btn" href="%s" target="_blank" rel="noopener">Original post on Telegram</a></p>'%E(p['tg'])) if p['tg'] else '',pn)
        og='/content/media/%s/%s'%(p['ch'],p['photos'][0]) if p['photos'] else '/assets/brand/og-image.png'
        ld={'@context':'https://schema.org','@type':'BlogPosting','headline':p['title'][:110],'datePublished':p['date'],'inLanguage':'bn','url':BASE+p['url'],'mainEntityOfPage':BASE+p['url'],'author':{'@type':'Organization','name':'Sawtul Zilzal'},'publisher':{'@type':'Organization','name':'Sawtul Zilzal','logo':{'@type':'ImageObject','url':BASE+'/assets/brand/icon-512.png'}},'image':[BASE+og]}
        w(p['url'],page(p['url'],'%s | Sawtul Zilzal'%p['title'][:70],(p['ex'] or p['title'])[:155],main,ld,'Posts',og));urls.append(p['url'])
    # archive
    rows=''.join('<div><b>%s</b><span>%s · <a href="%s" target="_blank" rel="noopener">on Telegram</a></span></div>'%(E(re.sub(r' \[msg \d+\]$','',m.split(' ',1)[1] if ' ' in m else m)),fdate(p['date']),E(p['tg'])) for p,m in docs)
    main='<div class="w"><div class="page"><p class="eyebrow">Archive</p><h1>Study documents</h1><p class="lead">Documents shared in the NWO Archive channel. The files themselves are not on this website yet; each entry links to its Telegram post.</p><div class="doc">%s</div></div></div>'%rows
    w('/archive/',page('/archive/','Archive: study documents | Sawtul Zilzal','Study documents shared in the Sawtul Zilzal (NWO Archive) channel.',main,cur='Archive'))
    # about / contact / legal
    main='<div class="w"><div class="page"><p class="eyebrow">About</p><h1>About this website</h1><p class="lead">This website collects the posts of the Sawtul Zilzal Telegram channels so they can be read, searched and shared in one place.</p><h2>The channels</h2><ul><li><a href="https://t.me/sawtulzilzal" target="_blank" rel="noopener"><strong>Sawtul Zilzal</strong></a> (t.me/sawtulzilzal): %d posts here.</li><li><a href="https://t.me/SawtulZilzal0" target="_blank" rel="noopener"><strong>Sawtul Zilzal (NWO Archive)</strong></a> (t.me/SawtulZilzal0): %d posts here.</li></ul><h2>How posts appear</h2><p>Posts are shown exactly as the author wrote them, in Bangla, with their photos. Each post links back to the original on Telegram. Videos and some documents are still on Telegram only.</p></div></div>'%(cnt['sawtulzilzal'],cnt['nwo-archive'])
    w('/about/',page('/about/','About | Sawtul Zilzal','About the Sawtul Zilzal website and its Telegram channels.',main,cur='About'))
    main='<div class="w"><div class="page"><p class="eyebrow">Contact</p><h1>Contact</h1><p class="lead">The quickest way to reach the author is Telegram.</p><p><a class="btn g" href="https://t.me/sawtulzilzal" target="_blank" rel="noopener">Sawtul Zilzal on Telegram</a><a class="btn" href="https://t.me/SawtulZilzal0" target="_blank" rel="noopener">NWO Archive on Telegram</a></p></div></div>'
    w('/contact/',page('/contact/','Contact | Sawtul Zilzal','How to contact Sawtul Zilzal.',main,cur='Contact'))
    main='<div class="w"><div class="page"><p class="eyebrow">Legal</p><h1>Privacy Policy</h1><p class="lead">Short and plain.</p><h2>What this website stores</h2><p>This website has no accounts, no advertising and no tracking by other companies. To understand how many people read the site, each page view is recorded in a private log that only the site owner can see: the time, the page, the website you came from, your browser, system and device type, screen size, language and time zone, and a random anonymous visitor number kept in your browser. We do not record your name, your IP address or your exact location, and we cannot tell who you are. If your browser sends the Do Not Track signal, nothing is recorded. Your browser also keeps the light or dark theme you chose.</p><h2>Third parties</h2><p>Pages load fonts from Google Fonts. Links to Telegram open Telegram, which has its own privacy policy. Search runs in your browser on a file of the posts.</p><h2>Contact</h2><p>Questions about privacy can be sent through Telegram (see the Contact page).</p></div></div>'
    w('/privacy/',page('/privacy/','Privacy Policy | Sawtul Zilzal','Privacy policy of the Sawtul Zilzal website.',main))
    main='<div class="w"><div class="page"><p class="eyebrow">Legal</p><h1>Terms of Use</h1><h2>Content</h2><p>Posts are published as written by their author and express the author\'s own views. Readers should check important claims for themselves with reliable sources.</p><h2>Use of the website</h2><p>You may read and share links to posts. Please do not copy the whole website or present it as your own. The website is provided as it is, without warranty.</p><h2>Links</h2><p>External links lead to other websites whose content we do not control.</p></div></div>'
    w('/terms/',page('/terms/','Terms of Use | Sawtul Zilzal','Terms of use of the Sawtul Zilzal website.',main))
    main='<div class="w"><div class="page"><p class="eyebrow">Search</p><h1>Search posts</h1><label for="q" class="lead">Search in Bangla or English</label><input id="q" class="sb" type="search" autocomplete="off" enterkeyhint="search"><div id="res" class="res" aria-live="polite"></div></div></div>'
    w('/search/',page('/search/','Search | Sawtul Zilzal','Search all posts of the Sawtul Zilzal channels.',main,robots='noindex,follow'))
    w('/404.html',page('/404.html','Page not found | Sawtul Zilzal','This page does not exist.','<div class="w"><div class="page"><h1>Page not found</h1><p class="lead">The page you are looking for does not exist.</p><p><a class="btn g" href="/">Home</a><a class="btn" href="/posts/">All posts</a></p></div></div>',robots='noindex'))
    json.dump([dict(t=p['title'],x=p['plain'][:1500],u=p['url'],d=fdate(p['date']),c=CH[p['ch']]['name']) for p in P],open('search.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    json.dump([dict(ch=p['ch'],slug=p['slug'],date=p['date'],title=p['title'],hasT=p['hasT'],types=p['types'],cat=p['cat'],photos=len(p['photos']),files=len(p['files'])) for p in P],open('content/index.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    today=datetime.date.today().isoformat()
    open('sitemap.xml','w',encoding='utf8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>%s%s</loc><lastmod>%s</lastmod></url>\n'%(BASE,u,today) for u in urls)+'</urlset>\n')
    open('robots.txt','w').write('User-agent: *\nAllow: /\nDisallow: /search/\nDisallow: /admin/\nSitemap: %s/sitemap.xml\n'%BASE)
    def rfc(s):return datetime.datetime.fromisoformat(s).strftime('%a, %d %b %Y %H:%M:%S %z')
    open('feed.xml','w',encoding='utf8').write('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Sawtul Zilzal</title><link>%s/</link><description>Posts from the Sawtul Zilzal channels</description><language>bn</language>\n'%BASE+''.join('<item><title>%s</title><link>%s%s</link><guid>%s%s</guid><pubDate>%s</pubDate><description>%s</description></item>\n'%(E(p['title']),BASE,p['url'],BASE,p['url'],rfc(p['date']),E(p['ex'])) for p in P[:30])+'</channel></rss>\n')
    print('built',len(P),'posts,',len(urls),'urls')
build()
