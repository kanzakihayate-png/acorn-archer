// 驗收面板。按 F2 或在網址加上 ?qa 開啟。開啟前不建立任何節點，只讀取 log.js 的記錄。
(()=>{
'use strict';
const L=window.AcornLog;
const tabs=[['summary','總覽'],['op','操作'],['ledger','帳本'],['run','戰局'],['stage','關卡'],['combat','戰鬥'],['enemy','敵方'],['draft','選卡'],['loot','抽選'],['error','錯誤'],['tools','工具']];
// 時間戳與流水號不是玩家資源，不放進可改的欄位。
const locked=new Set(['schemaVersion','regen','huntAt','legacyHuntAt','gearNext','accountXpOffset']);
const names={cmd:'操作',notice:'提示',change:'變動',start:'開局',end:'結束',wave:'開戰',room:'奇遇房',clear:'清場',open:'開門',cross:'過門',
  reinforce:'增援',subgroup:'第二批',boss:'首領登場',dead:'陣亡',revive:'復活',won:'通關',pause:'暫停',resume:'繼續',restore:'讀檔續玩',
  offer:'出卡',pick:'選卡',bargain:'契約判定',save:'存檔',script:'程式錯誤',promise:'未處理的拒絕',checkpoint:'檢查點作廢',
  shot:'出箭',hit:'命中',hurt:'受擊',hp:'生命',shield:'護盾',spawn:'生成',qa:'工具',warn:'預警',act:'出招',volley:'射擊',phase:'換階',
  drop:'戰後掉落',crate:'開箱',talent:'天賦抽卡',seal:'祈願',relic:'聖物祈願',rune:'符文掉落',dig:'遺跡挖掘'};
const ways={clock:'指針',bullet:'子彈',shard:'碎片',jump:'落地',touch:'碰觸'},results={shield:'護盾擋下',dodge:'閃避',hit:'扣血'},
  acts={shoot:'射擊',nova:'環射',jump:'跳躍',rush:'衝撞'};
const hidden=new Set(['seq','ms','ch','type','run','op','t','wave']);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clock=ms=>{const s=ms/1000;return String(Math.floor(s/60)).padStart(2,'0')+':'+(s%60).toFixed(1).padStart(4,'0')};
const signed=n=>(n>0?'+':'')+n;
const show=v=>Array.isArray(v)?(v.length<=8&&v.every(x=>typeof x!=='object')?v.join(',')||'無':v.length+' 項'):
  typeof v==='number'?+v.toFixed(4):v&&typeof v==='object'?'{…}':v;
const fields=e=>Object.entries(e).filter(([k,v])=>!hidden.has(k)&&v!==undefined&&v!=='')
  .map(([k,v])=>k+'='+show(v)).join('　');
const delta=c=>c.added?c.k+' 新增 '+c.v:c.d!==undefined?c.k+' '+signed(c.d)+' → '+c.v:c.k+' '+JSON.stringify(c.from)+' → '+JSON.stringify(c.to);
const brief={
  op:e=>e.type==='notice'?'「'+e.text+'」':e.cmd+'　'+(e.from||'—')+(e.to&&e.to!==e.from?' → '+e.to:'')+(e.wrote?'　已寫入':'')+
    (e.changes?'　變動 '+e.changes+' 項':'')+(e.notices?'　提示「'+e.notices.join('」「')+'」':'')+(e.status?'　⚠ '+e.status:'')+(e.threw?'　✖ '+e.threw:''),
  ledger:e=>'〔'+e.src+'〕'+e.changes.map(delta).join('，')+(e.claims?'　收據 '+e.claims.join(', '):'')+
    (e.zeros?'　新補 '+e.zeros.length+' 個值為 0 的欄位':''),
  run:e=>e.type==='start'?e.mode+'　第 '+e.stage+' 章'+(e.hard?' 困難':'')+(e.floor?'　通天塔 '+e.floor+' 層':'')+(e.resumed?'　續玩':'')+
      '　體力 −'+e.cost+'　種子 '+e.seed+(e.seeded?'（指定）':'')+'　攻 '+e.loadout?.atk+' 血 '+e.loadout?.hp:
    e.seconds===undefined?e.reason:e.reason+'　'+e.seconds+' 秒　'+e.wave+'/'+e.waves+'　受擊 '+e.hits+'　擊殺 '+e.kills+(e.revived?'　已復活':'')+
      (e.stars!==undefined?'　'+e.stars+' 星〔'+e.tests.map(ok=>ok?'✓':'✗').join('')+'〕門檻 '+e.limit+' / 受擊 '+e.hitLimit:'')+
      (e.gold!==undefined?'　金幣 +'+e.gold+'　經驗 +'+e.xp:'')+(e.forfeit?'　無收益':'')+(e.tooled?'　用過工具':''),
  combat:e=>e.type==='shield'?(e.why==='regrow'?'長回來了':'學到護盾'):e.type==='hit'?e.src+' → '+e.to+'#'+e.id+'　'+(e.crit?'暴擊 ':'')+e.amount+(e.added?'（含加傷 '+show(e.added)+'）':'')+
      '　敵血 '+e.hpBefore+' → '+Math.max(0,e.hp)+(e.hp<=0?'　擊殺':''):
    e.type==='shot'?'第 '+e.n+' 發 → '+e.to+'#'+e.id+'　攻 '+e.attack+'　'+e.arrows.map(q=>(q.echo?'回音 ':q.crit?'暴擊 ':'')+show(q.power)).join('、')+
      '　擲 '+e.rolls.map(show).join('、')+(e.mods.length?'　〔'+e.mods.join(',')+'〕':''):
    e.type==='hurt'?(ways[e.by]||e.by)+(e.from?'（'+e.from+'#'+e.id+'）':'')+'　'+e.amount+'　'+results[e.result]+
      (e.result==='hit'?' −'+e.loss+(e.guard?'（減免 '+e.guard+'）':'')+'　血 '+e.hpBefore+' → '+e.hp:'')+(e.roll!==undefined?'　閃避擲 '+show(e.roll)+' / '+show(e.chance):'')+'　無敵 '+e.inv+' 秒':
    e.src+'　'+signed(e.hp-e.hpBefore)+'　血 '+e.hpBefore+' → '+e.hp+' / '+e.maxHp,
  enemy:e=>e.name+'#'+e.id+'　'+(e.type==='phase'?'血 '+e.hp+' / '+e.maxHp+'　門檻 '+show(e.at*100)+'%':
    e.type==='volley'?e.count+' 發'+(e.left?'　連射還剩 '+e.left+' 波':''):
    (acts[e.act]||e.act)+(e.type==='warn'?'　第 '+(e.step+1)+'/'+e.moves.length+' 招'+(e.second?'　二階':'')+'　前搖 '+show(e.tell)+' 秒'+(e.count?'　'+e.count+' 發':''):
      '　下次冷卻 '+show(e.cool)+' 秒'+(e.roll!==undefined?'（擲 '+show(e.roll)+'）':'')+(e.duration?'　位移 '+show(e.duration)+' 秒':'')+(e.repeat?'　連射 '+e.repeat+' 波':''))),
  loot:e=>e.type==='talent'?'第 '+(e.n+1)+' 抽　金幣 −'+e.cost+'　卡 '+e.card+'　擲 '+e.rolls.map(show).join('、'):
    e.type==='relic'?e.id+'　碎片 +'+e.amount+(e.guarantee?'　保障':'')+(e.extra?'　'+e.extra.field+' +'+e.extra.amount:''):
    e.type==='seal'?e.id+(e.first?'　新印記':'　碎片 +1')+'　擲 '+show(e.roll)+' / '+e.weight+'　機率 '+show(e.odds*100)+'%':
    e.type==='rune'?'第 '+e.stage+' 章　'+e.runes.length+' 顆　'+e.runes.join('、'):
    e.type==='dig'?'第 '+(e.at+1)+' 格　'+e.tile+(e.fresh?'　新的一盤':'')+(e.awards.length?'　獎勵 '+e.awards.map(a=>a[0]+' 品級 '+a[1]).join('、'):''):
    e.pool+(e.pay?'　'+e.pay:'')+'　部位 '+e.slot+'　品質 '+e.grade+(e.better?'　已換上':'')+(e.forced?'　保底觸發'+(e.why==='first'?'（首勝）':''):'')+
      (e.roll!==undefined?'　擲 '+show(e.roll)+' / '+show(e.odds):'')+'　保底 '+e.streak[0]+' → '+e.streak[1]+' / '+e.pity
};
let root=null,tab='summary',filter='',dirty=true,shown='',message='';
const open=new Set();
const stamp=()=>new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function save(name,text,type){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([text],{type}));
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
// keep 另外在瀏覽器裡留一份，下載被擋掉或取消時還能取回。
// 只留最早的那一份：連續匯入或重置時，原本的存檔不會被中間的檔蓋掉。還原或刪除後才會再留新的。
const spare=()=>L.host.key+'.qa-backup';
const drop=()=>{localStorage.removeItem(spare());localStorage.removeItem(spare()+'-at')};
function backup(keep){
  const raw=localStorage.getItem(L.host.key);
  if(!raw)return;
  if(keep&&localStorage.getItem(spare())===null){
    localStorage.setItem(spare(),raw);
    localStorage.setItem(spare()+'-at',new Date().toISOString());
  }
  save('acorn-save-'+stamp()+'.json',raw,'application/json');
}
// 戰鬥台。敵人與升級卡的清單是畫出分頁當時的，換關後再點一次分頁更新。
const benchNames={god:'無敵',calm:'敵人停手',clear:'清場',level:'升一級',spawn:'生成',learn:'學會'};
function bench(){
  const info=L.host.bench('info'),seed=L.nextSeed,unit=root.querySelector('[data-unit]')?.value,card=root.querySelector('[data-card]')?.value;
  const pick=(list,chosen)=>list.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===chosen?' selected':'')+'>'+esc(label)+'</option>').join('');
  const flip=id=>'<button data-do="'+id+'" aria-pressed="'+!!info[id]+'"'+(info[id]?' class="on"':'')+'>'+benchNames[id]+'</button>';
  return '<h4>戰鬥</h4><div class="qaRow"><input type="number" data-seed min="0" max="4294967295" step="1" value="'+(seed??'')+'" aria-label="下一局種子"><button data-do="seed">指定下一局種子</button></div>'+
    '<p class="qaEmpty">'+(seed===undefined?'沒有指定，下一局用隨機種子。':'下一局新開的主線或通天塔用 '+seed+'，用過就清掉；欄位留空再按一次可取消。')+
    '種子寫在戰局分頁開局那一筆。同一個種子的出怪與出卡擲值相同，操作時機不同，結果仍會不同。</p>'+
    (info?'<div class="qaRow">'+flip('god')+flip('calm')+'<button data-do="clear">清場</button>'+(info.levels?'<button data-do="level">升一級</button>':'')+'</div>'+
      '<div class="qaRow"><select data-unit aria-label="敵人">'+pick(info.units.map(name=>[name,name]),unit)+'</select><button data-do="spawn">生成</button></div>'+
      '<div class="qaRow"><select data-card aria-label="升級卡">'+pick(info.cards,card)+'</select><button data-do="learn">學會</button></div>'+
      '<p class="qaEmpty">無敵：不再受擊。敵人停手：不再起新招，已經出手的子彈與碰觸仍會扣血。清場：場上敵人直接移除，不算擊殺也不給經驗；限時關的進度照時間走。'+
      '生成：再生一隻這一關編成裡的敵人。升一級：補滿這一級的經驗，選卡在清場後出現。學會：直接學一張現在抽得到的升級卡。'+
      '兩個開關不進續玩存檔。用過工具的那一局照常結算，戰局記錄會標示。清單是這一關的，換關後再點一次「工具」更新。</p>':
      '<p class="qaEmpty">無敵、敵人停手、清場、生成、升一級、學會要進入戰鬥後才出現。</p>');
}
// 快捷工具只保存測試人員的選擇。實際帳號變動一律經過 edit。
const {equipment,campaign:{stages}}=ACORN_TABLES;
const {runeDrops,energy}=ACORN_OPERATIONS;
const runes=[...RuneInventory.catalog].filter(([,r])=>!r.legacy);
const supplies=[
  // 欄位、名稱、圖示、單次增加量、一鍵補給目標
  ['gold','金幣','coin',10000,100000],['gems','寶石','gem',1000,10000],['energy','體力','bolt',energy.cap,energy.cap],
  ['keys','寶箱鑰匙','crateKey',10,100],['dewKeys','晨露鑰匙','dewKey',10,100],['duskKeys','暮星鑰匙','duskKey',10,100],
  ['wishStones','祈願石','star',10,100],['signItem125','遺跡鏟','shovel',5,50],['scrolls','強化卷軸','scroll',100,1000],
  ['signItem147','應許遺跡鏟','promiseShovel',5,50],
  ['potions','復活藥水','potion',10,30],['aurora','極光晶','aurora',1000,10000]
];
const itemNames=new Map([...supplies.map(([key,name])=>[key,name]),...Object.entries(L.host.signNames)]);
const wallet=(d,k)=>Object.hasOwn(L.host.signNames,k)?d.signItems:d;
const held=(d,k)=>wallet(d,k)[k]??0;
function grant(d,k,value){
  wallet(d,k)[k]=value;
  if(k==='energy')d.regen=Date.now();
}
const groups=[['items','道具','bag'],['stage','通關','map'],['gear','裝備','bow'],['rune','符文','ruinKey']];
let group='items';
const picks={item:'gold',amount:'100',chapter:'1',mode:'N',stars:'3',slot:'0',grade:String(equipment.grades.length-1),
  copies:'1',rune:runes[0][0],runeGrade:'0'};
