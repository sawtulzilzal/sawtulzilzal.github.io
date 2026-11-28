#!/usr/bin/env python3
"""SEO audit of the BUILT site (run after build_site.py): python3 tools/seo_check.py"""
import re,os,json,sys,html
from xml.etree import ElementTree as ET
ROOT='.';BASE='https://sawtulzilzal.github.io';bad=[];n=0
def fail(m):bad.append(m)
sm=ET.parse('sitemap.xml').getroot();ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
urls=[u.find('s:loc',ns).text for u in sm.findall('s:url',ns)]
titles={};descs={}
for u in urls:
    path=u.replace(BASE,'');f=os.path.join(ROOT,path.strip('/'),'index.html')
    if not os.path.exists(f):fail('sitemap URL has no file: '+path);continue
    t=open(f,encoding='utf8').read();n+=1
    g=lambda rx:(re.search(rx,t,re.S) or [None,None])[1]
    ti=html.unescape(g(r'<title>(.*?)</title>') or '');de=html.unescape(g(r'<meta name="description" content="(.*?)"') or '');ca=g(r'<link rel="canonical" href="(.*?)"')
    if not ti:fail('no title '+path)
    if len(de)<40:fail('short/no description (%d) %s'%(len(de),path))
    if len(de)>200:fail('description too long %s'%path)
    if ca!=u:fail('canonical mismatch %s -> %s'%(path,ca))
    if len(re.findall(r'<h1[ >]',t))!=1:fail('h1 count != 1 '+path)
    if 'noindex' in t.split('</head>')[0]:fail('noindex page in sitemap '+path)
    if not re.search(r'<html lang="(bn|en)"',t):fail('html lang missing '+path)
    if '/posts/sawtulzilzal/' in path and path.count('/')==4:
        titles.setdefault(ti,[]).append(path);descs.setdefault(de,[]).append(path)
        if 'lang="bn"' not in t[:200]:fail('post page not lang bn '+path)
    for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>',t,re.S):
        try:json.loads(m)
        except Exception as e:fail('bad JSON-LD '+path)
    for im in re.findall(r'<img [^>]*>',t):
        if ' alt=' not in im:fail('img without alt '+path)
    for h in re.findall(r'href="(/[^"#?]*)"',t):
        if h.startswith('//'):continue
        p2=os.path.join(ROOT,h.strip('/'))
        if not(os.path.exists(p2) or os.path.exists(p2+'/index.html') or h in('/',)):fail('dead link %s on %s'%(h,path))
for k,v in titles.items():
    if len(v)>1:fail('duplicate title %r on %d posts: %s'%(k[:40],len(v),v[:2]))
for k,v in descs.items():
    if len(v)>1:fail('duplicate description on %d posts: %s'%(len(v),v[:2]))
r=open('robots.txt').read()
if 'Sitemap: '+BASE+'/sitemap.xml' not in r:fail('robots.txt has no Sitemap line')
if not os.path.exists('feed.xml'):fail('no feed.xml')
print('SEO audit: %d pages checked, %d problems'%(n,len(bad)))
for b in bad[:40]:print(' -',b)
sys.exit(1 if bad else 0)
