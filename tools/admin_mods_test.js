// Headless test of moderators UI (mock API). Run: nohup python3 -m http.server 8124 & ... then NODE_PATH=$(npm root -g) node tools/admin_mods_test.js
const {chromium}=require('playwright');const B='http://localhost:8124',API='https://mock.example/exec';let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}};
const ST={total:1,today:1,last30:1,uniqueToday:1,unique30:1,perDay:[['2026-11-28',1,1]],pages:[],referrers:[],devices:[],browsers:[],systems:[],languages:[],timezones:[],recent:[]};
const PI={post:'Write new articles',edit:'Edit existing articles',delete:'Delete articles',visibility:'Show / hide / unmerge articles',comments:'Moderate comments',attach:'Handle missing attachments',category:'Change article subjects',stats:'See visitor statistics'};
let MODS=[{user:'ali',name:'Ali',perms:['post'],on:true,created:'2026-11-28'}];const calls=[];
(async()=>{const b=await chromium.launch();
 for(const w of [390,1280]){
  const ctx=await b.newContext({viewport:{width:w,height:800}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.accept('x'));
  await pg.route('**/assets/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.SZ_API='"+API+"';"}));
  await pg.route(API,async r=>{const o=JSON.parse(r.request().postData());calls.push(o);let res;
   const owner=!o.user&&o.pw==='good',mod=o.user==='ali'&&o.pw==='modpw';
   if(!owner&&!mod)res={error:o.user?'Wrong username or password.':'Wrong admin password.'};
   else if(o.op==='login')res=owner?{ok:true,me:{owner:true,user:'owner',perms:Object.keys(PI)},stats:ST,mods:MODS}:{ok:true,me:{owner:false,user:'ali',perms:['post','category']},stats:null};
   else if(o.op==='modlist')res=owner?{ok:true,mods:MODS,permInfo:PI}:{error:'Only the owner can do this.'};
   else if(o.op==='modsave'){MODS=MODS.filter(m=>m.user!==o.mu).concat([{user:o.mu,name:o.mname||o.mu,perms:o.perms,on:o.on!==false}]);res={ok:true,mods:MODS}}
   else if(o.op==='moddel'){MODS=MODS.filter(m=>m.user!==o.mu);res={ok:true,mods:MODS}}
   else if(o.op==='setcat')res={ok:true,note:'Saved.'};else res={ok:true};
   await r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(res)})});
  const tag='@'+w;
  // --- moderator with post + category only
  await pg.goto(B+'/admin/');await pg.fill('#un','Ali');await pg.fill('#pw','modpw');await pg.click('#go');await pg.waitForSelector('#tabs button:not([hidden])');
  const vis=await pg.evaluate(()=>[...document.querySelectorAll('#tabs button')].filter(b=>!b.hidden).map(b=>b.dataset.t));
  ok(vis.join()==='posts,edit,set',tag+' moderator sees only allowed tabs: '+vis);
  ok(calls.filter(c=>c.op==='login').pop().user==='ali','username sent in lowercase');
  ok(/Moderator: ali/.test(await pg.textContent('#who')),tag+' who label');
  ok(await pg.isVisible('#p-posts'),tag+' starts on first allowed tab');
  await pg.waitForSelector('#pl .row');
  ok(await pg.locator('#pl [data-d]').count()===0&&await pg.locator('#pl [data-e]').count()===0&&await pg.locator('#pl [data-h]').count()===0,tag+' no Edit/Hide/Delete buttons without those powers');
  ok(await pg.locator('#pl select.sub').count()>10&&await pg.isHidden('#sd'),tag+' subject dropdowns shown, bulk delete hidden');
  const sel=pg.locator('#pl select.sub').first();await sel.selectOption('Satire & Stories');await pg.waitForFunction(()=>/Subject saved/.test(document.getElementById('msg').textContent));
  const sc=calls.filter(c=>c.op==='setcat').pop();ok(sc&&sc.val==='Satire & Stories'&&sc.user==='ali'&&sc.pw==='modpw'&&sc.slug&&sc.ch,tag+' setcat payload');
  // sign-out + wrong moderator password
  await pg.click('#out');await pg.waitForSelector('#login');await pg.fill('#un','ali');await pg.fill('#pw','nope');await pg.click('#go');await pg.waitForFunction(()=>document.getElementById('lerr').textContent.length>0);ok(/Wrong username/.test(await pg.textContent('#lerr')),tag+' wrong moderator password message');
  // --- owner
  await pg.fill('#un','');await pg.fill('#pw','good');await pg.click('#go');await pg.waitForSelector('#p-dash .stat');
  const ov=await pg.evaluate(()=>[...document.querySelectorAll('#tabs button')].filter(b=>!b.hidden).map(b=>b.dataset.t));ok(ov.length===8&&ov.includes('mod'),tag+' owner sees all 8 tabs incl. Moderators: '+ov);
  await pg.click('[data-t=mod]');await pg.waitForSelector('#ml .box');ok((await pg.textContent('#ml')).includes('Ali')&&(await pg.textContent('#ml')).includes('Write new articles'),tag+' moderator listed with powers');
  ok(await pg.locator('[data-pm]').count()===8,tag+' 8 power tick boxes');
  await pg.fill('#mu','Sara_2');await pg.fill('#mn','Sara');await pg.fill('#mp','averylongpass1');await pg.check('[data-pm=comments]');await pg.check('[data-pm=category]');await pg.click('#msv');await pg.waitForFunction(()=>/Sara/.test(document.getElementById('ml').textContent));
  const ms=calls.filter(c=>c.op==='modsave').pop();ok(ms.mu==='sara_2'&&ms.perms.sort().join()==='category,comments'&&ms.mp==='averylongpass1'&&ms.on===true&&ms.pw==='good',tag+' modsave payload '+JSON.stringify(ms));
  await pg.locator('[data-me=ali]').click();ok(await pg.inputValue('#mu')==='ali'&&await pg.getAttribute('#mu','readonly')!==null&&await pg.isChecked('[data-pm=post]'),tag+' edit form filled');
  await pg.click('#mnew');await pg.locator('[data-md=sara_2]').click();await pg.waitForFunction(()=>!/Sara/.test(document.getElementById('ml').textContent));ok(calls.filter(c=>c.op==='moddel').pop().mu==='sara_2',tag+' delete');
  ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=w+1,tag+' no sideways scroll');
  ok(errs.length===0,tag+' no JS errors '+errs.join('|'));await ctx.close()}
 await b.close();console.log(fails?fails+' FAILED of '+n:'admin moderator checks '+n+' ALL PASSED');process.exit(fails?1:0)})();
