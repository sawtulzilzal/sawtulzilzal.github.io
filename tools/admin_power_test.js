// Test: admin can see/delete/show/hide ANY post (hidden, merged). Run: python3 -m http.server 8124 & then NODE_PATH=$(npm root -g) node tools/admin_power_test.js
const {chromium}=require('playwright');const B='http://localhost:8124',API='https://mock.example/exec';let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}};
const calls=[];(async()=>{const b=await chromium.launch();
 for(const w of [390,1280]){const ctx=await b.newContext({viewport:{width:w,height:800}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.accept('DELETE'));
  await pg.route('**/assets/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.SZ_API='"+API+"';"}));
  await pg.route(API,async r=>{const o=JSON.parse(r.request().postData());calls.push(o);let res={ok:true,posts:(o.items||[1]).length,media:0,note:'Saved.'};if(o.op==='login'||o.op==='stats')res={ok:true,stats:{total:0,today:0,last30:0,uniqueToday:0,unique30:0,perDay:[['2026-11-28',0,0]],pages:[],referrers:[],devices:[],browsers:[],systems:[],languages:[],timezones:[],recent:[]}};
   await r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(res)})});
  await pg.goto(B+'/admin/');await pg.fill('#pw','x');await pg.click('#go');await pg.waitForSelector('#app:not([hidden])');await pg.click('[data-t=posts]');await pg.waitForSelector('#pl .row');
  const idx=await (await fetch(B+'/content/index.json')).json();const sh=idx.filter(p=>p.shown).length,hid=idx.filter(p=>!p.shown&&!p.into).length,mer=idx.filter(p=>p.into).length;
  ok(await pg.evaluate(()=>/\(\d+\)/.test(document.querySelector('#p-posts h1').textContent)),w+' total shown');
  await pg.selectOption('#ps','hidden');const nh=await pg.locator('#pl .row').count();ok(nh===Math.min(60,hid),w+' hidden filter lists hidden posts ('+nh+' of '+hid+')');
  await pg.selectOption('#ps','merged');ok(await pg.locator('#pl [data-u]').count()===Math.min(60,mer),w+' merged filter has Unmerge buttons');
  await pg.selectOption('#ps','shown');ok(await pg.locator('#pl a:text("View")').count()>0,w+' shown posts have View');
  await pg.selectOption('#ps','hidden');ok(await pg.locator('#pl a:text("View")').count()===0,w+' hidden posts have no View link');
  ok(await pg.locator('#pl [data-d]').count()>0&&await pg.locator('#pl [data-e]').count()>0,w+' hidden posts can be edited and deleted');
  // show a hidden post
  await pg.locator('#pl [data-h]').first().click();await pg.waitForFunction(()=>document.querySelector('#p-posts')&&true);await pg.waitForTimeout(300);
  ok(calls.some(c=>c.op==='setflag'&&c.key==='show'&&c.val==='yes'),w+' Show sends show:yes');
  // bulk delete all hidden
  await pg.selectOption('#ps','hidden');await pg.click('#sa');ok(/Delete selected \(\d+\)/.test(await pg.textContent('#sd'))&&!(await pg.locator('#sd').isDisabled()),w+' select all enables bulk delete');
  await pg.click('#sd');await pg.waitForFunction(()=>/Deleted \d+ post/.test(document.getElementById('msg').textContent),null,{timeout:8000});
  const dc=calls.filter(c=>c.op==='delete');ok(dc.length>=1&&dc.every(c=>c.items.length<=20),w+' bulk delete batches of <=20');
  ok(dc.some(c=>c.items.some(i=>Array.isArray(i.photos))),w+' delete sends media lists');
  ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),w+' no sideways scroll');
  ok(errs.length===0,w+' no JS errors '+errs.join('|'));await ctx.close()}
 await b.close();console.log(fails?fails+' FAILED of '+n:'admin power checks '+n+' ALL PASSED');process.exit(fails?1:0)})();
