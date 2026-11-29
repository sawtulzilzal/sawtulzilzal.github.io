(function(){var r=document.documentElement,K='sz-theme';
function ap(t,keep){r.setAttribute('data-theme',t);var b=document.getElementById('tg');if(b){var l=t==='light';b.textContent=l?'☾ Dark':'☀ Light';b.setAttribute('aria-label',l?'Switch to dark mode':'Switch to light mode')}if(keep){try{localStorage.setItem(K,t)}catch(e){}}}
ap(r.getAttribute('data-theme')||'dark',false);var tb=document.getElementById('tg');if(tb)tb.onclick=function(){ap(r.getAttribute('data-theme')==='light'?'dark':'light',true)};
var n=document.querySelector('nav');function fade(){if(!n)return;var m=n.scrollWidth-n.clientWidth,l=n.scrollLeft;n.className=m<=4?'s1':(l<4?'':l>m-4?'s3':'s2')}
if(n){n.addEventListener('scroll',fade,{passive:true});addEventListener('resize',fade);fade()}
var lb=document.getElementById('lb');if(lb){var im=lb.querySelector('img'),list=[],i=0;function show(k){i=(k+list.length)%list.length;im.src=list[i].getAttribute('data-full')||list[i].src;lb.classList.add('on')}
 [].forEach.call(document.querySelectorAll('.gal img'),function(g,k){list.push(g);g.addEventListener('click',function(){show(k)})});
 lb.addEventListener('click',function(e){if(e.target===lb||e.target.tagName==='BUTTON')lb.classList.remove('on')});
 addEventListener('keydown',function(e){if(!lb.classList.contains('on'))return;if(e.key==='Escape')lb.classList.remove('on');if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)})}
var q=document.getElementById('q');if(q){var out=document.getElementById('res'),data=null,P=new URLSearchParams(location.search);
 function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 function run(){var t=q.value.trim().toLowerCase();if(!data)return;if(t.length<2){out.innerHTML='<p class="note">Type at least two letters. Search works in Bangla and English.</p>';return}
  var hit=data.filter(function(p){return (p.t+' '+p.x).toLowerCase().indexOf(t)>-1}).slice(0,60);out.innerHTML=hit.length?hit.map(function(p){return '<a href="'+p.u+'"><b lang="bn">'+esc(p.t)+'</b><span>'+esc(p.d)+' · '+esc(p.c)+'</span></a>'}).join(''):'<p class="note">No posts found.</p>'}
 q.addEventListener('input',run);fetch('/search.json').then(function(x){return x.json()}).then(function(j){data=j;if(P.get('q')){q.value=P.get('q')}run()}).catch(function(){out.innerHTML='<p class="note">Search could not load. Please try again.</p>'})}
})();
/* visitor log beacon (anonymous; respects Do Not Track; never on /admin) */
(function(){var A=window.SZ_API;if(!A||navigator.doNotTrack==='1'||/^\/admin/.test(location.pathname))return;var vid,first=false;try{vid=localStorage.getItem('sz-vid');if(!vid){vid=Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('sz-vid',vid);first=true}}catch(e){vid='anon'+Math.random().toString(36).slice(2,8)}
try{fetch(A,{method:'POST',mode:'no-cors',keepalive:true,body:JSON.stringify({op:'visit',vid:vid,first:first,page:location.pathname,title:document.title.slice(0,120),ref:document.referrer,m:{ua:navigator.userAgent,sc:screen.width+'x'+screen.height,lang:navigator.language,tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'')}})}).catch(function(){})}catch(e){}})();

