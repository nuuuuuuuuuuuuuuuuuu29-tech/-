'use strict';
let cupBattle=null;
const cupById=id=>CUPS.find(c=>c.id===id);
function advanceClock(p,hours){
 const time=(p.hour??9)+hours;
 p.day=(p.day+Math.floor(time/24))%7;
 p.hour=time%24;
}
function cupIssue(c,p){
 if(c.town!==p.town)return '別の町で開催';
 if(!c.days.includes(p.day))return '開催曜日外';
 const hour=p.hour??9,[start,end]=c.hours;
 if(!(start<=end?hour>=start&&hour<end:hour>=start||hour<end))return '受付時間外';
 if(c.kind==='town'&&CUPS.some(other=>other.kind!=='town'&&other.town===p.town&&other.days.includes(p.day)&&hour>=other.hours[0]&&hour<other.hours[1]))return '特別大会を開催中';
 if(c.allowed.length&&!handCards(p).every(card=>c.allowed.includes(get(card.species).type)))return '手持ちの系統が条件外';
 return '';
}
function opponentHint(opponent){
 let ace,skill;
 opponent.ids.forEach((id,i)=>{
  const fighter=get(id),level=opponent.levels?.[i]??opponent.level;
  for(const move of fighter.moves){
   if(unlockLevel(move)<=level&&(!skill||move.power>skill.power)){ace=fighter;skill=move}
  }
 });
 if(!skill)return '';
 const missing=skill.ap-ace.ap;
 const timing=missing>0?'あと'+missing+' APで使用可能':'初手から使用可能';
 return '警戒する技　'+ace.name+'の「'+skill.name+'」（威力 '+skill.power+'）<br>'+
  timing+'（初期AP '+ace.ap+' ／ 消費AP '+skill.ap+'）';
}
function cupDesk(){
 const p=profile;
 const rows=CUPS.filter(c=>c.town===p.town).map(c=>{
  const issue=cupIssue(c,p),schedule=(c.days.length===7?'毎日':c.days.map(i=>weekdays[i]).join('・'))+' '+c.hours[0]+'時〜'+c.hours[1]+'時';
  return '<div class="market-row"><div><strong>'+c.name+'　'+c.opponents.length+'連戦</strong><small>'+schedule+' ／ '+(c.allowed.join('・')||'全系統')+' ／ 賞品 '+c.rewardKinds.map(k=>({bp:c.bp+' BP',chip:'チップ',card:'カード',password:'合言葉'})[k]).join('・')+'</small><small>初戦：'+c.opponents[0].name+' ／ '+opponentHint(c.opponents[0])+'</small></div>'+btn(issue||'大会に参加',"enterCup('"+c.id+"')",'',!!issue)+'</div>';
 }).join('');
 return '<section class="panel"><div class="heading"><h2>大会受付</h2><strong>'+weekdays[p.day]+'曜 '+(p.hour??9)+'時</strong></div><div class="buttons">'+btn('1時間進める','waitHour()')+'</div>'+rows+'<p class="sub">出撃中の3枚で参加します。系統限定の大会では手持ち全体が対象です。各試合の開始時にHP・APが回復します。引き分け・敗北で大会終了です。</p><p>'+(p.cupRecord||'')+'</p>'+cupPasswords(p)+'</section>';
}
function waitHour(){return townChange(p=>{advanceClock(p,1);return ''})}
async function enterCup(id){
 const c=cupById(id);
 if(!c||busy)return;
 busy=true;
 try{
  await changeProfile(p=>{
   if(p.cup)return;
   const issue=cupIssue(c,p);if(issue){townMessage=issue;return}
   const party=p.deck.map((serial,i)=>trainedUnit(serial,p.positions[i],i));
   p.cup={id,key:battleKey+'-'+Date.now(),stage:0,rev:0,party};
  });
  if(profile.cup){loadCupMatch();tab='battle'}
 }finally{busy=false;render()}
}
function loadCupMatch(){
 const run=profile.cup,c=cupById(run.id),opp=run.opponent??c.opponents[run.stage];
 trialActive=false;growthResult='';round=1;result='';logs=[];
 cupBattle={...run};
 const party=structuredClone(run.party);
 for(const u of party){
  const owned=card(u.serial);
  if(!owned||owned.item!==u.item?.id||owned.itemVersion!==u.itemVersion)u.item=null;
 }
 teams=[party,opp.ids.map((id,i)=>{
  const u=unit(id,[3,1,7][i],1,i);
  u.level=opp.levels?.[i]??opp.level;u.d={...u.d,hp:Math.min(9999,u.d.hp+50*(u.level-1))};u.hp=u.d.hp;return u;
 })];
 if(run.checkpoint){
  round=run.checkpoint.round;logs=run.checkpoint.logs.slice();
  teams.flat().forEach((u,i)=>Object.assign(u,run.checkpoint.units[i]));
 }
 message=cupCaption();newPlans();
}
function currentCup(p){return p.cup&&cupBattle&&p.cup.key===cupBattle.key&&p.cup.rev===cupBattle.rev}
function snapshotCup(){
 return {round,logs:logs.slice(),units:teams.flat().map(({hp,ap,pos,evadeRound,hitRound})=>({hp,ap,pos,evadeRound,hitRound}))};
}
function syncCup(){
 if(profile.cup)loadCupMatch();
 else {const destination=cupBattle?.id==='rank'?'rank':'town';deck=profile.deck.slice();positions=profile.positions.slice();reset();restoreNormalMatch();tab=destination}
}
async function saveCupRound(outcome){
 const c=cupById(cupBattle.id);let stale=false;
 await changeProfile(p=>{
  if(!currentCup(p)){stale=true;return}
  const run=p.cup;
  for(const u of teams[0]){
   if(!u.spentItemId)continue;
   const owned=p.cards.find(x=>x.serial===u.serial);
   if(owned?.item===u.spentItemId&&owned.itemVersion===u.itemVersion)owned.item=null;
   delete u.spentItemId;
  }
  run.rev++;cupBattle.rev=run.rev;
  if(!outcome){run.checkpoint=snapshotCup();return}
  advanceClock(p,1);
  if(run.id==='rank'){finishRank(p,run,outcome);return}
  if(outcome==='win'&&run.stage+1<c.opponents.length){
   run.stage++;delete run.checkpoint;result='勝利！ 次は第'+(run.stage+1)+'戦';return;
  }
  if(outcome==='win'){p.cupRecord=c.name+' 優勝！　'+awardCup(c,p)}
  else p.cupRecord=c.name+'　第'+(run.stage+1)+'戦で'+outcome;
  result=p.cupRecord;p.cup=null;
 });
 if(stale)syncCup();
}
function continueCup(){syncCup();render()}
async function leaveCup(){
 if(busy||!confirm(cupBattle.id==='rank'?'この順位戦を棄権しますか？':'この大会を棄権しますか？'))return;
 await changeProfile(p=>{if(currentCup(p)){if(p.cup.id==='rank'){finishRank(p,p.cup,'棄権');return}p.cupRecord=cupById(p.cup.id).name+'を棄権しました。';p.cup=null}});
 syncCup();render();
}
function cupCaption(){
 if(cupBattle.id==='rank')return rankedTitle(cupBattle)+' ／ '+cupBattle.target+'位 '+cupBattle.opponent.name+'　';
 const c=cupById(cupBattle.id);
 return c.name+'　第'+(cupBattle.stage+1)+'／'+c.opponents.length+'戦　'+c.opponents[cupBattle.stage].name+'　';
}
// Other tabs can finish a match while this one is on the entry screen.
window.addEventListener('storage',event=>{
 if(event.key!==saveKey||busy)return;
 const saved=readProfile();
 if(!saved||(!cupBattle&&!saved.cup))return;
 profile=saved;
 if(!currentCup(profile)){syncCup();if(profile.cup)tab='battle';render()}
});

