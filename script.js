var $=function(s){return document.querySelector(s)};
var S={decks:[],recent:[]};
try{S=JSON.parse(localStorage.getItem('quizmo')||'null')||S}catch(e){}
function save(){try{if(sb&&user)localStorage.setItem('quizmo-ui-'+user.id,JSON.stringify({recent:S.recent,open:S.open}));else if(!sb)localStorage.setItem('quizmo',JSON.stringify(S))}catch(e){}}
var uid=function(){return window.crypto&&crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)})};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
function shuf(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
var nav={d:null,t:null,v:null},study=null,M=$('#modal'),lastF=null;
var IC={
 home:'<path d="M3 11l9-8 9 8"/><path d="M5 9.5V20h5v-5.5h4V20h5V9.5"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 right:'<path d="M9 5l7 7-7 7"/>',
 down:'<path d="M5 9l7 7 7-7"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 more:'<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>',
 cap:'<path d="M12 4L2 9l10 5 10-5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
 heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
 json:'<path d="M9 4H8a2 2 0 0 0-2 2v3a2 2 0 0 1-2 2 2 2 0 0 1 2 2v3a2 2 0 0 0 2 2h1M15 4h1a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2 2 2 0 0 0-2 2v3a2 2 0 0 1-2 2h-1"/>',
 card:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M12 9v6M9 12h6"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 sprout:'<path d="M12 21v-9"/><path d="M12 12c0-3.2-2.2-5-5.5-5 0 3.2 2.2 5 5.5 5z"/><path d="M12 15c0-3.2 2.2-5 5.5-5 0 3.2-2.2 5-5.5 5z"/>',
 half:'<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
 help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.8"/><path d="M12 16.7v.1"/>',
 trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5A2.5 2.5 0 0 0 8 10M16 6h2.5A2.5 2.5 0 0 1 16 10"/><path d="M12 13v4M8.5 20h7M10 17h4"/>',
 vol:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
 mute:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'};
function ic(n,s,c){s=s||20;return '<svg class="ic'+(c?' '+c:'')+'" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC[n]+'</svg>'}
function cn(n){return n+(n===1?' card':' cards')}
function drawer(o){var s=$('#side');o=o===undefined?!s.classList.contains('open'):o;s.classList.toggle('open',o);document.body.classList.toggle('nav-open',o);var b=$('.mb');if(b)b.setAttribute('aria-expanded',o?'true':'false')}
$('#scrim').onclick=function(){drawer(false)};
var PUN=['Review the module again for 5 minutes','Do 5 push ups','Drink a glass of water','Take a 5 minute break away from your screen','Do 10 jumping jacks','Stretch your neck and shoulders for 1 minute','Stand up and walk around the room once','Do 10 squats','Explain one concept out loud as if teaching a friend','Write the 3 hardest terms on paper from memory','Take 5 slow deep breaths'];

/* ---------- matching (ignores case, punctuation, accents; allows a few typos) ---------- */
function norm(s){return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function lev(a,b){var p=[],i,j;for(j=0;j<=b.length;j++)p[j]=j;for(i=1;i<=a.length;i++){var c=[i];for(j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]}
function match(v,c){var y=norm(v);if(!y)return false;return [c.a].concat(c.alt||[]).some(function(t){var x=norm(t),L=x.length,al=L<4?0:L<8?1:L<13?2:3;return lev(x,y)<=al})}

/* ---------- modal helpers (no alert/confirm/prompt) ---------- */
function modal(h,lock){if(M.hidden)lastF=document.activeElement;M.innerHTML='<div class="box" role="dialog" aria-modal="true" tabindex="-1">'+h+'</div>';M.dataset.lock=lock?'1':'';M.hidden=false;document.body.classList.add('lock');var b=M.firstChild,t=b.querySelector('h2');if(t){t.id='mt';b.setAttribute('aria-labelledby','mt')}b.focus({preventScroll:true})}
function closeM(){M.hidden=true;M.innerHTML='';document.body.classList.remove('lock');if(lastF&&document.contains(lastF)&&lastF.focus)lastF.focus();lastF=null}
M.addEventListener('mousedown',function(e){if(e.target===M&&!M.dataset.lock)closeM()});
function info(t){modal('<p>'+esc(t)+'</p><button class="btn p" onclick="closeM()">OK</button>')}
function ask(title,ph,cb){modal('<h2>'+title+'</h2><input id="in" placeholder="'+ph+'"><div class="row"><button class="btn p" id="ok">Save</button><button class="btn" onclick="closeM()">Cancel</button></div>');var i=$('#in');i.focus();var f=function(){var v=i.value.trim();if(v){closeM();cb(v)}};$('#ok').onclick=f;i.onkeydown=function(e){if(e.key==='Enter')f()}}
function sure(t,cb){modal('<p>'+t+'</p><div class="row"><button class="btn d" id="ok">Delete</button><button class="btn" onclick="closeM()">Cancel</button></div>');$('#ok').onclick=function(){closeM();cb()}}

/* ---------- data ---------- */
var COL=['#7cc4b4','#8fb4e3','#e3a977','#d99bb5','#9ccb86','#e0c36f','#e48f8a'];
var LEG={'#2dd4bf':COL[0],'#38bdf8':COL[1],'#fb923c':COL[2],'#f472b6':COL[3],'#4ade80':COL[4],'#facc15':COL[5],'#f87171':COL[6]};
function tone(c){return LEG[String(c).toLowerCase()]||c}
function mk(n,c){return{id:uid(),name:n,color:c||COL[Math.floor(Math.random()*COL.length)],cards:[],subs:[]}}
if(S.subjects&&!S.decks){S.decks=S.subjects.map(function(s){var d=mk(s.name);d.subs=s.folders.filter(function(f){return f.cards.length||f.name!=='General'}).map(function(f){var x=mk(f.name,d.color);x.cards=f.cards;return x});return d});delete S.subjects;save()}
S.decks=S.decks||[];S.recent=S.recent||[];S.open=S.open||{};
function find(id,list,path){list=list||S.decks;path=path||[];for(var i=0;i<list.length;i++){var d=list[i],p=path.concat([d]);if(d.id===id)return{d:d,p:p,list:list};var r=find(id,d.subs,p);if(r)return r}return null}
function total(d){return d.subs.reduce(function(n,s){return n+total(s)},d.cards.length)}
function allCards(d){return d.subs.reduce(function(a,s){return a.concat(allCards(s))},d.cards.slice())}
function flat(list,dep,o){o=o||[];dep=dep||0;(list||S.decks).forEach(function(d){o.push({d:d,dep:dep});flat(d.subs,dep+1,o)});return o}
function fold(){var r=find(nav.t||nav.d);return r&&r.d}
function go(id){nav={d:id||null,t:null,v:null};study=null;if(id){S.recent=[id].concat(S.recent.filter(function(x){return x!==id})).slice(0,8);save()}drawer(false);render()}
function showAll(){nav={d:null,t:null,v:'all'};study=null;drawer(false);render()}
function back(){var r=find(nav.d);go(r&&r.p.length>1?r.p[r.p.length-2].id:null)}
function tog(id,e){e.stopPropagation();S.open[id]=!S.open[id];save();render()}
function newDeck(){ask('New deck','e.g. Airport Systems',function(n){var d=mk(n);S.decks.push(d);save();dbDeck(d,null);go(d.id)})}
function newSub(){var p=fold();ask('New subdeck','e.g. Chapter 1',function(n){var s=mk(n,p.color);p.subs.push(s);S.open[p.id]=true;save();dbDeck(s,p.id);render()})}
function delCard(id){var d=fold();d.cards=d.cards.filter(function(c){return c.id!==id});save();dbDel('cards',id);render()}
function cardMenu(id){modal('<h2>Card</h2><div class="row"><button class="btn d" id="ok">Delete card</button><button class="btn" onclick="closeM()">Cancel</button></div>');$('#ok').onclick=function(){closeM();delCard(id)}}
function deckMenu(){var d=fold();modal('<h2>'+esc(d.name)+'</h2><label>Color</label><div class="row">'+COL.map(function(c){return '<button class="sw" style="background:'+c+'" onclick="setCol(\''+c+'\')" aria-label="Set color"></button>'}).join('')+'</div><div class="row"><button class="btn" onclick="renDeck()">Rename</button><button class="btn d" onclick="delDeck()">Delete deck</button><button class="btn" onclick="closeM()">Close</button></div>')}
function setCol(c){var d=fold();d.color=c;save();dbUpd(d.id,{color:c});closeM();render()}
function renDeck(){closeM();ask('Rename deck','Deck name',function(n){var d=fold();d.name=n;save();dbUpd(d.id,{name:n});render()})}
function delDeck(){closeM();sure('Delete this deck with its subdecks and cards?',function(){var r=find(nav.d),pid=r.p.length>1?r.p[r.p.length-2].id:null;r.list.splice(r.list.indexOf(r.d),1);save();dbDel('decks',r.d.id);go(pid)})}
function addMenu(){modal('<h2>Add</h2><div class="col"><button class="btn" onclick="closeM();newDeck()">New deck</button>'+(nav.d?'<button class="btn" onclick="closeM();newSub()">New subdeck</button>':'')+'<button class="btn" onclick="closeM();needDeck(addCard)">Add cards by typing</button><button class="btn" onclick="closeM();needDeck(addJson)">Add JSON</button><button class="btn" onclick="closeM()">Cancel</button></div>')}
function deckSel(id){return '<select id="sd">'+flat().map(function(x){return '<option value="'+x.d.id+'"'+(x.d.id===id?' selected':'')+'>'+'\u00a0\u00a0'.repeat(x.dep)+esc(x.d.name)+' ('+total(x.d)+')</option>'}).join('')+'</select>'}
function needDeck(fn){if(nav.d)return fn();if(!S.decks.length)return info('Create a deck first.');modal('<h2>Which deck?</h2>'+deckSel()+'<div class="row"><button class="btn p" id="ok">Continue</button><button class="btn" onclick="closeM()">Cancel</button></div>');$('#ok').onclick=function(){nav.t=$('#sd').value;closeM();fn()}}
function studyModal(){if(!S.decks.length)return info('Create a deck first.');var z=rsize();modal('<h2>Study</h2><label for="sd">Deck (includes its subdecks)</label>'+deckSel(nav.d)+'<label for="rs">Cards per round</label><select id="rs">'+[[5,'5'],[10,'10'],[15,'15'],[20,'20'],[9999,'All cards']].map(function(x){return '<option value="'+x[0]+'"'+(x[0]===z?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select><p class="mut" style="margin:.5rem 0 0">Rounds keep going until every card is mastered.</p><div class="row"><button class="btn p" onclick="runStudy(\'flash\')">Flashcards</button><button class="btn p" onclick="runStudy(\'quiz\')">Quiz</button><button class="btn" onclick="closeM()">Cancel</button></div>')}
function runStudy(m){var id=$('#sd').value,z=+$('#rs').value||10;try{localStorage.setItem('quizmo-rs',String(z))}catch(e){}closeM();start(allCards(find(id).d),m,{size:z})}

/* ---------- memory: what you know, what you forget ---------- */
var MASTER=3,STALE=14*864e5,stOk=true,STL={new:'New',learn:'Learning',forgot:'Forgotten',mastered:'Mastered'},STI={new:'sprout',learn:'half',forgot:'help',mastered:'trophy'};
/* c.st = {r:times right, w:times wrong, s:right in a row, l:last result (1/0/-1), t:last seen, lr:last right} */
function status(c){var s=c.st;if(!s||s.r+s.w===0)return 'new';
 if(s.s>=MASTER)return Date.now()-(s.lr||s.t)>STALE?'forgot':'mastered';
 if(s.l===0&&s.r>0)return 'forgot';
 return 'learn'}
function weak(c){var s=c.st;return !!s&&s.w>=2&&s.w/(s.r+s.w)>=.35&&status(c)!=='mastered'}
function stag(k,pos){return '<span class="stag s-'+k+(pos?' '+pos:'')+'">'+ic(STI[k],14)+STL[k]+'</span>'}
function cnt(d){var k={t:0,n:0,l:0,f:0,m:0};allCards(d).forEach(function(c){var x=status(c);k.t++;if(x==='new')k.n++;else if(x==='learn')k.l++;else if(x==='forgot')k.f++;else k.m++});return k}
function needs(d){return allCards(d).filter(function(c){return status(c)==='forgot'||weak(c)})}
function weakList(d){return allCards(d).filter(weak).sort(function(a,b){return b.st.w-a.st.w||(b.st.w/(b.st.r+b.st.w))-(a.st.w/(a.st.r+a.st.w))}).slice(0,5)}
function rec(c,ok){var was=status(c),s=c.st||(c.st={r:0,w:0,s:0,l:-1,t:0,lr:0}),n=Date.now();
 if(ok){s.r++;s.s++;s.lr=n}else{s.w++;s.s=0}
 s.l=ok?1:0;s.t=n;saveSt(c);return{was:was,now:status(c)}}
function saveSt(c){if(sb&&user){try{var k='quizmo-st-'+user.id,m=JSON.parse(localStorage.getItem(k)||'{}');m[c.id]=c.st;localStorage.setItem(k,JSON.stringify(m))}catch(e){}dbSt(c)}else save()}
function stRow(c){var s=c.st;return{card_id:c.id,user_id:user.id,correct:s.r,missed:s.w,streak:s.s,last_result:s.l<0?null:s.l,last_seen:s.t?new Date(s.t).toISOString():null,last_correct:s.lr?new Date(s.lr).toISOString():null,updated_at:new Date().toISOString()}}
function stOff(e){stOk=false;try{console.warn('Quizmo: memory is saved on this device only. Run supabase/card-stats.sql in Supabase to sync it.',e&&e.message||e)}catch(x){}}
function dbSt(c){if(!sb||!stOk)return;chain=chain.then(function(){if(user)return sb.from('card_stats').upsert(stRow(c))}).then(function(r){if(r&&r.error)stOff(r.error)},stOff)}
async function loadSt(cm){stOk=true;var loc={},rem={},k='quizmo-st-'+user.id,id,back=[],i;
 try{loc=JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){}
 try{(await pull('card_stats','card_id')).forEach(function(x){rem[x.card_id]={r:x.correct,w:x.missed,s:x.streak,l:x.last_result==null?-1:x.last_result,t:x.last_seen?Date.parse(x.last_seen):0,lr:x.last_correct?Date.parse(x.last_correct):0}})}catch(e){stOff(e)}
 for(id in cm){var a=rem[id],b=loc[id],w=!a?b:(!b?a:(b.t>a.t?b:a));if(w)cm[id].st=w;if(stOk&&w&&w===b&&w!==a)back.push(cm[id])}
 for(i=0;i<back.length;i+=200)(function(ch){chain=chain.then(function(){return sb.from('card_stats').upsert(ch.map(stRow))}).then(function(r){if(r&&r.error)stOff(r.error)},stOff)})(back.slice(i,i+200))}
function ring(d){var k=cnt(d);if(!k.t)return '';
 if(k.m===k.t)return '<span class="rg win" role="img" aria-label="All cards mastered">'+ic('trophy',24)+'</span>';
 var p=k.m/k.t,C=2*Math.PI*8;
 return '<span class="rg" role="img" aria-label="'+Math.round(p*100)+'% mastered"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="var(--line2)" stroke-width="3"/>'+(k.m?'<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="'+(C*p).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 12 12)"/>':'')+'</svg></span>'}
function memHtml(d){var k=cnt(d);if(!k.t)return '';
 var seg=[['m','Mastered',k.m],['l','Learning',k.l],['f','Forgotten',k.f],['n','New',k.n]],wk=weakList(d),nd=needs(d).length;
 return '<section class="mem" aria-label="Memory"><div class="mh"><h2>Memory</h2><span class="mut">'+Math.round(k.m/k.t*100)+'% mastered</span></div>'+
 '<div class="mbar" role="img" aria-label="'+seg.map(function(x){return x[1]+' '+x[2]}).join(', ')+'">'+seg.filter(function(x){return x[2]}).map(function(x){return '<i class="b-'+x[0]+'" style="flex:'+x[2]+'"></i>'}).join('')+'</div>'+
 '<div class="legend">'+seg.map(function(x){return '<span class="lg"><i class="b-'+x[0]+'"></i>'+x[1]+' <b>'+x[2]+'</b></span>'}).join('')+'</div>'+
 (wk.length?'<div class="weak"><h3>Often missed</h3><ul>'+wk.map(function(c){return '<li><span>'+esc(c.q)+'</span><span class="mut">missed '+c.st.w+' of '+(c.st.r+c.st.w)+'</span></li>'}).join('')+'</ul></div>':'')+
 (nd?'<button class="btn p" onclick="weakStudy()">'+ic('cap',18)+'Practice weak spots ('+nd+')</button>':'')+'</section>'}
function weakStudy(){var r=find(nav.d);if(r)start(needs(r.d),'quiz')}

/* ---------- feedback: sound + green particles ---------- */
var snd=true;try{snd=localStorage.getItem('quizmo-snd')!=='0'}catch(e){}
var AC=null,FX=null,fxP=[],fxT=0,fxLast=0,GREENS=['#3fae6b','#6fcf97','#a5e3bb','#2f8a54','#8fd9a8'];
function actx(){try{if(!AC){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;AC=new C()}if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}}
function beep(f,t,d,type,v){var o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.05)}
function sfx(k){if(!snd||!actx())return;var t=AC.currentTime+.01;
 if(k==='ok'){beep(659.25,t,.18,'triangle',.18);beep(987.77,t+.09,.34,'triangle',.18)}
 else if(k==='no'){beep(196,t,.22,'sine',.2);beep(147,t+.13,.36,'sine',.18)}
 else[523.25,659.25,783.99,1046.5].forEach(function(f,i){beep(f,t+i*.09,.42,'triangle',.16)})}
function toggleSnd(){snd=!snd;try{localStorage.setItem('quizmo-snd',snd?'1':'0')}catch(e){}if(snd)sfx('ok');render()}
function burst(x,y,n){if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(!FX){FX=document.createElement('canvas');FX.className='fx';FX.setAttribute('aria-hidden','true');document.body.appendChild(FX)}
 var d=window.devicePixelRatio||1,w=Math.round(innerWidth*d),h=Math.round(innerHeight*d),u=(parseFloat(getComputedStyle(document.documentElement).fontSize)||16)/16,i,a,v;
 if(FX.width!==w||FX.height!==h){FX.width=w;FX.height=h}
 for(i=0;i<n;i++){a=-Math.PI/2+(Math.random()-.5)*Math.PI*1.5;v=(5+Math.random()*9)*u;fxP.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:.38*u,r:Math.random()*6.28,vr:(Math.random()-.5)*.35,z:(4+Math.random()*6)*u,k:i%3,c:GREENS[i%GREENS.length],age:0,life:650+Math.random()*500})}
 if(!fxT){fxLast=performance.now();fxT=requestAnimationFrame(fxStep)}}
function fxStep(now){var dt=Math.min(40,now-fxLast)/16.67,c=FX.getContext('2d');fxLast=now;c.setTransform(FX.width/innerWidth,0,0,FX.width/innerWidth,0,0);c.clearRect(0,0,innerWidth,innerHeight);
 fxP=fxP.filter(function(p){p.age+=dt*16.67;if(p.age>=p.life)return false;
  p.vy+=p.g*dt;p.vx*=Math.pow(.985,dt);p.vy*=Math.pow(.99,dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;
  c.globalAlpha=1-Math.max(0,(p.age/p.life-.6)/.4);c.fillStyle=p.c;c.save();c.translate(p.x,p.y);c.rotate(p.r);
  if(p.k===0)c.fillRect(-p.z/2,-p.z*.3,p.z,p.z*.6);
  else if(p.k===1){c.beginPath();c.arc(0,0,p.z/2.2,0,6.283);c.fill()}
  else{c.beginPath();c.moveTo(0,-p.z/1.6);c.lineTo(p.z/1.6,0);c.lineTo(0,p.z/1.6);c.lineTo(-p.z/1.6,0);c.closePath();c.fill()}
  c.restore();return true});
 c.globalAlpha=1;if(fxP.length)fxT=requestAnimationFrame(fxStep);else{fxT=0;c.clearRect(0,0,innerWidth,innerHeight)}}
function origin(sel){var e=$(sel)||$('.fc'),b=e&&e.getBoundingClientRect();return b?{x:b.left+b.width/2,y:b.top+b.height/2}:{x:innerWidth/2,y:innerHeight/2}}
function cele(o,up){if(up){sfx('master');burst(o.x,o.y,56)}else{sfx('ok');burst(o.x,o.y,26)}}

/* ---------- views ---------- */
function tree(list,dep){return list.map(function(d){var o=S.open[d.id],has=d.subs.length;return '<div class="ti'+(nav.d===d.id?' on':'')+'" role="button" tabindex="0" style="padding-left:'+(.5+dep*1)+'rem" onclick="go(\''+d.id+'\')">'+(has?'<button class="chev" onclick="tog(\''+d.id+'\',event)" aria-label="'+(o?'Collapse ':'Expand ')+esc(d.name)+'" aria-expanded="'+(o?'true':'false')+'">'+ic(o?'down':'right',16)+'</button>':'<span class="chev"></span>')+'<span class="sq" style="background:'+tone(d.color)+'"></span><span class="tn">'+esc(d.name)+'</span></div>'+(has&&o?tree(d.subs,dep+1):'')}).join('')}
function logo(){return '<div class="logo"><span class="mk" aria-hidden="true">Q</span>Quizmo</div>'}
function side(){var h=!nav.d&&nav.v!=='all',a=nav.v==='all';return logo()+'<nav class="nav" aria-label="Main"><a role="button" tabindex="0" class="'+(h?'on':'')+'"'+(h?' aria-current="page"':'')+' onclick="go()">'+ic('home')+'Home</a><a role="button" tabindex="0" class="'+(a?'on':'')+'"'+(a?' aria-current="page"':'')+' onclick="showAll()">'+ic('folder')+'My decks</a></nav><div class="sact"><button class="sbtn w" onclick="studyModal()">'+ic('cap',18)+'Study</button><button class="sbtn o" onclick="addMenu()">'+ic('plus',18)+'Add</button></div><div class="dh"><span>Decks</span><button class="ib sm" onclick="newDeck()" aria-label="New deck">'+ic('plus',18)+'</button></div><div class="tree">'+(S.decks.length?tree(S.decks,0):'<p class="mut" style="padding:.5rem .75rem">No decks yet.</p>')+'</div>'+acct()}
function jc(d){var c=tone(d.color);return '<div class="jc" role="button" tabindex="0" onclick="go(\''+d.id+'\')"><div class="jh"><span class="hex" style="background:'+c+'">'+esc(d.name.charAt(0).toUpperCase())+'</span><b>'+esc(d.name)+'</b></div><div class="jf"><span class="sq" style="background:'+c+'"></span>'+cn(total(d))+ring(d)+'</div></div>'}
function stile(d){return '<div class="st" role="button" tabindex="0" onclick="go(\''+d.id+'\')"><div class="stt" style="background:'+tone(d.color)+'"></div><div class="stb"><div class="stx"><b>'+esc(d.name)+'</b><span class="mut">'+cn(total(d))+'</span></div>'+ring(d)+'</div></div>'}
function cardHtml(c){return '<div class="ci"><div class="cq"><div class="cqt">'+stag(status(c))+'<span>'+esc(c.q)+'</span></div><button class="dots" onclick="cardMenu(\''+c.id+'\')" aria-label="Card options">'+ic('more')+'</button></div><div class="ca">'+(c.choices?c.choices.map(function(o){return o===c.a?'<mark>'+esc(o)+'</mark>':'<span class="ch0">'+esc(o)+'</span>'}).join(''):'<mark>'+esc(c.a)+'</mark>'+(c.alt&&c.alt.length?'<span class="mut">also: '+c.alt.map(esc).join(', ')+'</span>':''))+'</div></div>'}
function matches(q){q=norm(q);if(q)return flat().map(function(x){return x.d}).filter(function(d){return norm(d.name).indexOf(q)>-1});var r=S.recent.map(function(i){var f=find(i);return f&&f.d}).filter(Boolean);return r.length?r.slice(0,6):S.decks.slice(0,6)}
function jbr(){var l=matches($('#q0').value),e='<div class="empty"><p>No decks yet.</p><button class="btn p" onclick="newDeck()">Create your first deck</button></div>';$('#jb').innerHTML=!S.decks.length?e:l.length?'<div class="grid">'+l.map(jc).join('')+'</div>':'<p class="mut">No matching decks.</p>'}
function openFirst(e){if(e.key==='Enter'){var m=matches(e.target.value)[0];if(m)go(m.id)}}
function render(){
 if(sb&&!user)return renderAuth();
 var r=nav.d&&find(nav.d);if(nav.d&&!r)nav.d=null;
 if(r)r.p.slice(0,-1).forEach(function(x){S.open[x.id]=true});
 document.body.classList.toggle('solo',!!study);
 $('#side').innerHTML=side();var A=$('#main');
 if(study)return rStudy(A);
 var mb='<button class="ib mb" onclick="drawer()" aria-label="Open menu" aria-expanded="'+(document.body.classList.contains('nav-open')?'true':'false')+'">'+ic('menu')+'</button>',n=S.decks.length;
 if(!r){
  if(nav.v==='all'){A.innerHTML='<div class="mt">'+mb+'</div><h1>My decks</h1><div class="sec"><span class="mut">'+n+(n===1?' deck':' decks')+'</span><button class="btn" onclick="newDeck()">'+ic('plus',18)+'New deck</button></div>'+(n?'<div class="grid">'+S.decks.map(stile).join('')+'</div>':'<div class="empty"><p>No decks yet.</p><button class="btn p" onclick="newDeck()">Create your first deck</button></div>');return}
  A.innerHTML='<div class="mt">'+mb+'</div><header class="hero"><h1>What shall we study?</h1></header><div class="sb">'+ic('search',20)+'<input id="q0" placeholder="I want to study…" aria-label="Search your decks" autocomplete="off" oninput="jbr()" onkeydown="openFirst(event)"></div><div class="pills"><button class="btn" onclick="newDeck()">'+ic('plus',18)+'New deck</button><button class="btn" onclick="needDeck(addCard)">'+ic('card',18)+'Add cards</button><button class="btn" onclick="needDeck(addJson)">'+ic('json',18)+'Add JSON</button></div><div class="sec first"><h2>Jump back in</h2></div><div id="jb"></div>';jbr();return}
 var d=r.d,cr=r.p.slice(0,-1).map(function(x){return '<a role="button" tabindex="0" onclick="go(\''+x.id+'\')">'+esc(x.name)+'</a>'}).join(ic('right',14));
 A.innerHTML='<div class="mt">'+mb+'<button class="ib bk" onclick="back()" aria-label="Back">'+ic('back')+'</button></div>'+(cr?'<nav class="crumb" aria-label="Breadcrumb">'+cr+ic('right',14)+'</nav>':'')+
 '<div class="dt"><span class="sq big" style="background:'+tone(d.color)+'"></span><h1>'+esc(d.name)+'</h1><div class="acts"><button class="ib" onclick="deckMenu()" aria-label="Deck options">'+ic('more')+'</button><button class="btn p" onclick="studyModal()">'+ic('cap',18)+'Study deck</button></div></div>'+
 memHtml(d)+'<div class="sec"><h2>Subdecks ('+d.subs.length+')</h2><button class="btn" onclick="newSub()">'+ic('plus',18)+'Subdeck</button></div>'+(d.subs.length?'<div class="grid">'+d.subs.map(stile).join('')+'</div>':'')+
 '<div class="sec"><h2>Cards ('+d.cards.length+')</h2><div class="row" style="margin:0"><button class="btn" onclick="addCard()">'+ic('plus',18)+'Card</button><button class="btn" onclick="addJson()">'+ic('json',18)+'JSON</button></div></div>'+(d.cards.length?'<div class="cards">'+d.cards.map(cardHtml).join('')+'</div>':'<div class="empty"><p>No cards in this deck yet.</p><button class="btn p" onclick="addCard()">Add your first card</button></div>')}


/* ---------- add card (manual) ---------- */
function tg(){var m=$('#t').value==='mc';$('#idf').hidden=m;$('#mcf').hidden=!m}
function addCard(){
 modal('<h2>Add card</h2><label>Type</label><select id="t" onchange="tg()"><option value="id">Identification (type the answer)</option><option value="mc">Multiple choice</option></select><label>Question or clue</label><textarea id="q"></textarea><div id="idf"><label>Answer</label><input id="a"><label>Also accept (comma separated, optional)</label><input id="alt"></div><div id="mcf" hidden><label>Choices (select the correct one)</label>'+
 [0,1,2,3].map(function(i){return '<div class="mcrow"><input type="radio" name="r" value="'+i+'"'+(i?'':' checked')+'><input class="ch" placeholder="Choice '+(i+1)+'"></div>'}).join('')+'</div><div class="row"><button class="btn p" onclick="saveCard()">Save card</button><button class="btn" onclick="closeM();render()">Done</button></div><p class="mut" id="msg"></p>');$('#q').focus()}
function saveCard(){
 var t=$('#t').value,q=$('#q').value.trim(),m=$('#msg'),c;
 if(!q){m.textContent='Write a question first.';return}
 if(t==='id'){var a=$('#a').value.trim();if(!a){m.textContent='Add the answer.';return}
  c={q:q,a:a,alt:$('#alt').value.split(',').map(function(x){return x.trim()}).filter(Boolean),choices:null}}
 else{var r=+document.querySelector('input[name=r]:checked').value,v=[].map.call(document.querySelectorAll('.ch'),function(x){return x.value.trim()});
  if(!v[r]){m.textContent='The choice marked correct is empty.';return}
  var ch=v.filter(Boolean);if(ch.length<2){m.textContent='Add at least 2 choices.';return}
  c={q:q,a:v[r],alt:[],choices:ch}}
 c.id=uid();fold().cards.push(c);save();dbCards([c],fold().id);
 [].forEach.call(document.querySelectorAll('#q,#a,#alt,.ch'),function(x){x.value=''});
 m.textContent='Saved. '+fold().cards.length+' cards in this deck.';$('#q').focus()}

/* ---------- add JSON + AI prompts ---------- */
var P1='You are converting study notes into JSON for a flashcard and quiz app. Convert the notes at the bottom into ONE valid JSON object and output ONLY that JSON. No code fences and no explanations.\n\nFORMAT (identification cards, where the student types the answer):\n{"cards":[{"question":"clue or definition shown to the student","answer":"the term to identify","alt":["other accepted answers"]}]}\n\nRULES:\n1. Make one card per term or concept. For lines like "Term - definition", the definition becomes the question and the term becomes the answer.\n2. Keep the wording of the notes. Do not add facts that are not in the notes.\n3. The question must NOT contain the answer or an obvious part of it. Rewrite the clue if needed so it still makes sense on its own (for example start with "This is..." or "What is...").\n4. The answer must be short (1 to 5 words) and plain text. Remove markdown symbols such as ** and *.\n5. Put abbreviations, full names and common alternate spellings in "alt" (for example answer "Flight Information Display System" with alt ["FIDS"]). Use [] if there are none.\n6. Every card must have the keys question, answer and alt.\n7. The output must be valid JSON: double quotes only, no trailing commas, and escape any quotes inside text.\n8. Cover EVERY term in the notes. Do not stop early and do not summarize.\n\nNOTES:\n(paste your markdown notes here)';
var P2='You are converting study notes into JSON for a flashcard and quiz app. Convert the notes at the bottom into ONE valid JSON object and output ONLY that JSON. No code fences and no explanations.\n\nFORMAT (multiple choice cards):\n{"cards":[{"question":"the question","choices":["choice 1","choice 2","choice 3","choice 4"],"answer":"exact text of the correct choice"}]}\n\nRULES:\n1. Make one question per term or concept in the notes. Questions can be definition based ("Which system displays flight status to passengers?") or term based ("What does AODB stand for?").\n2. Use exactly 4 choices. Choices are plain text only, with no letter prefixes such as "A." or "1)".\n3. "answer" must be copied EXACTLY, character for character, from one of the choices.\n4. Wrong choices must be plausible. Prefer other terms or definitions from the same notes. Never use a choice that could also be correct. Do not use "all of the above" or "none of the above".\n5. Vary the position of the correct choice. Do not always put it first or last.\n6. Keep the wording of the notes. Do not add facts that are not in the notes.\n7. Remove markdown symbols such as ** and *.\n8. The output must be valid JSON: double quotes only, no trailing commas, and escape any quotes inside text.\n9. Cover EVERY term in the notes. Do not stop early and do not summarize.\n\nNOTES:\n(paste your markdown notes here)';
function tab(n){$('#pr').value=n===1?P1:P2;$('#t1').className='btn'+(n===1?' p':'');$('#t2').className='btn'+(n===2?' p':'')}
async function copyP(){var p=$('#pr'),ok=false;try{await navigator.clipboard.writeText(p.value);ok=true}catch(e){p.select();try{ok=document.execCommand('copy')}catch(e2){}}
 $('#cp').textContent=ok?'Copied':'Press Ctrl+C to copy';setTimeout(function(){var b=$('#cp');if(b)b.textContent='Copy prompt'},1800)}
function addJson(){
 modal('<h2>Add JSON</h2><p class="mut">Copy a prompt, give it to an AI together with your notes, then paste the JSON it returns below. You can import identification and multiple choice cards in the same JSON.</p><div class="row"><button class="btn p" id="t1" onclick="tab(1)">Identification prompt</button><button class="btn" id="t2" onclick="tab(2)">Multiple choice prompt</button></div><textarea id="pr" readonly style="min-height:150px"></textarea><div class="row" style="margin-top:0"><button class="btn" id="cp" onclick="copyP()">Copy prompt</button></div><label>Paste JSON</label><textarea id="js" placeholder=\'{"cards":[{"question":"...","answer":"..."}]}\'></textarea><div class="row"><button class="btn p" onclick="imp()">Import cards</button><button class="btn" onclick="closeM();render()">Close</button></div><p id="msg"></p>');tab(1)}
function imp(){
 var m=$('#msg'),t=$('#js').value.trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim(),j;
 var bad=function(x){m.className='res no';m.textContent=x};
 try{j=JSON.parse(t)}catch(e){return bad('Invalid JSON: '+e.message)}
 var arr=Array.isArray(j)?j:j&&j.cards;if(!Array.isArray(arr))return bad('Expected {"cards":[ ... ]} or an array of cards.');
 var n=0,sk=[],out=[];
 arr.forEach(function(x,i){try{
  var q=String(x.question!=null?x.question:x.q!=null?x.q:'').trim();if(!q)throw 'missing question';
  if(Array.isArray(x.choices)){
   var ch=x.choices.map(function(v){return String(v).trim()}).filter(Boolean),a=x.answer;
   if(ch.length<2)throw 'needs at least 2 choices';
   if(typeof a==='number')a=ch[a];
   else{var s=String(a),f=ch.find(function(v){return norm(v)===norm(s)});if(!f&&/^[a-d]$/i.test(s.trim()))f=ch[s.trim().toLowerCase().charCodeAt(0)-97];a=f}
   if(!a)throw 'answer does not match a choice';
   out.push({id:uid(),q:q,a:a,alt:[],choices:ch})}
  else{var an=String(x.answer!=null?x.answer:x.a!=null?x.a:'').trim();if(!an)throw 'missing answer';
   out.push({id:uid(),q:q,a:an,alt:(Array.isArray(x.alt)?x.alt:[]).map(String).filter(Boolean),choices:null})}
  n++}catch(e){sk.push('#'+(i+1)+' '+e)}});
 out.forEach(function(c){fold().cards.push(c)});save();dbCards(out,fold().id);
 m.className='res '+(sk.length?'no':'ok');m.textContent='Imported '+n+' cards.'+(sk.length?' Skipped '+sk.length+': '+sk.slice(0,5).join('; '):'')}

/* ---------- study ---------- */
function rsize(){var v=0;try{v=+localStorage.getItem('quizmo-rs')}catch(e){}return v||10}
function mcount(list){return list.filter(function(x){return status(x)==='mastered'}).length}
/* a round = up to N cards: forgotten and learning cards first (about 70%), new cards fill the rest */
function pickRound(t){var n=t.size,live=t.pool.filter(function(c){return status(c)!=='mastered'});
 if(t.review)return shuf(t.pool).slice(0,n);
 if(!live.length)return [];
 var rk={forgot:0,learn:1},old=live.filter(function(c){return status(c)!=='new'}).sort(function(a,b){return rk[status(a)]-rk[status(b)]||b.st.w-a.st.w}),nw=shuf(live.filter(function(c){return status(c)==='new'})),
  take=old.slice(0,Math.max(Math.ceil(n*.7),n-nw.length));
 return shuf(take.concat(nw.slice(0,n-take.length))).slice(0,n)}
function setRound(t,c){t.q=shuf(c);t.rc=c.slice();t.total=c.length;t.done=0;t.sr=0;t.sw=0;t.up=0;t.missed=[];t.won=false}
function start(cards,mode,o){if(!cards.length)return info('Add some cards first.');o=o||{};
 var t={mode:mode,pool:cards,size:o.size||rsize(),review:!!o.review,hearts:5,round:1,T:{sr:0,sw:0,up:0},res:null,flip:false,ch:null},c=pickRound(t);
 if(!c.length){modal('<h2>Everything is mastered</h2><p>All '+cn(cards.length)+' here are mastered. Cards come back as Forgotten after 14 days without review, or you can review them now.</p><div class="row"><button class="btn p" id="ok">Review anyway</button><button class="btn" onclick="closeM()">Close</button></div>');$('#ok').onclick=function(){closeM();start(cards,mode,{size:t.size,review:true})};return}
 study=t;setRound(t,c);setCur();render()}
function nextRound(){var t=study,T=t.T;T.sr+=t.sr;T.sw+=t.sw;T.up+=t.up;var c=pickRound(t);if(!c.length)return exitStudy();t.round++;setRound(t,c);setCur();render()}
function bigRing(p){var C=2*Math.PI*52;return '<div class="big" role="img" aria-label="'+p+'% of the deck mastered"><svg viewBox="0 0 120 120" width="136" height="136" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--raise)" stroke-width="12"/>'+(p?'<circle cx="60" cy="60" r="52" fill="none" stroke="var(--st-m)" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(C*p/100).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 60 60)"/>':'')+'</svg><b>'+p+'%</b></div>'}
function setCur(){var c=study.q[0];study.res=null;study.flip=false;study.ch=c&&c.choices?shuf(c.choices):null;study.k0=c?status(c):null}
function exitStudy(){study=null;render()}
function rStudy(A){
 var t=study,c=t.q[0],quiz=t.mode==='quiz',r=t.res,pct=Math.round(t.done/t.total*100),hs='',i,N=t.pool.length,ms=mcount(t.pool);
 if(quiz)for(i=0;i<5;i++)hs+=ic('heart',18,i<t.hearts?'on':'off');
 var head='<div class="wrap study"><div class="top"><button class="ib" onclick="exitStudy()" aria-label="Exit study">'+ic('close')+'</button><div class="bar" role="progressbar" aria-label="Round progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div><span class="cnt">'+t.done+' / '+t.total+'</span>'+(quiz?'<span class="hearts" role="img" aria-label="'+t.hearts+' of 5 hearts left">'+hs+'</span>':'')+'<button class="ib sm" onclick="toggleSnd()" aria-label="'+(snd?'Turn sound off':'Turn sound on')+'" aria-pressed="'+(snd?'true':'false')+'">'+ic(snd?'vol':'mute')+'</button></div><div class="rnd">'+(t.review?'Review round ':'Round ')+t.round+', '+ms+' of '+N+' mastered</div>';
 if(!c){
  var tot=t.sr+t.sw,acc=tot?Math.round(t.sr/tot*100):100,fin=ms===N&&!t.review,T=t.T,
   sum=function(a,u,w){return '<div class="sum"><div><b>'+a+'%</b><span>correct</span></div><div><b>'+u+'</b><span>newly mastered</span></div><div><b>'+w+'</b><span>missed</span></div></div>'};
  if(fin){var ta=T.sr+t.sr,tw=T.sw+t.sw,tt=ta+tw;
   A.innerHTML=head+'<div class="stage"><div class="rtitle"><span class="gold">'+ic('trophy',40)+'</span>Every card mastered</div><div class="rcard">'+bigRing(100)+'<p class="mut">'+cn(N)+' mastered in '+t.round+(t.round===1?' round':' rounds')+'</p></div>'+sum(tt?Math.round(ta/tt*100):100,T.up+t.up,tw)+'</div><div class="dock"><button class="btn p" onclick="exitStudy()">Done</button></div></div>'}
  else{
   A.innerHTML=head+'<div class="stage"><div class="rtitle">'+ic('check',32)+(t.review?'Review':'Round '+t.round)+' complete</div><div class="rcard">'+bigRing(Math.round(ms/N*100))+'<p class="mut">'+ms+' of '+N+' cards mastered'+(t.up?', '+t.up+' new this round':'')+'</p></div>'+sum(acc,t.up,t.sw)+'<div class="again"><h3>Cards this round</h3><ul>'+t.rc.map(function(x){return '<li'+(t.missed.indexOf(x)>=0?' class="miss"':'')+'><span>'+esc(x.q)+'</span>'+stag(status(x))+'</li>'}).join('')+'</ul></div></div><div class="dock"><button class="btn" onclick="exitStudy()">Finish</button><button class="btn p" onclick="nextRound()">Next round</button></div></div>'}
  if(!t.won&&tot){t.won=true;setTimeout(function(){sfx(fin?'master':'win');var o=origin('.rcard');burst(o.x,o.y,fin?90:44)},90)}
  return}
 var h=head+'<div class="stage">',dock='',k=t.k0||status(c);
 if(!quiz){
  h+='<div class="fc flip'+(t.flip?' back':'')+(t.anim?' pop':'')+'" onclick="flip()"><span class="tag">'+(t.flip?'Answer':'Question')+'</span>'+stag(k,'r')+esc(t.flip?c.a:c.q)+'</div>';
  dock=t.flip?'<button class="btn" onclick="know(false)">Still learning</button><button class="btn p" onclick="know(true)">Got it</button>':'<button class="btn p" onclick="flip()">Show answer</button>'}
 else{
  h+='<div class="fc q">'+stag(k,'l')+esc(c.q)+'</div>';
  if(t.ch){h+='<div class="opts">'+t.ch.map(function(o,i){var k=r?(o===c.a?' ok':(r.pick===i?' no':'')):'';return '<button class="btn opt'+k+'"'+(r?' disabled':'')+' onclick="pick('+i+')"><span>'+esc(o)+'</span>'+(k===' ok'?ic('check',20):k===' no'?ic('close',20):'')+'</button>'}).join('')+'</div>'}
  else if(!r){h+='<input id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer" placeholder="Type your answer">';dock='<button class="btn p" onclick="check()">Check</button>'}
  if(r){h+='<div class="res '+(r.ok?'ok':'no')+'" role="status">'+(r.ok?'Correct'+(!t.ch&&norm(r.v)!==norm(c.a)?'. Full answer: '+esc(c.a):'')+(r.up?'. You mastered this card.':''):'Not quite. Answer: '+esc(c.a))+'</div>';dock='<button class="btn p" onclick="next()">'+(!r.ok&&t.hearts<=0?'Out of hearts':'Next')+'</button>'}}
 t.anim=false;
 A.innerHTML=h+'</div>'+(dock?'<div class="dock">'+dock+'</div>':'')+'</div>';
 var inp=$('#ans');if(inp)setTimeout(function(){inp.focus({preventScroll:true})},0)}
function answered(c,ok){var t=study,m=rec(c,ok);if(ok)t.sr++;else{t.sw++;if(t.missed.indexOf(c)<0)t.missed.push(c)}m.up=m.now==='mastered'&&m.was!=='mastered';if(m.up)t.up++;return m}
function flip(){study.flip=!study.flip;study.anim=true;render()}
function know(ok){var t=study,c=t.q.shift(),m=answered(c,ok),o=origin('.fc');if(ok)t.done++;else t.q.push(c);setCur();render();if(ok)cele(o,m.up)}
function pick(i){var t=study;if(t.res)return;var c=t.q[0],ok=t.ch[i]===c.a,m=answered(c,ok);t.res={ok:ok,pick:i,up:m.up};if(!ok)t.hearts--;render();feel(ok,m.up)}
function feel(ok,up){if(ok)cele(origin('.opt.ok,.res.ok'),up);else sfx('no')}
function check(){var t=study,i=$('#ans');if(!i||t.res||!i.value.trim())return;var c=t.q[0],ok=match(i.value,c),m=answered(c,ok);t.res={ok:ok,v:i.value,up:m.up};if(!ok)t.hearts--;render();feel(ok,m.up)}
function next(){var t=study,c=t.q.shift();if(t.res.ok)t.done++;else t.q.push(c);
 if(!t.res.ok&&t.hearts<=0)return punish();setCur();render()}
function punish(){var p=PUN[Math.floor(Math.random()*PUN.length)];
 modal('<h2>Out of hearts</h2><p>Do this, then you get all your hearts back right away:</p><div class="pun">'+esc(p)+'</div><div class="row"><button class="btn p" id="ok">I did it, refill hearts</button><button class="btn" id="re">Different one</button></div>',true);
 $('#ok').onclick=function(){closeM();study.hearts=5;setCur();render()};$('#re').onclick=punish}

document.addEventListener('keydown',function(e){
 if(!M.hidden){
  if(e.key==='Escape'&&!M.dataset.lock){closeM();return}
  if(e.key==='Tab'){var f=[].filter.call(M.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])'),function(x){return x.offsetParent!==null}),a=document.activeElement,i=f.indexOf(a);
   if(f.length){if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}}}
  return}
 var t=e.target;
 if(e.key==='Escape'&&document.body.classList.contains('nav-open')){drawer(false);return}
 if((e.key==='Enter'||e.key===' ')&&t.getAttribute&&t.getAttribute('role')==='button'&&t.tagName!=='BUTTON'){e.preventDefault();t.click();return}
 if(!study)return;
 if(e.key==='Enter'){if(document.activeElement&&document.activeElement.tagName==='BUTTON')return;if(study.res)next();else if(document.activeElement&&document.activeElement.id==='ans')check()}
 else if(e.key===' '&&study.mode==='flash'&&study.q.length&&document.activeElement===document.body){e.preventDefault();flip()}});


/* ---------- Supabase: login + database sync (only active when config.js is filled in) ---------- */
var sb=null,user=null,chain=Promise.resolve(),amode='in',recov=false;
function db(fn){if(!sb)return;chain=chain.then(fn).then(function(r){if(r&&r.error)info('Could not save to Supabase: '+r.error.message)},function(e){info('Could not save to Supabase: '+(e.message||e))})}
function dbDeck(d,pid){db(function(){return sb.from('decks').upsert({id:d.id,user_id:user.id,parent_id:pid,name:d.name,color:d.color})})}
function dbUpd(id,v){db(function(){return sb.from('decks').update(v).eq('id',id)})}
function dbDel(t,id){db(function(){return sb.from(t).delete().eq('id',id)})}
function dbCards(list,did){if(!sb)return;for(var i=0;i<list.length;i+=200){(function(ch){db(function(){return sb.from('cards').insert(ch.map(function(c){return{id:c.id,user_id:user.id,deck_id:did,question:c.q,answer:c.a,alt:c.alt||[],choices:c.choices||null}}))})})(list.slice(i,i+200))}}
async function pull(t,col){var o=[],i=0,r;while(true){r=await sb.from(t).select('*').order(col||'created_at').range(i,i+999);if(r.error)throw r.error;o=o.concat(r.data);if(r.data.length<1000)break;i+=1000}return o}
async function load(){
 if(!user){S={decks:[],recent:[],open:{}};nav={d:null,t:null,v:null};study=null;return renderAuth()}
 document.body.classList.add('solo');$('#main').innerHTML='<div class="state" role="status"><span class="spin"></span>Loading your decks…</div>';
 try{var D=await pull('decks'),C=await pull('cards'),m={},top=[],u={},cm={};
  D.forEach(function(x){m[x.id]={id:x.id,name:x.name,color:x.color,cards:[],subs:[]}});
  D.forEach(function(x){if(x.parent_id&&m[x.parent_id])m[x.parent_id].subs.push(m[x.id]);else top.push(m[x.id])});
  C.forEach(function(c){var d=m[c.deck_id];if(d){var o={id:c.id,q:c.question,a:c.answer,alt:c.alt||[],choices:c.choices};d.cards.push(o);cm[c.id]=o}});
  try{u=JSON.parse(localStorage.getItem('quizmo-ui-'+user.id)||'{}')}catch(e){}
  await loadSt(cm);
  S={decks:top,recent:(u.recent||[]).filter(function(i){return m[i]}),open:u.open||{}};nav={d:null,t:null,v:null};study=null;render()}
 catch(e){$('#main').innerHTML='<div class="wrap"><h1>Could not load your decks</h1><p class="mut">'+esc(e.message||e)+'</p><div class="row"><button class="btn p" onclick="load()">Try again</button><button class="btn" onclick="sb.auth.signOut()">Sign out</button></div></div>'}}
function acct(){return sb&&user?'<div class="acct"><span class="tn mut">'+esc(user.email||'')+'</span><button class="btn" onclick="sb.auth.signOut()">Sign out</button></div>':''}
function say(t,ok){var m=$('#am');m.hidden=false;m.className='res '+(ok?'ok':'no');m.textContent=t}
function renderAuth(){document.body.classList.add('solo');var up=amode==='up';
 $('#main').innerHTML='<div class="wrap auth">'+logo()+'<div class="panel"><h1>'+(up?'Create your account':'Welcome back')+'</h1><p class="mut">'+(up?'Your decks sync to your account on every device.':'Sign in to open your decks.')+'</p><label for="em">Email</label><input id="em" type="email" autocomplete="email" inputmode="email" autocapitalize="off"><label for="pw">Password</label><input id="pw" type="password" autocomplete="'+(up?'new-password':'current-password')+'" onkeydown="if(event.key===\'Enter\')authGo()"><div id="am" class="res" role="status" hidden></div><button class="btn p" onclick="authGo()">'+(up?'Create account':'Sign in')+'</button><div class="row"><a role="button" tabindex="0" onclick="amode=\''+(up?'in':'up')+'\';renderAuth()">'+(up?'I already have an account':'Create an account')+'</a><a role="button" tabindex="0" onclick="forgot()">Forgot password?</a></div></div></div>'}
async function authGo(){var e=$('#em').value.trim(),p=$('#pw').value,r;
 if(!e||!p)return say('Enter your email and password.');
 if(amode==='up'){if(p.length<6)return say('Use at least 6 characters.');
  r=await sb.auth.signUp({email:e,password:p,options:{emailRedirectTo:location.origin+location.pathname}});
  if(r.error)return say(r.error.message);
  if(!r.data.session)return say('Account created. Open the confirmation email, click the link, then sign in.',1);
  user=r.data.user;return load()}
 r=await sb.auth.signInWithPassword({email:e,password:p});
 if(r.error)return say(r.error.message);
 user=r.data.user;load()}
async function forgot(){var e=$('#em').value.trim();if(!e)return say('Type your email first, then tap Forgot password.');var r=await sb.auth.resetPasswordForEmail(e,{redirectTo:location.origin+location.pathname});say(r.error?r.error.message:'If that email has an account, a reset link is on its way.',!r.error)}
function renderReset(){document.body.classList.add('solo');$('#main').innerHTML='<div class="wrap auth">'+logo()+'<div class="panel"><h1>Choose a new password</h1><label for="pw">New password</label><input id="pw" type="password" autocomplete="new-password"><div id="am" class="res" role="status" hidden></div><button class="btn p" onclick="resetGo()">Save password</button></div></div>'}
async function resetGo(){var p=$('#pw').value;if(p.length<6)return say('Use at least 6 characters.');var r=await sb.auth.updateUser({password:p});if(r.error)return say(r.error.message);recov=false;load()}
async function boot(){var c=window.QUIZMO_CONFIG||{};
 if(c.SUPABASE_URL&&c.SUPABASE_PUBLISHABLE_KEY){
  if(!window.supabase){$('#main').innerHTML='<div class="wrap"><h1>Cannot reach Supabase library</h1><p class="mut">Check your internet connection and reload.</p></div>';return}
  sb=window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_PUBLISHABLE_KEY);
  sb.auth.onAuthStateChange(function(ev,s){
   if(ev==='PASSWORD_RECOVERY'){recov=true;user=s&&s.user;setTimeout(renderReset,0)}
   else if(ev==='SIGNED_IN'&&s&&!recov&&(!user||user.id!==s.user.id)){user=s.user;setTimeout(load,0)}
   else if(ev==='SIGNED_OUT'&&user){user=null;recov=false;setTimeout(load,0)}});
  var r=await sb.auth.getSession();user=r.data.session?r.data.session.user:null;
  if(!recov)load();return}
 render()}
boot();
