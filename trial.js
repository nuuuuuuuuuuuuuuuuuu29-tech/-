'use strict';
let trialActive=false;
let blastDrill=false;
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
 return '<details id="trial-setup" class="panel actions"><summary>全150体で模擬戦</summary><p>両チームの3体と共通レベルを選びます。模擬戦には経験値・カード報酬はありません。</p><div class="columns">'+sides+'</div><div class="controls"><label>共通レベル <input type="number" min="1" max="99" step="1" value="'+trialLevel+'" id="trial-level"></label>'+btn('模擬戦を開始','launchTrial()','primary')+btn('自爆阻止に挑戦（固定Lv.'+blastDrillLevel+'）','launchTrial(true)')+'</div></details>';
}
function launchTrial(drill=false){
 const input=$('#trial-level');
 if(input&&!drill){
  const level=input.valueAsNumber;
  if(!Number.isInteger(level)||level<1||level>99){input.setCustomValidity('1〜99の整数を入力してください');input.reportValidity();input.setCustomValidity('');return}
  trialLevel=level;
 }
 reset();trialActive=true;
 blastDrill=drill;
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
