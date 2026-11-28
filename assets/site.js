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
