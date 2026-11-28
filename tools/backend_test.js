// Mock test of backend/Code.txt (no Google, no internet). Run: node tools/backend_test.js
const vm=require('vm'),fs=require('fs'),crypto=require('crypto');let fails=0,n=0;
const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}};
function fmt(d,tz,p){const t=new Date(d.getTime()+6*3600e3),z=x=>String(x).padStart(2,'0');const Y=t.getUTCFullYear(),M=z(t.getUTCMonth()+1),D=z(t.getUTCDate()),h=z(t.getUTCHours()),m=z(t.getUTCMinutes()),s=z(t.getUTCSeconds());
 return p.replace('yyyy',Y).replace('MM',M).replace('dd',D).replace('HH',h).replace('mm',m).replace('ss',s).replace('XXX','+06:00').replace(/'T'/g,'T')}
function make(){const rows=[['time']],props={},cache={},gh={},calls=[];
 const sheet={appendRow:r=>rows.push(r),getLastRow:()=>rows.length,deleteRows:(a,c)=>rows.splice(a-1,c),getDataRange:()=>({getValues:()=>rows.slice()}),setFrozenRows(){},getRange:()=>({setNumberFormat(){}})};
 const ctx={console,Logger:{log(){}},
  SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>n==='Visits'?sheet:null,insertSheet:()=>sheet}),getActive(){}},
  ContentService:{MimeType:{JSON:1},createTextOutput:s=>({s,setMimeType(){return this}})},
  CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v},remove:k=>{delete cache[k]}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]}})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{DigestAlgorithm:{SHA_256:1},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()],base64Encode:x=>Buffer.from(typeof x==='string'?x:Buffer.from(x.map(b=>(b+256)%256))).toString('base64'),formatDate:fmt,newBlob:s=>({getBytes:()=>[...Buffer.from(s,'utf8')].map(b=>b>127?b-256:b)})},
  UrlFetchApp:{fetch:(u,o)=>{calls.push({u,o});const p=u.split('/contents/')[1];const path=p&&decodeURI(p.split('?')[0]);const body=o.payload&&JSON.parse(o.payload);let code=200,txt='{}';
    if(o.method==='GET'){if(path in gh)txt=JSON.stringify({sha:gh[path].sha});else code=404}
    else if(o.method==='PUT'){gh[path]={sha:'s'+calls.length,content:body.content,sent:body};txt='{"content":{}}'}
    else if(o.method==='DELETE'){if(!(path in gh))code=404;else delete gh[path]}
    return {getResponseCode:()=>code,getContentText:()=>txt}}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('backend/Code.txt','utf8')+';this.__d=doPost;this.__r=resetAdminPassword;',ctx);
 const call=o=>JSON.parse(ctx.__d({postData:{contents:JSON.stringify(o)}}).s);return {call,rows,gh,calls,props,ctx}}
