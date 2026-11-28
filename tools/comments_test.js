// Mock test: view counter + public comments + moderation. Run: node tools/comments_test.js
const vm=require('vm'),fs=require('fs'),crypto=require('crypto');let n=0,f=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
function make(){const S={},props={},cache={};
 const mk=(name)=>{const rows=[];const sh={rows,appendRow:r=>rows.push(r),getLastRow:()=>rows.length,deleteRow:i=>rows.splice(i-1,1),deleteRows:(a,c)=>rows.splice(a-1,c),getDataRange:()=>({getValues:()=>rows.slice()}),setFrozenRows(){},getRange:(r,c)=>({setNumberFormat(){},setValue:v=>{rows[r-1][c-1]=v}})};S[name]=sh;return sh};
 const ctx={console,Logger:{log(){}},SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:k=>S[k]||null,insertSheet:k=>mk(k)}),getActive(){}},
 ContentService:{MimeType:{JSON:1},createTextOutput:s=>({s,setMimeType(){return this}})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v},remove:k=>{delete cache[k]}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]}})},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 Utilities:{DigestAlgorithm:{SHA_256:1},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()].map(b=>b>127?b-256:b),base64Encode:x=>Buffer.from(x).toString('base64'),formatDate:()=>'2026-11-28 12:00'},UrlFetchApp:{fetch(){}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('backend/Code.txt','utf8')+';this.__d=doPost;',ctx);
 return {call:o=>JSON.parse(ctx.__d({postData:{contents:JSON.stringify(o)}}).s),S,props}}
const B=make(),c=B.call,P='/posts/sawtulzilzal/2026-02-05-323/',PW='CHANGE-THIS-PASSWORD',ua='Mozilla/5.0 (Linux; Android 13) Chrome/120';
let r=c({op:'pv',page:P,count:true,m:{ua}});ok(r.ok&&r.views===1,'first view counts 1');
r=c({op:'pv',page:P,count:true,m:{ua}});ok(r.views===2,'second view counts 2');
r=c({op:'pv',page:P,count:false,m:{ua}});ok(r.views===2,'count:false does not increase');
r=c({op:'pv',page:P,count:true,m:{ua:'Googlebot crawler'}});ok(r.views===2,'bots not counted');
ok(c({op:'pv',page:'/admin/',count:true}).error,'bad page rejected');
ok(c({op:'pv',page:'/posts/x/../../etc/',count:true}).error,'path trick rejected');
r=c({op:'cpost',page:P,vid:'vis1abc',text:'জাযাকাল্লাহ, খুব ভালো লেখা'});ok(r.ok&&r.shown&&/^[A-Z][a-z]+ [A-Z][a-z]+ \d{4}$/.test(r.name),'comment posted with auto name '+r.name);
const nm=r.name;r=c({op:'cpost',page:P,vid:'vis1abc',text:'second'});ok(r.name===nm,'same visitor keeps same guest name');
r=c({op:'cpost',page:P,vid:'vis2xyz',text:'hello'});ok(r.name!==nm,'other visitor gets other name');
r=c({op:'pv',page:P,count:false,m:{ua}});ok(r.comments.length===3&&r.comments[0].text==='hello','comments returned newest first');ok(!('vid' in r.comments[0]),'visitor id not leaked');
ok(/Links are not allowed/.test(c({op:'cpost',page:P,vid:'v3',text:'visit http://spam.xyz now'}).error),'links blocked');
ok(/Links are not allowed/.test(c({op:'cpost',page:P,vid:'v3',text:'buy at spam.com'}).error),'bare domain blocked');
ok(c({op:'cpost',page:P,vid:'v3',text:'x'}).error,'too short');
ok(c({op:'cpost',page:P,vid:'v3',text:'a'.repeat(1001)}).error,'too long');
ok(c({op:'cpost',page:P,vid:'v3',text:'bot text',hp:'filled'}).shown===false&&B.S.Comments.rows.length===4,'honeypot ignored silently');
c({op:'cpost',page:P,vid:'flood',text:'one one'});c({op:'cpost',page:P,vid:'flood',text:'two two'});c({op:'cpost',page:P,vid:'flood',text:'three'});
ok(/Too many/.test(c({op:'cpost',page:P,vid:'flood',text:'four four'}).error),'rate limit after 3');
r=c({op:'cpost',page:P,vid:'v9',text:'=HYPERLINK("x")'});ok(String(B.S.Comments.rows.slice(-1)[0][5]).charAt(0)==="'",'formula injection neutralised');
ok(c({op:'clist'}).error==='Wrong admin password.','clist needs password');ok(c({op:'cmod',id:'x',action:'delete'}).error,'cmod needs password');ok(c({op:'cset',mode:'review'}).error,'cset needs password');
let L=c({op:'clist',pw:PW});ok(L.ok&&L.comments.length>=5&&L.mode==='open','admin lists comments');
const id=L.comments.find(x=>x.text==='hello').id;ok(c({op:'cmod',pw:PW,id,action:'hide'}).ok,'hide');r=c({op:'pv',page:P,count:false,m:{ua}});ok(!r.comments.some(x=>x.text==='hello')&&r.comments.length===L.comments.filter(x=>x.status==='ok').length-1,'hidden comment disappears from site');
ok(c({op:'cmod',pw:PW,id,action:'approve'}).ok,'approve');ok(c({op:'cmod',pw:PW,id,action:'delete'}).ok&&!c({op:'clist',pw:PW}).comments.some(x=>x.id===id),'delete');
ok(c({op:'cmod',pw:PW,id:'nope',action:'hide'}).error,'unknown id');
ok(c({op:'cset',pw:PW,mode:'review'}).mode==='review','review mode set');r=c({op:'cpost',page:P,vid:'rev1',text:'needs approval'});ok(r.shown===false&&/review/.test(r.note),'review mode: not shown');
ok(!c({op:'pv',page:P,count:false,m:{ua}}).comments.some(x=>x.text==='needs approval'),'pending not public');
const pid=c({op:'clist',pw:PW}).comments.find(x=>x.text==='needs approval').id;c({op:'cmod',pw:PW,id:pid,action:'approve'});ok(c({op:'pv',page:P,count:false,m:{ua}}).comments.some(x=>x.text==='needs approval'),'approved pending appears');
ok(c({op:'cset',pw:PW,mode:'zzz'}).error,'bad mode');
console.log(f?f+' FAILED of '+n:'comments checks '+n+' ALL PASSED');process.exit(f?1:0);