/* views + public comments (needs SZ_API; anonymous; guest name is made by the server) */
(function(){var A=window.SZ_API,E=document.getElementById('eng');if(!A||!E)return;var pg=E.getAttribute('data-page'),vid;try{vid=localStorage.getItem('sz-vid')||'';if(!vid){vid=Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('sz-vid',vid)}}catch(e){vid='anon'+Math.random().toString(36).slice(2,8)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function post(o){return fetch(A,{method:'POST',body:JSON.stringify(o)}).then(function(r){return r.json()})}
function item(c){return '<div class="ci"><b>'+esc(c.name)+'</b> <span>'+esc(c.time||'just now')+'</span><p lang="bn">'+esc(c.text).replace(/\n/g,'<br>')+'</p></div>'}
function draw(L){document.getElementById('cn').textContent=L.length?'('+L.length+')':'';document.getElementById('cl').innerHTML=L.length?L.map(item).join(''):'<p class="note">No comments yet. Be the first.</p>'}
var seen='sz-pv:'+pg,count=true;try{if(sessionStorage.getItem(seen))count=false;else sessionStorage.setItem(seen,'1')}catch(e){}
if(navigator.doNotTrack==='1')count=false;var list=[];
post({op:'pv',page:pg,count:count,m:{ua:navigator.userAgent}}).then(function(j){if(j.error)return;E.hidden=false;document.getElementById('vw').textContent='👁 '+j.views+(j.views===1?' view':' views');list=j.comments||[];draw(list)}).catch(function(){});
document.getElementById('cb').onclick=function(){var t=document.getElementById('ct'),s=document.getElementById('cs'),b=this;s.textContent='';if(t.value.trim().length<2){s.textContent='Please write a comment.';return}b.disabled=true;b.classList.add('busy');
 post({op:'cpost',page:pg,vid:vid,text:t.value,hp:document.getElementById('hp').value}).then(function(j){b.disabled=false;b.classList.remove('busy');if(j.error){s.textContent=j.error;return}t.value='';s.textContent=j.note||'Done.';if(j.shown){list.unshift({name:j.name,text:j.text,time:'just now'});draw(list)}}).catch(function(){b.disabled=false;b.classList.remove('busy');s.textContent='Could not reach the server. Try again.'})}})();

/* push notification banner (optional; needs window.SZ_ONESIGNAL = OneSignal App ID). Asked once, never on /admin, remembered for 30 days if declined. */
(function(){var ID=window.SZ_ONESIGNAL;if(!ID||/^\/admin/.test(location.pathname)||!('Notification' in window)||!('serviceWorker' in navigator)||Notification.permission!=='default')return;
try{var no=+localStorage.getItem('sz-push-no');if(no&&Date.now()-no<30*864e5)return}catch(e){}
function sdk(){if(window.__szos)return;window.__szos=1;window.OneSignalDeferred=window.OneSignalDeferred||[];window.OneSignalDeferred.push(function(O){return O.init({appId:ID,serviceWorkerPath:'/OneSignalSDKWorker.js',notifyButton:{enable:false}})});var s=document.createElement('script');s.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';s.defer=true;document.head.appendChild(s)}
setTimeout(function(){if(Notification.permission!=='default')return;var d=document.createElement('div');d.className='pushbar';d.setAttribute('role','dialog');d.setAttribute('aria-label','Notifications');
d.innerHTML='<p><b>New articles, straight to your phone.</b> Get a notification when a new article is published. You can switch it off any time.</p><div><button type="button" class="pb-y">Enable</button><button type="button" class="pb-n">Not now</button></div>';document.body.appendChild(d);
d.querySelector('.pb-y').onclick=function(){d.remove();sdk();window.OneSignalDeferred.push(function(O){O.Notifications.requestPermission()})};
d.querySelector('.pb-n').onclick=function(){d.remove();try{localStorage.setItem('sz-push-no',String(Date.now()))}catch(e){}}},8000)})();

/* loading bar + pressed/busy feedback for page changes (v1u) */
(function(){var bar=document.getElementById('szbar');if(!bar){bar=document.createElement('div');bar.id='szbar';bar.setAttribute('aria-hidden','true');document.body.appendChild(bar)}
var tm=null,w=0,mark=null;
function stop(){clearInterval(tm);tm=null;bar.style.width='0';bar.classList.remove('on');if(mark){mark.classList.remove('busy');mark=null}}
function start(el){if(tm)return;w=12;bar.style.transition='none';bar.style.width='0';void bar.offsetWidth;bar.style.transition='';bar.classList.add('on');bar.style.width=w+'%';
 if(el&&el.classList&&(el.classList.contains('btn')||el.classList.contains('pc')||el.classList.contains('tp'))){mark=el;el.classList.add('busy')}
 tm=setInterval(function(){w+=(90-w)*.12;bar.style.width=w+'%'},250);setTimeout(stop,12000)}
document.addEventListener('click',function(e){if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
 if(a.target&&a.target!=='_self'||a.hasAttribute('download'))return;var h=a.getAttribute('href');if(!h||h.charAt(0)==='#'||/^(mailto:|tel:|javascript:)/i.test(h))return;
 var u;try{u=new URL(a.href,location.href)}catch(x){return}if(u.origin!==location.origin)return;if(u.pathname===location.pathname&&u.search===location.search)return;
 if(a.closest('#lb'))return;start(a)},false);
addEventListener('pageshow',function(e){if(e.persisted)stop()});
addEventListener('pagehide',function(){if(tm){w=96;bar.style.width='96%'}})})();

/* polish (v1v): header shadow, reading progress, back-to-top, scroll reveal, instant-feel prefetch, share buttons */
(function(){var d=document,de=d.documentElement,hd=d.querySelector('header'),post=d.querySelector('.post'),rp=null,up=d.createElement('button'),tk=0;
up.id='up';up.type='button';up.setAttribute('aria-label','Back to top');up.textContent='↑';d.body.appendChild(up);
up.addEventListener('click',function(){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
if(post){rp=d.createElement('div');rp.id='rp';rp.setAttribute('aria-hidden','true');d.body.appendChild(rp)}
function tick(){tk=0;var y=window.pageYOffset||de.scrollTop;if(hd)hd.classList.toggle('sc',y>8);up.classList.toggle('on',y>700);
 if(rp){var h=de.scrollHeight-innerHeight;rp.style.transform='scaleX('+(h>0?Math.min(1,y/h):0)+')'}}
addEventListener('scroll',function(){if(!tk)tk=requestAnimationFrame(tick)},{passive:true});tick();
/* scroll reveal (content stays visible if JS or IntersectionObserver is missing) */
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion:reduce)').matches){var els=[].slice.call(d.querySelectorAll('.pc,.cc,.sh'));
 if(els.length){de.classList.add('rv');var seen=new Map();els.forEach(function(e){var p=e.parentNode,n=seen.get(p)||0;seen.set(p,n+1);e.style.setProperty('--d',(n%6)*60+'ms');e.classList.add('rvi')});
 var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){var e=x.target;io.unobserve(e);e.classList.add('in');setTimeout(function(){e.classList.remove('rvi','in');e.style.removeProperty('--d')},900)}})},{threshold:.06,rootMargin:'0px 0px -5% 0px'});
 els.forEach(function(e){io.observe(e)});
 setTimeout(function(){els.forEach(function(e){if(e.classList.contains('rvi')&&!e.classList.contains('in')){var r=e.getBoundingClientRect();if(r.top<innerHeight*1.2){e.classList.add('in')}}})},2500)}}
