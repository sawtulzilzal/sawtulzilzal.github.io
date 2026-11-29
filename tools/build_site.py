#!/usr/bin/env python3
"""Builds the static website from content/ (plain .txt posts + media). Run from the project root: python3 tools/build_site.py
Output: index.html, posts/, channel/, archive/, about/, contact/, search/, privacy/, terms/, search.json, sitemap.xml, feed.xml, robots.txt, 404.html.
Add a post = add a .txt file in content/posts/<channel>/ and run this again. Needs Pillow (thumbnails)."""
import os,re,json,glob,html,shutil,datetime
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT)
BASE='https://sawtulzilzal.github.io';SET=json.load(open('content/site_settings.json',encoding='utf8')) if os.path.exists('content/site_settings.json') else {};E=html.escape;PER=24
ENG='<section id="eng" class="eng" data-page="%s" hidden><div class="engbar"><span id="vw" aria-live="polite"></span></div><h2>Comments <span id="cn"></span></h2><div id="cl"></div><div class="cf"><label for="ct">Add a comment <small>(no account needed; a guest name is made for you)</small></label><textarea id="ct" rows="3" maxlength="1000" lang="bn"></textarea><input id="hp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button id="cb" class="btn" type="button">Post comment</button> <span id="cs" class="cst" role="status"></span></div></section>'
MIN_CHARS=600   # a post needs at least this many characters of text to be shown as an article. Override per post with a header line  show: yes  or  show: no  (files are never deleted)
CH={'sawtulzilzal':dict(name='Sawtul Zilzal',handle='sawtulzilzal',blurb='The main channel. Posts, photos and videos as published on Telegram.'),
    'nwo-archive':dict(name='Sawtul Zilzal (NWO Archive)',handle='SawtulZilzal0',blurb='The archive channel. Study documents shared as files.')}
TYPES=[('text','Text','Posts that are mainly written text.'),('photo','With photos','Articles that also have photos (every article has full text; there are no photo-only posts).'),('video','Videos','Posts that had a video (video is on Telegram unless added here).'),('doc','Documents','Posts that shared a file such as a PDF or Word document.'),('quote','Quotes','Posts written as a quotation.'),('fwd','Forwarded','Posts forwarded from another channel or author.')]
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
CATDESC={'NWO Series':'The numbered ZILZAL (NWO) Pillar series.','Satire & Stories':'Irony, satire and story-form writing.','Spirituality & Faith':'Faith, spirituality, the Quran and the unseen.','Questions & Answers':'Reader questions and the answers to them.','Science & Technology':'Science, physics and technology topics.','Politics & Economy':'Politics, history, economics and world affairs.','Society & Culture':'Society, culture, youth and everyday life.'}
CATMAP=json.load(open('content/categories.json',encoding='utf8')) if os.path.exists('content/categories.json') else {}
def load():
    P=[]
    for ch in CH:
        for f in sorted(glob.glob('content/posts/%s/*.txt'%ch)):
            s=open(f,encoding='utf8').read();h,_,b=s.partition('\n---\n');H={};miss=[];links=[]
            for l in h.split('\n'):
                if ': ' in l or l.endswith(':'):
                    k,_,v=l.partition(':');v=v.strip()
                    if k=='missing':miss.append(v)
                    elif k=='link':links.append(v)
                    else:H[k]=v
            slug=os.path.basename(f)[:-4];ph=[x.strip() for x in H.get('photos','').split(',') if x.strip()];fl=[x.strip() for x in H.get('files','').split(',') if x.strip()]
            kind='Photo post' if ph else 'File post' if fl else ('Video post' if any(m.startswith('video') for m in miss) else 'Document post' if miss else 'Post')
            blks=re.split(r'\n\s*\n',b.strip())
            if H.get('title') and blks and '\n' not in blks[0] and plain(blks[0])==H['title'] and len(blks)>1:b='\n\n'.join(blks[1:])
            isq=bool(b.strip()) and all(all(l.startswith('>') for l in blk.split('\n')) for blk in re.split(r'\n\s*\n',b.strip()))
            pl=plain(b);t=H.get('title') or '%s · %s'%(kind,fdate(H['date']));t=smart_title(t,pl) if H.get('title') else t
            P.append(dict(upd=H.get('updated','')[:10],m0=list(miss),ph0=list(ph),fl0=list(fl),mi=H.get('merge_into','').strip(),solo=H.get('solo','').lower() in('yes','true','1'),links=links,ch=ch,slug=slug,date=H['date'],title=t,hasT=bool(H.get('title')),body=b.strip(),plain=pl,photos=ph,files=fl,miss=miss,tags=[x.strip() for x in H.get('tags','').split(',') if x.strip()],cat=(H.get('category','') or CATMAP.get(slug,'')).strip(),types=[k for k,c in (('text',len(plain(b))>0 and not isq),('photo',bool(ph)),('video',any(m.startswith('video') for m in miss)),('doc',bool(fl) or any(not m.startswith('video') for m in miss)),('quote',isq),('fwd',bool(H.get('forwarded_from')))) if c],tg=H.get('telegram',''),fw=H.get('forwarded_from',''),url='/posts/%s/%s/'%(ch,slug),ex=((lambda r:(r[:170]+('…' if len(r)>170 else '')))(pl[len(t.rstrip('…')):].strip(' —-:') if H.get('title') and pl.startswith(t.rstrip('…')) and len(pl)>len(t.rstrip('…'))+3 else pl))))
            _s=H.get('show','').lower();_n=len(re.sub(r'https?://\S+|\s','',pl));P[-1]['chars']=_n;P[-1]['shown']=True if _s in('yes','true','1') else False if _s in('no','false','0') else _n>=MIN_CHARS
    merge_posts(P)
    P.sort(key=lambda p:p['date'],reverse=True);return P