const icon=k=>ARTICONS[k]||'';
const number=n=>n.toLocaleString('en-US');
const pick=(id,label,options)=>`<select data-pick="${id}" aria-label="${label}">${options.map(([key,name])=>
  `<option value="${esc(key)}"${String(key)===picks[id]?' selected':''}>${esc(name)}</option>`).join('')}</select>`;
const countInput=(id,max)=>`<input type="number" data-pick="${id}" aria-label="數量" min="1" max="${max}" step="1" value="${esc(picks[id])}">`;
const indexed=list=>list.map((name,i)=>[i,name]);
function quickBody(data){
  if(group==='items'){
    const tiles=supplies.slice(0,9).map(([k,name,art,amount])=>
      `<button data-do="give:${k}" title="${name}，持有 ${number(held(data,k))}">${icon(art)}<span>${name}<b>+${number(amount)}</b></span></button>`).join('');
    return `<div class="qaTiles">${tiles}</div><div class="qaRow">
      ${pick('item','指定道具',[...itemNames].map(([k,name])=>[k,name+'（'+number(held(data,k))+'）']))}
      ${countInput('amount',99999999)}<button data-do="give">給予</button></div>`;
  }
  if(group==='stage'){
    const options=stages.map(({id,name})=>[id,'第 '+id+' 章　'+name]);
    return `<div class="qaRow">${pick('chapter','主線章節',options)}${pick('mode','難度',[['N','普通'],['H','困難']])}</div>
      <div class="qaRow">${pick('stars','通關星數',indexed(['0 星','1 星','2 星','3 星']))}
      <button data-do="pass">只通這章</button><button data-do="through">通關至此</button></div>
      <small>通關至困難會一併補齊普通。保留較高星數，獎勵留待手動領取。</small>`;
  }
  if(group==='gear'){
    return `<div class="qaRow">${pick('slot','裝備部位',indexed(equipment.slots.map(s=>s.name)))}
      ${pick('grade','裝備品質',indexed(equipment.grades))}</div>
      <div class="qaRow">${countInput('copies',99)}<button data-do="gearBag">放入背包</button>
      <button data-do="gearWear">取得並穿上</button></div>
      <div class="qaRow"><button data-do="gearSet">穿上整套</button><small>整套每部位 1 件，舊裝留在背包。</small></div>`;
  }
  const options=runes.map(([id,r])=>[id,runeDrops.pools[r.type].name+' · '+r.name]);
  return `<div class="qaRow">${pick('rune','指定符文',options)}${pick('runeGrade','符文品質',indexed(runeDrops.grades))}</div>
    <div class="qaRow"><button data-do="runeBag">取得符文</button><button data-do="runeKit">符文＋5 把遺跡鏟</button></div>
    <small>已持有 ${data.runeBag.length} 枚。取得首枚後可進入符文遺跡。</small>`;
}
function quickPanel(data){
  const tabs=groups.map(([id,label,art])=>`<button data-quick="${id}" aria-pressed="${group===id}">${icon(art)}${label}</button>`).join('');
  return `<section class="qaQuick"><div class="qaActions">
    <button data-do="supply" title="${supplies.map(([,name,,,target])=>name+' '+number(target)).join('、')}">一鍵補給</button>
    <button data-do="unlock" title="普通與困難全部通關，保留原有星數">全章通關</button>
    <button data-do="gearMax" title="穿上最高品質裝備並強化至滿階">滿階套裝</button></div>
    <div class="qaTabs">${tabs}</div>${quickBody(data)}</section>`;
}
function passChapter(d,map,mode,stars){
  const key=map.id+mode,limit=map.mode==='timed'?map.time:map.count;
  if(!d.clears.includes(key))d.clears.push(key);
  d.bestProgress[key]=Math.max(d.bestProgress[key]||0,limit);
  d.milestones[key]=Math.max(d.milestones[key]||0,Math.floor(limit/L.host.progressStep(map)));
  d.stars[key]=Math.max(d.stars[key]||0,stars);
}
function quickAction(what){
  if(L.host.busy()){message='戰鬥中無法修改帳號';return}
  if(what==='supply'){
    const missing=supplies.filter(([k,,,,target])=>held(L.host.data,k)<target);
    if(!missing.length){message='已完成：所有補給都已足夠';return}
    return edit('補足 '+missing.length+' 種道具',d=>{
      for(const [k,,,,target] of missing)grant(d,k,target);
    });
  }
  if(what==='give'||what.startsWith('give:')){
    const tile=supplies.find(([k])=>what==='give:'+k);
    const key=tile?tile[0]:picks.item,amount=tile?tile[3]:Number(picks.amount);
    const next=held(L.host.data,key)+amount;
    if(!itemNames.has(key)||!Number.isSafeInteger(amount)||amount<1||amount>99999999||!Number.isSafeInteger(next)){
      message='請輸入 1 至 99,999,999 的整數，總量不可超出上限';return;
    }
    return edit(itemNames.get(key)+' +'+number(amount)+'，現有 '+number(next),d=>grant(d,key,next));
  }
  if(['pass','through','unlock'].includes(what)){
    const all=what==='unlock',single=what==='pass',chapter=Number(picks.chapter);
    const stars=all?0:Number(picks.stars),hard=picks.mode==='H';
    const maps=stages.filter(m=>all||(single?m.id===chapter:m.id<=chapter));
    const modes=all||hard&&!single?'NH':picks.mode;
    const label=all?'解鎖全部章節':(single?'通關':'通關至')+(hard?'困難':'普通')+'第 '+chapter+' 章 · '+stars+' 星';
    return edit(label,d=>{
      for(const map of maps)for(const mode of modes)passChapter(d,map,mode,stars);
    });
  }
  if(what==='gearMax')return edit('穿上滿階套裝',d=>{
    const grade=equipment.grades.length-1;
    equipment.slots.forEach((_,slot)=>{
      const owned=d.gearItems.find(item=>item.slot===slot&&item.grade===grade);
      if(owned)GrowthMath.wearGear(d,owned);
      else GrowthMath.receiveGear(d,slot,grade,'qa',true);
      d.gear[slot]=GrowthMath.forgeCosts.length;
    });
  });
  if(['gearBag','gearWear','gearSet'].includes(what)){
    const slot=Number(picks.slot),grade=Number(picks.grade),set=what==='gearSet',wear=what!=='gearBag';
    const copies=set?1:Number(picks.copies);
    if(!Number.isInteger(copies)||copies<1||copies>99){message='裝備數量請填 1 至 99 的整數';return}
    const label=equipment.grades[grade]+(set?'整套':equipment.slots[slot].name+' × '+copies);
    return edit((wear?'取得並穿上 ':'取得 ')+label,d=>{
      const slots=set?equipment.slots.map((_,i)=>i):[slot];
      for(const i of slots)for(let j=0;j<copies;j++)GrowthMath.receiveGear(d,i,grade,'qa',wear&&j===0);
    });
  }
  if(what==='runeBag'||what==='runeKit'){
    const id=picks.rune,grade=Number(picks.runeGrade),kit=what==='runeKit';
    return edit('取得 '+runeDrops.grades[grade]+RuneInventory.catalog.get(id).name+(kit?' 和 5 把遺跡鏟':''),d=>{
      RuneInventory.receive(d,id,grade,'qa');
      if(kit)grant(d,'signItem125',held(d,'signItem125')+5);
    });
  }
}
function tools(){
  const {data}=L.host,chosen=root.querySelector('[data-field]')?.value,amount=root.querySelector('[data-amount]')?.value??'100';
  const options=Object.keys(data).filter(k=>Number.isSafeInteger(data[k])&&!locked.has(k)).sort()
    .map(k=>'<option value="'+k+'"'+(k===(chosen||'gold')?' selected':'')+'>'+k+'（'+data[k]+'）</option>').join('');
  const status=message?(message.startsWith('已完成')?'qaDone':'qaWarn'):'qaEmpty';
  const feedback='<p class="qaFeedback '+status+'" role="status">'+esc(message||(L.host.busy()?'戰鬥中暫停帳號修改':'快捷操作會寫入目前存檔，並返回大廳。'))+'</p>';
  const voyage=L.host.page()==='island'?'<div class="qaRow"><button data-do="island">海島探寶 · 資源與指定轉盤</button></div>':
    '<div class="qaRow"><button data-do="arenaTickets">競技場門票 +10</button><button data-do="arenaTokens">兌換券 +60,000</button></div>';
  return voyage+feedback+(L.host.busy()?'':quickPanel(data))+bench()+'<h4>改存檔數值</h4><div class="qaRow"><select data-field aria-label="欄位">'+options+'</select>'+
    '<input type="number" data-amount step="1" value="'+esc(amount)+'" aria-label="數量"><button data-do="add">加上</button><button data-do="set">設為</button></div>'+
    '<p class="qaEmpty">列出存檔最上層的整數欄位，括號內是目前的值。結果不會低於 0。改完回到大廳，並以來源 qa 記進帳本。戰鬥中不能改。</p>'+
    '<h4>存檔</h4><div class="qaRow"><button data-do="saveOut">下載存檔</button><button data-do="saveIn">匯入存檔</button><button data-do="reset">重置存檔</button></div>'+
    '<p class="qaEmpty">匯入與重置會先下載目前的存檔當備份，再重新載入頁面。瀏覽器裡另留最早被取代的那一份（'+esc(spare())+'），還原或刪除後才會再留新的。戰鬥中不能用。</p>'+
    (localStorage.getItem(spare())===null?'':'<div class="qaRow"><span>留有 '+esc((localStorage.getItem(spare()+'-at')||'時間不明').replace('T',' ').slice(0,19))+'（UTC）的備份</span><button data-do="spareBack">還原備份</button><button data-do="spareDrop">刪除備份</button></div>');
}
// 把存檔換成 text 再重新載入，null 表示刪除。備份或寫入失敗時原本的存檔不動。
// restoring 是把瀏覽器裡留的那份換回來：目前的存檔只下載，換成功後清掉那一份。
function replace(text,restoring){
  const had=localStorage.getItem(spare())!==null;
  try{
    backup(!restoring);
    if(text===null)localStorage.removeItem(L.host.key);
    else localStorage.setItem(L.host.key,text);
  }catch(error){
    // 這一次才留的備份跟著收掉，之後還原才不會拿到不是真正被取代的那一份。
    if(!had&&!restoring)try{drop()}catch{}
    message='備份或寫入失敗，存檔沒有變動：'+(error?.message||error);return;
  }
  // 存檔已經換好。留的那一份清不掉時就留著，不影響換回來的存檔。
  if(restoring)try{drop()}catch{}
  // 先讓備份的下載送出，再重新載入。
  setTimeout(()=>location.reload(),800);
}
// 改帳號資料一律當成一次操作來記，帳本來源會是 qa。
function edit(label,mutate){
  const ok=L.op('qa:'+label,()=>L.host.edit(mutate));
  message=ok?'已完成：'+label:'沒有改動。戰鬥中請先回大廳；若是儲存失敗，遊戲畫面會有提示。';
  return ok;
}
function act(what){
  if(what==='island'){toggle();document.querySelector('.isMain:not([inert]) .isQA')?.click();return}
  const field=root.querySelector('[data-field]').value,n=Math.trunc(Number(root.querySelector('[data-amount]').value));
  message='';
  if(what==='add'||what==='set'){
    if(!Number.isSafeInteger(n)){message='請輸入整數';return}
    edit((what==='add'?'加上 ':'設為 ')+field+' '+n,draft=>{
      draft[field]=Math.max(0,what==='add'?draft[field]+n:n);
      // 體力從現在起算回復，否則會被舊的起算時間立刻補回來。
      if(field==='energy')draft.regen=Date.now();
    });
  }else if(what==='arenaTickets'||what==='arenaTokens'){
    const ticket=what==='arenaTickets',k=ticket?'signItem116':'signItem139';
    edit(ticket?'競技場門票 +10':'競技場兌換券 +60,000',d=>{
      d.signItems??={};d.signItems[k]=(d.signItems[k]||0)+(ticket?10:60000);
    });
  }else if(what==='saveOut')backup();
  else if(what==='seed'){
    const text=root.querySelector('[data-seed]').value.trim(),seed=Number(text);
    if(!text)L.nextSeed=undefined;
    else if(Number.isInteger(seed)&&seed>=0&&seed<=4294967295)L.nextSeed=seed;
    else message='種子要是 0 到 4294967295 的整數';
  }else if(benchNames[what]){
    const box=what==='spawn'?root.querySelector('[data-unit]'):what==='learn'?root.querySelector('[data-card]'):null,arg=box?.value;
    const label=benchNames[what]+(box?' '+(box.selectedOptions[0]?.textContent||''):'');
    message=L.op('qa:'+label,()=>L.host.bench(what,arg))?'已完成：'+label:'這時候不能用：'+label+'。清場與生成要在交戰中；清單換關後請再點一次「工具」更新。';
  }
  else if(what==='spareDrop'){if(confirm('刪除瀏覽器裡留的那份備份？刪除後無法取回。'))drop()}
  else if(L.host.busy())message='戰鬥中不能匯入或重置，請先回大廳。';
  else if(what==='saveIn')root.querySelector('input[type=file]').click();
  else if(what==='spareBack'){
    // 畫面上的按鈕可能是舊的，備份已經被別的分頁還原或刪掉。
    const gone='備份已經不在了，存檔沒有變動。';
    if(localStorage.getItem(spare())===null)message=gone;
    else if(confirm('用瀏覽器裡留的備份取代目前的存檔並重新載入？目前的存檔會先下載。')){
      // 確認視窗開著的時候別的分頁可能動過備份，按下確定後才讀。
      const kept=localStorage.getItem(spare());
      if(kept===null)message=gone;
      else replace(kept,true);
    }
  }
  else if(what==='reset'){if(confirm('刪除這個瀏覽器裡的橡果存檔並重新載入？目前的存檔會先下載備份。'))replace(null)}
  else quickAction(what);
}
async function load(file){
  if(L.host.busy()){message='戰鬥中不能匯入或重置，請先回大廳。';shown='';dirty=true;render();return}
  const text=await file.text();
  let next=null;
  try{next=JSON.parse(text)}catch{}
  // 早期存檔沒有專案欄位，遊戲開啟時會自行轉換；寫了別的專案才擋下。
  if(!next||typeof next!=='object'||Array.isArray(next)||(Object.hasOwn(next,'projectId')&&next.projectId!==ACORN_PROJECT.id)){
    message='這不是橡果的存檔，沒有匯入。';shown='';dirty=true;render();return;
  }
  if(!confirm('用「'+file.name+'」取代這個瀏覽器裡的存檔並重新載入？目前的存檔會先下載備份。'))return;
  replace(text);
  shown='';dirty=true;render();
}

