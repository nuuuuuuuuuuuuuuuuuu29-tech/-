'use strict';
const $=s=>document.querySelector(s);
const app=$('#app'), ids=[1,101,51,21,122,123], get=id=>UNITS.find(u=>u.id===id);
const art=(id,pose='')=>'art/'+id+pose+'.png';
const storage={read(k,f){try{return JSON.parse(localStorage.getItem('arena.'+k))??f}catch{return f}},write(k,v){try{localStorage.setItem('arena.'+k,JSON.stringify(v))}catch{}}};
let deck,positions;
let tab='battle',teams,round,plans,cursor,selected,option,result,busy=false,speed=1,skip=false,message,logs;
let volume=storage.read('volume',.55),muted=storage.read('muted',false),deckSlot=0,labIndex=0,dexId=null;
const names=['打撃','重打撃','ビーム','上位ビーム','銃撃','上位銃撃','爆破','大爆破'];
const labMoves=[[1,1],[101,1],[1,2],[122,3],[1,6],[101,6],[101,0],[101,3],[101,5],[123,3]];
for(const item of labMoves.filter(x=>x[0]===122||x[0]===123))item[1]=get(item[0]).moves.findIndex(m=>m.selfDestruct);
for(const r of finishers){
 if(!labMoves.some(([id,i])=>id===r.id&&i===r.slot))labMoves.push([r.id,r.slot]);
}
const btn=(label,fn,cl='',off=false)=>'<button class="'+cl+'" onclick="'+fn+'" '+(off?'disabled':'')+'>'+label+'</button>';
const life=a=>a.filter(u=>u.hp>0);
const unit=(id,pos,side,i)=>({d:get(id),id,pos,side,i,hp:get(id).hp,ap:get(id).ap,level:1});
let battleKey,normalRevision;
function reset(){
 normalRevision=profile.normalRevision||0;cupBattle=null;
 battleKey=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
 relayTrial=false;blastDrill=false;showBlastSuccess=false;trialActive=false;growthResult='';teams=[deck.map((id,i)=>trainedUnit(id,positions[i],i)),[21,122,123].map((id,i)=>unit(id,[3,1,7][i],1,i))];
 round=1;result='';logs=[];message='各ユニットの行動を選択してください';newPlans();
}
function preferredTarget(u,m){
 if(!m)return 0;
 const enemies=life(teams[1-u.side]);
 const scores=targetOptions(m).map(cells=>enemies.filter(e=>cells.includes(e.pos)).length);
 return scores.indexOf(Math.max(...scores));
}
function newPlans(){plans=[null,null,null];cursor=life(teams[0])[0]?.i??0;selected=0;option=preferredTarget(teams[0][cursor],teams[0][cursor].d.moves[0])}
function soundState(){SFX.setVolume(muted?0:volume);$('#mute').textContent=muted?'♪ 音声 OFF':'♫ 音声 ON'}
$('#mute').onclick=()=>{SFX.unlock();muted=!muted;storage.write('muted',muted);soundState();if(muted)SFX.stop()};
function show(t){if(busy||(profile.cup&&t!=='battle'))return;if(cupBattle&&!profile.cup&&t!=='battle'){reset();restoreNormalMatch()}pendingEvolution=null;evolutionNotice='';tab=t;dexId=null;render()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.tab));$('.brand').onclick=e=>{e.preventDefault();show('battle')};
function render(){
 const info={rank:['OFFICIAL LEAGUE','公式ランキング',profile.league.season+'周目　／　'+place(profile.league)+'位'],town:['TOWN SHOP','町とショップ',profile.bp+' BP'],home:['CARD STORAGE','自宅','手持ち・控え'],training:['TRAINING','ユニット育成','能力配分・技習得'],battle:['BATTLE ARENA','バトルアリーナ','3 VS 3　/　CPU 対戦'],deck:['SQUAD SETUP','ユニット編成',handCards(profile).length+' CARDS　/　3 SLOTS'],dex:['UNIT ARCHIVE','ユニット図鑑','登録 '+profile.discovered.length+' / 150'],lab:['EFFECT STUDIO','演出ラボ','8 SOUND TYPES']};
 const [small,title,status]=info[tab];$('#eyebrow').textContent=small;$('#title').textContent=title;$('#status').textContent=status;
 document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');b.disabled=busy||(!!profile.cup&&b.dataset.tab!=='battle')});
 if(tab==='rank')drawLeague();if(tab==='town')drawTown();if(tab==='home')drawHome();if(tab==='training')drawTraining();if(tab==='battle')drawBattle();if(tab==='deck')drawDeck();if(tab==='dex')drawDex();if(tab==='lab')drawLab();
}
function board(group,caption,line){
 const sprites=(side)=>life(group[side]).map(u=>{
 const depth=u.pos%3,row=Math.floor(u.pos/3),x=side?depth:2-depth;
 return '<img class="sprite" data-key="'+side+'-'+u.i+'" alt="'+u.d.name+'" src="'+art(u.id)+'" style="position:absolute;z-index:'+(row+1)+';left:'+(10+x*32)+'%;bottom:'+(59-row*24)+'%;height:'+(56+row*4)+'%;transform:translateX(-38%) scaleX('+(side?-1:1)+')">';
 }).join('');
 return '<section class="arena"><div class="arenaTop"><b>◈　'+caption+'</b><span>'+(cupBattle?.id==='rank'?'公式リーグ':cupBattle?towns[cupById(cupBattle.id).town]:'NEO CITY　/　ネオシティー')+'</span></div><div class="field"><div class="side">'+sprites(0)+'</div><div class="side enemy">'+sprites(1)+'</div></div><div class="event"><b>▶ LIVE</b><span id="line" aria-live="polite">'+line+'</span><small>FIELD 01</small></div></section>';
}
function roster(side){return '<section class="panel '+(side?'opponent':'')+'"><div class="heading"><h2>'+(side?'対戦チーム':'プレイヤーチーム')+'</h2><span class="label">'+(side?'CPU / RED':'PLAYER / GREEN')+'</span></div><div class="roster">'+teams[side].map(u=>'<div class="unit '+(u.hp<=0?'dead':'')+(!side&&cursor===u.i?' sel':'')+'"><img src="'+art(u.id)+'" alt=""><strong>'+u.d.name+'</strong><span class="nums">AP '+u.ap+'</span><div class="meter"><i style="width:'+100*u.hp/u.d.hp+'%"></i></div><span class="nums">HP '+u.hp+' / '+u.d.hp+'</span></div>').join('')+'</div></section>'}
function drawBlastNotice(){
 const arena=$('.arena');
 arena.querySelector('.blast-warning,.blast-success')?.remove();
 if(!trialActive||!blastDrill)return;
 if(showBlastSuccess){
  arena.insertAdjacentHTML('beforeend','<div class="blast-success" role="status"><strong>自爆阻止！</strong>ウイングガンダムを発動前に撃破しました。</div>');
 }else if(round<=2&&teams[1][1].hp>0&&!result){
  $('.field [data-key="1-1"]')?.classList.add('armed');
  arena.insertAdjacentHTML('beforeend','<div class="blast-warning"><strong>ウイングガンダムが自爆準備中</strong>第2ターン終了時、味方全員が対象。先に撃破するか、防御で被害を半減できます。</div>');
 }
}
function drawBattle(){
 app.innerHTML=board(teams,(cupBattle?cupCaption():'')+(trialActive?(blastDrill?'自爆阻止戦':relayTrial?'連携模擬戦':'模擬戦')+' Lv.'+teams[0][0].level+' ／ ':'')+'ROUND '+String(round).padStart(2,'0'),result||message)+'<div class="teams">'+roster(0)+roster(1)+'</div><section class="panel actions" id="orders"></section><details><summary>戦闘ログ（'+logs.length+'）</summary><div class="log">'+logs.slice().reverse().join('<br>')+'</div></details>';
 drawBlastNotice();
 drawOrders();
 if(!busy&&!result){
  $('.arena .event').insertAdjacentHTML('beforeend',btn('行動指示へ','jumpToMoves()','jump-orders'));
 }
 if(!busy&&!result&&!trialActive)drawItemCommand();
 if(!busy){
  if(cupBattle){if(profile.cup)app.insertAdjacentHTML('beforeend',btn(cupBattle.id==='rank'?'順位戦を棄権':'大会を棄権','leaveCup()'));return}
  if(trialActive)app.insertAdjacentHTML('beforeend','<div class="controls">'+btn('通常戦に戻る','endTrial()')+'</div>');
  else app.insertAdjacentHTML('beforeend',trialSetup());
 }
}
function selectCell(cell){
 if(busy||result||tab!=='battle')return;
 const move=teams[0][cursor].d.moves[selected];
 if(!move)return;
 const choices=targetOptions(move).map((mask,i)=>mask.includes(cell)?i:-1).filter(i=>i>=0);
 if(!choices.length)return;
 option=choices[(choices.indexOf(option)+1)%choices.length];
 plans[cursor]=null;drawOrders();
}
function grid(mask,enemies){
 const move=teams[0][cursor].d.moves[selected],options=targetOptions(move);
 return '<div class="grid">'+Array.from({length:9},(_,i)=>{
 const enemy=life(enemies).find(u=>u.pos===i);
 return '<button aria-label="'+(Math.floor(i/3)+1)+'行'+(i%3+1)+'列 '+(enemy?.d.name||'空きマス')+'" aria-pressed="'+mask.includes(i)+'" class="'+(mask.includes(i)?'on':'')+'" onclick="selectCell('+i+')" '+(options.some(c=>c.includes(i))?'':'disabled')+'>'+(enemy?'◆':'·')+'</button>'
 }).join('')+'</div>'
}
function orderCard(actor, current){
 const plan=plans[actor.i];
 const action=plan?(plan.m<0?'防御':actor.d.moves[plan.m].name):'未確定';
 return '<button class="order-card" aria-pressed="'+(actor===current)+'" onclick="pickActor('+actor.i+')">'+
  '<img src="'+art(actor.id)+'" alt=""><span><strong>'+actor.d.name+'</strong>'+
  '<small>'+(plan?'✓ ':'')+action+'</small></span></button>';
}
function drawOrders(){
 const box=$('#orders');
 if(cupBattle&&result){const next=profile.cup&&cupById(profile.cup.id)?.opponents[profile.cup.stage];box.innerHTML='<h2>'+result+'</h2>'+(next?'<p>次の相手：'+next.name+' ／ '+opponentHint(next)+'</p>':'')+btn(profile.cup?'次の試合へ':cupBattle.id==='rank'?(place(profile.league)===1?'表彰式へ':'順位戦受付へ'):'大会受付へ','continueCup()','primary');return}
 if(result){box.innerHTML='<div class="heading"><h2>'+result+'</h2>'+btn('もう一度対戦','restart()','primary')+'</div>'+growthResult+btn('育成を開く',"show('training')")+btn('自宅でカードを見る',"show('home')");return}
 if(busy){box.innerHTML='<div class="heading"><h2>ターン再生中</h2>'+btn('演出スキップ','fastForward()')+'</div>';return}
 const actors=life(teams[0]),u=teams[0][cursor],move=u.d.moves[selected],opts=move?targetOptions(move):[[]];
 document.querySelectorAll('.enemy .sprite').forEach(img=>{
 const enemy=teams[1][Number(img.dataset.key.split('-')[1])],reachable=move&&opts.some(mask=>mask.includes(enemy.pos));
 img.classList.toggle('aim',!!move&&opts[option].includes(enemy.pos));
 img.classList.toggle('pickable',!!reachable);
 if(reachable){img.onclick=()=>selectCell(enemy.pos);img.title=enemy.d.name+'を狙う'}else{img.onclick=null;img.title=''}
 });
 const ready=actors.every(x=>plans[x.i]);
 box.innerHTML='<div class="heading"><h2>行動指示</h2><span class="label">確定 '+actors.filter(x=>plans[x.i]).length+' / '+actors.length+'</span></div>'+
  '<div class="order-cards">'+actors.map(x=>orderCard(x,u)).join('')+'</div>'+
  '<div id="command-actor"><b>'+u.d.name+'</b><span>残り AP '+u.ap+'</span></div><div class="buttons" id="move-choices">'+u.d.moves.map((m,i)=>unlockLevel(m)>u.level?'':btn(m.name+'<small>'+(trialActive&&relayTrial?attackFamily(m)+' ／ ':'')+'AP '+m.ap+'</small>','pickMove('+i+')','choice '+(selected===i?'selected':''),m.ap>u.ap)).join('')+btn('防御 <small>AP回復 +3</small>','pickMove(-1)','choice '+(selected===-1?'selected':''))+'</div><div class="controls">'+(move?'<div class="target">'+grid(opts[option],teams[1])+'<div><small>敵またはマスを選択（左が前列）</small><br><select aria-label="攻撃範囲" onchange="option=Number(this.value);plans[cursor]=null;drawOrders()">'+opts.map((v,i)=>'<option value="'+i+'" '+(i===option?'selected':'')+'>範囲 '+(i+1)+' ／ '+v.length+'マス</option>').join('')+'</select>'+targetHealth(opts[option])+'</div></div>':'<span>防御中は被ダメージ半減</span>')+'<div class="buttons">'+btn('指示を確定','confirmPlan()',ready?'':'confirm-next',move&&move.ap>u.ap)+btn('ターン開始','turn()','primary',!ready)+'</div></div><label class="sub">再生速度　<select onchange="speed=Number(this.value)">'+[1,2,4].map(n=>'<option '+(n===speed?'selected':'')+' value="'+n+'">'+n+'×</option>').join('')+'</select></label>';
}
function targetHealth(mask){
 const targets=life(teams[1]).filter(u=>mask.includes(u.pos));
 return '<div class="target-health" aria-live="polite">'+(targets.map(u=>'<span>'+u.d.name+'　HP '+u.hp+' / '+u.d.hp+'</span><small>'+affinityLabel(teams[0][cursor].d.type,u.d.type)+(trialActive&&relayTrial?plannedRelay(u):'')+'</small>').join('')||'この範囲に敵はいません')+'</div>';
}
function followOrders(selector){
 if(matchMedia('(max-width:720px)').matches)$(selector)?.scrollIntoView({block:'nearest'});
}
function jumpToMoves(){
 $('#command-actor')?.scrollIntoView({block:'start'});
}
function pickActor(i){cursor=i;selected=plans[i]?.m??0;option=plans[i]?.o??preferredTarget(teams[0][i],teams[0][i].d.moves[selected]);render();if(matchMedia('(max-width:720px)').matches)jumpToMoves()}
function pickMove(i){selected=i;option=preferredTarget(teams[0][cursor],teams[0][cursor].d.moves[i]);plans[cursor]=null;drawOrders()}
function confirmPlan(){showBlastSuccess=false;plans[cursor]={m:selected,o:option};const next=life(teams[0]).find(u=>!plans[u.i]);if(next)pickActor(next.i);else{render();followOrders('#orders .primary')}}
function restart(){if(busy)return;if(trialActive){launchTrial(blastDrill,relayTrial);return}reset();render()}
const affinities=['ウルトラマン系','怪獣系','ライダー系','怪人系','ガンダム系','モビルスーツ系'];
function factor(a,b){return [1,2,.5,1,1.6,.4][(affinities.indexOf(b)-affinities.indexOf(a)+6)%6]}
function affinityLabel(from,to){
 const value=factor(from,to);
 return '相性'+(value>1?'有利':value<1?'不利':'等倍')+' ×'+value;
}
function cpu(u){
 let best={m:-1,o:0},bestScore=0;
 const foes=life(teams[0]);
 u.d.moves.forEach((move,i)=>{
  if(move.ap>u.ap||unlockLevel(move)>u.level||(trialActive&&blastDrill&&move.selfDestruct))return;
  targetOptions(move).forEach((cells,o)=>{
   const targets=foes.filter(enemy=>cells.includes(enemy.pos));
   if(!targets.length)return;
   let value=0;
   for(const enemy of targets){
    const damage=move.power*u.d.atk/(100+enemy.d.def)*factor(u.d.type,enemy.d.type)*chipResistance(enemy,move);
    value+=Math.min(damage,enemy.hp)+(damage>=enemy.hp?enemy.d.hp*.15:0);
   }
   if(move.selfDestruct)value-=Math.max(0,u.hp-1)*.7;
   const score=value*(.8+Math.random()*.4);
   if(score>bestScore){bestScore=score;best={m:i,o}}
  });
 });
 return best;
}
function advance(units){const live=life(units);if(!live.length)return;const offset=Math.min(...live.map(u=>u.pos%3));live.forEach(u=>u.pos-=offset)}
function fastForward(){skip=true;SFX.stop();document.getAnimations().forEach(a=>{try{a.finish()}catch{}})}
const wait=ms=>new Promise(r=>setTimeout(r,skip?0:ms/speed));
function animation(el,frames,ms){if(!el||skip)return;el.animate(frames,{duration:ms/speed,easing:'ease-out'})}
async function effect(actor,move,targets,apply,aim){
 const field=$('.field'),source=field.querySelector('[data-key="'+actor.side+'-'+actor.i+'"]');
 const nodes=targets.map(u=>field.querySelector('[data-key="'+u.side+'-'+u.i+'"]')).filter(Boolean);
 const rect=field.getBoundingClientRect(),point=(node)=>{const r=node.getBoundingClientRect();return [r.left+r.width/2-rect.left,r.top+r.height/2-rect.top]};
 const [x,y]=point(source),[tx,ty]=nodes.length?point(nodes[0]):aim||[rect.width*(actor.side?.25:.75),rect.height*.6];
 const special=finishers.find(r=>r.id===actor.id&&actor.d.moves[r.slot]===move);
 const n=special?.sound??move.sfx,beam=n===2||n===3,saber=move.name.includes('サーベル'),blast=n>=6,kick=move.name.includes('キック'),heavy=n%2===1;
 const pose=actor.id===1?(kick?'-kick':beam?'-beam':''):actor.id===101&&saber?'-saber':'';
 const contact=SFX.contact[n]*1000,tail=special?520:heavy?460:270;
 let clearSpecial;
 const original=source.src;if(pose)source.src=art(actor.id,pose);
 if(!skip){SFX.play(n,{hit:!!nodes.length,speed});if(heavy)source.classList.add('charge');if(n<2||saber)animation(source,[{translate:'0 0'},{translate:(tx-x)*.83+'px '+(ty-y)*.83+'px',offset:.56},{translate:'0 0'}],Math.max(340,SFX.contact[n]*1650));}
 if(special&&!skip)clearSpecial=playFinisher(field,special,[x,y],[tx,ty],nodes.map(point),source,contact,tail);
 await wait(contact);source.classList.remove('charge');
 if(!skip&&!special){
 const fx=document.createElement('div');const straight=(beam&&!saber)||n===4||n===5;
 fx.className='flash '+(blast?'burst':saber?'slash':straight?(beam?'ray':'shot'):'strike');field.append(fx);
 if(move.selfDestruct){
 Object.assign(fx.style,{left:(x-30)+'px',top:(y-30)+'px',transformOrigin:'center'});
 const wave=fx.cloneNode();field.append(wave);
 animation(wave,[{opacity:.95,scale:'.3'},{opacity:.55,scale:'3',translate:(tx-x)*.6+'px 0'},{opacity:0,scale:'7',translate:(tx-x)+'px '+(ty-y)+'px'}],460);
 }else if(straight){const len=Math.hypot(tx-x,ty-y);Object.assign(fx.style,{left:x+'px',top:y+'px',width:len+'px',rotate:Math.atan2(ty-y,tx-x)+'rad',height:heavy?'13px':''})}
 else if(saber){Object.assign(fx.style,{left:(tx-30)+'px',top:(ty+25)+'px',width:'75px',rotate:'-48deg'})}
 else Object.assign(fx.style,{left:(tx-30)+'px',top:(ty-30)+'px',transformOrigin:'center'});
 animation(fx,[{opacity:.9,scale:straight?'0.2 1':'.3'},{opacity:1,scale:blast?(heavy?'5':'3'):'1',offset:.5},{opacity:0,scale:blast?'5':'1'}],heavy?430:240);
 nodes.forEach(node=>animation(node,[{filter:'brightness(3)'},{translate:'4px 0'},{filter:'brightness(1)'}],220));
 }
 apply();await wait(tail);clearSpecial?.();field.querySelectorAll('.flash,.impact-number').forEach(e=>e.remove());source.src=original
}
function beginAttack(actor,move,area,foes){
 if(actor.hp<=0||!move||unlockLevel(move)>actor.level||move.ap>actor.ap)return null;
 const cells=targetOptions(move)[area];
 if(!cells)return null;
 actor.ap-=move.ap;
 const living=life(foes),targets=living.filter(enemy=>cells.includes(enemy.pos));
 if(!targets.length&&actor.hitRound===round&&living.length)targets.push(living[0]);
 return {targets};
}
function showImpact(target,label){
 if(skip)return;
 const field=$('.field'),sprite=field.querySelector('[data-key="'+target.side+'-'+target.i+'"]');
 if(!sprite)return;
 const arena=field.getBoundingClientRect(),unitRect=sprite.getBoundingClientRect();
 const marker=document.createElement('span');
 marker.className='impact-number';
 marker.setAttribute('aria-hidden','true');
 marker.textContent=label;
 field.append(marker);
 const half=marker.offsetWidth/2+3;
 const center=unitRect.left+unitRect.width/2-arena.left;
 marker.style.left=Math.min(arena.width-half,Math.max(half,center))+'px';
 marker.style.top=Math.max(5,unitRect.top+unitRect.height*.32-arena.top)+'px';
}
function finishAttack(actor,move,targets,isGuarding,onImpact,relayHits){
 const hit=[];
 for(const target of targets){
  if(target.evadeRound===round&&actor.hitRound!==round){hit.push(target.d.name+' 回避');onImpact?.(target,'回避');continue}
  const multiplier=relayHits&&actor.side===0?relayMultiplier(relayHits,target,move):1;
  const combo=multiplier>1?'連携 ×'+multiplier+'　':'';
  const critical=Math.random()<actor.d.skill/1020;
  const damage=Math.max(1,Math.round(multiplier*(critical?2:1)*move.power*actor.d.atk/(100+target.d.def)*factor(actor.d.type,target.d.type)*(isGuarding(target)?.5:1)*chipResistance(target,move)));
  const lost=Math.min(target.hp,damage);
  target.hp-=lost;
  onImpact?.(target,combo+(critical?'会心 ':'')+'−'+lost);
  hit.push(target.d.name+' '+combo+'−'+lost+(critical?' 会心':''));
 }
 if(move.selfDestruct)actor.hp=1;
 return hit;
}
async function turn(){
 if(busy||result||life(teams[0]).some(u=>!plans[u.i]))return;SFX.unlock();busy=true;skip=false;
 const orders=[plans,teams[1].map(u=>cpu(u))],queue=teams.flat().map(u=>({u,t:Math.random()})).sort((a,b)=>b.u.d.spd-a.u.d.spd||a.t-b.t);
 const relayHits=trialActive&&relayTrial?new Map():null;
 const bomber=trialActive&&blastDrill?teams[1][1]:null;
 if(bomber&&round<=2){
  const index=queue.findIndex(entry=>entry.u===bomber);
  queue.push(...queue.splice(index,1));
  orders[1][1]={m:round===1?-2:bomber.d.moves.findIndex(move=>move.selfDestruct),o:0};
 }
 render();if(matchMedia('(max-width:720px)').matches)$('.arena').scrollIntoView({block:'start'});for(const {u} of queue){if(!u.hp||!life(teams[1-u.side]).length)continue;const p=orders[u.side][u.i];if(p.m===-2){logs.push(u.d.name+'が自爆の準備を開始');continue}if(p.m<0){message=u.d.name+'は防御';logs.push(message);continue}
 const m=u.d.moves[p.m],foes=teams[1-u.side],attack=beginAttack(u,m,p.o,foes);
 if(!attack)continue;
 message=u.d.name+'　／　'+m.name;$('#line').textContent=message;
 await effect(u,m,attack.targets,()=>{const hit=finishAttack(u,m,attack.targets,x=>orders[x.side][x.i].m===-1,showImpact,relayHits);
 message+='　'+(hit.join('、')||'空振り');logs.push(message);
 if(bomber&&round<=2&&attack.targets.includes(bomber)&&!bomber.hp){
  showBlastSuccess=true;logs.push('ウイングガンダム撃破！ 自爆を阻止');drawBlastNotice();
 }
 $('#line').textContent=message;$('.teams').innerHTML=roster(0)+roster(1)});

 await reviveFallen(attack.targets);advance(foes);drawBattle();
 }
 for(const u of life(teams.flat())){
  u.ap+=(orders[u.side][u.i].m===-1?3:2)+(u.regen||0);
  if(u.part?.effect==='regen')u.hp=Math.min(u.d.hp,u.hp+Math.ceil(u.d.hp*u.part.value));
 }
 const a=life(teams[0]).length,b=life(teams[1]).length;
 if(!a||!b||round>=20){result=a===b?'引き分け':a>b?'勝利！':'敗北';logs.push(result);if(cupBattle)await saveCupRound(a>b?'win':result);else if(!trialActive)await grantXP(teams[0],a>b?500:a===b?200:100,a>b,battleKey)}
 else{round++;newPlans();message='次の行動を選択してください';if(cupBattle)await saveCupRound(null);else if(!trialActive)await commitNormalMatch()}
 busy=false;skip=false;render()
}
let draftDeck,draftPos;
function drawDeck(){draftDeck??=deck.slice();draftPos??=positions.slice();
 app.innerHTML='<div class="panel"><div class="heading"><h2>出撃ユニット</h2><span class="label">SELECT 3 / '+handCards(profile).length+'</span></div><p class="sub">枠を選び、下のカードを選択して入れ替えます。</p><div class="buttons">'+draftDeck.map((id,i)=>btn((i+1)+'　'+cardLabel(id),'deckSlot='+i+';drawDeck()',deckSlot===i?'selected':'')).join('')+'</div><div class="cards" style="margin-top:16px">'+handCards(profile).map(c=>btn('<img src="'+art(c.species)+'" alt=""><small>No. '+String(c.species).padStart(3,'0')+' ／ Lv.'+growth(c.serial).level+'</small><b>'+cardLabel(c.serial)+'</b>','assign('+c.serial+')',draftDeck[deckSlot]===c.serial?'selected':'')).join('')+'</div></div><div class="columns"><section class="panel"><h2>初期配置</h2><p class="sub">'+cardLabel(draftDeck[deckSlot])+'のマスを選択（右端が前列）</p><div class="grid">'+Array.from({length:9},(_,i)=>{const p=i+2-2*(i%3);return btn(draftPos.includes(p)?draftPos.indexOf(p)+1:'·','positionAt('+p+')',draftPos.includes(p)?'on':'')}).join('')+'</div></section><section class="panel"><h2>出撃準備</h2><p class="sub">編成を端末に保存して、新しい対戦を開始します。</p>'+btn('この編成で出撃','launchDeck()','primary',!draftPos.some(p=>p%3===0))+(draftPos.some(p=>p%3===0)?'':'<p>最前列に1体以上配置してください。</p>')+'</section></div>'
 if(!profile.spareClaimed)app.insertAdjacentHTML('beforeend','<section class="panel actions"><h2>追加の初期カード</h2><p>選択中の「'+cardLabel(draftDeck[deckSlot])+'」をLv.1でもう1枚受け取れます。受け取りは1回限りです。</p>'+btn('このカードを受け取る','claimSpare('+draftDeck[deckSlot]+')')+'</section>');
 app.insertAdjacentHTML('beforeend',trialSetup());
 if(profile.lastReward)app.insertAdjacentText('beforeend',profile.lastReward);
 if(saveNotice)app.insertAdjacentText('beforeend',saveNotice);

}
function swapAt(list,val){const j=list.indexOf(val),prev=list[deckSlot];list[deckSlot]=val;if(j>=0&&j!==deckSlot)list[j]=prev}
function assign(id){swapAt(draftDeck,id);drawDeck()}function positionAt(p){swapAt(draftPos,p);drawDeck()}
async function launchDeck(){
 const lineup=draftDeck.slice(),cells=draftPos.slice();
 let ready=false;
 await changeProfile(p=>{
  ready=validFormation(lineup,id=>handCards(p).some(c=>c.serial===id));
  if(ready){clearNormalMatch(p);p.deck=lineup;p.positions=cells}
 });
 if(!ready){deck=profile.deck.slice();draftDeck=null;drawDeck();return}
 deck=lineup;positions=cells;reset();show('battle');
}
function drawDex(){app.innerHTML='<div class="panel"><div class="heading"><h2>カード検索</h2><input id="query" placeholder="名前・系統・図鑑番号" aria-label="カード検索"></div><div id="detail"></div><div id="catalog" class="catalog"></div></div>';$('#query').oninput=filterDex;filterDex()}
function filterDex(){const q=$('#query').value.trim().toLowerCase();$('#catalog').innerHTML=UNITS.filter(d=>(String(d.id).padStart(3,'0')+d.name+d.type).toLowerCase().includes(q)).map(d=>btn('<img class="dex-sprite" src="'+art(d.id)+'" loading="lazy" alt=""><small>NO. '+String(d.id).padStart(3,'0')+'　'+d.type+(profile.discovered.includes(d.id)?' ／ 登録済':'')+'</small>'+d.name,'detail('+d.id+')')).join('')||'該当するカードはありません'}
function detail(id){const d=get(id);$('#detail').innerHTML='<div class="cardbox"><div class="heading"><h2>'+d.name+'</h2>'+btn('閉じる','closeDetail()')+'</div><p class="sub">'+(profile.discovered.includes(id)?'登録済':'未入手')+'　'+d.type+'　'+d.rarity+'　HP '+d.hp+'　AP '+d.ap+'　攻 '+d.atk+'　防 '+d.def+'　速 '+d.spd+'　技 '+d.skill+'</p><p>'+routeHint(id)+'</p><table><thead><tr><th>技</th><th>威力</th><th>AP</th><th>Lv</th><th>音</th></tr></thead><tbody>'+d.moves.map(m=>'<tr><td>'+m.name+'</td><td>'+m.power+'</td><td>'+m.ap+'</td><td>'+m.lv+'</td><td>'+names[m.sfx]+'</td></tr>').join('')+'</tbody></table></div>';$('#detail').scrollIntoView({block:'start'})}
function closeDetail(){$('#detail').innerHTML=''}
function labSetup(){const [id,i]=labMoves[labIndex],actor=unit(id,3,0,0),m=actor.d.moves[i];actor.ap=Math.max(6,m.ap);const cells=targetOptions(m)[0];const enemies=m.selfDestruct?[unit(21,0,1,0),unit(101,4,1,1),unit(51,8,1,2)]:[unit(21,cells[0],1,0)];return {actor,m,group:[[actor],enemies]}}
function blastStatus(group){
 return '<div class="blast-status"><div><b>敵陣全域</b><div class="blast-grid">'+Array.from({length:9},(_,i)=>'<i>'+ (group[1].some(u=>u.pos===i)?'◆':'·')+'</i>').join('')+'</div></div><div class="blast-hp">'+group.flat().map(u=>'<div><strong>'+u.d.name+'</strong><progress value="'+u.hp+'" max="'+u.d.hp+'"></progress><span>HP '+u.hp+' / '+u.d.hp+'</span></div>').join('')+'</div></div>'
}
function drawLab(lastGroup){const {actor,m,group}=labSetup();
 const blast=m.selfDestruct?blastStatus(lastGroup||group):'';

 app.innerHTML=board(group,'EFFECT PREVIEW',actor.d.name+'　／　'+m.name)+blast+'<div class="columns"><section class="panel"><div class="heading"><h2>技のプレビュー</h2><span class="label">ANIMATION</span></div><select aria-label="再生する技" onchange="labIndex=Number(this.value);drawLab()">'+labMoves.map(([id,j],i)=>'<option '+(i===labIndex?'selected':'')+' value="'+i+'">'+get(id).name+' ／ '+get(id).moves[j].name+'</option>').join('')+'</select><p class="sub">威力 '+m.power+'　消費AP '+m.ap+'　習得Lv '+m.lv+'</p><div class="buttons">'+btn('▶ 技を再生','labPlay(false)','primary')+btn('4ターンデモ','labPlay(true)')+'</div></section><section class="panel"><div class="heading"><h2>効果音</h2><span class="label">8 SOUNDS</span></div><div class="buttons">'+names.map((n,i)=>btn(n,'soundTest('+i+')')).join('')+'</div><p><label>音量　<input type="range" min="0" max="100" value="'+Math.round(volume*100)+'" oninput="setVolume(this.value)"></label></p></section></div>'
}
function soundTest(i){SFX.unlock();SFX.stop();SFX.play(i,{hit:true,speed:1})}
function setVolume(v){volume=Number(v)/100;storage.write('volume',volume);soundState()}
async function labPlay(demo){if(busy)return;busy=true;skip=false;SFX.unlock();
 let {actor,m,group}=labSetup();if(demo){actor=unit(1,3,0,0);group=[[actor],[unit(21,0,1,0)]]}
 const steps=demo?[actor.d.moves[1],null,actor.d.moves[0],actor.d.moves[2]]:[m];let last='';
 for(const [i,move] of steps.entries()){
 last=(demo?'TURN '+(i+1)+'　':'')+(move?.name||'防御')+'　／　AP '+actor.ap;
 app.innerHTML=board(group,'EFFECT PREVIEW',last)+(move?.selfDestruct?blastStatus(group):'')+'<div class="controls">'+btn('演出スキップ','fastForward()')+'</div>';
 if(move){actor.ap-=move.ap;await effect(actor,move,group[1],()=>{if(move.selfDestruct){
 actor.hp=1;
 for(const enemy of group[1])enemy.hp=Math.max(0,enemy.hp-Math.max(1,Math.round(move.power*actor.d.atk/(100+enemy.d.def)*factor(actor.d.type,enemy.d.type))));
 $('.blast-status').outerHTML=blastStatus(group);
 $('.blast-grid').classList.add('impact');
 }$('#line').textContent=last+'　命中'+(move.selfDestruct?'　使用者 HP 1':'')})}else await wait(380);
 actor.ap+=move?2:3;await wait(220)
 }
 busy=false;skip=false;drawLab(!demo&&m.selfDestruct?group:null);$('#line').textContent=demo?'4ターンデモ完了　キック → 防御 → パンチ → スペシウム光線':m.name+'　命中'+(m.selfDestruct?'　使用者 HP 1':'')
}

