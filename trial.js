'use strict';
let trialActive=false;
let blastDrill=false;
let relayTrial=false;
const attackFamilies=['打撃','ビーム','銃撃','爆破'];
const attackFamily=move=>attackFamilies[Math.floor(move.sfx/2)];
function relayMultiplier(families,target,move){
 const seen=families.get(target)??new Set();
 const family=attackFamily(move);
 if(seen.has(family))return 1;
 seen.add(family);
 families.set(target,seen);
 return 1+(seen.size-1)*0.25;
}
function plannedRelay(target){
 const families=new Set();
 for(const actor of life(teams[0])){
  const plan=actor.i===cursor?{m:selected,o:option}:plans[actor.i];
  if(!plan||plan.m<0)continue;
  const move=actor.d.moves[plan.m];
  if(move.ap<=actor.ap&&targetOptions(move)[plan.o].includes(target.pos))families.add(attackFamily(move));
 }
 return families.size>=2?' ／ '+families.size+'種連携を狙える':'';
}
let showBlastSuccess=false;
const blastDrillLevel=20;
const trialTeams=[[1,101,51],[21,122,123]];
let trialLevel=99;
function trialSetup(){
 const options=UNITS.map(u=>'<option value="'+u.id+'">'+String(u.id).padStart(3,'0')+'　'+u.name+'</option>');
 const sides=trialTeams.map((team,side)=>'<fieldset><legend>'+(side?'CPU':'プレイヤー')+'</legend>'+team.map((id,i)=>{
  const list=options.slice();list[id-1]=list[id-1].replace('<option','<option selected');
  return '<label>枠 '+(i+1)+' <select aria-label="'+(side?'CPU':'プレイヤー')+'枠'+(i+1)+'" onchange="trialTeams['+side+']['+i+']=Number(this.value)">'+list.join('')+'</select></label>';
 }).join('')+'</fieldset>').join('');
 return '<details id="trial-setup" class="panel actions"><summary>全150体で模擬戦</summary><p>両チームの3体と共通レベルを選びます。模擬戦には経験値・カード報酬はありません。</p><div class="columns">'+sides+'</div><div class="controls"><label>共通レベル <input type="number" min="1" max="99" step="1" value="'+trialLevel+'" id="trial-level"></label>'+btn('模擬戦を開始','launchTrial()','primary')+btn('連携模擬戦を開始','launchTrial(false,true)')+btn('自爆阻止に挑戦（固定Lv.'+blastDrillLevel+'）','launchTrial(true)')+'</div><p class="sub">連携模擬戦では、同じターンに味方が同じ敵へ異なる種類の技を当てると、2種類目のダメージが1.25倍、3種類目が1.5倍になります。</p></details>';
}
function launchTrial(drill=false,relay=false){
 const input=$('#trial-level');
 if(input&&!drill){
  const level=input.valueAsNumber;
  if(!Number.isInteger(level)||level<1||level>99){input.setCustomValidity('1〜99の整数を入力してください');input.reportValidity();input.setCustomValidity('');return}
  trialLevel=level;
 }
 reset();trialActive=true;
 blastDrill=drill;relayTrial=relay;
 const lineup=drill?[[1,101,51],[21,122,52]]:trialTeams;
 const level=drill?blastDrillLevel:trialLevel;
 teams=lineup.map((team,side)=>team.map((id,i)=>{
  const positions=drill&&side===1?[1,3,7]:[3,1,7];
  const u=unit(id,positions[i],side,i);
  u.level=level;u.d={...u.d,hp:Math.min(9999,u.d.hp+50*(level-1))};u.hp=u.d.hp;
  return u;
 }));
 newPlans();show('battle');
}
function endTrial(){reset();restoreNormalMatch();show('battle')}