function cupPasswords(p){
 if(!p.cupCodes?.length)return '';
 return '<details><summary>大会で入手した合言葉</summary>'+p.cupCodes.map(id=>'<p>'+get(id).name+'　「'+marketEntry(id).password+'」</p>').join('')+'</details>';
}
function awardCup(c,p){
 const pick=list=>list[Math.floor(Math.random()*list.length)];
 const kind=pick(c.kind==='town'?[...c.rewardKinds,'bp','bp']:c.rewardKinds);
 if(kind==='password'){
  p.cupCodes??=[];
  const unseen=c.passwordIds.filter(id=>!p.cupCodes.includes(id)&&!p.codes.includes(id));
  const id=pick(unseen.length?unseen:c.passwordIds);
  if(!p.cupCodes.includes(id))p.cupCodes.push(id);
  return get(id).name+'の合言葉「'+marketEntry(id).password+'」';
 }
 if(kind==='chip'){
  const id=pick(c.chipIds.filter(id=>(p.bag[id]||0)<9));
  if(id){p.bag[id]=(p.bag[id]||0)+1;return chipById(id).name+'を獲得';}
 }
 if(kind==='card'){
  const id=pick(c.cardIds);
  if(receiveCard(p,id))return get(id).name+'を獲得';
 }
 p.bp+=c.bp;return '賞金 +'+c.bp+' BP';
}