KW=re.compile(r'ভিডিও|দেখুন|শুনুন|শোনা|ডাউনলোড|ফাইল|ডকুমেন্ট|পিডিএফ|সংযুক্ত|video|watch|listen|download|pdf|attached|file',re.I)
MERGE_GAP=180   # seconds: a picture/video/file message with no text that Telegram sent right after (or just before) a text message belongs to that post
def _t(p):return datetime.datetime.fromisoformat(p['date']).timestamp()
def _absorb(m,c):
    m['photos']+=[x for x in c['photos'] if x not in m['photos']];m['files']+=c['files'];m['miss']+=c['miss'];m['links']+=c['links']
    if c['body'].strip():m['body']=(m['body']+'\n\n'+c['body']).strip();m['plain']=plain(m['body'])
    c['into']=m['slug'];c['shown']=False;m.setdefault('kids',[]).append(c['slug'])
    ty=m['types']
    if m['photos'] and 'photo' not in ty:ty.append('photo')
    if any(x.startswith('video') for x in m['miss']) and 'video' not in ty:ty.append('video')
    if (m['files'] or any(not x.startswith('video') for x in m['miss'])) and 'doc' not in ty:ty.append('doc')
def merge_posts(P):
    L=sorted([p for p in P if p['ch']=='sawtulzilzal'],key=lambda p:p['date']);by={p['slug']:p for p in L};main=None;last=0.0;orph=[]
    for p in L:
        t=_t(p)
        if p['mi']:
            m=by.get(p['mi'])
            if m and m is not p and not m.get('into'):_absorb(m,p)
            continue
        if not(p['chars']==0 and not p['solo']):main=p;last=t;continue
        if main and t-last<=MERGE_GAP:_absorb(main,p);last=t
        else:orph.append(p)
    for o in orph:        # picture sent a few seconds BEFORE its text
        if o.get('into'):continue
        nx=[m for m in L if m['date']>o['date'] and not m.get('into') and not(m['chars']==0 and not m['solo'])]
        if nx and _t(nx[0])-_t(o)<=60:_absorb(nx[0],o)
def _tok(p):return set(x for x in re.findall(r'[\u0980-\u09FFA-Za-z0-9]{3,}',(p['title']+' '+p['plain'][:900]).lower()))
def related(P):
    import math
    T={p['slug']:_tok(p) for p in P};df={}
    for t in T.values():
        for x in t:df[x]=df.get(x,0)+1
    N=len(P);wt=lambda x:math.log(N/df[x]) if df[x]<=0.3*N else 0
    out={}
    for p in P:
        a=T[p['slug']];sc=[]
        for q in P:
            if q is p:continue
            b=T[q['slug']];i=sum(wt(x) for x in a&b);d=math.sqrt(sum(wt(x) for x in a)*sum(wt(x) for x in b)) or 1
            sc.append((i/d,q))
        sc.sort(key=lambda z:-z[0]);out[p['slug']]=[q for v,q in sc[:3] if v>0.05]
    return out
