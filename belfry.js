// 通天塔沿用 belfry.best 的逐層通關秒數。舊存檔可以從組內下一層接著打。
'use strict';
window.createBelfry=function({data,I,B,btn,medal,dialog,play,home,fight,clock,reportButtons,fmt=String,taskEvent,taskKills,notice,pageId},platform){
  const {skills:{companions:cast},challenges:{access,tower:{limit,groupSize,groups,termRules}}}=window.ACORN_TABLES;
  const skill=id=>window.PERKS.find(p=>p.id===id);
  data.belfry??={best:[]};
  data.belfry.best??=[];
  const cleared=()=>Math.min(limit,data.belfry.best.length);
  const groupOf=n=>Math.floor((n-1)/groupSize);
  const next=()=>Math.min(limit,cleared()+1);
  const range=(lo,hi)=>lo===hi?'第 '+lo+' 層':'第 '+lo+'～'+hi+' 層';
  const typeName=type=>type===2?'首領':type===1?'一般':'特殊';
  const ticketKey='signItem'+access.ticketId;
  // 12/20 實機 072 顯示免費次數於 UTC 00:00 刷新。暫按補足基礎張數，保留超額。
  function tickets(d=data){
    const day=new Date(platform.clock.now()).toISOString().slice(0,10),prev=d.towerEntry,held=d.signItems?.[ticketKey]??0;
    const reset=!prev||day>prev.day,bought=reset?0:prev.bought;
    return {day,bought,count:reset?Math.max(held,access.towerDaily):held,
      price:access.prices[bought],blocked:prev?.day>day};
  }
  // 門票也可由首通及簽到取得。若在跨日後第一次入帳，先完成當日回復，再加本次獎勵。
  function grantHeld(d,key,count){
    d.signItems??={};
    let held=d.signItems[key]??0;
    if(key===ticketKey){
      const {day,bought,count:available,blocked}=tickets(d);
      if(!blocked)d.towerEntry={day,bought};
      held=available;
    }
    if(!Number.isSafeInteger(held+count))return false;
    d.signItems[key]=held+count;
    return true;
  }
  function changeTicket(quote,buy){
    return platform.transact(buy?{gems:-quote.price}:{},{mutate:d=>{
      const now=tickets(d);
      if(now.blocked||quote.day!==now.day||quote.bought!==now.bought||
        (buy?!now.price||now.price!==quote.price:now.count<1))return false;
      d.towerEntry={day:now.day,bought:now.bought+Number(buy)};
      d.signItems??={};
      d.signItems[ticketKey]=now.count+(buy?1:-1);
    }});
  }
  let quote=null;
  function towerBuy(){
    if(pageId()==='tower-result')home();
    quote=tickets();
    const {day,bought,count,price,blocked}=quote,low=data.gems<price;
    const label=!price?'今日已達上限':low?'寶石不足':I('gem')+fmt(price)+' 購買';
    dialog('tower-buy','購買通天塔入場券',`<div data-entry-day="${day}" class="lead">持有 ${fmt(count)} 張　·　今日已購 ${bought} / ${access.buyLimit}</div>
      <div class="recipe"><b class="towerPurchase">${I('towerTicket')} 通天塔入場券 × 1</b>
        <small>${price?'本次需要 '+fmt(price)+' 寶石，持有 '+fmt(data.gems)+' 寶石':'明日可再購買'}</small></div>
      <p>每日 UTC 00:00 重置購買次數與價格</p>
      <div class="pair">${btn('retower','取消')}${btn('ticketConfirm',label,'green',blocked||!price||low)}</div>`,
      {close:'retower',icon:'towerTicket'});
  }
  function ticketConfirm(){
    if(pageId()!=='tower-buy'||!quote?.price||data.gems<quote.price)return;
    if(quote.day!==tickets().day){towerBuy();return notice('今日價格已更新，請重新確認。')}
    if(!changeTicket(quote,true))return notice('購買未完成，請重新開啟購票頁。');
    quote=null;
    play('coin');
    tower();
  }
  // 同一組的通關與里程碑獎勵合併入帳。未消耗的票券沿用持有物品欄。
  const items={
    1:['gold','coin','金幣'],2:['gems','gem','寶石'],112:['duskKeys','duskKey','暮星鑰匙'],
    113:['keys','crateKey','寶箱鑰匙'],115:['wishStones','star','祈願石'],118:['signItem118','towerTicket','通天塔入場券'],
    125:['signItem125','shovel','遺跡鏟'],147:['signItem147','promiseShovel','應許遺跡鏟'],5000:['signItem5000','scroll','隨機卷軸']
  };
  function rewards(group){
    const amounts=new Map();
    for(const [id,n] of [...group.rewards,...group.bonus])amounts.set(id,(amounts.get(id)||0)+n);
    return [...amounts].map(([id,count])=>{
      const [key,icon,name]=items[id];
      return {key,icon,name,count};
    });
  }
  const loot=group=>'<div class="towerLoot">'+rewards(group).map(({icon,name,count})=>
    '<div>'+I(icon)+'<span>'+name+'</span><b>'+fmt(count)+'</b></div>').join('')+'</div>';
  let floor=1;
  function current(){
    const index=groupOf(floor),lo=index*groupSize+1,hi=Math.min(limit,lo+groupSize-1);
    return {lo,hi,group:groups[index],done:cleared()>=hi};
  }
  function select(n){
    if(!Number.isInteger(n)||n<1||n>limit)return;
    const lo=groupOf(n)*groupSize+1;
    floor=groupOf(n)===groupOf(next())&&cleared()<limit?next():lo;
    tower();
  }
  function roster(){
    dialog('companions','夥伴圖鑑',`<div class="lead">升級時選到夥伴卡，牠就會跟你冒險！</div>
      <div class="rows">${cast.map(({id,move,tag},i)=>B('pet:'+i,
        `${I(id)}<div><b>${skill(id).name}</b><small>${move}</small></div><strong>${tag}</strong>${I('arrow')}`,'row flock toggle')).join('')}</div>
      <small>同一局可以遇見多位夥伴，結算後各自回家。</small>
      <div class="pair">${btn('manual',I('cards')+'夥伴卡')}${btn('retower','返回通天塔','green')}</div>`,
      {close:'retower',icon:'scroll',cls:'aviary'});
  }
  function manual(){
    const chorus=skill('chorus');
    dialog('pet-manual','夥伴卡',`<div class="tips">
      <p>${I('cards')}首次升級和該次重抽都有夥伴卡。選中後加入本局。</p>
      <p>${I('wing')}移動和停下時，夥伴都會自動施展能力。你可以繼續選擇其他夥伴。</p></div>
      <div class="recipe"><b class="petLabel">${I(chorus.icon)} ${chorus.name}</b><small>有夥伴加入後才有機會抽到。${chorus.desc}</small></div>
      <p>冒險結束時，夥伴和合奏效果一同離場。</p>
      ${btn('roster','回圖鑑','green')}`,{close:'roster',icon:'cards'});
  }
  function info(i){
    const p=cast[i];
    if(!p)return;
    const ability=skill(p.id);
    dialog('pet-info',ability.name+' · '+p.kind,`<div class="tabs">${cast.map(({id},j)=>B('pet:'+j,skill(id).name,i===j?'active':'')).join('')}</div>
      <div class="portrait ${p.id}">${I(p.id)}</div>
      <div class="recipe"><b>${p.move}　·　${p.tag}</b><small>${ability.desc}</small></div>
      <p>${p.tip}</p>${btn('roster','回圖鑑','green')}`,
      {close:'roster',cls:'aviary'});
  }
  const ticketCost=()=>'<span class="ticketCost" aria-label="消耗 1 張通天塔入場券">'+I('towerTicket')+' × 1</span>';
  function tower(){
    const {lo,hi,group,done}=current(),locked=floor>cleared()+1;
    const {day,count,blocked}=tickets();
    const traits={1:'高傷害',2:'高生命',3:'多場首領戰',4:'敵人眾多',5:'死亡彈',
      6:'敵人攻速 +'+termRules[6].hastePct+'%',7:'隱匿怪物多',8:'不掉紅心',9:'遠距護盾',10:'限時 '+termRules[10].limitTime+' 秒'};
    const action=locked?'先通過第 '+(lo-1)+' 層':!count?'購買入場券':(done?'再次挑戰':'開始挑戰')+ticketCost();
    dialog('tower','通天塔',`<div class="towerHeader">
      ${B('towerlog',I('scroll')+'紀錄','btn mini','通天塔紀錄')}
      ${B('towerRank',I('trophy')+'排行榜','btn mini green','通天塔排行榜')}
      ${B('rules','!','round towerHelp','通天塔規則')}</div>
      <div class="towerPath">
        ${B('floor:'+(lo-1),I('arrow'),'round towerPrev','上一組',lo===1)}
        <div class="towerStage">${I('skyTower')}<strong>${range(floor,hi)}</strong></div>
        ${B('floor:'+(hi+1),I('arrow'),'round','下一組',hi===limit)}
      </div>
      <div class="towerTraits">${group.terms.map(id=>traits[id]).filter(Boolean).map(label=>'<span>'+label+'</span>').join('')}</div>
      <div class="towerPrize"><b>${done?'首通已領取':'首通獎勵'}${group.bonus.length?' · 含里程碑獎勵':''}</b>${loot(group)}</div>
      <div class="towerEntry" data-entry-day="${day}">
        ${B('towerBuy','<span class="entryTicket" data-ticket="towerTicket" title="通天塔入場券">'+I('towerTicket')+fmt(count)+'</span><b>＋</b>','ticketCount','持有 '+fmt(count)+' 張通天塔入場券，購買入場券',blocked)}
        ${btn(locked||count?'climb':'getTicket',action,'green',locked||blocked)}
      </div>
      ${groupOf(next())!==groupOf(floor)?B('floor:'+next(),'回到目前進度','towerHere'):'<small>不消耗體力　·　每局可免費復活一次</small>'}`,
      {icon:'skyTower',cls:'spire'});
  }
  function log(){
    const {lo,hi,group}=current();
    dialog('tower-log','通天塔紀錄',`<div class="lead">${range(lo,hi)}　·　個人最佳</div>
      <div class="rows">${group.floors.map(({type},i)=>`<div class="row short">
        ${I(lo+i<=cleared()?'trophy':lo+i===next()?'bell':'lock')}
        <div>第 ${lo+i} 層　${typeName(type)}</div>
        <b>${lo+i<=cleared()?clock(data.belfry.best[lo+i-1]):'—'}</b></div>`).join('')}</div>
      ${btn('retower','返回通天塔','green')}`,{close:'retower',icon:'trophy'});
  }
  function rules(){
    dialog('tower-rules','通天塔規則',`<div class="tips">
      <p>${I('skyTower')}每 ${groupSize} 層為一組。打完這組的最後一層，才會保存進度並開放下一組。</p>
      <p>${I('chest')}每組首次通關自動領獎，再次挑戰只更新各層最快時間。</p>
      <p>${I('towerTicket')}每局消耗 1 張通天塔入場券，不扣體力。失敗或退出不退券。每日 UTC 00:00 補至 ${access.towerDaily} 張，超出的券保留。</p></div>
      ${btn('towerpets',I('skylark')+'夥伴圖鑑','mini')}
      ${btn('retower','我知道了','green')}`,{close:'retower',icon:'scroll'});
  }
  function support(s){
    const team=cast.filter(({id})=>s.friends?.includes(id));
    if(!team.length)return '';
    const stats=[];
    if(team.some(p=>p.id!=='luna'))stats.push('傷害 '+Math.round(s.petDamage||0));
    if(team.some(p=>p.id==='luna'))stats.push('回復 '+Math.round(s.petHeals||0));
    const names=team.map(p=>skill(p.id).name).join('、');
    return `<div class="assist" aria-label="${names}　${stats.join('、')}">${team.map(p=>I(p.id)).join('')}${stats.join(' · ')}</div>`;
  }
  function settle(s){
    const times=s.floorTimes;
    const {hi,group,done}=current();
    if(!Array.isArray(times)||times.length!==hi-floor+1||floor>cleared()+1||
      !Array.from(times).every(n=>Number.isFinite(n)&&n>=0))return null;
    // 舊版已通過的組沒有收據，也不追發。重打只改善同一層的紀錄。
    const receipt='tower:'+hi,first=!done&&!platform.claimed(receipt);
    const wallet={},held=[];
    if(first)for(const item of rewards(group)){
      if(item.key.startsWith('signItem'))held.push(item);
      else wallet[item.key]=item.count;
    }
    const improved=times.some((n,i)=>Math.floor(n)<data.belfry.best[floor-1+i]);
    const saved=platform.transact(wallet,{claimId:first?receipt:undefined,mutate:d=>{
      for(const {key,count} of held)if(!grantHeld(d,key,count))return false;
      const best=d.belfry.best;
      times.forEach((n,i)=>{
        const index=floor-1+i;
        best[index]=Math.min(best[index]??Infinity,Math.floor(n));
      });
      taskEvent?.(d,'tower');
      taskKills?.(d,s);
    }});
    return saved?{first,improved}:null;
  }
  function finish(s,quit){
    const {hi,group}=current(),won=s.win&&!quit;
    const result=won?settle(s):null;
    const more=result&&hi<limit,canPlay=tickets().count>0;
    const title=quit?'挑戰結束':s.timedOut?'時間到':!won?'再接再厲':!result?'無法儲存':hi===limit?'登頂成功！':'挑戰成功！';
    const status=won&&!result?'紀錄與獎勵未寫入，請重新載入遊戲。':
      clock(s.seconds)+'　·　'+(result?.improved?'刷新個人紀錄':'擊敗 '+s.kills+' 隻');
    if(result?.first)play('coin');
    dialog('tower-result',title,`
      <div class="prize">${I(result?'trophy':'bell')}</div>
      <p class="big">${range(floor,hi)}</p>
      <p>${status}</p>
      ${result?.first?'<div class="towerPrize"><b>首通獎勵</b>'+loot(group)+'</div>':''}
      ${support(s)}${reportButtons?.(s)??""}
      <div class="pair">${btn('towerreturn','返回通天塔')}${btn(more?'advance':canPlay?'climb':'getTicket',more?'下一組':canPlay?'再來一局'+ticketCost():'購買入場券','green',won&&!result)}</div>`,
      {close:'towerreturn',cls:'towerResult'});
  }
  function climb(){
    if(floor>next()||!['tower','tower-result'].includes(pageId()))return;
    const entry=tickets();
    if(entry.blocked)return notice('請確認裝置日期。');
    if(!entry.count)return towerBuy();
    if(!changeTicket(entry,false))return notice('未能儲存入場券，請重新進入通天塔。');
    if(current().done)floor=current().lo;
    fight(floor);
  }
  const commands={
    roster,manual,pet:info,
    tower:()=>select(next()),towerlog:log,rules,retower:tower,
    floor:select,towerpets:roster,
    towerreturn(){home();select(floor)},advance(){home();select(current().hi+1)},
    climb,towerBuy,ticketConfirm,
    getTicket(){
      // 零票時畫面上的「購買門票」不可在跨日回復後變成自動進場。
      if(!tickets().count)return towerBuy();
      if(pageId()==='tower-result')home();
      tower();
    }
  };
  return {commands,tickets,grantHeld,companion:()=>null,support,finish,
    lobbyFriend:()=>'',
    towerButton:()=>medal('tower','skyTower','通天塔'),
    title:()=>'通天塔 '+range(floor,current().hi)};
};
