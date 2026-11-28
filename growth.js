'use strict';
const attributes={atk:'攻撃力',def:'防御力',spd:'素早さ',skill:'技量'};
const levelFromXP=xp=>Math.min(99,1+Math.floor(xp/500));
const unlockLevel=move=>Math.max(...String(move.lv).split(/[^0-9]+/).filter(Boolean).map(Number));
let trainingId=1, growthResult='';
function growth(id){
 const owned=card(id),entry=owned.progress,xp=Math.min(49000,Math.max(0,Number(entry.xp)||0));
 const level=levelFromXP(xp),base=get(owned.species),bonus={};
 let points=(level-1)*5;
 for(const key of Object.keys(attributes)){
  bonus[key]=Math.min(points,255-base[key],Math.max(0,Math.floor(Number(entry[key])||0)));
  points-=bonus[key];
 }
 return {xp,level,bonus,points};
}
function trainedUnit(id,pos,i){
 const u=unit(card(id).species,pos,0,i),g=growth(id);
 u.serial=id;u.level=g.level;u.d={...u.d,name:cardLabel(id),hp:Math.min(9999,u.d.hp+(g.level-1)*50)};
 for(const key of Object.keys(attributes))u.d[key]+=g.bonus[key];
 u.hp=u.d.hp;applyEquipment(u,card(id));return u;
}
function applyPartyXP(party,amount){
 const gains=[];
 for(const u of party){
  const owned=card(u.serial);
  if(!owned||owned.species!==u.id)continue;
  const before=growth(u.serial);
  const xp=Math.min(49000,before.xp+Math.round(amount*(u.expRate||1)));
  owned.progress={...before.bonus,xp};
  gains.push({owned,previous:before.level,level:levelFromXP(xp),earned:xp-before.xp});
 }
 return gains;
}
function growthLine({owned,previous,level,earned}){
 const species=get(owned.species);
 const learned=species.moves.filter(m=>unlockLevel(m)>previous&&unlockLevel(m)<=level);
 const eligible=branches(species.id).some(r=>canEvolve(r,level));
 return '<li>'+cardLabel(owned.serial)+'　EXP +'+earned+'　Lv.'+level+
  (previous<level?'　能力ポイント +'+(level-previous)*5:'')+
  learned.map(m=>'　「'+m.name+'」習得').join('')+(eligible?'　育成でクラスチェンジ可能':'')+'</li>';
}
async function grantXP(party,amount,won,key){
 if(profile.settled?.includes(key))return;
 const lines=[];
 let receipt='';
 const committed=await commitNormalMatch(p=>{
  p.settled??=[];
  if(p.settled.includes(key))return;
  p.settled.push(key);
  if(won){p.bp+=WIN_BP;receipt='勝利報酬 +'+WIN_BP+' BP　'+rewardMessage(p);p.lastReward=receipt;homeMessage=''}
  lines.push(...applyPartyXP(party,amount).map(growthLine));
 });
 if(!committed)return;
 growthResult='<ul class="rewards">'+lines.join('')+'</ul><p>'+receipt+'</p>'+saveNotice;
}
async function addPoint(id,key){
 if(!Object.hasOwn(attributes,key)||!card(id))return;
 await changeProfile(()=>{
  const g=growth(id);if(g.points<1||get(card(id).species)[key]+g.bonus[key]>=255)return;
  card(id).progress={xp:g.xp,...g.bonus,[key]:g.bonus[key]+1};
 });
 if(tab==='training')drawTraining();
}
function drawTraining(){
 const d=get(card(trainingId).species),g=growth(trainingId);
 const cards=profile.cards.map(c=>btn('<img src="'+art(c.species)+'" alt=""><b>'+cardLabel(c.serial)+'</b><small>Lv.'+growth(c.serial).level+'</small>','chooseTraining('+c.serial+')',c.serial===trainingId?'selected':'')).join('');

 const rows=Object.entries(attributes).map(([key,label])=>'<tr><th>'+label+'</th><td>'+(d[key]+g.bonus[key])+'</td><td>'+btn('+1','addPoint('+trainingId+',\''+key+'\')','',!g.points||d[key]+g.bonus[key]>=255)+'</td></tr>').join('');
 const moves=d.moves.map(m=>'<tr><td>'+m.name+'</td><td>AP '+m.ap+'</td><td>'+ (unlockLevel(m)<=g.level?'習得済み':'Lv.'+unlockLevel(m))+'</td></tr>').join('');
 app.innerHTML='<section class="panel"><div class="cards">'+cards+'</div></section><div class="columns"><section class="panel"><div class="heading"><h2>'+cardLabel(trainingId)+'</h2><span class="label">Lv.'+g.level+'</span></div><p>'+ (g.level===99?'レベル上限':'経験値 '+g.xp%500+' / 500')+'　HP '+Math.min(9999,d.hp+(g.level-1)*50)+'</p><p>残り能力ポイント <b>'+g.points+'</b></p><table>'+rows+'</table><p class="sub">能力配分は次の対戦から反映されます。</p></section><section class="panel"><h2>習得技</h2><table>'+moves+'</table></section></div>'+evolutionPanel(trainingId)+'<p class="sub">'+saveNotice+'</p>';
}