THEME='<script>(function(){var t=null;try{t=localStorage.getItem("sz-theme")}catch(e){}if(t!=="light"&&t!=="dark")t=(window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches)?"light":"dark";document.documentElement.setAttribute("data-theme",t)})()</script>'
NAV=[('Home','/'),('Articles','/posts/'),('Archive','/archive/'),('About','/about/'),('Contact','/contact/')]
def page(path,title,desc,main,ld=None,cur='',og='/assets/brand/og-image.png',robots='index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1',lang='en',art=False,pub=''):
    url=BASE+path;nav=''.join('<a href="%s"%s>%s</a>'%(h,' aria-current="page"' if n==cur else '',n) for n,h in NAV)
    L=json.dumps(ld,ensure_ascii=False) if ld else ''
    _vm=[('google_site_verification','google-site-verification'),('bing_site_verification','msvalidate.01'),('yandex_verification','yandex-verification'),('naver_site_verification','naver-site-verification'),('baidu_site_verification','baidu-site-verification'),('seznam_verification','seznam-wmt'),('pinterest_verification','p:domain_verify')]
    VER=''.join('<meta name="%s" content="%s">'%(n,E(SET[k])) for k,n in _vm if SET.get(k))
    return f'''<!DOCTYPE html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(title)}</title><meta name="description" content="{E(desc)}"><meta name="robots" content="{robots}"><meta name="color-scheme" content="dark light"><meta name="theme-color" content="#0f1115">
<link rel="canonical" href="{url}"><link rel="icon" type="image/png" sizes="32x32" href="/assets/brand/favicon-32.png"><link rel="icon" href="/assets/brand/favicon.ico"><link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png"><link rel="alternate" type="application/rss+xml" title="Sawtul Zilzal" href="/feed.xml">
<meta property="og:type" content="{'article' if art else 'website'}"><meta property="og:locale" content="{'bn_BD' if lang=='bn' else 'en_US'}">{('<meta property="article:published_time" content="'+pub+'">') if pub else ''}<meta property="og:site_name" content="Sawtul Zilzal"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}{og}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{E(title)}"><meta name="twitter:description" content="{E(desc)}"><meta name="twitter:image" content="{BASE}{og}">{VER}
{THEME}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Hind+Siliguri:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap"><link rel="stylesheet" href="/assets/site.css">
{('<script type="application/ld+json">'+L+'</script>') if L else ''}</head><body>
<a class="skip" href="#main">Skip to main content</a>
<header><div class="w"><a class="brand" href="/" aria-label="Sawtul Zilzal home"><img src="/assets/brand/logo-mark.png" alt="" width="38" height="38"><b>SAWTUL ZILZAL</b></a><nav aria-label="Main">{nav}</nav><button class="tg" id="tg" type="button" aria-label="Switch colour theme">☀ Light</button></div></header>
<main id="main">{main}</main>
<footer><div class="w"><div>© Sawtul Zilzal. Posts are published as written by their author.</div><div><a href="/search/">Search</a><a href="/feed.xml">RSS</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="https://t.me/sawtulzilzal" target="_blank" rel="noopener">Telegram</a></div></div></footer>
<div id="lb" role="dialog" aria-label="Photo viewer"><button type="button" aria-label="Close">×</button><img alt=""></div>
<script src="/assets/config.js"></script><script src="/assets/site.js"></script></body></html>'''
def smart_title(t,pl):
    """Truncated import titles (ending with ...) or tiny titles become the first full sentence of the post."""
    if len(t)>=14 and not t.endswith('…'):return t
    src=re.sub(r'\s+',' ',pl or '').strip()
    if len(src)<14:return t
    out='';rest=src
    for _ in range(3):
        m=re.search(r'[।?!.](?=\s|$)',rest[:160])
        if m and m.start()>=10:
            seg=rest[:m.end()].strip();rest=rest[m.end():].strip()
        else:
            cut=rest[:80];sp=cut.rfind(' ');seg=(cut[:sp] if sp>30 else cut).rstrip(' ,;:-')+'…';rest=''
        out=(out+' '+seg).strip()
        if len(out)>=18 or not rest:break
    out=out.rstrip('।.').strip()
    if len(out)>110:
        cut=out[:90];sp=cut.rfind(' ');out=(cut[:sp] if sp>40 else cut).rstrip(' ,;:-।')+'…'
    return out if len(out)>=8 else t