/* prefetch pages on hover/touch so the next page opens almost instantly */
(function(){var done={},n=0,c=navigator.connection;if(c&&(c.saveData||/2g/.test(c.effectiveType||'')))return;
 function pf(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a||n>14)return;var u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||u.hash&&u.pathname===location.pathname||done[u.pathname]||u.pathname===location.pathname||/\.(pdf|zip|mp4|mp3|docx?|xlsx?)$/i.test(u.pathname)||u.pathname.indexOf('/admin')===0)return;
  done[u.pathname]=1;n++;var l=d.createElement('link');l.rel='prefetch';l.href=u.pathname+u.search;d.head.appendChild(l)}
 d.addEventListener('mouseover',pf,{passive:true});d.addEventListener('touchstart',pf,{passive:true})})();
/* article: copy link / share */
if(post){var h1=post.querySelector('h1');if(h1){var row=d.createElement('div');row.className='shr';
 function mk(t,f){var b=d.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',function(){f(b)});row.appendChild(b);return b}
 if(navigator.share)mk('Share',function(){navigator.share({title:d.title,url:location.href.split('#')[0]}).catch(function(){})});
 mk('Copy link',function(b){var u=location.href.split('#')[0],ok=function(){var o=b.textContent;b.textContent='Copied ✓';setTimeout(function(){b.textContent='Copy link'},1700)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(ok,function(){prompt('Copy this link',u)});else prompt('Copy this link',u)});
 h1.parentNode.insertBefore(row,h1.nextSibling)}}
})();
