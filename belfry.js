// 通天塔沿用 belfry.best 的逐層通關秒數。舊存檔可以從組內下一層接著打。
'use strict';
window.createBelfry=function({data,I,B,btn,medal,dialog,play,home,fight,clock,reportButtons,fmt=String},platform){
  const {skills:{companions:cast},challenges:{tower:{limit,groupSize,groups}}}=window.ACORN_TABLES;
  const skill=id=>window.PERKS.find(p=>p.id===id);
  data.belfry??={best:[]};
  data.belfry.best??=[];
  const cleared=()=>Math.min(limit,data.belfry.best.length);
  const groupOf=n=>Math.floor((n-1)/groupSize);
  const next=()=>Math.min(limit,cleared()+1);
  const range=(lo,hi)=>lo===hi?'第 '+lo+' 層':'第 '+lo+'～'+hi+' 層';
  const typeName=type=>type===2?'首領':type===1?'一般':'特殊';
  // 同一組的通關與里程碑獎勵合併入帳。未消耗的票券沿用持有物品欄。
  const items={
    1:['gold','coin','金幣'],2:['gems','gem','寶石'],112:['duskKeys','duskKey','暮星鑰匙'],
    113:['keys','crateKey','寶箱鑰匙'],115:['wishStones','star','祈願石'],118:['signItem118','bag','通天塔門票'],
    125:['signItem125','shovel','遺跡鏟'],147:['signItem147','shovel','應許遺跡鏟'],5000:['signItem5000','scroll','隨機卷軸']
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
  let back='home';
  function roster(){
    const backLabel={home:'回大廳',retower:'返回通天塔',talents:'回天賦卡冊',taskBook:'回聖物'}[back];
    dialog('companions','夥伴圖鑑',`<div class="lead">升級時選到夥伴卡，牠就會跟你冒險！</div>
      <div class="rows">${cast.map(({id,move,tag},i)=>B('pet:'+i,
        `${I(id)}<div><b>${skill(id).name}</b><small>${move}</small></div><strong>${tag}</strong>${I('arrow')}`,'row flock toggle')).join('')}</div>
      <small>同一局可以遇見多位夥伴，結算後各自回家。</small>
      <div class="pair">${btn('manual',I('cards')+'夥伴卡')}${btn(back,backLabel,'green')}</div>`,
      {close:back,icon:'scroll',cls:'aviary'});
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
  function tower(){
    const {lo,hi,group,done}=current(),locked=floor>cleared()+1;
    const action=locked?'先通過第 '+(lo-1)+' 層':done?'再次挑戰':'開始挑戰';
    const steps=group.floors.map(({type},i)=>{
      const n=lo+i;
      return '<div class="towerStop'+(n<=cleared()?' passed':n===floor&&!locked?' current':'')+'">'+
        '<b>'+n+'</b><span>'+typeName(type)+'</span></div>';
    }).join('');
    dialog('tower','通天塔',`<div class="towerHeader">
      ${B('towerlog',I('trophy')+'紀錄','btn mini')}<b>已通過 ${cleared()} / ${limit}</b>${B('rules','!','round towerHelp','通天塔規則')}</div>
      <div class="towerStage">${I('skyTower')}
        <div><strong>${range(floor,hi)}</strong><b>${done?'已通關':locked?'尚未開放':'從第 '+floor+' 層開始'}</b></div>
      </div>
      <div class="towerPath">
        ${B('floor:'+(lo-1),I('arrow'),'round towerPrev','上一組',lo===1)}
        ${steps}
        ${B('floor:'+(hi+1),I('arrow'),'round','下一組',hi===limit)}
      </div>
      <div class="towerPrize"><b>${done?'首通已領取':'首通獎勵'}${group.bonus.length?' · 含里程碑獎勵':''}</b>${loot(group)}</div>
      ${btn('climb',action,'green',locked)}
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
      <p>${I('bolt')}挑戰不消耗體力，失敗或中途退出不會影響主線進度。</p></div>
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
  function settle(times){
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
      for(const {key,count} of held){
        d.signItems??={};
        const amount=(d.signItems[key]??0)+count;
        if(!Number.isSafeInteger(amount))return false;
        d.signItems[key]=amount;
      }
      const best=d.belfry.best;
      times.forEach((n,i)=>{
        const index=floor-1+i;
        best[index]=Math.min(best[index]??Infinity,Math.floor(n));
      });
    }});
    return saved?{first,improved}:null;
  }
  function finish(s,quit){
    const {hi,group}=current(),won=s.win&&!quit;
    const result=won?settle(s.floorTimes):null;
    const more=result&&hi<limit;
    const title=quit?'挑戰結束':!won?'再接再厲':!result?'無法儲存':hi===limit?'登頂成功！':'挑戰成功！';
    const status=won&&!result?'紀錄與獎勵未寫入，請重新載入遊戲。':
      clock(s.seconds)+'　·　'+(result?.improved?'刷新個人紀錄':'擊敗 '+s.kills+' 隻');
    if(result?.first)play('coin');
    dialog('tower-result',title,`
      <div class="prize">${I(result?'trophy':'bell')}</div>
      <p class="big">${range(floor,hi)}</p>
      <p>${status}</p>
      ${result?.first?'<div class="towerPrize"><b>首通獎勵</b>'+loot(group)+'</div>':''}
      ${support(s)}${reportButtons?.(s)??""}
      <div class="pair">${btn('towerreturn','返回通天塔')}${btn(more?'advance':'climb',more?'下一組':'再來一局','green',won&&!result)}</div>`,
      {close:'towerreturn',cls:'towerResult'});
  }
  function climb(){
    if(floor>next())return;
    if(current().done)floor=current().lo;
    fight(floor);
  }
  const commands={
    pets(source='home'){back=source;roster()},roster,manual,pet:info,
    tower:()=>select(next()),towerlog:log,rules,retower:tower,
    floor:select,towerpets(){back='retower';roster()},
    towerreturn(){home();select(floor)},advance(){home();select(current().hi+1)},
    climb
  };
  return {commands,companion:()=>null,support,finish,
    lobbyFriend:()=>'',
    petsButton:()=>medal('pets','skylark','夥伴'),
    towerButton:()=>medal('tower','skyTower','通天塔'),
    title:()=>'通天塔 '+range(floor,current().hi)};
};