def card(p):
    th='<div class="th"><img src="/content/media/%s/t/%s" alt="" loading="lazy" width="640" height="400"></div>'%(p['ch'],p['photos'][0]) if p['photos'] else ''
    bd=[p['cat']] if p.get('cat') else []
    bd.append('%d min read'%max(1,round(len(p['plain'].split())/180)))
    return '<a class="pc" href="%s">%s<div class="pb"><div class="meta"><time datetime="%s">%s</time></div><h3 lang="bn">%s</h3>%s%s</div></a>'%(p['url'],th,p['date'][:10],fdate(p['date']),E(p['title']),('<p lang="bn">%s</p>'%E(p['ex'])) if p['ex'] and p['hasT'] and p['ex']!=p['title'] else '',('<div class="bd">%s</div>'%' · '.join(bd)) if bd else '')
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
    if len(desc)<70:desc=desc.rstrip('.')+'. Articles and writings published on the Sawtul Zilzal website.'
    for n in range(1,pages+1):
        path=base if n==1 else '%spage/%d/'%(base,n);chunk=items[(n-1)*PER:n*PER]
        pg=''
        if pages>1:
            pg='<nav class="pager" aria-label="Pages">'+''.join(('<span aria-current="page">%d</span>'%i) if i==n else '<a href="%s">%d</a>'%(base if i==1 else '%spage/%d/'%(base,i),i) for i in range(1,pages+1))+'</nav>'
        main='<div class="w"><div class="crumb"><a href="/">Home</a> › %s</div><p class="eyebrow">Articles</p><h1>%s</h1>%s<div class="grid">%s</div>%s</div>'%(E(head),E(head),chips,''.join(card(p) for p in chunk),pg)
        w(path,page(path,title+(' – page %d'%n if n>1 else '')+' | Sawtul Zilzal',(desc if n==1 else desc+' Page %d.'%n),main,cur=cur));urls.append(path)
    return urls
