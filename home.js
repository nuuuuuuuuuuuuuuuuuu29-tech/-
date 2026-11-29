'use strict';
const HAND_LIMIT=6, BOX_LIMIT=30, BOX_COUNT=6;
const rewardSpecies=[102,53,1,21,51,101,122,123];
const handCards=p=>p.cards.filter(c=>c.box===0);
const boxCards=(p,box)=>p.cards.filter(c=>c.box===box);
let handPick=null,boxPick=null,homeMessage='';
function receiveCard(p,species){
 const box=handCards(p).length<HAND_LIMIT?0:p.activeBox;
 if(box&&boxCards(p,box).length>=BOX_LIMIT)return null;
 const serial=Math.max(...p.cards.map(c=>c.serial))+1;
 const entry={serial,species,progress:{},box};p.cards.push(entry);return entry;
}
function rewardMessage(p){
 const unseen=rewardSpecies.filter(id=>!p.cards.some(c=>c.species===id));
 const pool=unseen.length?unseen:rewardSpecies;
 const c=receiveCard(p,pool[Math.floor(Math.random()*pool.length)]);
 if(!c)return '手持ちと控えケース '+p.activeBox+' が満杯のため、今回のカードは受け取れませんでした。';
 return get(c.species).name+' #'+c.serial+' を獲得しました。送り先：'+(c.box?'控えケース '+c.box:'手持ち')+'。';
}
function drawHome(){
 const hand=handCards(profile),reserve=boxCards(profile,profile.activeBox);
 if(!hand.some(c=>c.serial===handPick))handPick=hand[0]?.serial;
 if(!reserve.some(c=>c.serial===boxPick))boxPick=reserve[0]?.serial;
 const list=(cards,isHand)=>cards.map(c=>btn('<img src="'+art(c.species)+'" alt=""><b>'+cardLabel(c.serial)+'</b><small>Lv.'+growth(c.serial).level+(profile.deck.includes(c.serial)?'　出撃中':'')+'</small>',
  (isHand?'handPick':'boxPick')+'='+c.serial+';drawHome()',c.serial===(isHand?handPick:boxPick)?'selected':'')).join('');
 app.innerHTML='<section class="panel"><div class="heading"><h2>カードの入れ替え</h2>'+btn('編成へ',"show(\'deck\')")+'</div><p class="sub">左右からカードを選んで交換できます。出撃中のカードを交換すると、次の試合は同じ枠に交換相手が入ります。</p><div class="buttons">'+btn('預ける',"moveHome(\'deposit\')",'',hand.length<=3||reserve.length>=BOX_LIMIT)+btn('引き出す',"moveHome(\'take\')",'',hand.length>=HAND_LIMIT||!reserve.length)+btn('選んだ2枚を交換',"moveHome(\'swap\')",'primary',!reserve.length)+'</div><p role="status"></p></section><div class="columns"><section class="panel"><div class="heading"><h2>手持ち</h2><span>'+hand.length+' / '+HAND_LIMIT+'</span></div><div class="cards">'+list(hand,true)+'</div></section><section class="panel"><div class="heading"><h2>控え　'+reserve.length+' / '+BOX_LIMIT+'</h2><select aria-label="控えケース" onchange="selectBox(Number(this.value))">'+Array.from({length:BOX_COUNT},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===profile.activeBox?'selected':'')+'>ケース '+(i+1)+'（'+boxCards(profile,i+1).length+'枚）</option>').join('')+'</select></div><div class="cards">'+(list(reserve,false)||'<p class="sub">このケースは空です。</p>')+'</div></section></div>';
 app.querySelector('[role=status]').textContent = homeMessage || profile.lastReward || '';
}
async function selectBox(n){
 if(!Number.isInteger(n)||n<1||n>BOX_COUNT)return;
 await changeProfile(p=>{p.activeBox=n});boxPick=null;homeMessage='';if(tab==='home')drawHome();
}
async function moveHome(action){
 const fromHand=handPick,fromBox=boxPick,box=profile.activeBox;
 await changeProfile(p=>{
  const hand=handCards(p),h=hand.find(c=>c.serial===fromHand),reserve=boxCards(p,box),r=reserve.find(c=>c.serial===fromBox);
  homeMessage='カードの状態が変わりました。もう一度選択してください。';
  if(p.activeBox!==box)return;
  if(action==='deposit'&&h&&hand.length>3&&reserve.length<BOX_LIMIT){
   h.box=box;p.deck=p.deck.map(id=>id===h.serial?hand.find(c=>!c.box&&!p.deck.includes(c.serial)).serial:id);
  }else if(action==='take'&&r&&hand.length<HAND_LIMIT){r.box=0}
  else if(action==='swap'&&h&&r){h.box=box;r.box=0;p.deck=p.deck.map(id=>id===h.serial?r.serial:id)}
  else return;
  homeMessage='入れ替えを保存しました。'+saveNotice;
 });
 deck=profile.deck.slice();draftDeck=null;draftPos=null;positions=profile.positions.slice();
 if(tab==='home')drawHome();
}
