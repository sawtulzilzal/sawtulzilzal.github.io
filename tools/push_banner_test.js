// Headless test of the push banner on the site (stub OneSignal). Run: nohup python3 -m http.server 8124 & ... NODE_PATH=$(npm root -g) node tools/push_banner_test.js
const {chromium}=require('playwright');const B='http://localhost:8124';let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}};
(async()=>{const b=await chromium.launch();
 async function ctxFor(id,w){const ctx=await b.newContext({viewport:{width:w,height:800}});await ctx.addInitScript(()=>{Object.defineProperty(Notification,'permission',{get:()=>'default',configurable:true})});const pg=await ctx.newPage();const errs=[],sdk=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.route('**/assets/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.SZ_API='';window.SZ_ONESIGNAL='"+id+"';"}));
  await pg.route('https://cdn.onesignal.com/**',r=>{sdk.push(r.request().url());r.fulfill({contentType:'application/javascript',body:"window.OneSignalDeferred=window.OneSignalDeferred||[];window.__osInit=0;(window.OneSignalDeferred).forEach(function(f){f({init:function(o){window.__osInit=o;return Promise.resolve()},Notifications:{requestPermission:function(){window.__osAsk=1}}})});window.OneSignalDeferred.push=function(f){f({init:function(o){window.__osInit=o;return Promise.resolve()},Notifications:{requestPermission:function(){window.__osAsk=1}}})};"})});
  return {ctx,pg,errs,sdk}}
 // 1. no App ID -> no banner
 let t=await ctxFor('',390);await t.pg.goto(B+'/');await t.pg.waitForTimeout(9500);ok(await t.pg.locator('.pushbar').count()===0&&t.sdk.length===0,'empty App ID: no banner, SDK never loaded');await t.ctx.close();
 for(const w of [390,1280]){
  t=await ctxFor('test-app-id',w);const pg=t.pg;await pg.goto(B+'/');
  ok(await pg.locator('.pushbar').count()===0,w+' banner not shown immediately');
  await pg.waitForSelector('.pushbar',{timeout:12000});ok(true,'');
  const box=await pg.locator('.pushbar').boundingBox();ok(box.x>=0&&box.x+box.width<=w+1&&box.y+box.height<=800,w+' banner inside the screen');
  ok(await pg.evaluate(()=>document.documentElement.scrollWidth)<=w+1,w+' no sideways scroll');
  ok(t.sdk.length===0,w+' SDK not loaded before the visitor agrees');
  // contrast of the two buttons (light and dark theme come from the page)
  const col=await pg.evaluate(()=>{const y=getComputedStyle(document.querySelector('.pb-y'));return [y.color,y.backgroundColor]});ok(col[0]!==col[1],w+' button colours differ');
  await pg.click('.pb-y');await pg.waitForFunction(()=>window.__osAsk===1,null,{timeout:8000});
  ok(t.sdk.some(u=>u.includes('OneSignalSDK.page.js')),w+' Enable loads the OneSignal SDK');
  const init=await pg.evaluate(()=>window.__osInit);ok(init&&init.appId==='test-app-id'&&init.serviceWorkerPath==='/OneSignalSDKWorker.js'&&init.notifyButton.enable===false,w+' SDK initialised with the App ID and our worker path');
  ok(await pg.locator('.pushbar').count()===0,w+' banner removed after Enable');
  ok(t.errs.length===0,w+' no JS errors '+t.errs.join('|'));await t.ctx.close();
 }
 // 2. Not now -> remembered
 t=await ctxFor('test-app-id',390);await t.pg.goto(B+'/');await t.pg.waitForSelector('.pushbar',{timeout:12000});await t.pg.click('.pb-n');
 ok(await t.pg.locator('.pushbar').count()===0&&t.sdk.length===0,'Not now: banner gone, SDK never loaded');
 ok(!!(await t.pg.evaluate(()=>localStorage.getItem('sz-push-no'))),'Not now remembered');
 await t.pg.goto(B+'/about/');await t.pg.waitForTimeout(9500);ok(await t.pg.locator('.pushbar').count()===0,'not asked again on the next page');await t.ctx.close();
 // 3. never on admin
 t=await ctxFor('test-app-id',390);await t.pg.goto(B+'/admin/');await t.pg.waitForTimeout(9500);ok(await t.pg.locator('.pushbar').count()===0,'no banner on /admin/');await t.ctx.close();
 // 4. permission already decided -> no banner
 const c2=await b.newContext({viewport:{width:390,height:800}});await c2.addInitScript(()=>{Object.defineProperty(Notification,'permission',{get:()=>'denied'})});const p2=await c2.newPage();await p2.route('**/assets/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.SZ_ONESIGNAL='x';"}));await p2.goto(B+'/');await p2.waitForTimeout(9500);ok(await p2.locator('.pushbar').count()===0,'permission already denied: no banner');await c2.close();
 await b.close();console.log(fails?fails+' FAILED of '+n:'push banner checks '+n+' ALL PASSED');process.exit(fails?1:0)})();