def build():
    for d in ('posts','channel','category'):shutil.rmtree(d,ignore_errors=True)   # generated folders: removes pages of deleted posts
    ALL=load();P=[p for p in ALL if p['shown']];thumbs(P);urls=['/','/posts/','/archive/','/about/','/contact/','/privacy/','/terms/']
    docs=[(p,m) for p in ALL if p['ch']=='nwo-archive' for m in p['miss']]
    # home
    lat=''.join(card(p) for p in P[:6]);cnt={c:sum(1 for p in P if p['ch']==c) for c in CH}
    chs=''.join(('<div class="cc"><h3>%s</h3><p>%s</p><p><strong>%d articles</strong> on this site</p><a class="btn" href="/channel/%s/">Read the articles</a><a class="btn g" href="https://t.me/%s" target="_blank" rel="noopener">Open on Telegram</a></div>'%(E(v['name']),E(v['blurb']),cnt[k],k,v['handle'])) if cnt[k] else ('<div class="cc"><h3>%s</h3><p>%s</p><p><strong>%d documents</strong> listed in the archive</p><a class="btn" href="/archive/">Open the archive</a><a class="btn g" href="https://t.me/%s" target="_blank" rel="noopener">Open on Telegram</a></div>'%(E(v['name']),E(v['blurb']),len(docs),v['handle'])) for k,v in CH.items())
    main='<div class="w"><div class="hero"><img src="/assets/brand/logo-mark.png" alt="Sawtul Zilzal emblem" width="150" height="150"><h1>Sawtul Zilzal</h1><p>Bangla articles on faith, society, science and world affairs.</p><a class="btn g" href="/posts/">Read the articles</a><a class="btn" href="https://t.me/sawtulzilzal" target="_blank" rel="noopener">Follow on Telegram</a></div>'+\
      '<section class="s"><div class="sh"><h2>Browse by subject</h2></div><div class="types">%s</div></section>'%''.join('<a class="tp" href="/category/%s/"><b>%s</b><span>%d articles</span><small>%s</small></a>'%(slugify(n),E(n),c,E(CATDESC.get(n,''))) for n,c in sorted(((n,sum(1 for p in P if p['cat']==n)) for n in {p['cat'] for p in P if p['cat']}),key=lambda x:-x[1]))+\
      ''+'<section class="s"><div class="sh"><h2>Latest articles</h2><a href="/posts/">All articles →</a></div><div class="grid">%s</div></section>'%lat+'<section class="s"><div class="sh"><h2>The channels</h2></div><div class="ch2">%s</div></section></div>'%chs
    w('/',page('/','Sawtul Zilzal | Bangla articles on faith, society and world affairs','Bangla articles on faith, spirituality, society, science, history and world affairs, published by Sawtul Zilzal.',main,{'@context':'https://schema.org','@graph':[{'@type':'WebSite','@id':BASE+'/#site','url':BASE+'/','name':'Sawtul Zilzal','inLanguage':['bn','en']},{'@type':'Organization','@id':BASE+'/#org','name':'Sawtul Zilzal','url':BASE+'/','logo':BASE+'/assets/brand/icon-512.png','sameAs':['https://t.me/sawtulzilzal','https://t.me/SawtulZilzal0']}]},cur='Home'))
    tc={k:sum(1 for p in P if k in p['types']) for k,_,_ in TYPES};cats={}
    for p in P:
        if p['cat']:cats.setdefault(slugify(p['cat']),[p['cat'],[]])[1].append(p)
    def bar(act):
        t='<a class="chip"%s href="/posts/">All <i>%d</i></a>'%(' aria-current="page"' if act=='all' else '',len(P))+''.join('<a class="chip"%s href="/category/%s/">%s <i>%d</i></a>'%(' aria-current="page"' if act=='g:'+k else '',k,E(v[0]),len(v[1])) for k,v in sorted(cats.items(),key=lambda x:-len(x[1][1])))
        return '<div class="chips" role="navigation" aria-label="Subjects">%s</div>'%t
    urls+=listing('/posts/','All articles','All articles published on Sawtul Zilzal, newest first, arranged by subject.',P,'Articles','All articles',bar('all'))
    for k,v in CH.items():
        if not cnt[k]:continue
        urls+=listing('/channel/%s/'%k,v['name'],v['blurb'],[p for p in P if p['ch']==k],'Articles',v['name'],bar('c:'+k))
    for k,(nm,L) in sorted(cats.items()):
        urls+=listing('/category/%s/'%k,nm,'Articles on %s from Sawtul Zilzal.'%nm,L,'Articles',nm,bar('g:'+k))
    REL=related(P);LM={};IMG={}
    # posts
    _tg={};_dg={}
    for q in P:_tg.setdefault(q['title'][:70],[]).append(q);_dg.setdefault((q['ex'] or q['title'])[:155],[]).append(q)
    for i,p in enumerate(P):
        nx=P[i+1] if i+1<len(P) else None;pv=P[i-1] if i>0 else None
        gal=''
        if p['photos']:gal='<div class="gal%s">%s</div>'%(' one' if len(p['photos'])==1 else '',''.join('<img src="/content/media/%s/t/%s" data-full="/content/media/%s/%s" alt="Photo %d of %d from this post" loading="lazy" width="640" height="480">'%(p['ch'],f,p['ch'],f,n+1,len(p['photos'])) for n,f in enumerate(p['photos'])))
        notes=''
        if p['miss']:notes='<div class="note">This post also had %s on Telegram that is not on this website yet.%s</div>'%(', '.join(sorted({('a video' if m.startswith('video') else 'a file') for m in p['miss']})),(' <a href="%s" target="_blank" rel="noopener">View it on Telegram</a>.'%E(p['tg'])) if p['tg'] else '')
        if p['files']:notes+='<div class="att"><h2>Attachments</h2>'+''.join('<a href="/content/files/%s/%s" download>%s<small>%s</small></a>'%(p['ch'],E(f),E(re.sub(r'^\d{4}-\d\d-\d\d-w\d+-','',f)),E(f.rsplit('.',1)[-1].upper() if '.' in f else 'FILE')) for f in p['files'])+'</div>'
        vids=''.join('<video controls preload="metadata" playsinline src="/content/files/%s/%s"></video>'%(p['ch'],E(f)) for f in p['files'] if f.lower().endswith(('.mp4','.webm','.mov')))
        if vids:notes=vids+notes
        if p['links']:
            _l=[]
            for x in p['links']:
                lb,_,u=x.rpartition(' | ')
                if u.startswith('https://'):_l.append('<a href="%s" target="_blank" rel="noopener noreferrer">%s<small>OPEN</small></a>'%(E(u),E(lb or 'Open')))
            if _l:notes+='<div class="att"><h2>Links</h2>'+''.join(_l)+'</div>'
        fw='<p class="note">Forwarded from %s.</p>'%E(p['fw']) if p['fw'] else ''
        tg=''.join('<a href="/search/?q=%s">%s</a>'%(E(t.lstrip('#')),E(t)) for t in p['tags'])
        pn='<div class="pn">%s%s</div>'%('<a href="%s"><small>← Newer</small>%s</a>'%(pv['url'],E(pv['title'][:70])) if pv else '<span></span>','<a class="r" href="%s"><small>Older →</small>%s</a>'%(nx['url'],E(nx['title'][:70])) if nx else '')
        main='<div class="w"><div class="crumb"><a href="/">Home</a> › <a href="/posts/">Articles</a> › %s</div><article class="post"><div class="meta" style="color:var(--mu)"><time datetime="%s">%s</time> · %s · %d min read</div><h1 lang="bn">%s</h1>%s<div class="body" lang="bn">%s</div>%s%s<div class="tags">%s</div>%s%s</article>%s</div>'%(E(p['title'][:60]),p['date'][:10],fdate(p['date']),('<a href="/category/%s/">%s</a>'%(slugify(p['cat']),E(p['cat'])) if p['cat'] else '<a href="/posts/">Articles</a>'),max(1,round(len(p['plain'].split())/180)),E(p['title']),gal,render(p['body']),fw,notes,tg,('<p><a class="btn" href="%s" target="_blank" rel="noopener">Original post on Telegram</a></p>'%E(p['tg'])) if p['tg'] else '',pn,ENG%('/posts/%s/%s/'%(p['ch'],p['slug'])))
        rl=list(REL.get(p['slug'],[]))
        if len(rl)<3 and p.get('cat'):
            for q in P:
                if len(rl)>=3:break
                if q['slug']!=p['slug'] and q['slug'] not in {z['slug'] for z in rl} and q.get('cat')==p['cat']:rl.append(q)
        rl=rl[:3];used={p['slug']}|{z['slug'] for z in rl};ltt=[q for q in P if q['slug'] not in used][:3];more=''
        if rl:more+='<section class="s"><div class="sh"><h2>Keep reading</h2>%s</div><div class="grid">%s</div></section>'%(('<a href="/category/%s/">More in %s →</a>'%(slugify(p['cat']),E(p['cat']))) if p.get('cat') else '',''.join(card(q) for q in rl))
        if ltt:more+='<section class="s"><div class="sh"><h2>Latest articles</h2><a href="/posts/">All articles →</a></div><div class="grid">%s</div></section>'%''.join(card(q) for q in ltt)
        if more:main=main.replace('</article>','</article>'+more,1)
        og='/content/media/%s/%s'%(p['ch'],p['photos'][0]) if p['photos'] else '/assets/brand/og-image.png'
        _u=BASE+p['url'];_kw=[t.lstrip('#') for t in p['tags']]+[x for x in re.findall(r'[\u0980-\u09FFA-Za-z]{4,}',p['title'])][:6]
        _imgs=[BASE+'/content/media/%s/%s'%(p['ch'],x) for x in p['photos'][:4]] or [BASE+og]
        ld={'@context':'https://schema.org','@graph':[{'@type':'BlogPosting','@id':_u+'#article','headline':p['title'][:110],'description':(p['ex'] or p['title'])[:300],'datePublished':p['date'],'dateModified':(p['upd'] or p['date'][:10]) if not p['upd'] else p['upd'],'inLanguage':'bn','url':_u,'mainEntityOfPage':{'@type':'WebPage','@id':_u},'isAccessibleForFree':True,'wordCount':len(p['plain'].split()),'keywords':', '.join(dict.fromkeys(_kw)),'articleSection':CH[p['ch']]['name'],'author':{'@type':'Organization','name':'Sawtul Zilzal','url':BASE+'/'},'publisher':{'@type':'Organization','name':'Sawtul Zilzal','logo':{'@type':'ImageObject','url':BASE+'/assets/brand/icon-512.png'}},'image':_imgs},{'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':1,'name':'Home','item':BASE+'/'},{'@type':'ListItem','position':2,'name':'Posts','item':BASE+'/posts/'},{'@type':'ListItem','position':3,'name':p['title'][:60],'item':_u}]}]}
        LM[p['url']]=p['upd'] or p['date'][:10];IMG[p['url']]=_imgs if p['photos'] else []
        _tt=p['title'][:70];_dd=(p['ex'] or p['title'])[:155]
        if len(_tg[_tt])>1:_tt=_tt[:56].rstrip()+' ('+p['date'][:10]+')'   # same title on reposts: make each title unique
        if len(_dg[(p['ex'] or p['title'])[:155]])>1:_dd=(p['date'][:10]+' - '+_dd)[:155]
        w(p['url'],page(p['url'],'%s | Sawtul Zilzal'%_tt,_dd,main,ld,'Posts',og,lang='bn',art=True,pub=p['date']));urls.append(p['url'])
    # archive
    def _nm(m):return re.sub(r' \[msg \d+\]$','',m.split(' ',1)[1] if ' ' in m else m)
    seen={};rows=''
    for p,m in docs:seen.setdefault(re.sub(r' [\d.]+ [KM]B$','',_nm(m)),(p,m))
    for p in ALL:
        if p['ch']=='nwo-archive':
            for f in p['files']:rows+='<div><b>%s</b><span>%s · <a href="/content/files/nwo-archive/%s" download>Download</a></span></div>'%(E(re.sub(r'^\d{4}-\d\d-\d\d-[a-z]?\d+-','',f)),fdate(p['date']),E(f))
    rows+=''.join('<div><b>%s</b><span>%s · <a href="%s" target="_blank" rel="noopener">on Telegram</a></span></div>'%(E(re.sub(r' [\d.]+ [KM]B$','',_nm(m))),fdate(p['date']),E(p['tg'])) for k,(p,m) in seen.items())
    main='<div class="w"><div class="page"><p class="eyebrow">Archive</p><h1>Study documents</h1><p class="lead">Documents shared in the NWO Archive channel. Files marked Download are on this website; the others open their Telegram post.</p><div class="doc">%s</div></div></div>'%rows
    w('/archive/',page('/archive/','Archive: study documents | Sawtul Zilzal','Study documents shared in the Sawtul Zilzal (NWO Archive) channel.',main,cur='Archive'))
    # about / contact / legal
    main='<div class="w"><div class="page"><p class="eyebrow">About</p><h1>About this website</h1><p class="lead">This website collects the posts of the Sawtul Zilzal Telegram channels so they can be read, searched and shared in one place.</p><h2>The channels</h2><ul><li><a href="https://t.me/sawtulzilzal" target="_blank" rel="noopener"><strong>Sawtul Zilzal</strong></a> (t.me/sawtulzilzal): %d articles here.</li><li><a href="https://t.me/SawtulZilzal0" target="_blank" rel="noopener"><strong>Sawtul Zilzal (NWO Archive)</strong></a> (t.me/SawtulZilzal0): study documents, listed on the <a href="/archive/">Archive</a> page.</li></ul><h2>How posts appear</h2><p>Posts are shown exactly as the author wrote them, in Bangla, with their photos. Each post links back to the original on Telegram. Short notes, drafts and videos stay on Telegram; this website shows the longer articles.</p></div></div>'%(cnt['sawtulzilzal'],)
    w('/about/',page('/about/','About | Sawtul Zilzal','About the Sawtul Zilzal website and its Telegram channels.',main,cur='About'))
    main='<div class="w"><div class="page"><p class="eyebrow">Contact</p><h1>Contact</h1><p class="lead">The quickest way to reach the author is Telegram.</p><p><a class="btn g" href="https://t.me/sawtulzilzal" target="_blank" rel="noopener">Sawtul Zilzal on Telegram</a><a class="btn" href="https://t.me/SawtulZilzal0" target="_blank" rel="noopener">NWO Archive on Telegram</a></p></div></div>'
    w('/contact/',page('/contact/','Contact | Sawtul Zilzal','How to contact Sawtul Zilzal: the official Telegram channels where articles, updates and study documents are published.',main,cur='Contact'))
    main='<div class="w"><div class="page"><p class="eyebrow">Legal</p><h1>Privacy Policy</h1><p class="lead">Short and plain.</p><h2>What this website stores</h2><p>This website has no accounts, no advertising and no tracking by other companies. To understand how many people read the site, each page view is recorded in a private log that only the site owner can see: the time, the page, the website you came from, your browser, system and device type, screen size, language and time zone, and a random anonymous visitor number kept in your browser. We do not record your name, your IP address or your exact location, and we cannot tell who you are. If your browser sends the Do Not Track signal, nothing is recorded. Your browser also keeps the light or dark theme you chose.</p><h2>Notifications (optional)</h2><p>If you press Enable on the notification banner, your browser gives a random push address to OneSignal, a free notification service, so we can tell you when a new article is published. It contains no name and no e-mail address. You can switch notifications off at any time in your browser settings for this site.</p><h2>Third parties</h2><p>Pages load fonts from Google Fonts. If you enable notifications, the notification service OneSignal is loaded. Links to Telegram open Telegram, which has its own privacy policy. Search runs in your browser on a file of the posts.</p><h2>Contact</h2><p>Questions about privacy can be sent through Telegram (see the Contact page).</p></div></div>'
    w('/privacy/',page('/privacy/','Privacy Policy | Sawtul Zilzal','Privacy policy of the Sawtul Zilzal website.',main))
    main='<div class="w"><div class="page"><p class="eyebrow">Legal</p><h1>Terms of Use</h1><h2>Content</h2><p>Posts are published as written by their author and express the author\'s own views. Readers should check important claims for themselves with reliable sources.</p><h2>Use of the website</h2><p>You may read and share links to posts. Please do not copy the whole website or present it as your own. The website is provided as it is, without warranty.</p><h2>Links</h2><p>External links lead to other websites whose content we do not control.</p></div></div>'
    w('/terms/',page('/terms/','Terms of Use | Sawtul Zilzal','Terms of use of the Sawtul Zilzal website.',main))
    main='<div class="w"><div class="page"><p class="eyebrow">Search</p><h1>Search posts</h1><label for="q" class="lead">Search in Bangla or English</label><input id="q" class="sb" type="search" autocomplete="off" enterkeyhint="search"><div id="res" class="res" aria-live="polite"></div></div></div>'
    w('/search/',page('/search/','Search | Sawtul Zilzal','Search all posts of the Sawtul Zilzal channels.',main,robots='noindex,follow'))
    w('/404.html',page('/404.html','Page not found | Sawtul Zilzal','This page does not exist.','<div class="w"><div class="page"><h1>Page not found</h1><p class="lead">The page you are looking for does not exist.</p><p><a class="btn g" href="/">Home</a><a class="btn" href="/posts/">All posts</a></p></div></div>',robots='noindex'))
    json.dump([dict(t=p['title'],x=p['plain'][:1500],u=p['url'],d=fdate(p['date']),c=CH[p['ch']]['name']) for p in P],open('search.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    _by={q['slug']:q for q in ALL}
    def _req(q):
        m=_by.get(q.get('into')) or q
        return bool(m['shown'] or q['ch']=='nwo-archive' or KW.search(m['plain']))
    json.dump([dict(miss=p['m0'],req=_req(p),grp=p.get('into') or p['slug'],ch=p['ch'],slug=p['slug'],date=p['date'],title=p['title'],hasT=p['hasT'],types=p['types'],cat=p['cat'],photos=len(p['photos']),files=len(p['files']),shown=p['shown'],chars=p['chars'],ph=p['ph0'],fl=p['fl0'],into=p.get('into',''),kids=p.get('kids',[]),tg=p['tg']) for p in ALL],open('content/index.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    today=datetime.date.today().isoformat()
    _last=max(LM.values()) if LM else today
    def _lm(u):return LM.get(u) or _last
    open('sitemap.xml','w',encoding='utf8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+''.join('<url><loc>%s%s</loc><lastmod>%s</lastmod>%s</url>\n'%(BASE,u,_lm(u),''.join('<image:image><image:loc>%s</image:loc></image:image>'%E(x) for x in IMG.get(u,[]))) for u in urls)+'</urlset>\n')
    if SET.get('indexnow_key'):open(SET['indexnow_key']+'.txt','w').write(SET['indexnow_key'])
    open('robots.txt','w').write('User-agent: *\nAllow: /\nDisallow: /search/\nDisallow: /admin/\nSitemap: %s/sitemap.xml\n'%BASE)
    def rfc(s):return datetime.datetime.fromisoformat(s).strftime('%a, %d %b %Y %H:%M:%S %z')
    open('feed.xml','w',encoding='utf8').write('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Sawtul Zilzal</title><link>%s/</link><description>Posts from the Sawtul Zilzal channels</description><language>bn</language>\n'%BASE+''.join('<item><title>%s</title><link>%s%s</link><guid>%s%s</guid><pubDate>%s</pubDate><description>%s</description></item>\n'%(E(p['title']),BASE,p['url'],BASE,p['url'],rfc(p['date']),E(p['ex'])) for p in P[:30])+'</channel></rss>\n')
    print('built',len(P),'posts,',len(urls),'urls')
build()
