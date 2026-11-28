// Mock test: moderators with chosen powers + subject change. Run: node tools/mods_test.js
const vm=require('vm'),fs=require('fs'),crypto=require('crypto');let n=0,f=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
function make(){const props={},cache={},gh={},rows=[['x']];
 const sh={appendRow:r=>rows.push(r),getLastRow:()=>rows.length,deleteRows(){},getDataRange:()=>({getValues:()=>rows.slice()}),setFrozenRows(){},getRange:()=>({setNumberFormat(){},setValue(){}})};
 const ctx={console,Logger:{log(){}},SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:()=>sh,insertSheet:()=>sh}),getActive(){}},
 ContentService:{MimeType:{JSON:1},createTextOutput:s=>({s,setMimeType(){return this}})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v},remove:k=>{delete cache[k]}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]}})},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 Utilities:{DigestAlgorithm:{SHA_256:1},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()].map(b=>b>127?b-256:b),base64Encode:x=>Buffer.from(typeof x==='string'?x:Buffer.from(x.map(b=>(b+256)%256))).toString('base64'),base64Decode:s=>[...Buffer.from(s,'base64')].map(b=>b>127?b-256:b),newBlob:x=>({getBytes:()=>[...Buffer.from(typeof x==='string'?x:Buffer.from(x.map(b=>(b+256)%256)))].map(b=>b>127?b-256:b),getDataAsString:()=>Buffer.from(typeof x==='string'?x:x.map(b=>(b+256)%256)).toString('utf8')}),formatDate:()=>'2026-11-28T12:00:00+06:00'},
 UrlFetchApp:{fetch:(u,o)=>{const p=u.split('/contents/')[1];const path=p&&decodeURI(p.split('?')[0]);const body=o.payload&&JSON.parse(o.payload);let code=200,txt='{}';
  if(o.method==='GET'){if(path in gh)txt=JSON.stringify({sha:'s',content:gh[path].content});else code=404}
  else if(o.method==='PUT'){gh[path]={content:body.content};txt='{"content":{}}'}
  else if(o.method==='DELETE'){if(!(path in gh))code=404;else delete gh[path]}
  return {getResponseCode:()=>code,getContentText:()=>txt}}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('backend/Code.txt','utf8')+';this.__d=doPost;',ctx);
 return {call:o=>JSON.parse(ctx.__d({postData:{contents:JSON.stringify(o)}}).s),gh,props}}
