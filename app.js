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
const cellNames=cell=>Array.isArray(cell)?cell:cell?[cell]:[];
const allNames=cells=>(cells||[]).flatMap(cellNames);
const nameSlot=(cells,name)=>cells.findIndex(cell=>cellNames(cell).includes(name));
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
const apiRoot=window.ARCADE_API||'';
const localStorageKey='judysArcade.quadrants.';
function read(store,k){try{return JSON.parse(store.getItem(localStorageKey+k));}catch{return null;}}
function write(store,k,v){try{if(v===null)store.removeItem(localStorageKey+k);else store.setItem(localStorageKey+k,JSON.stringify(v));}catch{}}
async function request(route,data){
 const res=await fetch(apiRoot+'/api/'+route,{method:data===undefined?'GET':'POST',cache:'no-store',credentials:apiRoot?'omit':'same-origin',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
 let obj;try{obj=await res.json();}catch{throw Error('The game is unavailable. Please retry.');}
 if(!res.ok){const e=Error(obj.error||'Please try again.');e.status=res.status;throw e;}return obj;
}
let round=read(sessionStorage,'round'), deck=[], version=null, selected='', loading=false, busy=false, sound=!!read(localStorage,'sound'), soundContext;
// Upgrade sessions saved by the old preview screen without displaying its answer key.
if(round && ('studyEnd' in round || 'layout' in round)){
 round.startedAt=round.studyEnd-15000;
 delete round.studyEnd;
 delete round.layout;
 write(sessionStorage,'round',round);
}
if(!round||!Array.isArray(round.deck)||!Array.isArray(round.guesses)||!Number.isFinite(round.startedAt)||(!round.result&&Date.now()-round.startedAt>86400000))round=null;
const mode=()=>!round?'idle':round.result?'done':'play';
function beep(f=420){if(!sound)return;try{soundContext||=new AudioContext();soundContext.resume().catch(()=>{});const o=soundContext.createOscillator(),g=soundContext.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.09,soundContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,soundContext.currentTime+.17);o.connect(g);g.connect(soundContext.destination);o.start();o.stop(soundContext.currentTime+.18);}catch{}}
function paintSound(){const n=$('#sound');n.classList.toggle('off',!sound);n.title=n.ariaLabel=sound?'Turn sound off':'Turn sound on';n.setAttribute('aria-pressed',String(sound));}
$('#sound').onclick=()=>{sound=!sound;write(localStorage,'sound',sound);paintSound();beep();};paintSound();
function message(txt){const n=$('#message');n.hidden=!txt;n.textContent=txt;}
function say(txt){$('#announcer').textContent=txt;}
function storeRound(){
 write(sessionStorage,'round',round);
 if(round?.result?.ref)write(localStorage,'receipt.'+round.result.ref,{id:round.id,guesses:round.guesses});
 if(round&&!round.result)write(localStorage,'draft',round);
 else if(round&&read(localStorage,'draft')?.id===round.id)write(localStorage,'draft',null);
}
if(round)storeRound();
function clearPreviousTournament(resetAt){
 if(!resetAt)return;
 if(round&&round.startedAt<resetAt){round=null;selected='';write(sessionStorage,'round',null);}
 const draft=read(localStorage,'draft');
 if(draft&&draft.startedAt<resetAt)write(localStorage,'draft',null);
 try{
  const prefix=localStorageKey+'receipt.';
  for(const key of Object.keys(localStorage)){
   if(key.startsWith(prefix)&&Number(key.slice(prefix.length).split('-')[0])<resetAt)localStorage.removeItem(key);
  }
 }catch{}
}
function draftToResume(){
 const draft=read(localStorage,'draft');
 return draft&&Array.isArray(draft.guesses)&&Array.isArray(draft.deck)&&Date.now()-draft.startedAt<86400000?draft:null;
}
$('#resumeDraft').onclick=()=>{
 const draft=draftToResume();
 if(draft&&!round){round=draft;selected='';storeRound();message('');}
 render();
};
function resultLink(result){return result?.ref?'#result/'+result.ref:'#result';}
function header(q){
 const h=mk('div','qhead');h.append(icon(symbols[q]),mk('h3','',categories[q]));return h;
}
function quadrantBox(q){return mk('section','quadrant q'+q);}
function boardAxes(host){
 host.classList.add('with-axes');
 for(const [direction,label] of [['top','Power'],['bottom','Knowledge'],['left','Structure'],['right','Spontaneity']]){
  const axis=mk('div','board-axis axis-'+direction),text=mk('span','',label);
  axis.append(text);host.append(axis);
 }
 const crossing=mk('span','axis-cross','✦');crossing.setAttribute('aria-hidden','true');host.append(crossing);
 host.setAttribute('aria-label','Character board. Horizontal axis, Structure on the left to Spontaneity on the right. Vertical axis, Power at the top to Knowledge at the bottom.');
}
function choose(name){if(mode()!=='play')return;selected=selected===name?'':name;beep(330);say(selected?name+' selected. Choose a square.':'Selection cleared.');render();}
function place(name,slot){
 if(busy||mode()!=='play'||!round.deck.includes(name))return;
 const original=nameSlot(round.guesses,name);
 if(original!==-1)round.guesses[original]=cellNames(round.guesses[original]).filter(n=>n!==name);
 round.guesses[slot]=[...cellNames(round.guesses[slot]),name];selected='';storeRound();beep(510);say(name+' placed.');render();
}
function unplace(name){if(busy||mode()!=='play')return;const i=nameSlot(round.guesses,name);if(i>=0){round.guesses[i]=cellNames(round.guesses[i]).filter(n=>n!==name);selected='';storeRound();say(name+' returned to the deck.');render();}}
function addCellNames(cell,names,slot,play){
 const stack=mk('div','cell-people');cell.classList.add('occupied','has-people');
 for(const name of names){
  const chip=mk(play?'button':'strong','placed-name',name);
  if(play){
   chip.type='button';chip.ariaLabel='Select '+name;chip.setAttribute('aria-pressed',String(selected===name));
   chip.classList.toggle('chosen',selected===name);
   chip.onclick=()=>{if(selected&&selected!==name)place(selected,slot);else choose(name);};
   draggable(chip,name);
  }
  stack.append(chip);
 }
 cell.append(stack);
}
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
   const slot=slotIndex(q,j),bonus=centers.includes(slot),cell=mk('div','cell'+(bonus?' bonus':''));
   const names=cellNames(round?.guesses?.[slot]);
   const label=categories[q]+', square '+(j+1)+(bonus?', double points':'')+(names.length?', '+names.join(', '):', empty');
   cell.dataset.slot=slot;cell.title=label;
   const target=mk('button','cell-target');target.type='button';target.ariaLabel=label;target.tabIndex=phase==='play'?0:-1;target.disabled=phase!=='play';cell.append(target);
   cell.append(mk('span','cell-no',String(j+1).padStart(2,'0')));
   if(names.length)addCellNames(cell,names,slot,phase==='play');
   else cell.append(bonus?icon('star'):mk('span','plus','✦'));
   if(phase==='done'&&round.result.marks[slot]!==null)cell.append(mk('span','points','+'+round.result.marks[slot]));
   if(phase==='play'){
    cell.classList.add('playable');if(names.includes(selected))cell.classList.add('chosen');
    target.onclick=()=>{if(selected)place(selected,slot);else if(names.length===1)choose(names[0]);else say('Select a character to move, or select a name from the deck.');};
    cell.ondragover=e=>{e.preventDefault();cell.classList.add('over');};cell.ondragleave=()=>cell.classList.remove('over');
    cell.ondrop=e=>{e.preventDefault();cell.classList.remove('over');place(e.dataTransfer.getData('text/plain'),slot);};
   }
   grid.append(cell);
  }
  host.append(box);
 }
 boardAxes(host);
}
function drawDeck(){
 const phase=mode(),host=$('#deck'),list=round?round.deck:deck,remaining=list.filter(n=>!allNames(round?.guesses).includes(n));host.replaceChildren();
 $('#deckCount').textContent=remaining.length+' card'+(remaining.length===1?'':'s');
 for(const name of remaining){const card=mk('button','card'+(selected===name?' chosen':''));card.disabled=phase!=='play';card.setAttribute('aria-pressed',String(selected===name));card.append(mk('span','grip'),mk('span','',name));card.onclick=()=>choose(name);if(phase==='play')draggable(card,name);host.append(card);}
 if(!remaining.length){
  host.append(mk('p','deck-empty',round?'All names placed.':loading?'Loading names…':'No names available.'));
  if(phase==='play'){
   const finish=mk('button','primary','Finish & see score');finish.style.gridColumn='1 / -1';
   finish.disabled=busy;finish.onclick=finishRound;host.append(finish);
  }
 }
 $('#deckHint').textContent=phase==='done'?'Your submitted placements are on the board.':selected?'Selected: '+selected+'. Tap a square to place.':'Drag or tap to place. Several characters can share a square.';
 if(phase==='play'&&selected&&nameSlot(round.guesses,selected)>=0){const undo=mk('button','small-btn','Return selected name to deck');undo.onclick=()=>unplace(selected);host.append(undo);}
 host.ondragover=e=>{if(phase==='play')e.preventDefault();};host.ondrop=e=>{e.preventDefault();unplace(e.dataTransfer.getData('text/plain'));};
}
function tick(){
 if(!round)return;
 $('#time').textContent=clock(round.result?.elapsed??(Date.now()-round.startedAt));
}
function render(){
 const phase=mode(),count=allNames(round?.guesses).length,total=(round?.deck||deck).length;
 $('#playerPanelTitle').textContent=phase==='idle'?'Player registration':'Your round';
 const badge=$('#stateBadge');badge.textContent={idle:'Ready',play:'In play',done:'Finished'}[phase];badge.classList.toggle('live',phase==='play');
 $('#placed').textContent=count+' / '+total+' placed';$('#startForm').hidden=!!round;$('#activeConsole').hidden=!round;
 $('#start').disabled=busy||loading||!deck.length;
 const draft=!round&&draftToResume();
 $('#resumeDraft').hidden=!draft;
 if(draft)$('#resumeDraft').textContent='Resume '+draft.player+'’s unfinished round';
 $('#reopenResult').hidden=phase!=='done';
 if(phase==='done')$('#reopenResult').href=resultLink(round.result);
 if(round){$('#sessionName').textContent=round.player;$('#phase').textContent=phase==='done'?'Round complete':'Round in progress';$('#countLabel').textContent=phase==='done'?'Score':'Placed';$('#count').textContent=phase==='done'?round.result.score:count+'/'+total;$('#submit').hidden=phase==='done';$('#submit').disabled=busy||phase!=='play'||count===0;$('#submit').textContent=busy?'Saving score…':'Finish & see score';$('#restart').hidden=phase!=='done'&&!(round.expired);}
 drawBoard();drawDeck();tick();
}
async function loadBoard(){
 loading=true;render();
 try{const info=await request('board');clearPreviousTournament(info.resetAt);deck=info.deck;version=info.version;if(!round)message('');if(location.hash==='#result'||location.hash.startsWith('#result/'))route();}
 catch(e){if(!round){message(e.message);showRetry();}}
 finally{loading=false;render();}
}
function showRetry(){const b=mk('button','small-btn','Retry');b.onclick=loadBoard;$('#message').append(' ',b);}
$('#name').value=read(localStorage,'name')||'';
$('#startForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;const player=$('#name').value.trim();if(!player){message('Enter your name to play.');$('#name').focus();return;}
 busy=true;message('');render();
 try{const r=await request('start',{player});clearPreviousTournament(r.resetAt);round={id:r.id,version:r.version,player,deck:r.deck,startedAt:r.started,guesses:Array(36).fill('')};selected='';write(localStorage,'name',player);storeRound();beep(600);$('#arena').scrollIntoView({block:'nearest'});}
 catch(e){message(e.message);}finally{busy=false;render();}
};
async function finishRound(){
 if(busy||mode()!=='play'||!allNames(round.guesses).length)return;
 busy=true;message('');render();
 try{
  const score=await request('finish',{id:round.id,guesses:round.guesses});
  round.result=score;
  if(Array.isArray(score.placements))round.guesses=score.placements;
  selected='';storeRound();beep(830);
  location.hash=resultLink(score);
 }catch(e){
  if(e.status===404||e.status===410){round.expired=true;storeRound();}
  message(e.message+' Your placements are still on this device.');
 }finally{busy=false;render();}
}
$('#submit').onclick=finishRound;
$('#restart').onclick=()=>{round=null;storeRound();selected='';message('');loadBoard();};
function dialogRules(){$('#rules').showModal();}
$('#help').onclick=$('#rulesLink').onclick=dialogRules;document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
let standingsRequest=0,standingsSnapshot='',standingsPages=1;
function boardName(version){return version===0?'Starter board':'Board '+version;}
function makeTable(host,headings){
 const table=mk('table'),head=table.createTHead().insertRow();
 for(const heading of headings)head.append(mk('th','',heading));
 host.append(table);return table.createTBody();
}
async function standingsPage(){
 const rows=[];let offset=0;
 for(let i=0;i<standingsPages&&offset!==null;i++){
  const page=await request('scores?offset='+offset);
  rows.push(...page.rows);offset=page.nextOffset??null;
 }
 return {rows,more:offset!==null};
}
function drawStandings(finished){
 const host=$('#leadersBody');host.replaceChildren();
 let lastBoard=null,body;
 for(const r of finished.rows){
  if(lastBoard!==r.board){
   host.append(mk('h3','standings-heading',boardName(r.board)));
   body=makeTable(host,['Rank','Player','Points','Time']);lastBoard=r.board;
  }
  const tr=body.insertRow();tr.insertCell().textContent=r.rank;
  const link=mk('a','score-link',r.player);link.href='#result/'+r.ref;
  link.setAttribute('aria-label','Final result for '+r.player);tr.insertCell().append(link);
  tr.insertCell().textContent=r.score;tr.insertCell().textContent=clock(r.elapsed);
 }
 if(!finished.rows.length)host.append(mk('p','hint','No submitted scores yet. Choose “Finish & see score” in the game to post one.'));
 if(finished.more){
  const button=mk('button','small-btn','Show more scores');
  button.onclick=()=>{standingsPages++;scores();};host.append(button);
 }
}
async function scores(){
 const sequence=++standingsRequest, status=$('#scoreStatus');
 if(!standingsSnapshot)status.textContent='Loading rounds…';
 try{
  const finished=await standingsPage();
  if(sequence!==standingsRequest||location.hash!=='#leaders')return;
  const snapshot=JSON.stringify(finished);
  status.textContent='';
  if(snapshot!==standingsSnapshot){drawStandings(finished);standingsSnapshot=snapshot;}
 }catch(e){if(sequence===standingsRequest)status.textContent=e.message+' Use Refresh to try again.';}
}
$('#refreshScores').onclick=scores;
function refreshVisibleScores(){if(!document.hidden&&location.hash==='#leaders')scores();}
document.addEventListener('visibilitychange',refreshVisibleScores);
setInterval(refreshVisibleScores,15000);

