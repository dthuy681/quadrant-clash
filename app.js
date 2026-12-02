"use strict";
const $=selector=>document.querySelector(selector);
const mk=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
function icon(name){const i=mk('i');i.dataset.icon=name;paintIcon(i);return i;}
function paintIcon(i){i.setAttribute('aria-hidden','true');}
document.querySelectorAll('i[data-icon]').forEach(paintIcon);
const categories=['Politics','Business','Joker','Engineer / Scientist'], symbols=['politics','business','joker','science'], centers=[14,15,20,21];
// Read both boards in display order while keeping each stored square and its bonus.
const boardLayout=[
 {category:0,squares:[0,1,2,3,4,5,6,7,8]},
 {category:1,squares:[0,1,2,3,4,5,6,7,8]},
 {category:3,squares:[2,1,0,5,4,3,8,7,6]},
 {category:2,squares:[2,1,0,5,4,3,8,7,6]}
];
const slotIndex=(q,j)=>(Math.floor(q/2)*3+Math.floor(j/3))*6+(q%2)*3+j%3;
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
const apiRoot=window.ARCADE_API||'';
const localStorageKey='judysArcade.quadrants.';
function read(store,k){try{return JSON.parse(store.getItem(localStorageKey+k));}catch{return null;}}
function write(store,k,v){try{if(v===null)store.removeItem(localStorageKey+k);else store.setItem(localStorageKey+k,JSON.stringify(v));}catch{}}
async function request(route,data){
 const res=await fetch(apiRoot+'/api/'+route,{method:data===undefined?'GET':'POST',credentials:apiRoot?'omit':'same-origin',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
 let obj;try{obj=await res.json();}catch{throw Error('The arcade service is unavailable. Please retry.');}
 if(!res.ok){const e=Error(obj.error||'Please try again.');e.status=res.status;throw e;}return obj;
}
let round=read(sessionStorage,'round'), deck=[], version=null, selected='', loading=false, busy=false, sound=!!read(localStorage,'sound'), soundContext;
if(!round||!Array.isArray(round.deck)||!Array.isArray(round.guesses)||!Number.isFinite(round.studyEnd)||Date.now()-round.studyEnd>86400000)round=null;
const mode=()=>!round?'idle':round.result?'done':round.layout&&Date.now()<round.studyEnd?'study':'play';
function beep(f=420){if(!sound)return;try{soundContext||=new AudioContext();soundContext.resume().catch(()=>{});const o=soundContext.createOscillator(),g=soundContext.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.03,soundContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,soundContext.currentTime+.075);o.connect(g);g.connect(soundContext.destination);o.start();o.stop(soundContext.currentTime+.08);}catch{}}
function paintSound(){const n=$('#sound');n.classList.toggle('off',!sound);n.title=n.ariaLabel=sound?'Turn sound off':'Turn sound on';n.setAttribute('aria-pressed',String(sound));}
$('#sound').onclick=()=>{sound=!sound;write(localStorage,'sound',sound);paintSound();beep();};paintSound();
function message(txt){const n=$('#message');n.hidden=!txt;n.textContent=txt;}
function say(txt){$('#announcer').textContent=txt;}
function storeRound(){write(sessionStorage,'round',round);}
function header(q){
 const h=mk('div','qhead');h.append(icon(symbols[q]),mk('h3','',categories[q]),mk('small','','Q'+(q+1)));return h;
}
function quadrantBox(q){return mk('section','quadrant q'+q);}
function choose(name){if(mode()!=='play')return;selected=selected===name?'':name;beep(330);say(selected?name+' selected. Choose a square.':'Selection cleared.');render();}
function place(name,slot){
 if(mode()!=='play'||!round.deck.includes(name))return;
 const original=round.guesses.indexOf(name),other=round.guesses[slot];
 if(original!==-1)round.guesses[original]=other||'';
 round.guesses[slot]=name;selected='';storeRound();beep(510);say(name+' placed.');render();
}
function unplace(name){if(mode()!=='play')return;const i=round.guesses.indexOf(name);if(i>=0){round.guesses[i]='';selected='';storeRound();say(name+' returned to the deck.');render();}}
let suppressClickUntil=0;
document.addEventListener('click',event=>{
 if(performance.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();}
},true);
function draggable(node,name){
 node.classList.add('movable');
 if(!window.PointerEvent){
  node.draggable=true;
  node.ondragstart=e=>{e.dataTransfer.setData('text/plain',name);e.dataTransfer.effectAllowed='move';};
  return;
 }
 node.onpointerdown=down=>{
  if(down.button!==0||!down.isPrimary)return;
  const id=down.pointerId;
  node.setPointerCapture(id);
  let ghost=null,hover=null;
  const move=e=>{
   if(e.pointerId!==id)return;
   if(!ghost&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<6)return;
   if(!ghost){ghost=mk('div','drag-ghost',name);document.body.append(ghost);}
   ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
   const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('.cell');
   if(cell!==hover){hover?.classList.remove('over');cell?.classList.add('over');hover=cell;}
  };
  const end=e=>{
   if(e.pointerId!==id)return;
   node.removeEventListener('pointermove',move);node.removeEventListener('pointerup',end);node.removeEventListener('pointercancel',end);node.removeEventListener('lostpointercapture',end);
   if(node.hasPointerCapture(id))node.releasePointerCapture(id);
   hover?.classList.remove('over');
   if(!ghost)return;
   ghost.remove();suppressClickUntil=performance.now()+80;
   if(e.type!=='pointerup')return;
   const target=document.elementFromPoint(e.clientX,e.clientY),cell=target?.closest('.cell');
   if(cell)place(name,Number(cell.dataset.slot));else if(target?.closest('.deck-panel'))unplace(name);
  };
  node.addEventListener('pointermove',move);node.addEventListener('pointerup',end);node.addEventListener('pointercancel',end);node.addEventListener('lostpointercapture',end);
 };
}
function drawBoard(){
 const host=$('#arena');host.replaceChildren();const phase=mode();
 for(const {category:q,squares:order} of boardLayout){
  const box=quadrantBox(q),grid=mk('div','squares');box.append(header(q),grid);
  for(const j of order){
   const slot=slotIndex(q,j),bonus=centers.includes(slot),cell=mk('button','cell'+(bonus?' bonus':''));
   const name=phase==='study'?round.layout[slot]:round?.guesses?.[slot]||'';
   const label=categories[q]+', square '+(j+1)+(bonus?', double points':'')+(name?', '+name:', empty');
   cell.dataset.slot=slot;cell.type='button';cell.ariaLabel=label;cell.title=label;cell.tabIndex=phase==='play'?0:-1;
   cell.append(mk('span','cell-no',String(j+1).padStart(2,'0')));
   if(name){cell.classList.add('occupied');cell.append(mk('strong','',name));}
   else cell.append(bonus?icon('star'):mk('span','plus','+'));
   if(phase==='done'&&round.result.marks[slot]!==null)cell.append(mk('span','points','+'+round.result.marks[slot]));
   if(phase==='play'){
    cell.classList.add('playable');if(name&&selected===name)cell.classList.add('chosen');
    if(name)draggable(cell,name);
    cell.onclick=()=>{if(selected&&selected!==name)place(selected,slot);else if(name)choose(name);else say('Select a name from the deck first.');};
    cell.ondragover=e=>{e.preventDefault();cell.classList.add('over');};cell.ondragleave=()=>cell.classList.remove('over');
    cell.ondrop=e=>{e.preventDefault();cell.classList.remove('over');place(e.dataTransfer.getData('text/plain'),slot);};
   }
   grid.append(cell);
  }
  host.append(box);
 }
}
function drawDeck(){
 const phase=mode(),host=$('#deck'),list=round?round.deck:deck,remaining=list.filter(n=>!round?.guesses.includes(n));host.replaceChildren();
 $('#deckCount').textContent=remaining.length+' card'+(remaining.length===1?'':'s');
 for(const name of remaining){const card=mk('button','card'+(selected===name?' chosen':''));card.disabled=phase!=='play';card.setAttribute('aria-pressed',String(selected===name));card.append(mk('span','grip'),mk('span','',name));card.onclick=()=>choose(name);if(phase==='play')draggable(card,name);host.append(card);}
 if(!remaining.length)host.append(mk('p','deck-empty',round?'All names placed.':loading?'Loading names…':'No names available.'));
 $('#deckHint').textContent=phase==='study'?'Study the board before the names disappear.':phase==='done'?'Your submitted placements are on the board.':selected?'Selected: '+selected+'. Tap a square to place.':'Drag a name to a square, or tap to place.';
 if(phase==='play'&&selected&&round.guesses.includes(selected)){const undo=mk('button','small-btn','Return selected name to deck');undo.onclick=()=>unplace(selected);host.append(undo);}
 host.ondragover=e=>{if(phase==='play')e.preventDefault();};host.ondrop=e=>{e.preventDefault();unplace(e.dataTransfer.getData('text/plain'));};
}
function tick(){
 if(!round)return;
 if(round.layout&&Date.now()>=round.studyEnd&&!round.result){delete round.layout;storeRound();beep(630);say('Place the names. Your timer has started.');render();return;}
 const phase=mode();$('#time').textContent=phase==='study'?String(Math.max(0,Math.ceil((round.studyEnd-Date.now())/1000)))+'s':clock(round.result?.elapsed??(Date.now()-round.studyEnd));
}
function render(){
 const phase=mode(),count=round?.guesses.filter(Boolean).length??0,total=(round?.deck||deck).length;
 const badge=$('#stateBadge');badge.textContent={idle:'Ready',study:'Memorize',play:'In play',done:'Finished'}[phase];badge.classList.toggle('live',phase==='study'||phase==='play');
 $('#placed').textContent=count+' / '+total+' placed';$('#startForm').hidden=!!round;$('#activeConsole').hidden=!round;
 $('#start').disabled=busy||loading||!deck.length;
 if(round){$('#sessionName').textContent=round.player;$('#phase').textContent=phase==='study'?'Study the board':phase==='done'?'Round complete':'Round in progress';$('#timeLabel').textContent=phase==='study'?'Study time':'Time';$('#countLabel').textContent=phase==='done'?'Score':'Placed';$('#count').textContent=phase==='done'?round.result.score:count+'/'+total;$('#submit').hidden=phase==='done';$('#submit').disabled=busy||phase!=='play'||count===0;$('#submit').textContent=phase==='study'?'Memorize the names…':busy?'Submitting…':'Submit board';$('#restart').hidden=phase!=='done'&&!(round.expired);}
 drawBoard();drawDeck();tick();
}
async function loadBoard(){
 loading=true;render();
 try{const info=await request('board');deck=info.deck;version=info.version;if(!round)message('');}
 catch(e){if(!round){message(e.message);showRetry();}}
 finally{loading=false;render();}
}
function showRetry(){const b=mk('button','small-btn','Retry');b.onclick=loadBoard;$('#message').append(' ',b);}
$('#name').value=read(localStorage,'name')||'';
$('#startForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;const player=$('#name').value.trim();if(!player){message('Enter your name to play.');$('#name').focus();return;}
 busy=true;message('');render();
 try{const r=await request('start',{player});round={id:r.id,version:r.version,player,deck:r.deck,layout:r.layout,studyEnd:Date.now()+r.studyMs,guesses:Array(36).fill('')};selected='';write(localStorage,'name',player);storeRound();beep(600);$('#arena').scrollIntoView({block:'nearest'});}
 catch(e){message(e.message);}finally{busy=false;render();}
};
$('#submit').onclick=async()=>{
 if(busy||mode()!=='play')return;busy=true;message('');render();
 try{const score=await request('finish',{id:round.id,guesses:round.guesses});round.result=score;storeRound();selected='';beep(830);$('#finalScore').textContent=score.score+' PTS';$('#finalDetail').textContent=score.exact+' of '+score.total+' exact matches in '+clock(score.elapsed)+'.';$('#result').showModal();}
 catch(e){if(e.status===404||e.status===410){round.expired=true;storeRound();}message(e.message);}
 finally{busy=false;render();}
};
$('#restart').onclick=()=>{round=null;storeRound();selected='';message('');loadBoard();};
function dialogRules(){$('#rules').showModal();}
$('#help').onclick=$('#rulesLink').onclick=dialogRules;document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());$('#toScores').onclick=()=>{$('#result').close();location.hash='leaders';};
async function scores(){
 const host=$('#leadersBody');host.textContent='Loading scores…';
 try{const data=await request('scores');host.replaceChildren();
 if(!data.rows.length){const empty=mk('div','empty-state');empty.append(icon('trophy'),mk('b','','The top spot is open.'),mk('p','','Finish a round to set the first high score.'));host.append(empty);return;}
 const table=mk('table'),head=table.createTHead().insertRow();for(const h of ['Rank','Player','Points','Time'])head.append(mk('th','',h));const body=table.createTBody();data.rows.forEach((r,i)=>{const tr=body.insertRow();[String(i+1).padStart(2,'0'),r.player,r.score,clock(r.elapsed)].forEach(v=>tr.insertCell().textContent=v);});host.append(table);
 }catch(e){host.textContent=e.message;}
}
$('#refreshScores').onclick=scores;
async function owner(){
 const host=$('#ownerBody');host.textContent='Loading board editor…';
 try{const b=await request('owner');host.replaceChildren();host.append(mk('p','hint','Set the answer key by typing names into their squares. Leave unused squares blank. Publishing a changed layout starts a new leaderboard.'));
 const form=mk('form'),fields=[],grid=mk('div','owner-grid');
 for(const {category:q,squares:order} of boardLayout){const box=quadrantBox(q),squares=mk('div','squares');box.append(header(q),squares);for(const j of order){const slot=slotIndex(q,j),label=mk('label','',String(j+1).padStart(2,'0')+(centers.includes(slot)?' ★':'')),input=mk('input');input.maxLength=24;input.value=b.cells[slot];input.setAttribute('aria-label',categories[q]+' square '+(j+1));label.append(input);squares.append(label);fields[slot]=input;}grid.append(box);}
 const save=mk('button','primary','Publish board'),notice=mk('p','message');notice.setAttribute('role','status');form.append(grid,save,notice);host.append(form);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const cells=fields.map(n=>n.value.trim());const updated=await request('owner',{version:b.id,cells});b.id=updated.version;notice.textContent='Board published. New players will see this layout.';loadBoard();}catch(err){notice.textContent=err.message;}finally{save.disabled=false;}};
 }catch(e){host.textContent=e.message;if(e.status===401){const a=mk('a','primary','Sign in as owner');a.href='/signin-with-chatgpt?return_to='+encodeURIComponent('/?editor=1');a.target='_top';host.append(mk('p','hint'),a);}}
}
if(apiRoot)$('#ownerLink').href=apiRoot+'/?editor=1';
function route(){const where=location.hash==='#leaders'?'leaders':(location.hash==='#owner'||(!location.hash&&new URLSearchParams(location.search).has('editor')))?'owner':'game';$('#gameView').hidden=where!=='game';$('#leadersView').hidden=where!=='leaders';$('#ownerView').hidden=where!=='owner';$('#navGame').classList.toggle('selected',where==='game');$('#navLeaders').classList.toggle('selected',where==='leaders');if(where==='leaders')scores();if(where==='owner')owner();}
window.addEventListener('hashchange',route);setInterval(tick,200);loadBoard();route();