function rows(ch){
  const line=e=>(e.run?'局'+e.run+' ':'')+(e.t!==undefined?e.t.toFixed(1)+'s 第'+e.wave+'關 ':'')+(e.op&&ch!=='op'?'#'+e.op+' ':'')+(brief[ch]||fields)(e);
  // 篩選同時比對原始欄位和畫面上那一行，輸入「暴擊」或「胡蜂#3」也找得到。
  const list=L.entries(ch).filter(e=>!filter||(JSON.stringify(e)+(names[e.type]||'')+line(e)).includes(filter)).slice(-300).reverse();
  if(!list.length)return '<p class="qaEmpty">還沒有記錄</p>';
  return list.map(e=>'<details data-seq="'+e.seq+'"'+(open.has(e.seq)?' open':'')+'><summary><i>'+e.seq+'</i><time>'+clock(e.ms)+'</time><b>'+
    esc(names[e.type]||e.type)+'</b><span>'+esc(line(e))+'</span></summary><pre>'+esc(JSON.stringify(e,null,1))+'</pre></details>').join('');
}
// 開箱與戰後掉落依池統計，對照配表機率。保底觸發的那幾次不算進實際比例。
// ponytail: 只算還留在記錄裡的筆數（抽選分類保留 2,000 筆），要更長的統計時改成記錄當下累計。
function lootStats(){
  const by={};
  for(const e of L.entries('loot'))if(e.streak){
    const key=e.pool+(e.stage?' 第 '+e.stage+' 章'+(e.hard?'困難':'普通'):'');
    const p=by[key]||(by[key]={n:0,forced:0,free:0,high:0});
    p.n++;p.odds=e.odds/(e.type==='drop'?100:1);
    if(e.forced)p.forced++;
    else{p.free++;if(e.roll<e.odds)p.high++}
  }
  const pct=n=>(n*100).toFixed(1)+'%';
  const body=Object.entries(by).map(([key,p])=>'<tr><td>'+esc(key)+'</td><td>'+p.n+'</td><td>'+p.forced+'</td><td>'+p.high+' / '+p.free+'</td><td>'+
    (p.free?pct(p.high/p.free):'—')+'</td><td>'+pct(p.odds)+'</td></tr>').join('');
  return body?'<h4>開箱與掉落統計</h4><table class="qaLoot"><tr><th>池</th><th>次數</th><th>保底觸發</th><th>擲出高品質</th><th>實際</th><th>配表</th></tr>'+body+'</table>':'';
}
function summary(){
  const channels=Object.keys(L.caps).map(ch=>{
    const n=L.entries(ch).length;
    return '<label><input type="checkbox" data-channel="'+ch+'"'+(L.on(ch)?' checked':'')+'>'+esc(tabs.find(t=>t[0]===ch)?.[1]||ch)+
      '<small>'+n+' / '+L.caps[ch]+'</small></label>';
  }).join('');
  const counts=Object.entries(L.counts).sort().map(([k,n])=>'<tr><td>'+esc(k)+'</td><td>'+n+'</td></tr>').join('');
  const sums=Object.entries(L.sums).sort().map(([k,by])=>{
    const total=Object.values(by).reduce((a,b)=>a+b,0);
    return '<tr><td>'+esc(k)+'</td><td>'+signed(total)+'</td><td>'+Object.entries(by).map(([src,n])=>
      '<span'+(src==='unattributed'?' class="qaWarn"':'')+'>'+esc(src)+' '+signed(n)+'</span>').join(' ')+'</td></tr>';
  }).join('');
  return '<h4>分類開關與保留筆數</h4><div class="qaChannels">'+channels+'</div>'+
    '<h4>各事件累計</h4><table>'+(counts||'<tr><td>還沒有記錄</td></tr>')+'</table>'+
    '<h4>存檔數值的累計變動（依來源）</h4><table>'+(sums||'<tr><td>還沒有變動</td></tr>')+'</table>'+
    '<p class="qaEmpty">來源寫 unattributed 表示這筆變動對不到任何操作、結算或計時。</p>';
}
function render(){
  if(!root||root.hidden||!dirty)return;
  dirty=false;
  // 工具分頁有正在輸入的欄位，只有切換分頁或執行動作後才重畫。
  if(tab==='tools'&&shown==='tools'&&!!root.querySelector('.qaQuick')===!L.host.busy())return;
  const body=root.querySelector('.qaBody'),top=body.scrollTop;
  for(const b of root.querySelectorAll('[data-tab]'))b.classList.toggle('on',b.dataset.tab===tab);
  body.innerHTML=tab==='summary'?summary():tab==='tools'?tools():(tab==='loot'?lootStats():'')+rows(tab);
  root.querySelector('input[type=search]').hidden=tab==='summary'||tab==='tools';
  body.scrollTop=top;shown=tab;
}
const download=()=>save('acorn-log-'+stamp()+'.jsonl',L.export(),'application/x-ndjson');
function build(){
  const style=document.createElement('style');
  // 寬螢幕只佔遊戲畫面右側的空白，窄螢幕才蓋在遊戲上。
  style.textContent=`#qa{position:fixed;top:0;right:0;bottom:0;width:min(100vw,max(340px,calc((100vw - var(--board,360px))/2)));z-index:9999;display:flex;flex-direction:column;
    background:#15120f;color:#e8e0d2;font:12px/1.5 ui-monospace,Consolas,"Noto Sans TC",monospace;border-left:1px solid #4a4037;user-select:text}
  #qa[hidden]{display:none}
  #qa *{box-sizing:border-box}
  #qa header{display:flex;gap:6px;align-items:center;padding:6px 8px;background:#231d18}
  #qa header b{flex:1;font-size:13px}
  #qa button{font:inherit;color:inherit;background:#3a3029;border:1px solid #5b4e43;border-radius:4px;padding:2px 8px;cursor:pointer}
  #qa button.on{background:#c98a2b;border-color:#c98a2b;color:#15120f}
  #qa nav{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px}
  #qa input[type=search]{margin:0 8px 6px;padding:3px 6px;font:inherit;color:inherit;background:#0e0c0a;border:1px solid #4a4037;border-radius:4px}
  #qa .qaBody{flex:1;overflow:auto;padding:0 8px 12px}
  #qa details{border-bottom:1px solid #2c251f}
  #qa summary{display:flex;gap:6px;padding:2px 0;cursor:pointer;list-style:none}
  #qa summary i{color:#8d8171;font-style:normal;min-width:34px;text-align:right}
  #qa summary time{color:#8d8171}
  #qa summary b{color:#f0c36b;white-space:nowrap}
  #qa summary span{flex:1;word-break:break-all}
  #qa pre{margin:0 0 6px 40px;padding:6px;background:#0e0c0a;white-space:pre-wrap;word-break:break-all}
  #qa h4{margin:10px 0 4px;color:#f0c36b}
  #qa table{border-collapse:collapse;width:100%}
  #qa td{border-bottom:1px solid #2c251f;padding:1px 6px 1px 0;vertical-align:top}
  #qa .qaChannels{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px}
  #qa .qaChannels small,#qa .qaEmpty{color:#8d8171}
  #qa .qaChannels small{margin-left:6px}
  #qa .qaWarn{color:#ff8a6b}
  #qa .qaDone{color:#9fd68b}
  #qa .qaRow{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  #qa select,#qa input[type=number]{font:inherit;color:inherit;background:#0e0c0a;border:1px solid #4a4037;border-radius:4px;padding:3px 6px}
  #qa select{flex:1;min-width:150px}
  #qa input[type=number]{width:96px}
  #qa .qaFeedback{position:sticky;top:0;z-index:2;padding:5px 3px;background:#15120f;min-height:28px;margin:0;overflow-wrap:anywhere}
  #qa .qaQuick{display:grid;gap:9px;padding:9px;background:#241f1a;border:1px solid #504235;border-radius:9px;font-family:var(--print)}
  #qa .qaQuick button{border-radius:6px;min-height:32px;padding:4px 7px;font-weight:700}
  #qa .qaQuick .icon{width:21px;height:21px}
  #qa .qaActions,#qa .qaTiles,#qa .qaTabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
  #qa .qaActions button{color:#ffe1a4;background:#503820;border-color:#866036}
  #qa .qaTabs{grid-template-columns:repeat(4,minmax(0,1fr));border-bottom:1px solid #4a4037;gap:2px}
  #qa .qaTabs button{gap:3px;padding:3px 0 6px;background:transparent;border:0;border-radius:0;color:#c3b7a7}
  #qa .qaTabs [aria-pressed=true]{color:#ffcf77;box-shadow:0 2px #f2b34c}
  #qa .qaTiles button{justify-content:flex-start;gap:5px;text-align:left;line-height:1.35;background:#302922;padding:5px}
  #qa .qaTiles .icon{width:25px;height:25px}
  #qa .qaTiles b{display:block;color:#ffcf77;font-variant-numeric:tabular-nums}
  #qa .qaQuick .qaRow button{background:#235446;border-color:#478f71}
  #qa .qaQuick button:hover{filter:brightness(1.25)}
  #qa .qaQuick select{flex:1 1 0;min-width:0}
  #qa .qaQuick select:first-child{flex:1.65}
  #qa .qaQuick input,#qa .qaQuick select{height:32px}
  #qa .qaQuick input[type=number]{width:73px}
  #qa .qaQuick small{font-size:12px;color:#c5b69f}
  #qa .qaQuick .qaRow small{flex:1}
  #qa .qaQuick button:focus-visible{outline:2px solid #ffcf77;outline-offset:0}`;
  root=document.createElement('aside');
  root.id='qa';
  root.setAttribute('aria-label','驗收記錄');
  root.innerHTML='<header><b>驗收記錄</b><button data-do="export">匯出</button><button data-do="wipe">清除</button><button data-do="close" aria-label="關閉">✕</button></header>'+
    '<nav>'+tabs.map(([id,label])=>'<button data-tab="'+id+'">'+label+'</button>').join('')+'</nav>'+
    '<input type="search" placeholder="篩選，例如 gold、forge、wave" aria-label="篩選記錄"><div class="qaBody"></div>'+
    '<input type="file" accept=".json,application/json" hidden>';
  root.addEventListener('click',e=>{
    // 點面板後把焦點還給遊戲，方向鍵與空白鍵才會繼續作用。正在打字的欄位除外。
    const held=document.activeElement;
    if(root.contains(held)&&!held.matches('input:not([type=checkbox]),select'))held.blur();
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.tab){tab=b.dataset.tab;message='';root.querySelector('.qaBody').scrollTop=0}
    else if(b.dataset.quick){group=b.dataset.quick;message='';root.querySelector('.qaBody').scrollTop=0}
    else if(b.dataset.do==='export')return download();
    else if(b.dataset.do==='wipe'){L.clear();open.clear()}
    else if(b.dataset.do==='close')return toggle();
    else act(b.dataset.do);
    shown='';dirty=true;render();
  });
  root.addEventListener('input',e=>{
    if(e.target.type==='search'){filter=e.target.value.trim();dirty=true;render()}
    if(e.target.dataset.pick)picks[e.target.dataset.pick]=e.target.value;
  });
  root.addEventListener('change',e=>{
    const ch=e.target.dataset.channel;
    if(ch){L.toggle(ch,e.target.checked);dirty=true;render()}
    else if(e.target.type==='file'&&e.target.files[0]){load(e.target.files[0]);e.target.value=''}
  });
  root.addEventListener('toggle',e=>{
    const seq=Number(e.target.dataset?.seq);
    if(seq)open[e.target.open?'add':'delete'](seq);
  },true);
  // 在面板的輸入框打字不觸發遊戲的快捷鍵與移動。放開按鍵一律放行，遊戲才收得到。
  root.addEventListener('keydown',e=>{if(e.key!=='F2'&&e.target.matches('input,select,button,summary'))e.stopPropagation()});
  document.head.append(style);
  document.body.append(root);
  L.listen(()=>{dirty=true});
  setInterval(render,500);
}
function toggle(){
  if(!root)build();
  else root.hidden=!root.hidden;
  if(!root.hidden)shown='';
  dirty=true;render();
}
addEventListener('keydown',e=>{if(e.key==='F2'&&!e.repeat){e.preventDefault();toggle()}});
const requested=new URLSearchParams(location.search).get('qa');
if(requested==='tools')tab='tools';
if(requested!==null)toggle();
window.AcornQA={toggle};
})();