function reviewBoard(host,cells,marks){
 host.replaceChildren();
 for(const {category:q,squares:order} of boardLayout){
  const box=quadrantBox(q),grid=mk('div','squares');box.append(header(q),grid);
  for(const j of order){
   const slot=slotIndex(q,j),names=cellNames(cells[slot]),bonus=centers.includes(slot);
   const position=categories[q]+' · '+(j+1);
   const scored=Number.isFinite(marks?.[slot]);
   const cell=mk('div','cell'+(bonus?' bonus':'')+(names.length||scored?' occupied':''));
   cell.append(mk('span','cell-no',String(j+1).padStart(2,'0')));
   if(names.length)addCellNames(cell,names,slot,false);
   else if(scored)cell.append(mk('strong','',marks[slot]+' pts'));
   else if(bonus)cell.append(icon('star'));
   if(names.length&&scored)cell.append(mk('span','points','+'+marks[slot]));
   cell.title=position+(names.length?' · '+names.join(', '):scored?' · Played':' · Empty')+(scored?' · '+marks[slot]+' pts':'');grid.append(cell);
  }
  host.append(box);
 }
 boardAxes(host);
}
function comparePlacements(host,answerKey,guesses,choiceLabel){
 host.replaceChildren();const positions=[];
 for(const {category:q,squares} of boardLayout){
  for(const j of squares)positions[slotIndex(q,j)]=categories[q]+' · '+(j+1);
 }
 const body=makeTable(host,['Character',choiceLabel,'Correct square']);
 answerKey.forEach((cell,slot)=>{
  for(const name of cellNames(cell)){
   const picked=nameSlot(guesses,name),row=body.insertRow();
   row.insertCell().textContent=name;
   row.insertCell().textContent=picked<0?'Unplaced':positions[picked];
   row.insertCell().textContent=positions[slot];
  }
 });
}
function showCorrectBoard(answerKey,guesses,version){
 reviewBoard($('#answerBoard'),answerKey);
 $('#answerIntro').textContent='The correct placement for every character on '+boardName(version)+'.';
 if(Array.isArray(guesses)){
  comparePlacements($('#comparisonTable'),answerKey,guesses,'Your square');
  $('#placementComparison').hidden=false;
 }
 $('#answerReview').hidden=false;
}

