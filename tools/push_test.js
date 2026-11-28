// Mock test: push notifications in backend/Code.txt. Run: node tools/push_test.js
const vm=require('vm'),fs=require('fs'),crypto=require('crypto');let n=0,f=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
function make(conf,failOS){const props={},cache={},gh={},calls=[],rows=[['x']];
 const sh={appendRow:r=>rows.push(r),getLastRow:()=>rows.length,deleteRows(){},getDataRange:()=>({getValues:()=>rows.slice()}),setFrozenRows(){},getRange:()=>({setNumberFormat(){},setValue(){}})};
 const U8=x=>typeof x==='string'?Buffer.from(x):Buffer.from(x.map(b=>(b+256)%256));
 const ctx={console,Logger:{log(){}},SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:()=>sh,insertSheet:()=>sh}),getActive(){}},
 ContentService:{MimeType:{JSON:1},createTextOutput:s=>({s,setMimeType(){return this}})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v},remove:k=>{delete cache[k]}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]}})},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 Utilities:{DigestAlgorithm:{SHA_256:1},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()].map(b=>b>127?b-256:b),base64Encode:x=>U8(x).toString('base64'),base64Decode:s=>[...Buffer.from(s,'base64')].map(b=>b>127?b-256:b),newBlob:x=>({getBytes:()=>[...U8(x)].map(b=>b>127?b-256:b),getDataAsString:()=>U8(x).toString('utf8')}),formatDate:(d,tz,p)=>tz==='Etc/GMT'?'FMT:'+tz+':'+d.toISOString().slice(0,16):(p.includes('XXX')?'2026-11-28T12:00:00+06:00':'2026-11-28 12:00')},
 UrlFetchApp:{fetch:(u,o)=>{calls.push({u,o});if(u.startsWith('https://api.onesignal.com'))return {getResponseCode:()=>failOS?500:200,getContentText:()=>'{}'};
  const p=u.split('/contents/')[1];const path=p&&decodeURI(p.split('?')[0]);const body=o.payload&&JSON.parse(o.payload);let code=200,txt='{}';
  if(o.method==='GET'){if(path in gh)txt=JSON.stringify({sha:'s',content:gh[path].content});else code=404}else if(o.method==='PUT'){gh[path]={content:body.content};txt='{"content":{}}'}else if(o.method==='DELETE'){delete gh[path]}
  return {getResponseCode:()=>code,getContentText:()=>txt}}}};
 let src=fs.readFileSync('backend/Code.txt','utf8');if(conf){src=src.replace("const OS_APP_ID = '';","const OS_APP_ID = 'app-123';").replace("const OS_REST_KEY = '';","const OS_REST_KEY = 'secret-key';")}
 vm.createContext(ctx);vm.runInContext(src+';this.__d=doPost;',ctx);return {call:o=>JSON.parse(ctx.__d({postData:{contents:JSON.stringify(o)}}).s),calls}}
const PW='CHANGE-THIS-PASSWORD',CH='sawtulzilzal',long='ঈমান ও সমাজ নিয়ে একটি দীর্ঘ লেখা। '.repeat(30);
let B=make(true),c=B.call;
let r=c({op:'save',pw:PW,ch:CH,title:'নতুন প্রবন্ধ',text:long,notify:true});
let os=B.calls.filter(x=>x.u.includes('onesignal'));
ok(r.ok&&r.push==='sent'&&/push notification/i.test(r.note),'new long post + notify -> sent: '+r.push);
ok(os.length===1,'exactly one OneSignal call');const pl=JSON.parse(os[0].o.payload);
ok(pl.app_id==='app-123'&&pl.included_segments[0]==='Subscribed Users'&&pl.headings.en==='নতুন প্রবন্ধ'&&pl.url==='https://sawtulzilzal.github.io/posts/'+CH+'/'+r.slug+'/','payload fields (app id, segment, heading, post URL)');
ok(/^FMT:Etc\/GMT:/.test(pl.send_after),'scheduled for later (so the page is online first): '+pl.send_after);
ok(os[0].o.headers.Authorization==='Key secret-key','REST key sent as Authorization header');
ok(!JSON.stringify(B.calls.filter(x=>!x.u.includes('onesignal')).map(x=>x.o)).includes('secret-key'),'REST key never sent to GitHub');
ok(pl.contents.en.length<=140&&!/[*>]/.test(pl.contents.en),'body trimmed and markup stripped');
B.calls.length=0;r=c({op:'save',pw:PW,ch:CH,text:long});ok(r.push===''&&!B.calls.some(x=>x.u.includes('onesignal')),'no notify flag -> nothing sent');
B.calls.length=0;r=c({op:'save',pw:PW,ch:CH,slug:'2026-01-01-w1',date:'2026-01-01T10:00:00+06:00',text:long,notify:true});ok(!B.calls.some(x=>x.u.includes('onesignal')),'editing an existing post never notifies');
B.calls.length=0;r=c({op:'save',pw:PW,ch:CH,text:'ছোট লেখা',notify:true});ok(/skipped/.test(r.push)&&!B.calls.some(x=>x.u.includes('onesignal')),'short post (hidden on the site) -> no notification');
B.calls.length=0;r=c({op:'save',pw:PW,ch:'nwo-archive',text:long,notify:true});ok(!B.calls.some(x=>x.u.includes('onesignal')),'archive channel -> no notification');
// moderator rights
c({op:'modsave',pw:PW,mu:'sub1',mp:'longpassword123',perms:['post']});B.calls.length=0;
r=c({op:'save',user:'sub1',pw:'longpassword123',ch:CH,text:long,notify:true});ok(r.push==='sent','moderator with "post" power can publish + notify');
ok(/Only the owner/.test(c({op:'pushtest',user:'sub1',pw:'longpassword123'}).error),'moderator cannot send test notification');
B.calls.length=0;r=c({op:'pushtest',pw:PW});ok(r.result==='sent'&&!JSON.parse(B.calls[0].o.payload).send_after,'owner test notification is immediate');
ok(c({op:'pushtest'}).error==='Wrong admin password.','test notification needs password');
// not configured
B=make(false);r=B.call({op:'save',pw:PW,ch:CH,text:long,notify:true});ok(r.ok&&/not set up/.test(r.push)&&!B.calls.some(x=>x.u.includes('onesignal')),'OneSignal not configured -> post still saved, no call');
ok(B.call({op:'pushtest',pw:PW}).result==='not set up','test says "not set up"');
// OneSignal error must not break saving
B=make(true,true);r=B.call({op:'save',pw:PW,ch:CH,text:long,notify:true});ok(r.ok&&/failed/.test(r.push)&&r.slug,'OneSignal error -> post still saved, message says failed');
console.log(f?f+' FAILED of '+n:'push checks '+n+' ALL PASSED');process.exit(f?1:0);
