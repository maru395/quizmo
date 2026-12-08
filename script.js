var $=function(s){return document.querySelector(s)};
var S={decks:[],recent:[]};
try{S=JSON.parse(localStorage.getItem('quizmo')||'null')||S}catch(e){}
function save(){try{if(sb&&user)localStorage.setItem('quizmo-ui-'+user.id,JSON.stringify({recent:S.recent,open:S.open}));else if(!sb)localStorage.setItem('quizmo',JSON.stringify(S))}catch(e){}}
var uid=function(){return window.crypto&&crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)})};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
function shuf(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
var nav={d:null,t:null,v:null},study=null,M=$('#modal');
var PUN=['Review the module again for 5 minutes','Do 5 push ups','Drink a glass of water','Take a 5 minute break away from your screen','Do 10 jumping jacks','Stretch your neck and shoulders for 1 minute','Stand up and walk around the room once','Do 10 squats','Explain one concept out loud as if teaching a friend','Write the 3 hardest terms on paper from memory','Take 5 slow deep breaths'];

/* ---------- matching (ignores case, punctuation, accents; allows a few typos) ---------- */
function norm(s){return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function lev(a,b){var p=[],i,j;for(j=0;j<=b.length;j++)p[j]=j;for(i=1;i<=a.length;i++){var c=[i];for(j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]}
function match(v,c){var y=norm(v);if(!y)return false;return [c.a].concat(c.alt||[]).some(function(t){var x=norm(t),L=x.length,al=L<4?0:L<8?1:L<13?2:3;return lev(x,y)<=al})}

/* ---------- modal helpers (no alert/confirm/prompt) ---------- */
function modal(h){M.innerHTML='<div class="box">'+h+'</div>';M.hidden=false}
function closeM(){M.hidden=true;M.innerHTML=''}
function info(t){modal('<p>'+esc(t)+'</p><button class="btn p" onclick="closeM()">OK</button>')}
function ask(title,ph,cb){modal('<h2>'+title+'</h2><input id="in" placeholder="'+ph+'"><div class="row"><button class="btn p" id="ok">Save</button><button class="btn" onclick="closeM()">Cancel</button></div>');var i=$('#in');i.focus();var f=function(){var v=i.value.trim();if(v){closeM();cb(v)}};$('#ok').onclick=f;i.onkeydown=function(e){if(e.key==='Enter')f()}}
function sure(t,cb){modal('<p>'+t+'</p><div class="row"><button class="btn d" id="ok">Delete</button><button class="btn" onclick="closeM()">Cancel</button></div>');$('#ok').onclick=function(){closeM();cb()}}

/* ---------- data ---------- */
var COL=['#2dd4bf','#38bdf8','#fb923c','#f472b6','#4ade80','#facc15','#f87171'];
function mk(n,c){return{id:uid(),name:n,color:c||COL[Math.floor(Math.random()*COL.length)],cards:[],subs:[]}}
if(S.subjects&&!S.decks){S.decks=S.subjects.map(function(s){var d=mk(s.name);d.subs=s.folders.filter(function(f){return f.cards.length||f.name!=='General'}).map(function(f){var x=mk(f.name,d.color);x.cards=f.cards;return x});return d});delete S.subjects;save()}
S.decks=S.decks||[];S.recent=S.recent||[];S.open=S.open||{};
function find(id,list,path){list=list||S.decks;path=path||[];for(var i=0;i<list.length;i++){var d=list[i],p=path.concat([d]);if(d.id===id)return{d:d,p:p,list:list};var r=find(id,d.subs,p);if(r)return r}return null}
function total(d){return d.subs.reduce(function(n,s){return n+total(s)},d.cards.length)}
function allCards(d){return d.subs.reduce(function(a,s){return a.concat(allCards(s))},d.cards.slice())}
function flat(list,dep,o){o=o||[];dep=dep||0;(list||S.decks).forEach(function(d){o.push({d:d,dep:dep});flat(d.subs,dep+1,o)});return o}
function fold(){var r=find(nav.t||nav.d);return r&&r.d}
function go(id){nav={d:id||null,t:null,v:null};study=null;if(id){S.recent=[id].concat(S.recent.filter(function(x){return x!==id})).slice(0,8);save()}$('#side').classList.remove('open');render()}
function showAll(){nav={d:null,t:null,v:'all'};study=null;$('#side').classList.remove('open');render()}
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
function studyModal(){if(!S.decks.length)return info('Create a deck first.');modal('<h2>Study</h2><label>Deck (includes its subdecks)</label>'+deckSel(nav.d)+'<div class="row"><button class="btn p" onclick="runStudy(\'flash\')">Flashcards</button><button class="btn p" onclick="runStudy(\'quiz\')">Quiz</button><button class="btn" onclick="closeM()">Cancel</button></div>')}
function runStudy(m){var id=$('#sd').value;closeM();start(allCards(find(id).d),m)}

/* ---------- views ---------- */
function tree(list,dep){return list.map(function(d){var o=S.open[d.id],has=d.subs.length;return '<div class="ti'+(nav.d===d.id?' on':'')+'" style="padding-left:'+(8+dep*16)+'px" onclick="go(\''+d.id+'\')"><span class="chev" onclick="tog(\''+d.id+'\',event)">'+(has?(o?'⌄':'›'):'')+'</span><span class="sq" style="background:'+d.color+'"></span><span class="tn">'+esc(d.name)+'</span></div>'+(has&&o?tree(d.subs,dep+1):'')}).join('')}
function side(){return '<div class="logo">Quizmo</div><div class="nav"><a class="'+(!nav.d&&nav.v!=='all'?'on':'')+'" onclick="go()"><i>🏠</i>Home</a><a class="'+(nav.v==='all'?'on':'')+'" onclick="showAll()"><i>📂</i>My decks</a></div><button class="sbtn w" onclick="studyModal()">Study</button><button class="sbtn o" onclick="addMenu()">+ Add</button><div class="dh"><span>My decks</span><button class="ib sm" onclick="newDeck()" aria-label="New deck">+</button></div><div class="tree">'+(S.decks.length?tree(S.decks,0):'<p class="mut" style="padding:8px">No decks yet.</p>')+'</div>'+acct()}
function jc(d){return '<div class="jc" tabindex="0" onclick="go(\''+d.id+'\')"><div class="jh"><span class="hex" style="background:'+d.color+'">'+esc(d.name.charAt(0).toUpperCase())+'</span><b>'+esc(d.name)+'</b></div><div class="jf"><span class="sq" style="background:'+d.color+'"></span>'+total(d)+' cards</div></div>'}
function stile(d){return '<div class="st" tabindex="0" onclick="go(\''+d.id+'\')"><div class="stt" style="background:'+d.color+'"></div><div class="stb"><b>'+esc(d.name)+'</b><span class="mut">'+total(d)+' cards</span></div></div>'}
function cardHtml(c){return '<div class="ci"><div class="cq"><span>'+esc(c.q)+'</span><button class="dots" onclick="cardMenu(\''+c.id+'\')" aria-label="Card options">⋮</button></div><div class="ca">'+(c.choices?c.choices.map(function(o){return o===c.a?'<mark>'+esc(o)+'</mark>':'<span class="ch0">'+esc(o)+'</span>'}).join(''):'<mark>'+esc(c.a)+'</mark>'+(c.alt&&c.alt.length?'<span class="mut">also: '+c.alt.map(esc).join(', ')+'</span>':''))+'</div></div>'}
function matches(q){q=norm(q);if(q)return flat().map(function(x){return x.d}).filter(function(d){return norm(d.name).indexOf(q)>-1});var r=S.recent.map(function(i){var f=find(i);return f&&f.d}).filter(Boolean);return r.length?r.slice(0,6):S.decks.slice(0,6)}
function jbr(){var l=matches($('#q0').value);$('#jb').innerHTML=!S.decks.length?'<p class="mut">No decks yet. Tap New deck to start.</p>':l.length?'<div class="grid">'+l.map(jc).join('')+'</div>':'<p class="mut">No matching decks.</p>'}
function openFirst(e){if(e.key==='Enter'){var m=matches(e.target.value)[0];if(m)go(m.id)}}
function render(){
 if(sb&&!user)return renderAuth();
 var r=nav.d&&find(nav.d);if(nav.d&&!r)nav.d=null;
 if(r)r.p.slice(0,-1).forEach(function(x){S.open[x.id]=true});
 document.body.classList.toggle('st',!!study);
 $('#side').innerHTML=side();var A=$('#main');
 if(study)return rStudy(A);
 var mb='<button class="ib mb" onclick="$(\'#side\').classList.toggle(\'open\')" aria-label="Menu">☰</button>';
 if(!r){
  if(nav.v==='all'){A.innerHTML='<div class="mt">'+mb+'</div><h1>My decks</h1><div class="sec"><span class="mut">'+S.decks.length+' decks</span><button class="btn" onclick="newDeck()">+ New deck</button></div><div class="grid">'+S.decks.map(stile).join('')+'</div>';return}
  A.innerHTML='<div class="mt">'+mb+'</div><div class="hero"><span>What shall we</span><b>Study?</b></div><div class="sb"><button class="ib" onclick="addMenu()" aria-label="Add">+</button><input id="q0" placeholder="I want to study…" oninput="jbr()" onkeydown="openFirst(event)"></div><div class="pills"><button class="btn" onclick="newDeck()">New deck</button><button class="btn" onclick="needDeck(addCard)">Add cards</button><button class="btn" onclick="needDeck(addJson)">Add JSON</button></div><div class="sec" style="margin-top:0"><h2>Jump back in</h2></div><div id="jb"></div>';jbr();return}
 var d=r.d,cr=r.p.slice(0,-1).map(function(x){return '<a onclick="go(\''+x.id+'\')">'+esc(x.name)+'</a>'}).join(' › ');
 A.innerHTML='<div class="mt"><button class="ib" onclick="back()" aria-label="Back">‹</button>'+mb+'</div>'+(cr?'<div class="crumb">'+cr+' ›</div>':'')+
 '<div class="dt"><span class="sq big" style="background:'+d.color+'"></span><h1>'+esc(d.name)+'</h1><div class="acts"><button class="ib" onclick="deckMenu()" aria-label="Deck options">⋯</button><button class="btn p" onclick="studyModal()">Study deck</button></div></div>'+
 '<div class="sec"><h2>Subdecks ('+d.subs.length+')</h2><button class="btn" onclick="newSub()">+ Subdeck</button></div>'+(d.subs.length?'<div class="grid">'+d.subs.map(stile).join('')+'</div>':'')+
 '<div class="sec"><h2>Cards ('+d.cards.length+')</h2><div class="row" style="margin:0"><button class="btn" onclick="addCard()">+ Card</button><button class="btn" onclick="addJson()">+ JSON</button></div></div>'+(d.cards.length?d.cards.map(cardHtml).join(''):'<p class="mut">No cards in this deck yet.</p>')}

/* ---------- add card (manual) ---------- */
function tg(){var m=$('#t').value==='mc';$('#idf').hidden=m;$('#mcf').hidden=!m}
function addCard(){
 modal('<h2>Add card</h2><label>Type</label><select id="t" onchange="tg()"><option value="id">Identification (type the answer)</option><option value="mc">Multiple choice</option></select><label>Question or clue</label><textarea id="q"></textarea><div id="idf"><label>Answer</label><input id="a"><label>Also accept (comma separated, optional)</label><input id="alt"></div><div id="mcf" hidden><label>Choices (select the correct one)</label>'+
 [0,1,2,3].map(function(i){return '<div style="display:flex;align-items:center"><input type="radio" name="r" value="'+i+'"'+(i?'':' checked')+'><input class="ch" placeholder="Choice '+(i+1)+'"></div>'}).join('')+'</div><div class="row"><button class="btn p" onclick="saveCard()">Save card</button><button class="btn" onclick="closeM();render()">Done</button></div><p class="mut" id="msg"></p>');$('#q').focus()}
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
function start(cards,mode){if(!cards.length)return info('Add some cards first.');study={q:shuf(cards),mode:mode,hearts:5,total:cards.length,done:0,res:null,flip:false,ch:null};setCur();render()}
function setCur(){var c=study.q[0];study.res=null;study.flip=false;study.ch=c&&c.choices?shuf(c.choices):null}
function exitStudy(){study=null;render()}
function rStudy(A){
 var t=study,c=t.q[0],quiz=t.mode==='quiz';
 var head='<div class="wrap"><div class="top"><button class="btn" onclick="exitStudy()" aria-label="Exit">✕</button><div class="bar"><i style="width:'+Math.round(t.done/t.total*100)+'%"></i></div>'+(quiz?'<span class="hearts" aria-label="'+t.hearts+' hearts">'+'❤️'.repeat(t.hearts)+'🖤'.repeat(5-t.hearts)+'</span>':'')+'</div>';
 if(!c){A.innerHTML=head+'<div class="fc">All '+t.total+' cards cleared.</div><div class="row"><button class="btn p" onclick="exitStudy()">Back</button></div></div>';return}
 var h=head;
 if(!quiz){
  h+='<div class="fc" tabindex="0" style="cursor:pointer" onclick="flip()">'+esc(t.flip?c.a:c.q)+'</div>'+
  (t.flip?'<div class="row"><button class="btn" onclick="know(false)">Still learning</button><button class="btn p" onclick="know(true)">Got it</button></div>':'<p class="mut">Tap the card to flip it.</p>')}
 else{
  h+='<div class="fc">'+esc(c.q)+'</div>';
  var r=t.res;
  if(t.ch){
   h+=t.ch.map(function(o,i){var k=r?(o===c.a?' ok':(r.pick===i?' no':'')):'';return '<button class="btn opt'+k+'"'+(r?' disabled':'')+' onclick="pick('+i+')">'+esc(o)+'</button>'}).join('')}
  else if(!r){h+='<input id="ans" autocomplete="off" autocapitalize="off" placeholder="Type your answer"><div class="row"><button class="btn p" onclick="check()">Check</button></div>'}
  if(r){h+='<div class="res '+(r.ok?'ok':'no')+'">'+(r.ok?'Correct'+(!t.ch&&norm(r.v)!==norm(c.a)?'. Full answer: '+esc(c.a):''):'Not quite. Answer: '+esc(c.a))+'</div><div class="row"><button class="btn p" onclick="next()">'+(!r.ok&&t.hearts<=0?'Out of hearts':'Next')+'</button></div>'}}
 A.innerHTML=h+'</div>';
 var i=$('#ans');if(i)setTimeout(function(){i.focus()},0)}
function flip(){study.flip=!study.flip;render()}
function know(ok){var c=study.q.shift();if(ok)study.done++;else study.q.push(c);setCur();render()}
function pick(i){var t=study;if(t.res)return;var ok=t.ch[i]===t.q[0].a;t.res={ok:ok,pick:i};if(!ok)t.hearts--;render()}
function check(){var t=study,i=$('#ans');if(!i||t.res||!i.value.trim())return;var ok=match(i.value,t.q[0]);t.res={ok:ok,v:i.value};if(!ok)t.hearts--;render()}
function next(){var t=study,c=t.q.shift();if(t.res.ok)t.done++;else t.q.push(c);
 if(!t.res.ok&&t.hearts<=0)return punish();setCur();render()}
function punish(){var p=PUN[Math.floor(Math.random()*PUN.length)];
 modal('<h2>Out of hearts</h2><p>Do this, then you get all your hearts back right away:</p><div class="pun">'+esc(p)+'</div><div class="row"><button class="btn p" id="ok">I did it, refill hearts</button><button class="btn" id="re">Different one</button></div>');
 $('#ok').onclick=function(){closeM();study.hearts=5;setCur();render()};$('#re').onclick=punish}
document.addEventListener('keydown',function(e){if(!study||!M.hidden)return;
 if(e.key==='Enter'){if(study.res)next();else if(document.activeElement&&document.activeElement.id==='ans')check()}
 else if(e.key===' '&&study.mode==='flash'&&study.q.length&&document.activeElement===document.body){e.preventDefault();flip()}});

/* ---------- Supabase: login + database sync (only active when config.js is filled in) ---------- */
var sb=null,user=null,chain=Promise.resolve(),amode='in',recov=false;
function db(fn){if(!sb)return;chain=chain.then(fn).then(function(r){if(r&&r.error)info('Could not save to Supabase: '+r.error.message)},function(e){info('Could not save to Supabase: '+(e.message||e))})}
function dbDeck(d,pid){db(function(){return sb.from('decks').upsert({id:d.id,user_id:user.id,parent_id:pid,name:d.name,color:d.color})})}
function dbUpd(id,v){db(function(){return sb.from('decks').update(v).eq('id',id)})}
function dbDel(t,id){db(function(){return sb.from(t).delete().eq('id',id)})}
function dbCards(list,did){if(!sb)return;for(var i=0;i<list.length;i+=200){(function(ch){db(function(){return sb.from('cards').insert(ch.map(function(c){return{id:c.id,user_id:user.id,deck_id:did,question:c.q,answer:c.a,alt:c.alt||[],choices:c.choices||null}}))})})(list.slice(i,i+200))}}
async function pull(t){var o=[],i=0,r;while(true){r=await sb.from(t).select('*').order('created_at').range(i,i+999);if(r.error)throw r.error;o=o.concat(r.data);if(r.data.length<1000)break;i+=1000}return o}
async function load(){
 if(!user){S={decks:[],recent:[],open:{}};nav={d:null,t:null,v:null};study=null;return renderAuth()}
 document.body.classList.add('st');$('#main').innerHTML='<p class="mut" style="padding:40px">Loading your decks…</p>';
 try{var D=await pull('decks'),C=await pull('cards'),m={},top=[],u={};
  D.forEach(function(x){m[x.id]={id:x.id,name:x.name,color:x.color,cards:[],subs:[]}});
  D.forEach(function(x){if(x.parent_id&&m[x.parent_id])m[x.parent_id].subs.push(m[x.id]);else top.push(m[x.id])});
  C.forEach(function(c){var d=m[c.deck_id];if(d)d.cards.push({id:c.id,q:c.question,a:c.answer,alt:c.alt||[],choices:c.choices})});
  try{u=JSON.parse(localStorage.getItem('quizmo-ui-'+user.id)||'{}')}catch(e){}
  S={decks:top,recent:(u.recent||[]).filter(function(i){return m[i]}),open:u.open||{}};nav={d:null,t:null,v:null};study=null;render()}
 catch(e){$('#main').innerHTML='<div class="wrap"><h1>Could not load your decks</h1><p class="mut">'+esc(e.message||e)+'</p><div class="row"><button class="btn p" onclick="load()">Try again</button><button class="btn" onclick="sb.auth.signOut()">Sign out</button></div></div>'}}
function acct(){return sb&&user?'<div class="acct"><span class="tn mut">'+esc(user.email||'')+'</span><button class="btn" onclick="sb.auth.signOut()">Sign out</button></div>':''}
function say(t,ok){var m=$('#am');m.hidden=false;m.className='res '+(ok?'ok':'no');m.textContent=t}
function renderAuth(){document.body.classList.add('st');var up=amode==='up';
 $('#main').innerHTML='<div class="wrap auth" style="max-width:420px;padding-top:10vh"><div class="logo" style="padding:0 0 18px">Quizmo</div><h1>'+(up?'Create your account':'Welcome back')+'</h1><p class="mut">'+(up?'Your decks sync to your account on every device.':'Sign in to open your decks.')+'</p><label for="em">Email</label><input id="em" type="email" autocomplete="email"><label for="pw">Password</label><input id="pw" type="password" autocomplete="'+(up?'new-password':'current-password')+'" onkeydown="if(event.key===\'Enter\')authGo()"><div id="am" class="res" hidden></div><button class="btn p" style="width:100%" onclick="authGo()">'+(up?'Create account':'Sign in')+'</button><div class="row" style="justify-content:space-between"><a class="mut" onclick="amode=\''+(up?'in':'up')+'\';renderAuth()">'+(up?'I already have an account':'Create an account')+'</a><a class="mut" onclick="forgot()">Forgot password?</a></div></div>'}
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
function renderReset(){document.body.classList.add('st');$('#main').innerHTML='<div class="wrap auth" style="max-width:420px;padding-top:10vh"><div class="logo" style="padding:0 0 18px">Quizmo</div><h1>Choose a new password</h1><label for="pw">New password</label><input id="pw" type="password" autocomplete="new-password"><div id="am" class="res" hidden></div><button class="btn p" style="width:100%" onclick="resetGo()">Save password</button></div>'}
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
