#!/usr/bin/env python3
"""Tell Bing, Yandex, Naver, Seznam, Yep (all IndexNow engines) about every URL in sitemap.xml.
Run AFTER the site is online:  python3 tools/indexnow.py          (needs internet; free; key is public by design)
Optional: python3 tools/indexnow.py /posts/sawtulzilzal/<slug>/   (only these paths)"""
import json,sys,re,urllib.request
BASE='https://sawtulzilzal.github.io'
key=json.load(open('content/site_settings.json'))['indexnow_key']
if not key:sys.exit('no indexnow_key in content/site_settings.json')
urls=[BASE+a for a in sys.argv[1:]] or re.findall(r'<loc>(.*?)</loc>',open('sitemap.xml',encoding='utf8').read())
body=json.dumps({'host':BASE.split('//')[1],'key':key,'keyLocation':'%s/%s.txt'%(BASE,key),'urlList':urls[:10000]}).encode()
ok=0
for ep in ('https://api.indexnow.org/indexnow','https://www.bing.com/indexnow','https://yandex.com/indexnow'):
    try:
        r=urllib.request.urlopen(urllib.request.Request(ep,body,{'Content-Type':'application/json; charset=utf-8'}),timeout=30)
        print(ep,r.status);ok+=1
    except Exception as e:print(ep,'failed:',e)
print('submitted %d URLs'%len(urls))
sys.exit(0 if ok else 1)
