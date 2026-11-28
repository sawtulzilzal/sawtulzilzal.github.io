// Headless test of the built site. Run from project root: python3 -m http.server 8124 & then NODE_PATH=$(npm root -g) node tools/site_test.js
const {chromium}=require('playwright');const fs=require('fs');
const B='http://localhost:8124';
const SHOWN=new Set(JSON.parse(fs.readFileSync('content/index.json','utf8')).filter(p=>p.shown).map(p=>p.slug));
const pick=(re)=>{const l=fs.readdirSync('content/posts/sawtulzilzal').filter(f=>SHOWN.has(f.replace('.txt',''))&&re(fs.readFileSync('content/posts/sawtulzilzal/'+f,'utf8')));return l.length?l[0].replace('.txt',''):null};
const withPhoto=pick(t=>/^photos: /m.test(t)&&t.length>900),noPhoto=pick(t=>!/^photos: /m.test(t)&&/^title: .+/m.test(t)&&t.length>900),vid=pick(t=>/^missing: video/m.test(t))||pick(t=>/^title: .+/m.test(t)&&t.length>1500);
const PAGES=['/','/posts/','/posts/page/2/','/category/spirituality-faith/','/category/nwo-series/','/channel/sawtulzilzal/','/channel/nwo-archive/','/archive/','/about/','/contact/','/privacy/','/terms/','/search/','/404.html','/posts/sawtulzilzal/'+withPhoto+'/','/posts/sawtulzilzal/'+noPhoto+'/','/posts/sawtulzilzal/'+vid+'/'];
const PAGES0=PAGES.filter(u=>u.endsWith('.html')||fs.existsSync('.'+u+'index.html')||u==='/');PAGES.length=0;PAGES0.forEach(u=>PAGES.push(u));
(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};let n=0;
const LINKS=new Set();
for(const [sch,w,saved] of [['dark',390,null],['light',390,null],['light',1280,null],['dark',1280,null],['dark',390,'light'],['light',1280,'dark']]){
 const ctx=await b.newContext({viewport:{width:w,height:800},colorScheme:sch});if(saved)await ctx.addInitScript(t=>{try{localStorage.setItem('sz-theme',t)}catch(e){}},saved);
 const exp=saved||sch;
 for(const u of PAGES){const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));const tag=exp+'@'+w+' '+u;n++;
  await pg.goto(B+u,{waitUntil:'load'});await pg.waitForTimeout(250);
  ok(await pg.getAttribute('html','data-theme')===exp,tag+' theme '+exp);
  ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=w+1,tag+' sideways scroll '+await pg.evaluate(()=>document.documentElement.scrollWidth));
  ok(errs.length===0,tag+' JS errors '+errs);
  const bad=await pg.evaluate(()=>{function L(c){return c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
   const rg=s=>(s.match(/[\d.]+/g)||[0,0,0,1]).map(Number);function mix(f,bg){const a=f.length>3?f[3]:1;return [0,1,2].map(i=>f[i]*a+bg[i]*(1-a))}
   function bgOf(e){let n=e,st=[];while(n){const c=rg(getComputedStyle(n).backgroundColor);if((c.length<4?1:c[3])>0)st.push(c);if((c.length<4?1:c[3])>=.99)break;n=n.parentElement}let col=rg(getComputedStyle(document.body).backgroundColor).slice(0,3);if(st.length&&(st[st.length-1].length<4||st[st.length-1][3]>=.99))col=st.pop().slice(0,3);while(st.length)col=mix(st.pop(),col);return col}
   const out=[];const wk=document.createTreeWalker(document.querySelector('body'),NodeFilter.SHOW_TEXT);const seen=new Set();
   while(wk.nextNode()){const t=wk.currentNode;if(!t.nodeValue.trim())continue;const e=t.parentElement;if(seen.has(e))continue;seen.add(e);if(e.closest('#lb,script,style'))continue;const cs=getComputedStyle(e);if(cs.display=='none'||cs.visibility=='hidden')continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;
    const fg=mix(rg(cs.color),bgOf(e)),bg=bgOf(e),a=L(fg),d=L(bg),ratio=(Math.max(a,d)+.05)/(Math.min(a,d)+.05),big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.6&&+cs.fontWeight>=700);if(ratio<(big?3:4.5))out.push(t.nodeValue.trim().slice(0,30)+' '+ratio.toFixed(2))}return out.slice(0,3)});
  ok(bad.length===0,tag+' contrast '+JSON.stringify(bad));
  const imgs=await pg.evaluate(()=>[...document.images].filter(i=>!i.closest('#lb')&&i.complete&&i.naturalWidth===0).map(i=>i.src));ok(imgs.length===0,tag+' broken images '+imgs);
  if(sch==='dark'&&w===390&&!saved)(await pg.$$eval('a[href]',as=>as.map(a=>a.getAttribute('href')))).forEach(h=>LINKS.add(h));
  await pg.close()}
 await ctx.close()}
// links
let dead=0;const ctx=await b.newContext();for(const h of LINKS){if(/^(https?:|mailto:|#)/.test(h)&&!h.startsWith(B))continue;const u=h.startsWith('http')?h:B+h.split('#')[0];const r=await ctx.request.get(u);if(r.status()!==200){dead++;console.log('DEAD',h,r.status())}}ok(dead===0,'dead internal links '+dead);
// search + lightbox + toggle
const pg=await ctx.newPage();await pg.goto(B+'/search/?q=সূরা');await pg.waitForSelector('#res a',{timeout:5000});ok(await pg.locator('#res a').count()>0,'Bangla search finds posts');
await pg.fill('#q','zzzzqqq');await pg.waitForTimeout(200);ok(/No posts found/.test(await pg.textContent('#res')),'search no result message');
await pg.goto(B+'/posts/sawtulzilzal/'+withPhoto+'/');await pg.click('.gal img');ok(await pg.evaluate(()=>document.getElementById('lb').classList.contains('on')),'lightbox opens');await pg.keyboard.press('Escape');ok(!(await pg.evaluate(()=>document.getElementById('lb').classList.contains('on'))),'lightbox closes');
const t0=await pg.getAttribute('html','data-theme');await pg.click('#tg');await pg.reload();ok(await pg.getAttribute('html','data-theme')!==t0,'theme toggle persists');
console.log('pages checked',n,fails?('FAILED '+fails):'ALL PASSED');await b.close();process.exit(fails?1:0)})();
