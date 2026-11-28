'use strict';
const towns=['ウルトラシティー','モンスターシティー','ライダーシティー','ビーストシティー','サイドシティー','ネオシティー','グレイトシティー'];
const weekdays='日月火水木金土';
const WIN_BP=500;
const chipById=id=>CHIP_DATA.find(chip=>chip.id===id);
const marketEntry=id=>marketCards.find(entry=>entry.id===id);
const priceHere=(entry,p)=>entry?.shops.find(([town,price,days])=>town===towns[p.town]&&days.includes(p.day))?.[1];
let townMessage='',gearSerial=1,tradeOut=null;
function routeHint(id){
 const entry=marketEntry(id),routes=entry.shops.map(([town,price,days])=>town+' '+price+' BP（'+(days.length===7?'毎日':days.map(i=>weekdays[i]).join('・'))+'）');
 if(entry.password!==undefined)routes.push('町の受付で合言葉「'+(entry.password===' '?'半角スペース1文字':entry.password)+'」を入力');
 if(entry.trade)routes.push('交換所に'+get(entry.trade).name+'を預ける');
 for(const r of evolutionRoutes.filter(r=>r.to===id))routes.push(get(r.from).name+' Lv.'+r.min+'〜'+r.max+'からクラスチェンジ');
 return '入手方法　'+routes.join(' ／ ');
}
async function townChange(update){
 await changeProfile(p=>{townMessage=update(p)});
 if(tab==='town')render();
}
function travel(i){if(towns[i])return townChange(p=>{p.town=i;return ''})}
function restDay(){return townChange(p=>{p.day=(p.day+1)%7;return '翌日の入荷に切り替わりました。'})}
function buyCard(id){
 return townChange(p=>{
  const price=priceHere(marketEntry(id),p);
  if(!price||p.bp<price)return '品揃えと残高を確認してください。';
  const c=receiveCard(p,id);
  if(!c)return '手持ちと選択中のケースが満杯です。';
  p.bp-=price;return get(id).name+'を'+(c.box?'ケース '+c.box:'手持ち')+'に入れました。';
 });
}
function buyChip(id){
 return townChange(p=>{
  const c=chipById(id);
  if(!c?.shops.includes(towns[p.town])||c.price==null||p.bp<c.price)return '品揃えと残高を確認してください。';
  if((p.bag[id]||0)>=9)return '同じチップは9個まで保管できます。';
  p.bp-=c.price;p.bag[id]=(p.bag[id]||0)+1;return c.name+'を購入しました。';
 });
}
function normCode(s){return s.normalize('NFKC').toUpperCase()}
function redeem(code){
 return townChange(p=>{
  const entry=marketCards.find(r=>r.password!==undefined&&normCode(r.password)===normCode(code));
  if(!entry)return '合言葉が違います。図鑑の入手方法を確認してください。';
  if(p.codes.includes(entry.id))return 'この合言葉のカードは受取済みです。';
  if(!receiveCard(p,entry.id))return '手持ちと選択中のケースが満杯です。';
  p.codes.push(entry.id);return get(entry.id).name+'を受け取りました。';
 });
}
function tradeCard(id,serial){
 return townChange(p=>{
  const c=p.cards.find(c=>c.serial===serial);
  if(!c?.box||c.species!==marketEntry(id)?.trade||c.part||c.item||teams[0].some(u=>u.serial===serial))return '交換できる控えカードを選んでください。';
  const newSerial=Math.max(...p.cards.map(c=>c.serial))+1;
  const oldName=get(c.species).name;
  p.cards[p.cards.indexOf(c)]={serial:newSerial,species:id,progress:{},box:c.box};
  if(trainingId===serial)trainingId=newSerial;
  return oldName+'を渡し、'+get(id).name+' Lv.1を受け取りました。';
 });
}
function compatible(chip,species){return chip.family==null||chip.family===Math.floor(affinities.indexOf(get(species).type)/2)}
function equipChip(serial,id){
 return townChange(p=>{
  const c=p.cards.find(c=>c.serial===serial),chip=chipById(id);
  if(!c||!chip||!compatible(chip,c.species)||!p.bag[id])return '所持数と装備対象を確認してください。';
  p.bag[id]--;c[chip.type]=id;c[chip.type+'Version']=(c[chip.type+'Version']||0)+1;
  return get(c.species).name+'に'+chip.name+'を装備しました。次の試合から有効です。';
 });
}
function itemName(id){return chipById(id)?.name||'なし'}
function drawTown(){
 const p=profile,town=towns[p.town],equipper=card(gearSerial)||p.cards[0];gearSerial=equipper.serial;
 const options=(array,key,label,selected)=>array.map(c=>'<option value="'+key(c)+'" '+(key(c)===selected?'selected':'')+'>'+label(c)+'</option>').join('');
 const row=(image,title,detail,action)=>'<div class="market-row">'+(image?'<img alt="" src="'+image+'">':'')+'<div><strong>'+title+'</strong><small>'+detail+'</small></div>'+action+'</div>';
 const cards=marketCards.filter(r=>priceHere(r,p)).map(r=>{
  const price=priceHere(r,p);
  return row(art(r.id),get(r.id).name,price+' BP',btn('購入','buyCard('+r.id+')','',p.bp<price));
 }).join('');
 const stock=CHIP_DATA.filter(c=>c.shops.includes(town)&&c.price!=null).map(c=>row('',c.name,c.description+' ／ '+c.price+' BP',btn('購入','buyChip('+c.id+')','',p.bp<c.price||(p.bag[c.id]||0)>=9))).join('');
 const gear=CHIP_DATA.filter(c=>p.bag[c.id]&&compatible(c,equipper.species)).map(c=>row('',c.name+' ×'+p.bag[c.id],c.description,btn(equipper[c.type]?'上書き装備':'装備','equipChip('+gearSerial+','+c.id+')'))).join('');
 const exchangeable=p.cards.filter(c=>c.box&&!c.part&&!c.item&&!teams[0].some(u=>u.serial===c.serial)&&marketCards.some(r=>r.trade===c.species));
 const chosen=exchangeable.find(c=>c.serial===tradeOut)||exchangeable[0];
 const trade=chosen?'<label>渡す控えカード <select onchange="tradeOut=Number(this.value);drawTown()">'+options(exchangeable,c=>c.serial,c=>cardLabel(c.serial)+' #'+c.serial+' Lv.'+growth(c.serial).level,chosen.serial)+'</select></label><p>渡したカードの育成値は失われます。受け取るカードを選んでください。</p>'+marketCards.filter(r=>r.trade===chosen.species).map(r=>btn(get(r.id).name+' Lv.1 と交換','tradeCard('+r.id+','+chosen.serial+')')).join(''):'<p>交換対象のカードを自宅で控えに預けてください。対象は図鑑の入手方法に表示されます。装備中・対戦中のカードは保護されます。</p>';
 app.innerHTML='<section class="panel"><div class="heading"><h2>'+town+'</h2><strong>'+weekdays[p.day]+'曜日</strong></div><div class="buttons">'+towns.map((n,i)=>btn(n,'travel('+i+')',i===p.town?'selected':'')).join('')+'</div><div class="controls"><span>通常戦の勝利報酬　'+WIN_BP+' BP</span>'+btn('翌日へ','restDay()')+'</div><p role="status">'+townMessage+'</p></section>'+cupDesk()+'<div class="columns"><section class="panel"><h2>カードショップ</h2>'+cards+'</section><section class="panel"><h2>EXチップショップ</h2>'+stock+'</section></div><section class="panel"><h2>チップ装備</h2><label>カード <select onchange="gearSerial=Number(this.value);drawTown()">'+options(p.cards,c=>c.serial,c=>cardLabel(c.serial),gearSerial)+'</select></label><p>パーツ：'+itemName(equipper.part)+'　アイテム：'+itemName(equipper.item)+'</p><p class="sub">各1個。上書きすると以前のチップは失われます。</p>'+(gear||'装備できるチップを購入してください。')+'</section><div class="columns"><section class="panel"><h2>カード交換所</h2>'+trade+'</section><section class="panel"><h2>合言葉受付</h2><form onsubmit="redeem(this.elements.code.value);return false"><label>合言葉 <input name="code" autocomplete="off" maxlength="32"></label><button>カードを受け取る</button></form></section></div>';
}
function applyEquipment(u,owned){
 const part=chipById(owned.part);
 if(part&&compatible(part,u.id)){
  u.part=part;
  if(Object.hasOwn(attributes,part.effect))u.d[part.effect]=Math.min(255,u.d[part.effect]+part.value);
  if(part.effect==='exp')u.expRate=part.value;
  if(part.effect==='ap')u.regen=part.value;
 }
 u.item=chipById(owned.item);u.itemVersion=owned.itemVersion;
}
function chipResistance(target,move){
 const family=['resistImpact','resistBeam','resistShot','resistShot'][Math.floor(move.sfx/2)];
 return target.part&&target.part.effect===family?1-target.part.value:1;
}
async function spendItem(u){
 const item=u.item;
 if(!item||trialActive)return false;
 u.item=null;
 u.spentItemId=item.id;return true;
}
function drawItemCommand(){
 const units=life(teams[0]).filter(u=>u.item);
 if(!units.length)return;
 $('#orders').insertAdjacentHTML('afterend','<section class="panel"><h2>装備アイテム</h2><div class="buttons">'+units.map(u=>u.item.effect==='revive'?'<span>'+u.d.name+'：リザレクション（自動）</span>':btn(u.d.name+'：'+u.item.name,'useItem('+u.i+')')).join('')+'</div></section>');
}
async function useItem(index){
 const u=teams[0][index],item=u?.item;
 if(!item||!u.hp||busy||trialActive||result||item.effect==='revive')return;
 busy=true;
 try{
  if(await spendItem(u)){
   if(item.effect==='heal'||item.effect==='healAll'){
    const targets=item.effect==='healAll'?life(teams[0]):[u];
    for(const t of targets)t.hp=Math.min(t.d.hp,t.hp+Math.ceil(t.d.hp*item.value));
   }
   if(item.effect==='charge')u.ap+=item.value;
   if(item.effect==='evade')u.evadeRound=round;
   if(item.effect==='hit')u.hitRound=round;
   message=u.d.name+'が'+item.name+'を使用';logs.push(message);if(cupBattle)await saveCupRound(null);else await commitNormalMatch();
  }
 }finally{busy=false;render()}
}
async function reviveFallen(targets){
 for(const u of targets){
  if(u.hp===0&&u.item?.effect==='revive'&&await spendItem(u)){
   u.hp=u.d.hp;message=u.d.name+'がリザレクションで復活';logs.push(message);
  }
 }
}