const PW='CHANGE-THIS-PASSWORD',b64=s=>Buffer.from(s).toString('base64');
let B=make(),c=B.call;
ok(c({op:'login',pw:'x'}).error==='Wrong admin password.','wrong password rejected');
ok(c({op:'login',pw:PW}).ok===true,'right password accepted');
for(let i=0;i<5;i++)c({op:'login',pw:'bad'+i});ok(/Too many/.test(c({op:'login',pw:PW}).error||''),'lock-out after 5 wrong tries (even right pw)');
B=make();c=B.call;
ok(c({op:'nope'}).error==='Unknown operation.','unknown op');
ok(c({op:'save',ch:'sawtulzilzal',text:'x'}).error==='Wrong admin password.','save needs password');
// visits
const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
c({op:'visit',vid:'abc123',page:'/posts/',title:'Posts',ref:'https://www.google.com/search?q=x',first:true,m:{ua,sc:'390x844',lang:'bn-BD',tz:'Asia/Dhaka'}});
c({op:'visit',vid:'abc123',page:'/about/',title:'About',ref:'',m:{ua:'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537',sc:'1280x800',lang:'en',tz:'Asia/Dhaka'}});
ok(B.rows.length===3,'2 visits logged, got '+(B.rows.length-1));
ok(B.rows[1][7]==='Phone'&&B.rows[1][6]==='iOS'&&B.rows[1][5]==='Safari','phone/iOS/Safari detected: '+B.rows[1].slice(5,8));
ok(B.rows[2][7]==='Desktop'&&B.rows[2][6]==='Windows'&&B.rows[2][5]==='Chrome','desktop/Windows/Chrome detected');
ok(B.rows[1][11]==='yes','first visit flag');
c({op:'visit',vid:'bot1',page:'/',m:{ua:'Googlebot/2.1'}});ok(B.rows.length===3,'bot not logged');
c({op:'visit',vid:'adm',page:'/admin/',m:{ua}});ok(B.rows.length===3,'admin page not logged');
c({op:'visit',vid:'inj',page:'=HYPERLINK("x")',m:{ua}});ok(/^'=/.test(B.rows[3][2]),'formula injection neutralised');
for(let i=0;i<70;i++)c({op:'visit',vid:'flood',page:'/',m:{ua}});ok(B.rows.length<=3+1+60,'per-visitor rate limit ('+B.rows.length+')');
const st=c({op:'stats',pw:PW}).stats;ok(st.today>=3&&st.unique30>=3&&st.perDay.length===30,'stats shape');ok(st.pages[0]&&st.devices.length>0&&st.referrers[0][0]==='google.com','stats breakdowns, referrer host google.com');
// save
const post={op:'save',pw:PW,ch:'sawtulzilzal',title:'শিরোনাম',text:'প্রথম লাইন\n\nদ্বিতীয়',category:'ইতিহাস',tags:'#a, #b',photos:[{name:'p1.png',b64:b64('JPG')}],files:[{name:'doc.pdf',b64:b64('PDF')}]};
const r=c(post);ok(r.ok&&/^\/posts\/sawtulzilzal\/\d{4}-\d\d-\d\d-w\d+\/$/.test(r.url),'save ok '+JSON.stringify(r));
const paths=Object.keys(B.gh);ok(paths.length===3,'3 files committed: '+paths.join(' | '));
const pf=paths.find(p=>p.endsWith('.txt')),txt=Buffer.from(B.gh[pf].content,'base64').toString('utf8');
ok(/^title: শিরোনাম\ndate: \d{4}-\d\d-\d\dT[\d:]+\+06:00\nchannel: sawtulzilzal\ncategory: ইতিহাস\ntags: #a, #b\nphotos: [\w.-]+\.jpg\nfiles: [\w.-]+\.pdf\n---\nপ্রথম লাইন\n\nদ্বিতীয়\n$/.test(txt),'post file format:\n'+txt);
ok(paths.some(p=>p.startsWith('content/media/sawtulzilzal/'))&&paths.some(p=>p.startsWith('content/files/sawtulzilzal/')),'media and files paths');
// edit same slug -> sha used
const slug=r.slug;const e=c({op:'save',pw:PW,ch:'sawtulzilzal',slug,date:/date: (.+)/.exec(txt)[1],title:'নতুন',text:'বদলানো',oldPhotos:[],oldFiles:[]});
ok(e.ok&&B.gh[pf].sent.sha,'edit overwrites with sha');ok(/title: নতুন/.test(Buffer.from(B.gh[pf].content,'base64').toString('utf8')),'edit content updated');
// extra header lines preserved (imported posts), junk ignored
const ex=c({op:'save',pw:PW,ch:'sawtulzilzal',slug:'2026-01-01-111',date:'2026-01-01T10:00:00+06:00',title:'t',text:'b',telegram:'https://t.me/x/1',extra:['forwarded_from: Someone','missing: video (3.0 MB) [msg 5]','evil: x','updated: 2026-02-01T00:00:00+06:00']});
const et=Buffer.from(B.gh['content/posts/sawtulzilzal/2026-01-01-111.txt'].content,'base64').toString('utf8');ok(ex.ok&&/telegram: https:\/\/t.me\/x\/1/.test(et)&&/forwarded_from: Someone/.test(et)&&/missing: video/.test(et)&&/updated: 2026/.test(et)&&!/evil/.test(et),'imported-post header lines preserved, unknown ignored:\n'+et);
// validations
ok(c({op:'save',pw:PW,ch:'evil',text:'x'}).error==='Unknown channel.','bad channel');
ok(/needs text/.test(c({op:'save',pw:PW,ch:'sawtulzilzal'}).error),'empty post rejected');
ok(c({op:'save',pw:PW,ch:'sawtulzilzal',text:'x',slug:'../etc'}).error==='Bad post id.','path traversal slug rejected');
ok(/Bad date/.test(c({op:'save',pw:PW,ch:'sawtulzilzal',text:'x',date:'yesterday'}).error),'bad date rejected');
ok(/larger than 8 MB/.test(c({op:'save',pw:PW,ch:'sawtulzilzal',text:'x',files:[{name:'big.pdf',b64:'A'.repeat(12*1048576)}]}).error),'file size cap');
ok(c({op:'save',pw:PW,ch:'sawtulzilzal',text:'x',photos:[{name:'../../x.png',b64:b64('J')}]}).ok&&!Object.keys(B.gh).some(p=>p.includes('..')),'photo name sanitised');
// commits carry the neutral author, no personal e-mail
ok(B.gh[pf]&&B.gh[pf].sent.author&&B.gh[pf].sent.author.email==='sawtulzilzal@users.noreply.github.com'&&B.gh[pf].sent.committer.name==='Sawtul Zilzal','commit author/committer are the neutral noreply identity');
// delete
ok(c({op:'delete',pw:PW,ch:'sawtulzilzal',slug}).ok&&!(pf in B.gh),'delete removes post file');
ok(/not found/.test(c({op:'delete',pw:PW,ch:'sawtulzilzal',slug}).error),'delete missing post');
// token never leaks in responses; header present
ok(!JSON.stringify(r).includes('PASTE-GITHUB'),'token not in response');ok(B.calls.every(x=>x.o.headers.Authorization==='Bearer PASTE-GITHUB-TOKEN-HERE'),'token sent only to GitHub');ok(B.calls.every(x=>x.u.startsWith('https://api.github.com/repos/sawtulzilzal/')),'only github.com calls');
// setpw
ok(/at least 10/.test(c({op:'setpw',pw:PW,np:'short'}).error),'short new pw rejected');
ok(c({op:'setpw',pw:PW,np:'a-very-long-new-password'}).ok,'password changed');ok(c({op:'login',pw:PW}).error==='Wrong admin password.','old password no longer works');ok(c({op:'login',pw:'a-very-long-new-password'}).ok,'new password works');
B.ctx.__r();ok(c({op:'login',pw:PW}).ok,'resetAdminPassword restores constant');
console.log('backend checks',n,fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0);
