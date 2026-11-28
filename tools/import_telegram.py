#!/usr/bin/env python3
"""Imports a Telegram Desktop export (result.json + HTML export photos) into plain-text posts.
Usage: python3 tools/import_telegram.py <folder with result.json> <folder 'DataExport_*' (HTML export)> [--out content]
Re-runnable: it rewrites content/posts/<channel>/ and content/media/<channel>/ (never touches other folders)."""
import json,os,re,sys,shutil,collections
from PIL import Image,ImageOps
CH={'Sawtul Zilzal':('sawtulzilzal','sawtulzilzal','chat_001'),'Sawtul Zilzal (NWO Archive)':('nwo-archive','SawtulZilzal0','chat_002')}
MAXPX=1600
def md(ents):
    out=[]
    for e in ents:
        t,x=e['type'],e['text']
        if t=='bold':out.append('**'+x+'**')
        elif t=='italic':out.append('*'+x+'*')
        elif t=='text_link':out.append('['+x+']('+e.get('href','')+')')
        elif t=='blockquote':out.append('\n'.join('> '+l for l in x.split('\n')))
        else:out.append(x)
    return ''.join(out)
def title_of(text):
    for l in text.split('\n'):
        l=re.sub(r'[*>\[\]]|\(https?://[^)]*\)','',l).strip()
        if l:
            return l if len(l)<=90 else l[:90].rsplit(' ',1)[0]+'…'
    return ''
def photo_map(htmlfile):
    s=open(htmlfile,encoding='utf8').read();pos=[(m.start(),m.group(1)) for m in re.finditer(r'id="message(\d+)"',s)];res={}
    for i,(p,mid) in enumerate(pos):
        seg=s[p:pos[i+1][0] if i+1<len(pos) else len(s)];m=re.search(r'class="photo_wrap[^"]*" href="[^"]*?photos/([^"]+)"',seg)
        if m:res[int(mid)]=m.group(1)
    return res
def main():
    src,exp=sys.argv[1],sys.argv[2];out=sys.argv[sys.argv.index('--out')+1] if '--out' in sys.argv else 'content'
    d=json.load(open(os.path.join(src,'result.json'),encoding='utf8'));rep=[];missing=[];allposts={}
    for c in d['chats']['list']:
        if c.get('name') not in CH:continue
        slug,handle,chat=CH[c['name']];pd=os.path.join(out,'posts',slug);md_=os.path.join(out,'media',slug)
        for x in (pd,md_):
            shutil.rmtree(x,ignore_errors=True);os.makedirs(x)
        pm=photo_map(os.path.join(exp,'chats',chat,'messages.html')) if os.path.exists(os.path.join(exp,'chats',chat,'messages.html')) else {}
        M=[m for m in c['messages'] if m['type']=='message'];groups=collections.OrderedDict()
        for m in M:groups.setdefault(m['date_unixtime'],[]).append(m)
        n=ph=np=0
        for ts,g in groups.items():
            g.sort(key=lambda m:m['id']);first=g[0];text='\n\n'.join(t for t in (md(m['text_entities']).strip() for m in g) if t)
            tags=sorted({e['text'] for m in g for e in m['text_entities'] if e['type']=='hashtag'});photos=[];miss=[]
            for m in g:
                if 'photo' in m:
                    f=pm.get(m['id'])
                    if f and os.path.exists(os.path.join(exp,'chats',chat,'photos',f)):
                        im=ImageOps.exif_transpose(Image.open(os.path.join(exp,'chats',chat,'photos',f))).convert('RGB');im.thumbnail((MAXPX,MAXPX),Image.LANCZOS)
                        name='%d.jpg'%m['id'];im.save(os.path.join(md_,name),'JPEG',quality=82,optimize=True,progressive=True);photos.append(name);ph+=1
                    else:miss.append('photo %d (not found in export)'%m['id'])
                elif 'file' in m:
                    kind=m.get('media_type') or 'file';nm=m.get('file_name') or ''
                    dur=m.get('duration_seconds');sz=m.get('file_size',0)
                    miss.append((kind+(' '+nm if nm else '')+(' %ds'%dur if dur else '')+(' %.1f MB'%(sz/1e6) if sz>=1e6 else ' %d KB'%round(sz/1e3))+' [msg %d]'%m['id']).strip());np+=1
            date=first['date'].replace('T',' ')[:16];day=first['date'][:10];fn='%s-%d.txt'%(day,first['id'])
            head=['title: '+title_of(text),'date: '+first['date']+'+06:00','channel: '+slug,'telegram: https://t.me/%s/%d'%(handle,first['id'])]
            if first.get('edited'):head.append('updated: '+first['edited']+'+06:00')
            fw=[m['forwarded_from'] for m in g if m.get('forwarded_from')]
            if fw:head.append('forwarded_from: '+fw[0])
            if tags:head.append('tags: '+', '.join(tags))
            if photos:head.append('photos: '+', '.join(photos))
            for x in miss:head.append('missing: '+x);missing.append('%s | %s | %s | %s'%(slug,first['date'][:10],'post '+str(first['id']),x))
            open(os.path.join(pd,fn),'w',encoding='utf8').write('\n'.join(head)+'\n---\n'+text+'\n');n+=1
        rep.append('%s (https://t.me/%s): %d posts written, %d photos copied (max %d px), %d videos/files not in the export'%(c['name'],handle,n,ph,MAXPX,np))
    open(os.path.join(out,'MISSING_FILES.txt'),'w',encoding='utf8').write('Videos and files that were NOT in the Telegram export. Re-export with "include files", or send them separately.\n\n'+'\n'.join(missing)+'\n')
    open(os.path.join(out,'IMPORT_REPORT.txt'),'w',encoding='utf8').write('\n'.join(rep)+'\n');print('\n'.join(rep))
main()
