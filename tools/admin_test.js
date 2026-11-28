// Headless test of /admin/ with a mocked Apps Script API. Run: python3 -m http.server 8124 & then NODE_PATH=$(npm root -g) node tools/admin_test.js
const {chromium}=require('playwright');const B='http://localhost:8124',API='https://mock.example/exec';let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}};
const days=[];for(let i=29;i>=0;i--){const d=new Date(Date.now()-i*864e5).toISOString().slice(0,10);days.push([d,i%7?i*2:0,i%5?i:0])}
const STATS={total:1234,today:12,last30:480,uniqueToday:7,unique30:150,perDay:days,pages:[['/',100],['/posts/',50]],referrers:[['google.com',20]],devices:[['Phone',300],['Desktop',180]],browsers:[['Chrome',300]],systems:[['Android',250]],languages:[['bn-BD',200]],timezones:[['Asia/Dhaka',400]],
 recent:[['2026-11-28 10:00:00','abcdef123456','/posts/','Posts','https://www.google.com/','Chrome','Android','Phone','390x844','bn-BD','Asia/Dhaka','yes'],['2026-11-28 09:00:00','zzzz','/about/','About','','Safari','iOS','Phone','375x812','en','Asia/Dhaka','']]};
const calls=[];
(async()=>{const b=await chromium.launch();
 for(const [sch,w] of [['dark',390],['light',390],['light',1280],['dark',1280]]){
  const ctx=await b.newContext({viewport:{width:w,height:800},colorScheme:sch});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.accept('https://example.com'));
  await pg.route('**/assets/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.SZ_API='"+API+"';"}));
  await pg.route(API,async r=>{const o=JSON.parse(r.request().postData());calls.push(o);let res;
   if(o.pw!=='good'&&o.pw!=='a-long-new-password')res={error:'Wrong admin password.'};else if(o.op==='login'||o.op==='stats')res={ok:true,stats:STATS};else if(o.op==='save')res={ok:true,slug:o.slug||'2026-11-28-w1',url:'/posts/sawtulzilzal/x/',note:'Saved. The website rebuilds automatically; it is live in about 1-2 minutes.'};else if(o.op==='delete')res={ok:true,posts:(o.items||[1]).length,media:0,note:'Deleted.'};else if(o.op==='setflag')res={ok:true,note:'Saved.'};else if(o.op==='setpw')res={ok:true};else res={error:'Unknown operation.'};
   await r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(res)})});
  const tag=sch+'@'+w;await pg.goto(B+'/admin/');await pg.waitForTimeout(300);
  ok(await pg.getAttribute('html','data-theme')===sch,tag+' theme');
  ok(await pg.evaluate(()=>document.querySelector('meta[name=robots]').content)==='noindex,nofollow','noindex');
  ok(await pg.isHidden('#app'),tag+' app hidden before login');
  await pg.fill('#pw','bad');await pg.click('#go');await pg.waitForFunction(()=>document.getElementById('lerr').textContent.length>0);ok(/Wrong/.test(await pg.textContent('#lerr')),tag+' wrong password message');ok(await pg.isHidden('#app'),tag+' still locked');
  await pg.fill('#pw','good');await pg.click('#go');await pg.waitForSelector('#p-dash .stat');
  ok((await pg.textContent('#p-dash')).includes('1234'),tag+' dashboard totals');ok(await pg.locator('#p-dash svg rect').count()>=20,tag+' chart bars');ok((await pg.textContent('#p-dash')).includes('google.com'),tag+' referrers');
  const checks=async(name)=>{ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=w+1,tag+' '+name+' sideways scroll '+await pg.evaluate(()=>document.documentElement.scrollWidth));
   const bad=await pg.evaluate(()=>{function L(c){return c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
    const rg=s=>(s.match(/[\d.]+/g)||[0,0,0,1]).map(Number);function mix(f,bg){const a=f.length>3?f[3]:1;return [0,1,2].map(i=>f[i]*a+bg[i]*(1-a))}
    function bgOf(e){let n=e,st=[];while(n){const c=rg(getComputedStyle(n).backgroundColor);if((c.length<4?1:c[3])>0)st.push(c);if((c.length<4?1:c[3])>=.99)break;n=n.parentElement}let col=rg(getComputedStyle(document.body).backgroundColor).slice(0,3);if(st.length&&(st[st.length-1].length<4||st[st.length-1][3]>=.99))col=st.pop().slice(0,3);while(st.length)col=mix(st.pop(),col);return col}
    const out=[];const wk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const seen=new Set();
    while(wk.nextNode()){const t=wk.currentNode;if(!t.nodeValue.trim())continue;const e=t.parentElement;if(seen.has(e))continue;seen.add(e);if(e.closest('script,style,svg,[hidden],option'))continue;const cs=getComputedStyle(e);if(cs.display=='none'||cs.visibility=='hidden')continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;
     const bg=bgOf(e),fg=mix(rg(cs.color),bg),a=L(fg),d=L(bg),ratio=(Math.max(a,d)+.05)/(Math.min(a,d)+.05),big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.6&&+cs.fontWeight>=700);if(ratio<(big?3:4.5))out.push(t.nodeValue.trim().slice(0,30)+' '+ratio.toFixed(2))}return out.slice(0,4)});
   ok(bad.length===0,tag+' '+name+' contrast '+JSON.stringify(bad))};
  await checks('dashboard');
  await pg.click('[data-t=posts]');await pg.waitForSelector('#pl .row');ok(await pg.locator('#pl .row').count()>=50,tag+' posts listed');await checks('posts');
  await pg.fill('#pq','zzzzqqq');await pg.waitForTimeout(150);ok(/No posts found/.test(await pg.textContent('#pl')),tag+' filter no match');await pg.fill('#pq','');
  await pg.selectOption('#pt','quote');await pg.waitForTimeout(150);ok(await pg.locator('#pl .row').count()>0&&await pg.locator('#pl .row').count()<20,tag+' type filter quote');await pg.selectOption('#pt','');
  // edit an imported post that has forwarded_from
  const idx=await (await fetch(B+'/content/index.json')).json();const fw=idx.find(p=>p.types.includes('fwd')),fwt=await (await fetch(B+'/content/posts/'+fw.ch+'/'+fw.slug+'.txt')).text();
  await pg.evaluate(([c,s])=>{document.querySelector('[data-e="'+c+'/'+s+'"]')&&0},[fw.ch,fw.slug]);
  await pg.fill('#pq',fw.title.slice(0,20));await pg.waitForTimeout(150);
  await pg.locator('#pl [data-e="'+fw.ch+'/'+fw.slug+'"]').first().click();await pg.waitForSelector('#ete');
  ok((await pg.inputValue('#ete')).length>0||fw.photos>0,tag+' editor loaded text');ok((await pg.inputValue('#ech'))===fw.ch,tag+' channel set');await checks('editor');
  await pg.fill('#ete','**ছবি** *নোট*\n\n> উদ্ধৃতি');ok((await pg.innerHTML('#epv')).includes('<strong>ছবি</strong>')&&(await pg.innerHTML('#epv')).includes('<blockquote>'),tag+' live preview');
  await pg.click('[data-f=b]');await pg.click('#sv');await pg.waitForSelector('#msg:not([hidden])');
  const sv=calls.filter(c=>c.op==='save').pop();ok(sv&&sv.slug===fw.slug&&sv.ch===fw.ch&&sv.date&&sv.pw==='good'&&sv.extra.some(l=>l.startsWith('forwarded_from')),tag+' save payload keeps slug/date/forwarded_from: '+JSON.stringify(sv&&sv.extra));
  // new post with a photo + a file
  await pg.click('[data-t=edit]');await pg.waitForSelector('#ete');ok((await pg.inputValue('#ete'))==='','new post empty');
  await pg.click('#sv');ok(/needs text/.test(await pg.textContent('#msg')),tag+' empty post blocked');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
  await pg.fill('#eti','পরীক্ষা');await pg.fill('#ete','নতুন পোস্ট');await pg.fill('#eca','ইতিহাস');await pg.setInputFiles('#eph',{name:'a.png',mimeType:'image/png',buffer:png});await pg.setInputFiles('#efi',{name:'n.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')});
  await pg.click('#sv');await pg.waitForFunction(()=>/Saved/.test(document.getElementById('msg').textContent));
  const nv=calls.filter(c=>c.op==='save').pop();ok(!nv.slug&&nv.title==='পরীক্ষা'&&nv.category==='ইতিহাস'&&nv.photos.length===1&&/^\/9j\//.test(nv.photos[0].b64)&&nv.files.length===1&&nv.files[0].name==='n.pdf','new post payload (photo converted to JPEG): '+JSON.stringify(Object.assign({},nv,{photos:nv.photos.length,files:nv.files.length})).slice(0,200));
  // delete
  await pg.waitForSelector('#pl .row');await pg.locator('#pl [data-d]').first().click();await pg.waitForFunction(()=>/Deleted/.test(document.getElementById('msg').textContent));ok(calls.some(c=>c.op==='delete'&&c.items&&c.items.length&&c.items[0].slug),tag+' delete called');
  // visitors + settings
  await pg.click('[data-t=vis]');await pg.waitForSelector('#vb tr');ok(await pg.locator('#vb tr').count()===2,tag+' visitor rows');await checks('visitors');await pg.fill('#vq','safari');await pg.waitForTimeout(100);ok(await pg.locator('#vb tr').count()===1,tag+' visitor filter');
  await pg.click('[data-t=set]');await pg.fill('#np','short');await pg.fill('#np2','short');await pg.click('#spw');ok(/at least 10/.test(await pg.textContent('#msg')),tag+' short pw blocked');
  await pg.fill('#np','a-long-new-password');await pg.fill('#np2','a-long-new-password');await pg.click('#spw');await pg.waitForFunction(()=>/Password changed/.test(document.getElementById('msg').textContent));ok(calls.some(c=>c.op==='setpw'),tag+' setpw called');await checks('settings');
  // reload keeps session, sign out locks
  await pg.reload();await pg.waitForSelector('#p-dash .stat',{timeout:4000}).catch(()=>{});ok(await pg.isVisible('#app'),tag+' session resumes after reload');
  await pg.click('#out');await pg.waitForTimeout(300);ok(await pg.isVisible('#login')&&await pg.isHidden('#app'),tag+' sign out locks');
  ok(errs.length===0,tag+' JS errors '+errs);await ctx.close()}
 console.log('admin checks',n,fails?'FAILED '+fails:'ALL PASSED');await b.close();process.exit(fails?1:0)})();