async function showResult(ref){
 const hash=location.hash,local=round?.result,own=!!local&&(!ref||local.ref===ref);
 const title=$('#resultPlayer'),points=$('#finalScore'),detail=$('#finalDetail'),breakdown=$('#resultBreakdown');
 const receipt=own?{id:round.id,guesses:round.guesses}:ref&&read(localStorage,'receipt.'+ref);
 title.textContent='';points.textContent='';detail.textContent='Loading result…';
 breakdown.hidden=true;breakdown.replaceChildren();$('#reviewRound').hidden=!own;
 $('#answerReview').hidden=true;$('#answerBoard').replaceChildren();$('#answerIntro').replaceChildren();
 $('#placementComparison').hidden=true;$('#placementComparison').open=false;$('#comparisonTable').replaceChildren();
 try{
  if(!ref&&!own)throw Error('Select a player from the leaderboard to see their result.');
  const score=own?local:await request('result?ref='+encodeURIComponent(ref));
  if(location.hash!==hash)return;
  const placed=score.placed??(score.placements?allNames(score.placements).length:score.marks.filter(mark=>mark!==null).length);
  title.textContent=(score.player??round.player)+' · '+boardName(score.version);
  points.textContent=score.score+' PTS';
  detail.textContent=placed+' of '+score.total+' cards placed in '+clock(score.elapsed)+'.';
 for(const [label,value] of [['Characters in exact squares',score.exact],['Correct quadrant only',score.hits-score.exact],['Other placements',placed-score.hits]]){
   const line=mk('span','',label);line.append(mk('b','',value));breakdown.append(line);
  }
  breakdown.hidden=false;
  if(receipt){
   try{
    const review=score.answerKey&&score.placements?score:await request('finish',{id:receipt.id,guesses:receipt.guesses});
    if(location.hash!==hash)return;
    if(!Array.isArray(review.answerKey))throw Error('The correct board is unavailable.');
    if(own&&(!local.answerKey||!local.placements)){round.result=review;storeRound();}
    showCorrectBoard(review.answerKey,review.placements??receipt.guesses,review.version);
   }catch(e){
    if(location.hash!==hash)return;
    $('#answerReview').hidden=false;$('#answerIntro').textContent='Couldn’t load the correct board. ';
    const retry=mk('button','small-btn','Retry');retry.onclick=()=>showResult(ref);$('#answerIntro').append(retry);
   }
  }
 }catch(e){if(location.hash===hash)detail.textContent=e.message;}
}
function editBoard(host,b){
 host.append(mk('h3','standings-heading','Edit board'),mk('p','hint','Type one name per line in each square. Several names can share a square. Leave unused squares blank. Each published layout has its own ranking on the shared leaderboard.'));
 const form=mk('form'),fields=[],grid=mk('div','owner-grid');
 for(const {category:q,squares:order} of boardLayout){const box=quadrantBox(q),squares=mk('div','squares');box.append(header(q),squares);for(const j of order){const slot=slotIndex(q,j),label=mk('label','',String(j+1).padStart(2,'0')+(centers.includes(slot)?' ★':'')),input=mk('textarea');input.rows=3;input.value=cellNames(b.cells[slot]).join('\n');input.setAttribute('aria-label',categories[q]+' square '+(j+1));label.append(input);squares.append(label);fields[slot]=input;}grid.append(box);}
 boardAxes(grid);
 const save=mk('button','primary','Publish board'),notice=mk('p','message');notice.setAttribute('role','status');form.append(grid,save,notice);host.append(form);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const cells=fields.map(n=>n.value.split(/\r?\n/).map(name=>name.trim()).filter(Boolean));const updated=await request('owner',{version:b.id,cells});b.id=updated.version;notice.textContent='Board published. New players will see this layout.';loadBoard();}catch(err){notice.textContent=err.message;}finally{save.disabled=false;}};
}
function ownerRoundList(host,page,offset){
 host.append(mk('h3','standings-heading','Player rounds'),mk('p','hint','Open a submitted round to see the player’s choices. Unsubmitted rounds are shown for 24 hours.'));
 const refresh=mk('button','small-btn','Refresh rounds');refresh.onclick=owner;host.append(refresh);
 if(!page.rows.length){host.append(mk('p','hint','No rounds yet.'));return;}
 const wrapper=mk('div','owner-table');host.append(wrapper);
 const body=makeTable(wrapper,['Player','Board','Status','When']);
 for(const entry of page.rows){
  const row=body.insertRow(),player=row.insertCell();
  if(entry.finished){
   const link=mk('a','score-link',entry.player);link.href='#owner-round/'+entry.ref;
   link.ariaLabel='Review placements for '+entry.player;player.append(link);
  }else player.textContent=entry.player;
  row.insertCell().textContent=boardName(entry.board);
  row.insertCell().textContent=entry.finished?entry.score+' pts':'Unsubmitted';
  row.insertCell().textContent=new Date(entry.finished||entry.started).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 }
 for(const [label,start] of [['Previous',offset?Math.max(0,offset-50):null],['Next',page.nextOffset]]){
  if(start===null)continue;
  const link=mk('a','small-btn',label);link.href=start?'#owner-rounds/'+start:'#owner-rounds';host.append(link);
 }
}
function ownerRoundDetail(host,result){
 const {player,score,version,placements,answerKey,marks}=result;
 host.append(mk('h3','standings-heading',player+' · '+boardName(version)),mk('p','hint',score+' points · '+clock(result.elapsed)));
 const grid=mk('div','arena answer-board');
 host.append(mk('h3','standings-heading','Player’s picks'));
 if(Array.isArray(placements)){
  host.append(grid);
  reviewBoard(grid,placements,marks);
  const comparison=mk('div','owner-table');host.append(mk('h3','standings-heading','Character choices'),comparison);
  comparePlacements(comparison,answerKey,placements,'Player’s square');
  return;
 }
 const placed=marks.filter(points=>points!==null).length;
 const countText=placed+' of '+result.total+' cards placed. ';
 const evidence=result.exact?'Names are shown for exact matches. Other played squares show their saved points.':'Only the points for each square were saved. The character names are missing.';
 host.append(mk('p','hint',countText+evidence),grid);
 const exactNames=marks.map((points,slot)=>points>=100?answerKey[slot]:'');
 reviewBoard(grid,exactNames,marks);
 host.append(mk('p','recovery-hint','To restore the names, ask the player to refresh their original game tab. If that tab still holds their choices, they will appear here.'));
 const refresh=mk('button','small-btn','Check for restored picks');refresh.onclick=owner;host.append(refresh);
}
async function owner(){
 const hash=location.hash,host=$('#ownerBody'),tabs=$('#ownerTabs');
 const editing=hash==='#owner',detail=hash.startsWith('#owner-round/');
 const offset=Number(/^#owner-rounds\/(\d+)$/.exec(hash)?.[1]||0);
 const path=editing?'owner':detail?'owner/round?ref='+encodeURIComponent(hash.slice('#owner-round/'.length)):'owner/rounds?offset='+offset;
 host.textContent='Loading owner console…';tabs.hidden=true;
 try{
  const data=await request(path);if(location.hash!==hash)return;
  host.replaceChildren();tabs.hidden=false;
  for(const a of tabs.querySelectorAll('a')){if(a.hash===(editing?'#owner':'#owner-rounds'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  if(editing)editBoard(host,data);else if(detail)ownerRoundDetail(host,data);else ownerRoundList(host,data,offset);
 }catch(e){
  if(location.hash!==hash)return;
  host.textContent=e.message;
  if(e.status===401){
   const a=mk('a','primary','Sign in as owner');a.href='/signin-with-chatgpt?return_to='+encodeURIComponent('/?editor=1'+hash);a.target='_top';host.append(mk('p','hint'),a);
  }else if(e.status!==403){const retry=mk('button','small-btn','Retry');retry.onclick=owner;host.append(mk('p','hint'),retry);}
 }
}
function route(){
 const hash=location.hash;
 const isResult=hash==='#result'||hash.startsWith('#result/');
 const isOwner=hash==='#owner'||hash==='#owner-rounds'||hash.startsWith('#owner-rounds/')||hash.startsWith('#owner-round/')||(!hash&&new URLSearchParams(location.search).has('editor'));
 if(isOwner&&apiRoot){location.replace(apiRoot+'/?editor=1'+(hash||'#owner-rounds'));return;}
 const view=isResult?'result':hash==='#leaders'?'leaders':isOwner?'owner':'game';
 for(const name of ['game','leaders','owner','result'])$('#'+name+'View').hidden=name!==view;
 $('#navGame').classList.toggle('selected',view==='game');
 $('#navLeaders').classList.toggle('selected',view==='leaders'||isResult);
 if(view==='leaders')scores();
 if(view==='owner')owner();
 if(isResult){showResult(hash.slice(8));$('#resultView').scrollIntoView({block:'start'});}
}
async function restoreSavedPicks(saved){
 if(!saved?.result||Array.isArray(saved.result.placements)||!allNames(saved.guesses).length)return;
 try{
  const result=await request('finish',{id:saved.id,guesses:saved.guesses});
  if(!Array.isArray(result.placements)||round?.id!==saved.id)return;
  round.result=result;round.guesses=result.placements;storeRound();render();
  if(location.hash==='#result'||location.hash===resultLink(result))showResult(result.ref);
 }catch{
  // The original submission stays available on this device for the next visit.
 }
}
window.addEventListener('hashchange',route);setInterval(tick,1000);loadBoard();route();restoreSavedPicks(round);
