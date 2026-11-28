'use strict';
const saveKey='arena.cards.v3';
let profile;
let saveNotice='';

function validFormation(list,allowed){
 return Array.isArray(list)&&list.length===3&&new Set(list).size===3&&list.every(allowed);
}
function starterProfile(){
 const progress=storage.read('growth.v1',{})||{};
 const cards=ids.map((species,index)=>({serial:index+1,species,progress:progress[species]||{}}));
 const oldDeck=storage.read('deck',null),oldPos=storage.read('pos',null);
 return {version:2,cards,
  deck:(validFormation(oldDeck,id=>ids.includes(id))?oldDeck:ids.slice(0,3)).map(id=>ids.indexOf(id)+1),
  positions:validFormation(oldPos,n=>Number.isInteger(n)&&n>=0&&n<9)&&oldPos.some(n=>n%3===0)?oldPos:[3,1,7],
  spareClaimed:false};
}
function readProfile(){
 const raw=localStorage.getItem(saveKey)??localStorage.getItem('arena.cards.v2');
 if(raw===null)return null;
 const value=JSON.parse(raw);
 if(![2,3].includes(value.version)||!Array.isArray(value.cards)||!value.cards.length||
    !value.cards.every(c=>Number.isSafeInteger(c.serial)&&c.serial>0&&get(c.species)&&c.progress&&typeof c.progress==='object')||
    new Set(value.cards.map(c=>c.serial)).size!==value.cards.length||
    !validFormation(value.deck,id=>value.cards.some(c=>c.serial===id))||
    !validFormation(value.positions,n=>Number.isInteger(n)&&n>=0&&n<9)||!value.positions.some(n=>n%3===0))
  throw new Error('保存形式を読み込めません。');
 if(value.version===2)return upgradeCases(value);
 if(!Number.isInteger(value.activeBox)||value.activeBox<1||value.activeBox>BOX_COUNT||
    !value.cards.every(c=>Number.isInteger(c.box)&&c.box>=0&&c.box<=BOX_COUNT)||
    handCards(value).length>HAND_LIMIT||!value.deck.every(id=>handCards(value).some(c=>c.serial===id))||
    Array.from({length:BOX_COUNT},(_,i)=>boxCards(value,i+1).length).some(n=>n>BOX_LIMIT))
  throw new Error('ケースを読み込めません。');
 return value;
}
function upgradeCases(p){
 const order=[...p.deck,...p.cards.map(c=>c.serial).filter(id=>!p.deck.includes(id))];
 p.cards.forEach(c=>{const i=order.indexOf(c.serial);c.box=i<HAND_LIMIT?0:1+Math.floor((i-HAND_LIMIT)/BOX_LIMIT)});
 p.version=3;p.activeBox=1;return p;
}
function card(serial){return profile.cards.find(c=>c.serial===serial)}
function cardLabel(serial){
 const c=card(serial),name=get(c.species).name;
 return profile.cards.some(other=>other.serial!==serial&&other.species===c.species)?name+' #'+c.serial:name;
}
async function changeProfile(update){
 const commit=()=>{
  if(!saveNotice){
   try{profile=readProfile()||profile||starterProfile()}
   catch(error){
    if(error.name!=='SecurityError')throw error;
    profile??=starterProfile();saveNotice='端末への保存が制限されています。'
   }
  }
  if(profile.version===2)upgradeCases(profile);
  profile.league??=newLeague();
  profile.bp??=0;profile.town??=0;profile.day??=0;profile.bag??={};profile.codes??=[];
  const seen=new Set([...(profile.discovered||[]),...profile.cards.map(c=>c.species)]);
  update(profile);
  profile.cards.forEach(c=>seen.add(c.species));
  profile.discovered=Array.from(seen);
  try{localStorage.setItem(saveKey,JSON.stringify(profile));saveNotice=''}
  catch{saveNotice='端末に保存できません。この画面を閉じるまで変更を保持します。'}
 };
 if(navigator.locks)await navigator.locks.request(saveKey,commit);else commit();
}
async function startGame(){
 try{
  await changeProfile(()=>{});
  deck=profile.deck.slice();positions=profile.positions.slice();trainingId=profile.cards[0].serial;
  reset();if(profile.cup)loadCupMatch();else if(profile.normalMatch)restoreNormalMatch();else if(place(profile.league)===1)tab='rank';soundState();render();
 }catch{
  app.textContent='所持カードの保存データを読み込めませんでした。元のデータは保持されています。';
 }
}
async function claimSpare(serial){
 await changeProfile(p=>{
  if(p.spareClaimed)return;
  const c=receiveCard(p,card(serial).species);
  p.lastReward=c?'追加カードを'+(c.box?'控えケース '+c.box:'手持ち')+'に入れました。':'手持ちと選択中のケースに空きを作ってください。';
  p.spareClaimed=Boolean(c);
 });
 if(tab==='deck')render();
}

function restoreNormalMatch(){
 const saved=profile.normalMatch;
 if(!saved)return;
 battleKey=saved.key;
 teams=structuredClone(saved.teams);
 for(const unit of teams[0]){
  const owned=card(unit.serial);
  if(!owned||owned.item!==unit.item?.id||owned.itemVersion!==unit.itemVersion)unit.item=null;
 }
 round=saved.round;logs=saved.logs.slice();message=saved.message;
 newPlans();
}
function clearNormalMatch(p){
 delete p.normalMatch;
 p.normalRevision=(p.normalRevision||0)+1;
}
async function commitNormalMatch(settle){
 let saved=false;
 await changeProfile(p=>{
  if(p.cup||normalRevision!==(p.normalRevision||0))return;
  const used=teams[0].filter(u=>u.spentItemId);
  if(used.some(u=>{
   const owned=card(u.serial);
   return !owned||owned.item!==u.spentItemId||owned.itemVersion!==u.itemVersion;
  }))return;
  for(const u of used){card(u.serial).item=null;delete u.spentItemId}
  clearNormalMatch(p);
  if(settle)settle(p);
  else p.normalMatch={key:battleKey,teams:structuredClone(teams),round,logs:logs.slice(),message};
  normalRevision=p.normalRevision;
  saved=true;
 });
 if(!saved){
  deck=profile.deck.slice();positions=profile.positions.slice();reset();
  if(profile.cup)loadCupMatch();else restoreNormalMatch();
  message='最新の保存状態を読み込みました。';
 }
 return saved;
}
