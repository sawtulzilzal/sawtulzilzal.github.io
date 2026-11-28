#!/usr/bin/env python3
"""Subject categories for the site (labels only - post text is never changed).
Run: python3 tools/categorize.py   -> writes content/categories.json (slug -> category) and prints a report.
A post's own header line `category: Name` always wins over this file. Edit content/categories.json freely
(delete the file's line or change the name); re-running keeps manual lines marked in content/categories_manual.json."""
import json,re,glob,os
CATS=['NWO Series','Satire & Stories','Spirituality & Faith','Questions & Answers','Science & Technology','Politics & Economy','Society & Culture']
KW={
'Science & Technology':r'Zero Point|Van Allen|DNA|Pineal|পিনিয়াল|Suppressed Technology|Limits of Modern Science|বিবর্তন|বানরবাদী|মহাশূন্য|পদার্থ|Physics|প্রযুক্তি',
'Politics & Economy':r'Cantillon|মুদ্রাস্ফীতি|Kuhn Loeb|নির্বাচন|Yunus|ইউনুস|Epstein|এপস্টেইন|ইরান|ইসরায়েল|ফিলিস্তিন|রাষ্ট্র|সেক্যুলার|Bohemian|বোহেমিয়ান|এলিট|শিবির|জাতিসংঘ|অর্থনীতি|ব্যাংক',
'Society & Culture':r'K-Pop|BTS|Aura|ভ্যালেন্টাইন|Valentine|নারীবাদ|Feminism|পহেলা বৈশাখ|ঈদ|সমাজ|কোয়ান্টাম|Quantum|প্রগতিশীল|Gen-Z|পরিবার|শিশু|মেয়ে',
'Spirituality & Faith':r'আধ্যাত্মিক|রুহানিয়্যাত|তরিকত|মারেফত|শরিয়ত|পীর|জিন|শিরক|শির্ক|জাদু|sihr|আমল|কুরআন|কোরআন|সূরা|রাসূল|হযরত|হাদীস|আল্লাহ|ইমাম মাহদি|দাজ্জাল|তাকওয়া|ঈমান|মুসলিম|Hafez|কাব্বালাহ|Occult|ওকাল্ট|শয়তান|ইসলাম|খিজির|মেডিটেশন',
}
MAN={'2026-03-09-629':'Spirituality & Faith','2026-02-07-363':'Spirituality & Faith','2026-02-03-312':'Spirituality & Faith','2026-02-17-469':'Society & Culture','2026-02-08-377':'Spirituality & Faith','2026-02-01-262':'Society & Culture','2026-04-17-879':'Science & Technology','2026-04-03-786':'Spirituality & Faith','2026-02-05-333':'Science & Technology','2026-04-16-870':'Science & Technology','2026-03-23-711':'Spirituality & Faith','2026-03-11-658':'Society & Culture','2026-03-03-549':'Society & Culture','2026-02-09-386':'Society & Culture','2026-03-26-731':'Society & Culture','2026-03-29-754':'Satire & Stories','2026-02-18-474':'Satire & Stories','2026-02-10-417':'Satire & Stories'}
def read(slug,ch='sawtulzilzal'):
    t=open('content/posts/%s/%s.txt'%(ch,slug),encoding='utf8').read();h,_,b=t.partition('\n---\n');return h,b
idx=json.load(open('content/index.json',encoding='utf8'))
man={}
if os.path.exists('content/categories_manual.json'):man=json.load(open('content/categories_manual.json',encoding='utf8'))
out={};rep={}
for p in idx:
    if not p['shown']:continue
    h,b=read(p['slug'],p['ch']);title=p['title'];txt=title+' '+b[:900]
    if re.search(r'^category:',h,re.M):continue
    if p['slug'] in man:c=man[p['slug']]
    elif p['slug'] in MAN:c=MAN[p['slug']]
    elif re.search(r'#satire',h,re.I):c='Satire & Stories'
    elif re.search(r'ZILZAL|Pillar|Piller|NWO|New Wrold',title):c='NWO Series'
    elif re.search(r'সোহাগ ভাই|প্রশ্ন করেছেন|কমন প্রশ্ন',txt):c='Questions & Answers'
    else:
        sc={k:len(re.findall(v,title))*3+len(re.findall(v,txt)) for k,v in KW.items()}
        k=max(sc,key=sc.get);c=k if sc[k]>0 else 'Society & Culture'
    out[p['slug']]=c;rep.setdefault(c,[]).append((p['slug'],title[:60]))
json.dump(out,open('content/categories.json','w',encoding='utf8'),ensure_ascii=False,indent=0)
for c in CATS:
    print('\n==',c,len(rep.get(c,[])))
    for s,t in rep.get(c,[]):print('  ',s[-8:],t)
