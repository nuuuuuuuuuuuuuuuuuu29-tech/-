'use strict';

function newLeague(season=1,champions=[]){
 return {season,order:[...Array.from({length:49},(_,i)=>i+1),0],defense:false,champions,last:''};
}
const place=l=>l.order.indexOf(0)+1;
function leagueOpponent(l,target){
 const original=RANK_ROSTER.find(o=>o.rank===l.order[target-1]);
 const levels=original.levels.map(n=>l.season===1?n:Math.min(99,Math.max(n+15,44+Math.floor((49-original.rank)*.95))));
 return {...original,levels};
}
function challengePlaces(l){
 const rank=place(l);
 if(rank===1)return [];
 if(l.defense&&rank<50)return [rank+1];
 return Array.from({length:Math.min(5,rank-1)},(_,i)=>rank-1-i);
}
function rankedTitle(run){return run.defending?'順位防衛戦':'ランキング挑戦'}
function drawLeague(){
 const l=profile.league,rank=place(l);
 if(rank===1){
  const win=l.champions[l.champions.length-1];
  const cards=win.party.map(u=>'<div><img alt="" src="'+art(u.id)+'"><strong>'+get(u.id).name+'</strong><small>Lv.'+u.level+'</small></div>').join('');
  app.innerHTML='<section class="panel champion"><p class="kicker">LEAGUE CHAMPION</p><h2>第'+l.season+'期　リーグ制覇</h2><p>最後の試合が終わり、あなたの3枚が表彰台に並びました。</p><div class="podium">'+cards+'</div><p>'+l.last+'</p><p>カード・育成・装備・BPを引き継ぎ、強化されたリーグの50位から始めます。</p>'+btn((l.season+1)+'周目を始める','nextLeague('+l.season+')','primary')+'</section>';
  return;
 }
 const rows=challengePlaces(l).map(target=>{
  const o=leagueOpponent(l,target);
  const names=o.ids.map((id,i)=>get(id).name+' Lv.'+o.levels[i]).join(' ／ ');
  return '<div class="market-row"><div><strong>'+target+'位　'+o.name+'</strong><small>'+names+'</small><small>'+opponentHint(o)+'</small></div>'+btn(l.defense?'防衛する':'挑戦する','enterRank('+target+','+l.season+','+rank+')')+'</div>';
 }).join('');
 const table=l.order.map((id,i)=>'<tr><td>'+(i+1)+'位</td><td>'+(id===0?'あなた':RANK_ROSTER.find(o=>o.rank===id).name)+'</td></tr>').join('');
 app.innerHTML='<section class="panel"><div class="heading"><h2>現在 '+rank+'位</h2><strong>'+l.season+'周目</strong></div><p>'+ (l.defense?'下位からの挑戦です。勝つと次の上位戦に進めます。敗北・棄権で相手と順位が入れ替わります。':'5つ上の順位まで挑戦できます。勝利すると相手と順位が入れ替わります。')+'</p>'+rows+'<p role="status">'+l.last+'</p></section><details class="panel"><summary>公式順位表（50名）</summary><table>'+table+'</table></details>';
}
async function enterRank(target,season,rank){
 if(busy)return;
 busy=true;
 try{
  await changeProfile(p=>{
   const l=p.league;
   if(p.cup||season!==l.season||rank!==place(l)||!challengePlaces(l).includes(target))return;
   p.cup={id:'rank',key:battleKey+'-'+Date.now(),stage:0,rev:0,defending:l.defense,target,
    opponent:leagueOpponent(l,target),party:p.deck.map((id,i)=>trainedUnit(id,p.positions[i],i))};
  });
  if(profile.cup){loadCupMatch();tab='battle'}
 }finally{busy=false;render()}
}
function finishRank(p,run,outcome){
 const l=p.league,rank=place(l),target=run.target,won=outcome==='win';
 const lost=outcome==='敗北'||outcome==='棄権';
 if(run.defending?lost:won){
  l.order[rank-1]=l.order[target-1];l.order[target-1]=0;
 }
 const current=place(l);
 l.defense=current>1&&current<50&&(run.defending?!won:true);
 let text=rankedTitle(run)+'　'+(won?'勝利':outcome)+' ／ '+current+'位';
 if(won){
  const bp=100+10*(50-target);
  p.bp+=bp;text+='　+'+bp+' BP';
 }
 if(outcome!=='棄権'){
  const xp=won?400:outcome==='引き分け'?200:150;
  const gains=applyPartyXP(run.party,xp);
  if(gains.length)text+='　'+gains.map(g=>get(g.owned.species).name+' EXP +'+g.earned+'（Lv.'+g.level+'）').join(' ／ ');
 }
 if(current===1){
  l.champions.push({season:l.season,party:run.party.map(({id,level})=>({id,level}))});
  p.bp+=2000;text+='　制覇ボーナス +2000 BP';
 }
 l.last=text;result=text;p.cup=null;
}
async function nextLeague(season){
 await changeProfile(p=>{
  const l=p.league;
  if(!p.cup&&l.season===season&&place(l)===1)p.league=newLeague(season+1,l.champions);
 });
 if(profile.cup){loadCupMatch();tab='battle'}
 render();
}