const B=make(),c=B.call,PW='CHANGE-THIS-PASSWORD',b64=s=>Buffer.from(s).toString('base64'),CH='sawtulzilzal';
ok(c({op:'modsave',mu:'ali_mod',mp:'longpassword123',perms:['post','comments']}).error==='Wrong admin password.','only owner can add moderators');
let r=c({op:'modsave',pw:PW,mu:'ali_mod',mname:'Ali',mp:'longpassword123',perms:['post','comments','hack']});ok(r.ok&&r.mods.length===1&&r.mods[0].perms.join()==='post,comments','moderator added, unknown power dropped');
ok(c({op:'modsave',pw:PW,mu:'owner',mp:'longpassword123',perms:[]}).error,'cannot create "owner"');
ok(c({op:'modsave',pw:PW,mu:'bad name',mp:'longpassword123',perms:[]}).error,'bad username rejected');
ok(c({op:'modsave',pw:PW,mu:'short',mp:'abc',perms:[]}).error,'short password rejected');
ok(!JSON.stringify(c({op:'modlist',pw:PW})).includes('longpassword123')&&!B.props.mods.includes('longpassword123'),'password never stored in plain text');
r=c({op:'login',user:'ali_mod',pw:'longpassword123'});ok(r.ok&&r.me.owner===false&&r.me.perms.join()==='post,comments'&&r.stats===null&&r.mods===undefined,'moderator login: own powers only, no stats, no moderator list');
ok(c({op:'login',user:'ali_mod',pw:PW}).error==='Wrong username or password.','owner password does not work as moderator');
r=c({op:'login',pw:PW});ok(r.me.owner===true&&r.mods.length===1&&r.stats,'owner login sees moderators + stats');
const M={user:'ali_mod',pw:'longpassword123'};
r=c({op:'save',...M,ch:CH,text:'নতুন লেখা'});ok(r.ok&&r.slug,'moderator with "post" can publish');const slug=r.slug;
ok(c({op:'save',...M,ch:CH,slug,text:'edit'}).error&&/permission/.test(c({op:'save',...M,ch:CH,slug,text:'edit'}).error),'cannot edit without "edit" power');
ok(/permission/.test(c({op:'delete',...M,ch:CH,slug}).error),'cannot delete without "delete"');
ok(/permission/.test(c({op:'setflag',...M,ch:CH,slug,key:'show',val:'no'}).error),'cannot hide without "visibility"');
ok(/permission/.test(c({op:'setcat',...M,ch:CH,slug,val:'Satire & Stories'}).error),'cannot set subject without "category"');
ok(/permission/.test(c({op:'stats',...M}).error),'no statistics without "stats"');
ok(/Only the owner/.test(c({op:'modsave',...M,mu:'x_y_z',mp:'longpassword123',perms:[]}).error),'moderator cannot add moderators');
ok(/Only the owner/.test(c({op:'cset',...M,mode:'open'}).error),'moderator cannot change comment mode');
ok(c({op:'clist',...M}).ok,'moderator with "comments" can list comments');
// grant more powers
c({op:'modsave',pw:PW,mu:'ali_mod',perms:['post','edit','category','visibility']});
ok(c({op:'save',...M,ch:CH,slug,text:'edited'}).ok,'now may edit');
ok(c({op:'setcat',...M,ch:CH,slug,val:'Satire & Stories'}).ok,'now may set the subject');
const txt=Buffer.from(B.gh['content/posts/'+CH+'/'+slug+'.txt'].content,'base64').toString('utf8');ok(/category: Satire & Stories/.test(txt)&&/---\nedited/.test(txt),'subject written in the post header, text kept');
ok(c({op:'setcat',...M,ch:CH,slug,val:''}).ok&&!/category:/.test(Buffer.from(B.gh['content/posts/'+CH+'/'+slug+'.txt'].content,'base64').toString('utf8')),'subject can be cleared');
ok(c({op:'setcat',...M,ch:CH,slug,val:'a|b'}).error,'bad subject name rejected');
ok(c({op:'setflag',...M,ch:CH,slug,key:'show',val:'no'}).ok,'now may hide');
// lock-out is per account, switch off, delete
for(let i=0;i<5;i++)c({op:'login',user:'ali_mod',pw:'bad'+i});
ok(/Too many/.test(c({op:'login',user:'ali_mod',pw:'longpassword123'}).error),'moderator locked after 5 wrong tries');
ok(c({op:'login',pw:PW}).ok,'owner NOT locked by moderator mistakes');
B.props.mods=B.props.mods; r=c({op:'modsave',pw:PW,mu:'ali_mod',on:false,perms:['post']});ok(r.ok,'switched off');
ok(c({op:'login',user:'ali_mod',pw:'longpassword123'}).error,'switched-off moderator cannot sign in (also resets lock)');
c({op:'modsave',pw:PW,mu:'ali_mod',on:true,mp:'anotherlongpass1',perms:['post']});ok(c({op:'login',user:'ali_mod',pw:'anotherlongpass1'}).ok&&c({op:'login',user:'ali_mod',pw:'longpassword123'}).error,'owner can reset a moderator password');
r=c({op:'setpw',user:'ali_mod',pw:'anotherlongpass1',np:'mynewpassword99'});ok(r.ok&&c({op:'login',user:'ali_mod',pw:'mynewpassword99'}).ok,'moderator can change own password');
ok(c({op:'login',pw:PW}).ok,'owner password unchanged by moderator password change');
ok(c({op:'moddel',pw:PW,mu:'ali_mod'}).mods.length===0&&c({op:'login',user:'ali_mod',pw:'mynewpassword99'}).error,'moderator deleted');
ok(c({op:'moddel',pw:PW,mu:'ghost'}).error,'unknown moderator');
console.log(f?f+' FAILED of '+n:'moderator checks '+n+' ALL PASSED');process.exit(f?1:0);
