'use strict';
// Direct branches and inclusive level windows from the unit research workbook.
const evolutionRoutes=[
  {from:51,to:52,min:20,max:24},
  {from:53,to:54,min:20,max:24},
  {from:59,to:60,min:20,max:24},
  {from:61,to:62,min:20,max:24},
  {from:66,to:67,min:25,max:29},
  {from:66,to:68,min:15,max:19},
  {from:75,to:76,min:20,max:24},
  {from:77,to:78,min:20,max:24},
  {from:80,to:81,min:20,max:24},
  {from:83,to:84,min:20,max:24},
  {from:86,to:87,min:30,max:34},
  {from:90,to:91,min:20,max:24},
  {from:92,to:93,min:20,max:24},
  {from:101,to:102,min:5,max:9},
  {from:101,to:105,min:20,max:24},
  {from:102,to:103,min:25,max:29},
  {from:102,to:104,min:15,max:19},
  {from:105,to:106,min:25,max:29},
  {from:105,to:107,min:15,max:19},
  {from:109,to:110,min:20,max:24},
  {from:111,to:112,min:15,max:19},
  {from:111,to:113,min:25,max:29},
  {from:118,to:119,min:20,max:24},
  {from:120,to:121,min:20,max:24},
  {from:122,to:123,min:20,max:24},
  {from:123,to:124,min:20,max:24},
  {from:126,to:127,min:25,max:29},
  {from:126,to:131,min:15,max:19},
  {from:127,to:128,min:15,max:19},
  {from:127,to:129,min:25,max:29},
  {from:129,to:130,min:20,max:24},
  {from:131,to:132,min:25,max:29},
  {from:131,to:133,min:15,max:19},
  {from:133,to:134,min:20,max:24},
  {from:135,to:136,min:20,max:24},
  {from:137,to:138,min:15,max:19},
  {from:137,to:140,min:25,max:29},
  {from:138,to:139,min:20,max:24},
  {from:141,to:143,min:25,max:29},
  {from:141,to:144,min:15,max:19},
  {from:144,to:145,min:20,max:24},
  {from:147,to:148,min:20,max:24},
];
const branches=species=>evolutionRoutes.filter(route=>route.from===species);
const canEvolve=(route,level)=>level>=route.min&&level<=route.max;
let pendingEvolution=null;
let evolutionNotice='';
function chooseTraining(serial){
 trainingId=serial;pendingEvolution=null;evolutionNotice='';drawTraining();
}
function evolutionPanel(serial){
 const c=card(serial),level=growth(serial).level,routes=branches(c.species);
 if(!routes.length&&!evolutionNotice)return '';
 let body='';
 for(const r of routes){
  const to=get(r.to),eligible=canEvolve(r,level);
  const status=eligible?'変更可能':level<r.min?'あと '+(r.min-level)+' Lv':'受付終了';
  body+='<div class="evo-row"><div><b>'+to.name+'</b><div class="sub">Lv.'+r.min+'〜'+r.max+'　'+status+'</div></div>'+
   (eligible?btn('変更内容を見る','previewEvolution('+serial+','+r.to+')'):'')+'</div>';
 }
 const pending=pendingEvolution;
 if(pending?.serial===serial&&pending.from===c.species){
  const to=get(pending.to);
  body+='<div class="evo-preview"><h3>'+get(c.species).name+' → '+to.name+'</h3><p>変更するとLv.1になり、経験値・能力配分・技が新しいカードの初期状態になります。</p><p>初期HP '+to.hp+'　初期技：'+to.moves.filter(m=>unlockLevel(m)===1).map(m=>m.name).join('、')+'</p><div class="buttons">'+btn(to.name+'に変更する','confirmEvolution()','primary')+btn('今は見送る','chooseTraining('+serial+')')+'</div></div>';
 }
 return '<section class="panel actions"><h2>クラスチェンジ</h2>'+body+'<p role="status">'+evolutionNotice+'</p></section>';
}
function previewEvolution(serial,target){
 const c=card(serial);
 if(!branches(c.species).some(r=>r.to===target&&canEvolve(r,growth(serial).level)))return;
 pendingEvolution={serial,from:c.species,to:target};evolutionNotice='';drawTraining();
}
async function confirmEvolution(){
 const pending=pendingEvolution;
 if(!pending)return;
 pendingEvolution=null;
 let changed=false;
 await changeProfile(()=>{
  const c=card(pending.serial),route=branches(c.species).find(r=>r.to===pending.to&&r.from===pending.from);
  if(!route||!canEvolve(route,growth(c.serial).level))return;
  c.species=route.to;c.progress={};changed=true;
 });
 evolutionNotice=changed?get(pending.to).name+'に変更しました。図鑑に登録済みです。':'カードの状態が変わりました。現在の候補を確認してください。';
 if(changed&&round===1&&!result&&teams[0].some(u=>u.serial===pending.serial)){
  const i=teams[0].findIndex(u=>u.serial===pending.serial);
  teams[0][i]=trainedUnit(pending.serial,teams[0][i].pos,i);newPlans();
 }
 if(tab==='training')drawTraining();
}
