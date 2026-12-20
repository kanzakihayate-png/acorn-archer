(() => {
'use strict';
const $=s=>document.querySelector(s), body=document.body, game=$('#game'), lobby=$('#lobby'), field=$('#field'), overlay=$('#overlay'), hud=$('#hud');
const I=n=>ARTICONS[n]||'', play=n=>Sound.play(n);
const {day:stamp,week:monday}=AcornTasks;
const stamina=ACORN_OPERATIONS.energy;
const progressStep=map=>map.mode==='timed'?(map.timing?.rewardStep||40):map.span;
const timedProgressFromRooms=(rooms,previous,current)=>Math.floor(rooms*progressStep(current)/previous.span);
const {account,hunt:huntRules,starRewards,activity:activityRewards}=ACORN_OPERATIONS;
const signIn=ACORN_OPERATIONS.signIn;
const signNames={
  ...AcornTasks.names,
  signItem118:'通天塔入場券',signItem139:'競技場兌換券',
  signItem116:'競技場門票',signItem125:'遺跡鏟',signItem137:'快速游獵券',signItem147:'應許遺跡鏟',signItem235:'守衛魔植門票',
  signItem267:'封印之戰掃蕩券',signItem269:'魔物入侵掃蕩卷',signItem270:'深淵之潮掃蕩券',signItem271:'禁錮叢林掃蕩券',
  signItem272:'守衛魔植掃蕩券',signItem279:'貿易券',signItem5000:'隨機卷軸',signItem3500:'隨機 S 史詩裝備'
};
const activityCap=activityRewards.goals.at(-1);
const xpThresholds=[0];
for(const need of account.xpSteps)xpThresholds.push(xpThresholds.at(-1)+need);
// accountXp 仍記實際累積量。舊檔只換算一次等級和級內比例，避免把換算額當成新獎勵。
function restoreAccount(){
  data.accountXp??=Math.floor(data.kills*100/35);
  if(data.accountXpOffset!==undefined)return;
  const oldRank=Math.floor(data.accountXp/100);
  const rank=Math.min(oldRank,account.xpSteps.length);
  const partial=Math.floor((data.accountXp%100)*(account.xpSteps[rank]??0)/100);
  data.accountXpOffset=xpThresholds[rank]+partial-data.accountXp;
  if(oldRank>rank)data.legacyAccountLevel=oldRank+1;
}
function accountProgress(){
  const xp=data.accountXp+data.accountXpOffset;
  const index=xpThresholds.findLastIndex(n=>n<=xp);
  const target=account.xpSteps[index];
  return {level:Math.max(index+1,data.legacyAccountLevel||1),earned:xp-xpThresholds[index],target};
}
const huntInterval=huntRules.stepMinutes*60000;
const defaults=()=>({day:stamp(),week:monday(),weekly:[],weekWins:0,weekKills:0,feats:[],gold:ACORN_OPERATIONS.startingGold,gems:35,aurora:0,energy:stamina.cap,hero:"fox",rune:"empty",trail:[],regen:Date.now(),potions:1,music:false,sfx:false,
  gear:[0,0,0,0,0,0],talent:[0,0,0],runs:0,kills:0,wins:0,best:{},clears:[],claimed:[],gifts:[],dayKills:0,dayRuns:0,dayUp:0,dayWins:0,
  stars:{},milestones:{},redeemed:{},belfry:{best:[]}});
const savePlatform=GamePlatform.create({...ACORN_PROJECT,defaults,
  migrate(old){
    if(old.belfry!=null&&(typeof old.belfry!=='object'||Array.isArray(old.belfry)))throw Error('通天塔紀錄');
    // 缺金幣欄的早期存檔仍按當時的修復值處理。
    return {gold:320,...old,belfry:{best:[],...old.belfry}};
  },
  validate(s){
    if(!OfferLedger.valid(s.offers)||!AcornTasks.valid(s.taskProgress)||!IslandRules.valid(s.island)||!AcornArena.valid(s.crossArena))return false;
    const record=t=>t&&typeof t==='object'&&!Array.isArray(t);
    const entry=(e,key,cap)=>e===undefined||record(e)&&typeof e.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(e.day)&&
      Number.isFinite(Date.parse(e.day))&&Number.isSafeInteger(e[key])&&e[key]>=0&&e[key]<=cap;
    return ['weekly','feats','clears','claimed','gifts','gear','talent','trail'].every(k=>Array.isArray(s[k]))&&
      ['gear','talent','quality'].every(k=>s[k]===undefined||Array.isArray(s[k])&&s[k].every(n=>Number.isSafeInteger(n)&&n>=0))&&
      (s.accountXpOffset===undefined||Number.isSafeInteger(s.accountXpOffset)&&
        Number.isSafeInteger(s.accountXp+s.accountXpOffset)&&s.accountXp+s.accountXpOffset>=0)&&
      (s.legacyAccountLevel===undefined||Number.isSafeInteger(s.legacyAccountLevel)&&s.legacyAccountLevel>account.xpSteps.length)&&
      ['aurora','keys','dewKeys','duskKeys','dryDrops','crateStreak','scrolls','accountXp','huntAt','huntCount','quickCount','kills','weekFuse'].every(k=>s[k]===undefined||Number.isSafeInteger(s[k])&&s[k]>=0)&&
      (s.huntDay===undefined||typeof s.huntDay==='string')&&
      entry(s.caveEntry,'used',Number.MAX_SAFE_INTEGER)&&entry(s.towerEntry,'bought',ACORN_TABLES.challenges.access.buyLimit)&&
      (s.campaignProgressExpanded===undefined||s.campaignProgressExpanded===true)&&
      (s.signInCount===undefined||Number.isSafeInteger(s.signInCount)&&s.signInCount>=0)&&
      (s.signItems===undefined||record(s.signItems)&&Object.entries(s.signItems).every(([k,n])=>
        Object.hasOwn(signNames,k)&&Number.isSafeInteger(n)&&n>=0))&&
      (s.taskConversion===undefined||record(s.taskConversion)&&['paid','stamped'].every(key=>
        Array.isArray(s.taskConversion[key])&&s.taskConversion[key].every(id=>typeof id==='string')))&&
      GrowthMath.validGear(s)&&SealMath.valid(s)&&['heroRanks','runeRanks'].every(k=>s[k]===undefined||
        record(s[k])&&Object.values(s[k]).every(n=>Number.isSafeInteger(n)&&n>=0))&&
      (s.starClaims===undefined||record(s.starClaims)&&Object.values(s.starClaims).every(x=>typeof x==='boolean'))&&
      (s.bestProgress===undefined||record(s.bestProgress)&&Object.values(s.bestProgress).every(x=>Number.isSafeInteger(x)&&x>=0))&&
      ['best','stars','milestones','redeemed','belfry'].every(k=>record(s[k]))&&Array.isArray(s.belfry.best)&&RuneInventory.valid(s)&&
      ['gold','gems','energy','regen','potions'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&
      (s.caveCleared===undefined||Number.isSafeInteger(s.caveCleared)&&s.caveCleared>=0&&s.caveCleared<=ACORN_TABLES.challenges.cave.levels.length)&&
      s.trail.every(r=>record(r)&&/^\d{4}-\d\d-\d\d$/.test(r.day)&&Number.isSafeInteger(r.seconds)&&r.seconds>=0);
  }
});
// 只在本遊戲收到成功的交易時展演。保持共用平台的即時 status / reason getter。
const platform=Object.freeze({
  __proto__:savePlatform,
  transact(delta,options={}){
    const ok=savePlatform.transact(delta,{...options,mutate:d=>{
      AcornTasks.refresh(d,savePlatform.clock.now());
      const result=options.mutate?.(d);
      const spent=savePlatform.data.gems-d.gems;
      if(spent>0)AcornTasks.event(d,'spend',spent);
      return result;
    }});
    if(ok)queueCurrency(delta);
    return ok;
  }
});
const data=platform.data;
const L=AcornLog;
// edit 是驗收面板改帳號資料的唯一入口。戰鬥中不開放，寫入成功後回大廳重畫。
L.attach({data,platform,signNames,progressStep,key:ACORN_PROJECT.saveKey,page:()=>page,busy:()=>!!arena,bench:(cmd,arg)=>arena?arena.qa(cmd,arg):false,
  edit(mutate){
    if(arena||!commitChange(mutate))return false;
    growth=createGrowth(shared);origins.clear();home();return true;
  }});
// 舊版與新版共用存檔鍵。只補缺少的欄位，不在開啟、瀏覽或練習時寫回。
function restoreProgress(){
  data.dewKeys??=0;data.duskKeys??=0;
  // 舊制單列已發的資源，對應同一週期五箱的份額。舊印記可能另領，不能拿印記當資源收據。
  if(data.taskConversion===undefined){
    const paid=[],stamped=[];
    for(const [tab,group,period,rows] of [[1,'claimed',data.day,[1,3,2,4,3]],[2,'weekly',data.week,[0,1,0,1,1]]]){
      rows.forEach((row,i)=>{
        const id='task-mark:'+tab+':'+(i+1)*20+':'+period;
        if(data[group].includes(row)||platform.claimed('task:'+group+':'+period+':'+row))paid.push(id);
        if(platform.claimed(id))stamped.push(id);
      });
    }
    data.taskConversion={paid,stamped};
  }
  // 舊版 0 號收據同時發簽到與登入點數。只承接當天，不推算過去的簽到天數。
  if(!Object.hasOwn(data.taskConversion,'loginDay')){
    const old=data.signInCount===undefined&&(data.claimed.includes(0)||platform.claimed('task:claimed:'+data.day+':0'));
    data.taskConversion.loginDay=old?data.day:null;
  }
  // 只承接改版前已領的週擊殺點數。寫入 null 後，新制收據在重開時也不會被當成舊收據。
  if(!Object.hasOwn(data.taskConversion,'weekKills50')){
    const paid=data.weekly.includes(0)||platform.claimed('task:weekly:'+data.week+':0');
    data.taskConversion.weekKills50=paid?data.week:null;
  }
  data.weekFuse??=0;
  data.signInCount??=0;
  data.signItems??={};
  // 舊版已領的出發任務保留 20 點。已達標的擊殺任務保留到原週期結束。
  if(!data.taskConversion.rebalance){
    // 舊遊獵已滿一段而新制尚未滿一段時，允許按舊價領取一次。
    if(data.huntAt<=platform.clock.now()-600000)data.legacyHuntAt=data.huntAt;
    data.taskConversion.rebalance={
      runs:data.claimed.includes(1)||platform.claimed('task:claimed:'+data.day+':1')?data.day:null,
      kills:data.dayKills>=20?data.day:null,
      weekKills:data.weekKills>=80?data.week:null
    };
  }
  SealMath.init(data);
  RuneInventory.init(data);
  restoreAccount();
  data.starClaims??={};
  data.bestProgress??={};
  data.aurora??=0;
  const {stages,previousStages}=ACORN_TABLES.campaign;
  for(const [idx,map] of stages.entries())for(const mode of ['N','H']){
    const key=(idx+1)+mode,limit=map.mode==='timed'?map.time:map.count;
    const step=progressStep(map);
    const previous=previousStages?.[idx];
    if(!data.campaignProgressExpanded&&previous&&previous.mode!=='timed'&&map.mode==='timed'){
      // 將原有房數換算至相同檔位，原先第十房的寶箱沿用同一份收據。
      const rooms=Math.min(previous.count,Math.max(data.bestProgress[key]||0,(data.milestones[key]||0)*previous.span));
      data.bestProgress[key]=timedProgressFromRooms(rooms,previous,map);
      data.milestones[key]=Math.floor(data.bestProgress[key]/step);
    }
    const lower=data.clears.includes(key)?limit:Math.min(limit,(data.milestones[key]||0)*step);
    data.bestProgress[key]=Math.max(data.bestProgress[key]||0,lower);
    if(lower)data.milestones[key]=Math.max(data.milestones[key]||0,Math.floor(lower/step));
  }
  if(previousStages)data.campaignProgressExpanded=true;
  data.huntAt??=platform.clock.now();
  data.huntDay??=platform.clock.day();
  data.huntCount??=0;data.quickCount??=0;
  AcornTasks.init(data,platform.clock);
}
let huntPending=data.huntAt===undefined;
restoreProgress();
// 過去的存檔可能把舊版預設的開啟狀態一起存下來。第一次先靜音，保留玩家此後主動選取的設定。
function soundPreference(){
  if(data.audioChosen!==true){data.music=false;data.sfx=false}
  Sound.setMusic(data.music);Sound.setSfx(data.sfx);
}
soundPreference();
const temporary=()=>notice('無法讀寫存檔，已保留原檔。本次進度僅限此分頁。');
function save(){
  if(!platform.save()){
    if(platform.status==='conflict')notice('其他分頁已更新，這次變更未寫入。');
    else temporary();
    return false;
  }
  huntPending=false;
  return true;
}
const transaction=platform.transaction;
function commitChange(mutate){
  if(platform.transact({},{mutate})){huntPending=false;return true}
  notice(platform.status==='conflict'?'其他分頁已更新，這次變更未寫入。':'儲存失敗，未變更物品及餘額。');
  return false;
}
function refresh(persist=false){
  L.flush();
  let changed=false;
  const day=platform.clock.day();
  if(day>data.huntDay){data.huntDay=day;data.huntCount=0;data.quickCount=0;changed=true}
  if(AcornTasks.refresh(data,platform.clock.now()))changed=true;
  const r=platform.clock.regen(data.energy,data.regen,energyCap(),60000*stamina.stepMinutes);
  if(r.value!==data.energy){data.energy=r.value;data.regen=r.from;changed=true}
  if(changed)L.flush('time');
  if(persist&&changed)save();
  return changed;
}
const maps=Forest.maps.map(m=>m.name),bosses=Forest.kings;
const gifts=[['coin','金幣','gold'],['gem','寶石','gems'],['potion','復活藥水','potions'],['bolt','體力','energy']];
let tab=1;
const group=i=>['claimed','claimed','weekly','feats'][i];
// 既有簽到及任務收據編號保持固定。移除的通關任務不再產生新收據。
const taskId=(i,j)=>i===1?(j>=4?j+2:j+1):j;
const taskPeriod=i=>AcornTasks.period(data,i);
const taskReceipt=(i,j)=>'task:'+group(i)+':'+taskPeriod(i)+':'+taskId(i,j);
const taskDone=(i,j)=>data[group(i)].includes(taskId(i,j))||platform.claimed(taskReceipt(i,j))||
  (i===1&&j===6&&data.taskConversion.loginDay===data.day);
function taskRows(i){
  if(i===0)return [{j:0,ready:true,done:taskDone(0,0)}];
  if(i===3)return AcornTasks.achievements(data,lv(),taskDone);
  return AcornTasks.recurring(data,i,taskDone);
}
const taskMarks={1:activityRewards.daily,2:activityRewards.weekly};
function activity(i){
  const carry=i===1?(taskDone(1,3)?30:0):(taskDone(2,1)?50:0);
  const points=taskRows(i).reduce((n,t)=>n+(t.done?t.points:0),carry);
  const marks=taskMarks[i].map((reward,j)=>{
    const goal=activityRewards.goals[j],suffix=i+':'+goal+':'+taskPeriod(i);
    const key='task-mark:'+suffix,claimId='task-box:'+suffix;
    // 早期印記和獎勵分開發放。後續合併版的印記收據同時代表資源已發。
    const paid=data.taskConversion.paid.includes(key)||
      (platform.claimed(key)&&!data.taskConversion.stamped.includes(key));
    return {goal,claimId,done:paid||platform.claimed(claimId),ready:points>=goal,reward};
  });
  return {points,marks};
}
const canClaim=i=>taskRows(i).some(t=>t.ready&&!t.done)||
  !!taskMarks[i]&&activity(i).marks.some(m=>m.ready&&!m.done);
const stateKey=()=>stage+(hard?'H':'N');
const lv=()=>accountProgress().level;
const xpText=()=>{
  const {earned,target}=accountProgress();
  return target?'經驗 '+earned+' / '+target:'已達等級上限';
};
const fmt=n=>n.toLocaleString('en-US');
const clock=s=>[Math.floor(s/60),s%60].map(x=>String(x).padStart(2,'0')).join(':');
let stage=1,hard=false,page='',timer,arena,speed=1,revived,training,rewardBack,finalStats;
const plan=()=>Forest.plan(stage,hard);
const lock=()=>Forest.allowed(data,stage,hard);
let chestIndex=0;
// 四個分頁只決定正在看的獎勵，開始挑戰才更改出戰難度。
let rewardPreview=null;
const rewardHard=()=>rewardPreview??hard;
const modeKey=()=>rewardHard()?'H':'N';
const totalStars=(mode=modeKey())=>maps.reduce((n,_,i)=>n+(data.stars[(i+1)+mode]||0),0);
const starKey=(row,mode=modeKey())=>mode+'-'+row.goal;
const readyStar=(mode=modeKey())=>starRewards[mode].findIndex(r=>totalStars(mode)>=r.goal&&!data.starClaims[starKey(r,mode)]);
// 通關寶箱依難度共用。舊版的兩段收據按達成門檻對應，計時關新增的 20 秒不能吃掉舊 40 秒收據。
function chapterTrack(mode=modeKey()){
  let number=0;
  return ACORN_OPERATIONS.chapterRewards[mode].map(({chapter,goal,items},i,rows)=>{
    const map=ACORN_TABLES.campaign.stages[chapter-1],timed=map.mode==='timed',id=chapter+mode;
    const legacy=goal/progressStep(map),last=chapter!==rows[i+1]?.chapter;
    const paidKey=legacy===1||!map.timing&&legacy===2?id+'-'+legacy:id+'@'+goal;
    const done=last?data.gifts.includes(id):!!data.redeemed[paidKey],progress=data.bestProgress[id]||0;
    const ready=!done&&(last?data.clears.includes(id):progress>=goal);
    number=chapter===rows[i-1]?.chapter?number+1:1;
    return {chapter,goal,id,items,done,ready,last,paidKey,progress,key:id+'-'+number,unit:timed?'秒':map.unit};
  });
}
const chapterNext=mode=>chapterTrack(mode).find(row=>!row.done);
function starPips(count){
  return [1,2,3].map(j=>'<i class="'+(j<=count?'':'empty')+'">'+I('star')+'</i>').join('');
}
function chapterHeading(){
  const score=data.stars[stateKey()]||0,name=maps[stage-1];
  const title=`<span class="chapterTitle">${name}</span><em>第 ${String(stage).padStart(2,'0')} 章</em>`;
  return `<div class="chapterHeading">
    <span class="bestStars" role="img" aria-label="本章最佳 ${score} 星">${starPips(score)}</span>
    ${B('map',title,'stageName'+(hard?' hard':''),`第 ${stage} 章 ${name}，選擇關卡`)}
    <span class="chapterBest">${progressText()}</span>
  </div>`;
}
function rewardEntry(){
  const next=chapterNext(),available=next?.ready,starsReady=readyStar()>=0;
  const hint=available?'領取獎勵':next?`通過 ${next.chapter}-${next.goal} 領取`:'全部已領取';
  const label=hard?'困難通關獎勵':'通關寶箱';
  const chestIcon='<i class="chapterChest">'+I('chest')+badge(available||starsReady)+'</i>';
  return B(hard?'hardChest':'chest',chestIcon+'<span>'+hint+'</span>',
    'chapterPrize'+(available||starsReady?' claimable':''),label+'，'+hint);
}
const progressText=(id=stateKey())=>{
  const m=ACORN_TABLES.campaign.stages[stage-1],timed=m.mode==='timed';
  return '最佳 '+data.bestProgress[id]+'/'+(timed?m.time+' 秒':m.count+' '+m.unit);
};
const badge=visible=>visible?'<i class="badge" aria-label="可領取">!</i>':'';
const B=(action,html,cls='',label='',disabled=false)=>`<button type="button" data-action="${action}"${action==='start'&&data.energy<stamina.entry?' data-practice="1"':''} class="${cls}" ${label?'aria-label="'+label+'"':''} ${disabled?'disabled':''}>${html}</button>`;
const money=(g=0)=>`<span class="money">${I(gifts[g][0])}${fmt(data[gifts[g][2]])}</span>`;
const btn=(id,text,c='',disabled=false)=>B(id,text,'btn '+c,'',disabled);
const medal=(id,icon,text,dot)=>B(id,`${I(icon)}<span class="caption">${text}</span>${badge(dot)}`,'medal',text);
const notice=t=>{
  L.notice(t);
  const box=$('#notice');box.textContent=t;box.classList.add('on');clearTimeout(timer);
  timer=setTimeout(()=>box.classList.remove('on'),2200);
};
function powerChange(before,after){
  const delta=after-before;
  if(!delta)return false;
  const gain=delta>0,total=fmt(after),amount=fmt(Math.abs(delta));
  const message='戰力 '+total+'，'+(gain?'提升':'下降')+' '+amount;
  notice(message);
  $('#notice').innerHTML=`<span class="powerChange" role="img" aria-label="${message}">
    <b>${I('shield')}${total}</b><strong class="${gain?'gain':'loss'}">${gain?'↑':'↓'} ${amount}</strong></span>`;
  return true;
}
let towerFloor=0;
function bookTabs(active){
  const talent=active==='talents';
  return '<div class="bookTabs">'+[['talents','天賦卡冊'],['taskBook','聖物']].map(([id,label])=>
    B(id,label,id===active?'selected':'',label,id===active)).join('')+
    B(talent?'drawOdds':'sealRates','!','bookOdds',talent?'查看天賦加成與抽卡機率':'查看祈願機率')+'</div>';
}
const shared={shopWeek:()=>platform.clock.week(),shopClaim:id=>platform.claimed(id),
  taskEvent:AcornTasks.event,taskKills:AcornTasks.kills,taskWish:AcornTasks.wish,
  shopTransact:(delta,opts)=>platform.transact(delta,opts),isShop:()=>page==='store',pageId:()=>page,shopDay:()=>platform.clock.day(),shopTab:i=>market.shopTab(i),syncShop:refresh,bookTabs,data,save,commitChange,I,B,btn,reportButtons,badge,medal,dialog,notice,play,home,fight,clock,lv,fmt,money};
const offers=createOffers(shared,platform);
const levelGoal=createLevelGoal(shared,platform);
function energyCap(){return stamina.cap+(offers.active(122)?20:0)}
shared.energyCap=energyCap;
const expansion=createBelfry(shared,platform);
shared.towerTickets=expansion.tickets;
const camp=createCamp({...shared,runePackEntry:()=>runePacks.entry()},platform);
const rankings=createRankings(shared,camp.name);
shared.loadout=camp.stats;
shared.loadoutSources=camp.sources;
shared.powerChange=powerChange;
shared.activeRelics=Arena.activeRelics;
shared.today=camp.today;
shared.runeReady=camp.runeReady;
shared.ruinsPending=camp.ruinsPending;
const seals=createSeals(shared,platform);
const market=createMarket({...shared,compactNumber},platform);
const runePacks=createRunePacks({...shared,market,compactNumber,addRune:camp.addRune,gem:camp.gem},platform);
const island=createIsland({...shared,overlay,change,syncProgress,L},platform);
const pvp=createArenaView({...shared,overlay,change,market,addRune:camp.addRune,compactNumber,
  clearEffects(){clearCurrency();$('#notice').classList.remove('on')},
  canSkip:()=>offers.active(121),player(frame){
    const source=camp.sources();
    if(frame!==undefined)source.frame=frame;
    const {atk,hp}=camp.stats(growth.stats(),source);
    return {name:camp.name(),power:GrowthMath.playerPower(data,source),atk,hp};
  }},platform);
const smith=createSmith(shared,()=>page);
shared.smithReady=smith.ready;
const fair=createFair({I,B,btn,dialog,choose,choiceCard});
const visitNames={door:'蜂巢岔路',gift:'女武神',blessing:'天使',bargain:'惡魔契約',wheel:'幸運轉盤'};
// 只保留本次瀏覽的來源。交易內部會重建大廳，因此在玩家實際離開分區時才清除。
const origins=new Map();
// 詳情窗下方保留來源頁，關閉時由當前遊戲資料重建。
function clearHubBackdrop(){
  game.querySelector(':scope > .hubBackdrop')?.remove();
  game.querySelector(':scope > .drawBackdrop')?.remove();
}
const hubLinks={
  activities:{daily:'daily',tower:'tower',runeRuins:'rune-ruins'},
  inventory:{gearStock:'equipment',equip:'equipment',crate:'supply',store:'store',tasks:'task',events:'events',energy:'energy'}
};
let outing=null,goals=null,summary=null;
let showWave;
const journal=[];
const potionPrice=ACORN_OPERATIONS.shop.supplies.find(o=>o.id===ACORN_OPERATIONS.shop.reviveId).price;
let growth=createGrowth(shared),runGoldPercent=100;
function syncProgress(){
  if(platform.status==='unavailable'||!platform.sync())return false;
  huntPending=data.huntAt===undefined;
  restoreProgress();
  L.flush('sync');
  growth=createGrowth(shared);
  soundPreference();
  return true;
}
const hudName=()=>towerFloor?'tower-hud':'battle-hud';
function fit(){
  // 各頁和戰場共用 360 × 640 座標，較長的手機才向上下延伸導覽。
  const scale=Math.min(innerHeight/640,innerWidth/360),extra=Math.max(0,(innerHeight/scale-640)/2);
  game.style.setProperty('--s',scale);game.style.setProperty('--extra',extra+'px');
  body.classList.add('compact');
  body.classList.toggle('tall',extra>0.5);
  body.style.setProperty('--board',360*scale+'px');
}
function change(id){
  if(page==='island'&&id!==page)island.leave();
  if(page==='cross-arena'&&id!==page)pvp.leave();
  if(page!==id){$('#notice').classList.remove('on');clearCurrency()}
  const modal=id!=='lobby-home'&&id!==hudName();
  lobby.inert=field.inert=modal;
  page=game.dataset.page=id;
}
const currencies={
  energy:['bolt','energy','體力','#ffad26'],gold:['coin','store','金幣','#ffc234'],
  gems:['gem','tasks','寶石','#65ddff'],aurora:['aurora',null,'極光晶','#efabff']
};
const balance=k=>k==='energy'?data.energy+'/'+energyCap():fmt(data[k]);
const power=()=>GrowthMath.playerPower(data,camp.sources());
// P008 玩家列 21,419 → 21.41K。萬以下與百萬以上的切換點暫按欄寬處理。
function compactNumber(n){
  if(n<10000)return fmt(n);
  const digits=String(n),group=Math.floor((digits.length-1)/3),cut=digits.length-group*3;
  return digits.slice(0,cut)+'.'+digits.slice(cut,cut+2)+['','K','M','B','T','Q'][group];
}
const counterText=k=>k==='energy'?balance(k):compactNumber(data[k]);
function header(){
  const counter=k=>{
    const [icon,action,label]=currencies[k];
    return B(action,I(icon)+'<span title="'+balance(k)+'">'+counterText(k)+'</span><span class="add">+</span>','counter',label+' '+balance(k));
  };
  const score=power(),force=compactNumber(score);
  const frame=data.crossArena?.league.frameUntil>platform.clock.now()?' caFrame':'';
  return `<div class="status">
  ${B('stats',`<span class="face${frame}"><img alt="" src="art/fox.png"></span><span class="name">${camp.name()}</span><span>Lv. ${lv()}</span><span class="force" title="戰力 ${fmt(score)}">${I('shield')}${force}</span>`,'profile','玩家紀錄，戰力 '+fmt(score))}
  ${counter('energy')}${counter('gold')}${counter('gems')}</div>`;
}
// 領取按鈕會隨入帳重畫。保留舊位置，等同一次操作畫完才定位新的資源列。
let rewardButton=null,flight=null;
function clearCurrency(){
  if(!flight)return;
  for(const animation of flight.animations)animation.cancel();
  flight.layer.remove();
  flight=null;
}
function queueCurrency(delta){
  const gains=Object.keys(currencies).filter(k=>delta[k]>0);
  if(!gains.length)return;
  const origin=rewardButton?.getBoundingClientRect();
  queueMicrotask(()=>{
    if(document.hidden||arena)return;
    // 彈窗後面可能仍是領取前的畫面，連同同筆交易扣掉的貨幣一起更新。
    for(const [k,[,action,label]] of Object.entries(currencies)){
      if(!action||!delta[k])continue;
      for(const button of game.querySelectorAll('.status .counter[data-action="'+action+'"]')){
        const amount=button.querySelector('span');
        amount.textContent=counterText(k);
        amount.title=balance(k);
        button.setAttribute('aria-label',label+' '+balance(k));
      }
    }
    if(!game.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    flyCurrency(gains,delta,origin);
  });
}
function flyCurrency(gains,delta,origin){
  clearCurrency();
  const layer=document.createElement('div');
  layer.className='currencyFlight';
  layer.setAttribute('aria-hidden','true');
  layer.innerHTML='<div class="flightBalances"></div>';
  game.append(layer);
  const animations=[];
  flight={layer,animations};
  const rect=layer.getBoundingClientRect(),scale=rect.width/360;
  const center=r=>[(r.left+r.width/2-rect.left)/scale,(r.top+r.height/2-rect.top)/scale];
  const loot=overlay.querySelector('.resultChip,.towerPrize,.prize,.lead,.shopManifest');
  const [x,y]=center(loot?.getBoundingClientRect()||(origin?.width?origin:rect));
  const bar=overlay.hidden?lobby:overlay.querySelector('.hubBar');
  const backdrop=game.querySelector(':scope > .hubBackdrop')||lobby;
  const targets=gains.map(k=>{
    const [icon,action]=currencies[k];
    const selector='.status .counter[data-action="'+action+'"]';
    const packTarget=['rune-packs','rune-pack-receipt'].includes(page)&&game.querySelector('.rpWallet [data-rp-item="'+(k==='gold'?1:2)+'"] .icon');
    const target=packTarget||(action?bar?.querySelector(selector+' .icon'):overlay.querySelector('.valueBalance .icon'));
    if(target)return target;
    // 視窗遮罩會壓暗底圖。僅把受影響的欄位原位提亮，不複製可操作按鈕。
    const counter=action&&backdrop.querySelector(selector);
    const chip=document.createElement('span');
    if(counter?.offsetWidth&&overlay.querySelector('.sheet')?.offsetTop>48){
      const box=counter.getBoundingClientRect();
      chip.className='counter flightCopy';
      chip.style.cssText='left:'+(box.left-rect.left)/scale+'px;top:'+(box.top-rect.top)/scale+'px;width:'+box.width/scale+'px';
      chip.innerHTML=counter.innerHTML;
    }else{
      // 全版結算或沒有常駐欄位的貨幣，暫時在上方顯示實際餘額。
      chip.className='flightChip';
      chip.innerHTML=I(icon)+balance(k);
    }
    layer.firstChild.append(chip);
    return chip.firstChild;
  });
  function animate(el,frames,duration,delay=0){
    const a=el.animate(frames,{duration,delay,fill:'both'});
    animations.push(a);
  }
  gains.forEach((k,index)=>{
    const [icon,,,tint]=currencies[k],target=targets[index];
    const [tx,ty]=center(target.getBoundingClientRect());
    const count=delta[k]===1?1:gains.length===1?5:3;
    const base=index*72;
    // 先從獎品彈開，短暫翻面，再加速收攏。固定偏移不消耗戰鬥或抽獎亂數。
    for(let i=0;i<count;i++){
      const piece=document.createElement('i');
      piece.dataset.currency=k;
      piece.style.color=tint;
      piece.innerHTML=I(icon);
      layer.append(piece);
      const side=(index-(gains.length-1)/2)*42;
      const dx=Math.max(14-x,Math.min(346-x,side+[4,-29,31,-47,49][i]));
      const dy=[-46,-29,-20,4,-7][i],turn=(i%2?1:-1);
      const frames=Array.from({length:31},(_,j)=>{
        const t=j/30,p=Math.min(1,t/.27),lift=1-(1-p)**3;
        const f=Math.max(0,(t-.23)/.77)**1.78;
        const px=(x+dx*lift)*(1-f)+tx*f,py=(y+dy*lift)*(1-f)+ty*f;
        const size=.34+.78*lift-.38*f;
        const flip=k==='gold'?.24+.76*Math.abs(Math.cos(t*Math.PI*2)):1;
        const angle=turn*(k==='gold'?165:36)*Math.sin(Math.PI*t);
        return {transform:'translate('+px+'px,'+py+'px) rotate('+angle+'deg) scale('+size*flip+','+size+')',
          opacity:Math.min(1,t*12,(1-t)*19)};
      });
      animate(piece,frames,640,base+i*44);
    }
    const hit=base+593;
    animate(target,[{scale:1},{scale:1.43,filter:'brightness(1.35)',offset:.25},{scale:.94,offset:.73},{scale:1}],335,hit);
    const amount=document.createElement('b');
    amount.style.cssText='left:'+Math.min(318,Math.max(42,tx+12))+'px;top:'+(ty+14)+'px;color:'+tint;
    amount.textContent='+'+fmt(delta[k]);
    layer.append(amount);
    animate(amount,[{opacity:0,transform:'translate(-50%,9px) scale(.6)'},
      {opacity:1,transform:'translate(-50%,0) scale(1.13)',offset:.25},
      {opacity:1,transform:'translate(-50%,0)',offset:.68},
      {opacity:0,transform:'translate(-50%,-6px)'}],585,hit);
  });
  animate(layer.firstChild,[{opacity:0},{opacity:1,offset:.14},{opacity:1,offset:.86},{opacity:0}],1180+72*(gains.length-1));
  Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(flight?.layer===layer)clearCurrency()});
}
addEventListener('resize',clearCurrency);
addEventListener('pagehide',clearCurrency);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearCurrency()});
function navigation(active='home'){
  const daily=camp.today();
  const available=(daily.remaining>0&&!platform.claimed(daily.claim))||(camp.runeReady()&&(camp.ruinsPending()||data.signItems.signItem125>0||data.signItems.signItem147>0));
  return '<nav aria-label="主要功能" class="nav">'+[['store','store','商店'],['equip','gear','裝備'],['home','map','戰役'],['collection','cards','收藏'],['activities','calendar','活動']].map(([k,i,t])=>B(k,I(i)+'<span>'+t+'</span>'+badge(k==='activities'&&available),k===active?'sel':'',t)).join('')+'</nav>';
}
function home(){
  rewardPreview=null;
  clearHubBackdrop();
  towerFloor=0;delete body.dataset.floor;delete body.dataset.campaignArt;delete body.dataset.goldCave;
  journal.length=0;summary=null;
  outing=null;refresh();change('lobby-home');body.dataset.stage=stage;body.classList.remove('inGame');
  overlay.hidden=field.hidden=true;lobby.hidden=false;overlay.innerHTML='';Sound.scene('home');
  const locked=lock(),practice=data.energy<stamina.entry;
  const startLabel=locked?'解鎖條件':hard?'準備挑戰':'開始冒險';
  const entryCost=locked?'尚未開放':practice?'自由練習':I('bolt')+stamina.entry;
  lobby.innerHTML=`<div class="mid">
  <div class="cast"></div>
  <div class="foxy"><img src="art/fox.png" alt="弓手小狐狸"><i class="glint"></i></div>
  ${expansion.lobbyFriend()}
  <div class="stageBar">
  ${B('prev',I('arrow'),'round prev','上一關')}
  ${chapterHeading()}
  ${B('next',I('arrow'),'round','下一關')}</div>
  <div class="rewardDock">${medal('hunt','leaf','遊獵',huntQuote().steps>0)}${rewardEntry()}</div>
  ${B('start',I(locked?'lock':'play')+'<span>'+startLabel+'</span><span class="entryCost">'+entryCost+'</span>','playNow',
    startLabel+'，'+(locked||practice?entryCost:'消耗 '+stamina.entry+' 體力'))}
  ${B('hard','<span class="modeKnob" aria-hidden="true">'+I(hard?'fire':'target')+'</span>'+I('arrow'),'difficulty'+(hard?' hard':''),hard?'困難，切換為普通':'普通，切換為困難')}
  </div>
  ${header()}
  ${B('menu',I('menu'),'round menuButton','選單')}
  <div class="dock left offerDock">${offers.lobby()}${medal('ranking','trophy','排行榜')}</div>
  <div class="dock right">${levelGoal.entry()}${medal('tasks','scroll','任務',[0,1,2,3].some(canClaim))}${island.entry()}</div>${navigation()}`;
  if(!arena&&data.activeRun)offerRun();
}
function dialog(id,title,content,{close='home',cls='',icon,tools=''}={}){
  if(close&&origins.has(id))close=origins.get(id);
  change(id);overlay.hidden=false;
  // 補購與說明窗保留原畫面為不可操作的底圖，切頁時移除。
  const result=overlay.querySelector('.drawPage');
  if(result||id!=='rune-pack-confirm')game.querySelector(':scope > .drawBackdrop')?.remove();
  if(result&&['key-buy','seal-buy','side-buy','crate-rates','ruins-cost','ruins-info','rune-pack-confirm','rune-pack-receipt','smith-confirm','smith-guide'].includes(id)){
    result.inert=true;
    result.setAttribute('aria-hidden','true');
    result.classList.add('drawBackdrop');
    game.append(result);
  }
  if(cls.split(' ').includes('hubPage')){
    clearHubBackdrop();
    // 底部導覽分頁與大廳共用常駐玩家列，靠導覽切換，不設關閉鈕。由其他頁跳轉進來時，左側保留返回來源的按鈕。
    const back=close==='home'?'':B(close,I('arrow'),'round cross',close.startsWith('shopTab:')?'返回商店':'返回背包');
    overlay.innerHTML=`<article class="sheet ${cls}" aria-label="${title}">
      <header class="hubBar">${header()}</header>${back||tools?'<div class="hubTools">'+back+tools+'</div>':''}
      <div class="hubBody" data-scroll>${content}</div>
      ${navigation(id==='equipment'||id.startsWith('roster-')?'equip':['talents','task-book'].includes(id)?'collection':id)}</article>`;
    return;
  }
  const sourcePage=overlay.querySelector('.hubPage');
  if(sourcePage){
    sourcePage.inert=true;
    sourcePage.setAttribute('aria-hidden','true');
    sourcePage.classList.add('hubBackdrop');
    game.append(sourcePage);
  }
  overlay.innerHTML=`<div class="shade" ${close?'data-action="'+close+'"':''}></div>
  <article class="sheet ${cls}" role="dialog" aria-label="${title}" aria-modal="true">
    <h2>${icon?I(icon):''}${title}</h2>
    ${close?B(close,I('close'),'round cross','關閉'):''}
    ${content}</article>`;
}
function taskTrack(){
  if(!taskMarks[tab])return '';
  const {points,marks}=activity(tab),reset=tab===2?'week':'day';
  return `<div class="task-activity"><div class="task-track">
    <div class="task-balance"><b>${tab===1?'每日':'每週'}活躍</b><strong>${points}</strong></div>
    <div class="task-chests"><div class="task-rail" aria-hidden="true"><i style="width:${Math.min(100,points*100/activityCap)}%"></i></div>
    ${marks.map(({goal,ready,done,reward},j)=>{
      const state=done?'已領取':ready?'領取':'預覽';
      const detail=Object.entries(reward).map(signText).join('、');
      return B('stamp:'+j,I(done?'openChest':'chest')+`<b>${goal}</b>`+(done?I('check'):badge(ready)),
        'task-chest '+(done?'task-opened':ready?'task-lit':'task-locked'),goal+' 活躍 · '+detail+' · '+state,done);
    }).join('')}</div></div>
    <div class="task-caption">${I('calendar')}${tab===2?'週一':''}更新倒數 <time data-reset="${reset}">${AcornTasks.left(reset,platform.clock.now())}</time></div></div>`;
}
// 領取後當日仍展示本次獎勵。舊版已領過且沒有天數的當天回傳 -1。
const signIndex=()=>(data.signInCount-Number(taskDone(0,0)))%signIn.length;
const signText=([key,n])=>(signNames[key]||prizeKinds[key][1])+' × '+fmt(n);
function signInventory(){
  const held=Object.entries({...data.signItems,signItem118:expansion.tickets().count}).filter(([,n])=>n>0);
  if(!held.length)return '';
  return `<div class="row">${I('bag')}<div><b>持有物品</b>
    ${held.map(item=>'<small>'+signText(item)+'</small>').join('')}</div></div>`;
}
const taskIcon=key=>prizeKinds[key]?.[0]||({signItem118:'towerTicket',signItem125:'shovel',signItem147:'promiseShovel',signItem5000:'scroll',signItem137:'wing',signItem3500:'gear',signItem116:'cards',signItem235:'leaf',signItem279:'store'})[key]||'bag';
const taskLoot=reward=>Object.entries(reward).map(([k,n])=>
  '<span class="task-loot" title="'+signText([k,n])+'">'+I(taskIcon(k))+'<b>'+fmt(n)+'</b></span>').join('');
function calendarGrid(){
  const current=signIndex(),claimed=taskDone(0,0);
  const cells=signIn.map((reward,i)=>{
    const day=i+1,big=day%7===0,today=i===Math.max(current,0),paid=i<current||today&&claimed;
    const tag=big?(day===28?'終極大獎':'超大獎'):'';
    const label='第 '+day+' 天 '+tag+' '+Object.entries(reward).map(signText).join('、');
    const status=paid?'已領取':today?'可領取':'';
    return B(today?'claim:0':'signInfo:'+i,
      '<span class="sign-day">'+String(day).padStart(2,'0')+(big?'　'+tag:'')+'</span>'+
      '<span class="sign-loot">'+taskLoot(reward)+'</span>'+(paid?I('check'):today?'<b class="sign-now">可領取</b>':''),
      'sign-cell'+(big?' sign-big':'')+(day===28?' sign-final':'')+(today?' sign-today':'')+(paid?' sign-paid':''),
      label+' '+status,today&&paid);
  }).join('');
  return (current<0?'<small>今日已簽到，明天從第 1 天開始</small>':'')+
    '<div class="sign-grid">'+cells+'</div>'+signInventory();
}
function taskLine(t){
  const {j,id,title,progress,goal,points,done,ready,command,bundle}=t;
  const state=done?'done':ready?'ready':'open';
  const progressText=fmt(Math.min(progress,goal))+' / '+fmt(goal);
  const pointsBox=points?'<b class="task-points">+'+points+'<span> 活躍</span></b>':
    '<div class="feat-loot" aria-label="'+Object.entries(bundle).map(signText).join('、')+'">'+taskLoot(bundle)+'</div>';
  const detail=t.showList?B('featInfo:'+id,'<span></span>','feat-info','查看各階獎勵'):'';
  const action=done||ready?btn('claim:'+j,done?'已領取':'領取',done?'':'green',done):
    command?btn(command,'前往'):'';
  return `<div class="row task-row" data-task="${j}" data-id="${id}" data-state="${state}">${pointsBox}
    <div class="task-label"><b>${title}</b>
      <div class="task-progress"><i style="width:${Math.min(100,progress*100/goal)}%"></i><span>${progressText}</span></div>
    </div>${detail}${action}</div>`;
}
function tasks(){
  refresh();
  const title=['每日簽到','每日任務','每週任務','冒險成就'][tab];
  const rank=t=>t.done?2:t.ready?0:1;
  const content=tab===0?calendarGrid():taskRows(tab).sort((a,b)=>rank(a)-rank(b)).map(taskLine).join('');
  dialog('task',title,`${taskTrack()}<div class="rows" data-scroll>${content}</div>
    <div class="tabs">${['簽到','每日','每週','成就'].map((t,i)=>B('tab:'+i,t+badge(canClaim(i)),tab===i?'active':'')).join('')}</div>`,
    {icon:'scroll',cls:'task-sheet task-center task-tab-'+tab});
  if(tab===0){
    const scroller=overlay.querySelector('.rows'),target=scroller.querySelector('.sign-today');
    scroller.scrollTop=target.offsetTop-scroller.clientHeight/2+target.clientHeight/2;
  }
}
function taskPreview(title,body){
  const sheet=overlay.querySelector('.task-center');
  if(!sheet)return;
  sheet.insertAdjacentHTML('beforeend','<div class="task-preview" role="dialog" aria-label="'+title+'">'+
    '<section><b>'+title+'</b>'+body+'</section></div>');
}
function previewItems(title,reward){
  taskPreview(title,Object.entries(reward).map(pair=>'<div>'+I(taskIcon(pair[0]))+signText(pair)+'</div>').join(''));
}
function featInfo(id){
  const t=taskRows(3).find(r=>r.id===id);
  if(tab!==3||!t?.showList)return;
  taskPreview('成就獎勵',AcornTasks.details(t.chain).map(r=>
    '<div class="'+(id===r.id?'current-feat':'')+'"><span>'+r.title+'</span><span>'+
    (taskDone(3,r.id)?'已領取':Object.entries(AcornTasks.reward(r)).map(signText).join('、'))+'</span></div>').join(''));
  overlay.querySelector('.current-feat')?.scrollIntoView({block:'nearest'});
}
const prizeKinds={gold:['coin','金幣'],gems:['gem','寶石'],potions:['potion','復活藥水'],keys:['crateKey','寶箱鑰匙'],scrolls:['scroll','強化卷軸'],dewKeys:['dewKey','晨露鑰匙'],duskKeys:['duskKey','暮星鑰匙'],wishStones:['star','祈願石']};
const prizeKey=r=>Object.keys(prizeKinds).find(k=>Object.hasOwn(r,k));
const prizeIcon=r=>prizeKinds[prizeKey(r)][0];
const prizeText=r=>prizeKinds[prizeKey(r)][1]+' × '+r[prizeKey(r)];
function taskPrize(icon,label,detail,source='tasks'){
  play('coin');rewardBack=source;
  let behind;
  if(source==='tasks'){
    tasks();
    behind=overlay.querySelector('.task-center');
    behind.inert=true;behind.setAttribute('aria-hidden','true');
    behind.classList.add('task-background');
  }
  dialog('reward-common','恭喜獲得',`<div class="prize">${I(icon)}</div><p class="big">${label}</p>
    ${detail?'<p>'+detail+'</p>':''}${btn('collect','收下','green')}`,{close:'collect',cls:'prizes'});
  const sheet=overlay.querySelector('.sheet');
  if(behind)overlay.prepend(behind);
  sheet.addEventListener('click',e=>{if(!e.target.closest('button'))sheet.querySelector('.btn').click()});
}
const activityIcon=reward=>taskIcon(prizeKey(reward)||Object.keys(reward)[0]);
// 一個箱子或一次簽到只寫一張收據，持有物品和可用資源必須同時入帳。
function grantTaskBundle(reward,claimId,onClaim){
  const items=Object.entries(reward);
  const wallet=Object.fromEntries(items.filter(([key])=>!Object.hasOwn(signNames,key)));
  const held=items.filter(([key])=>Object.hasOwn(signNames,key));
  return platform.transact(wallet,{claimId,mutate:d=>{
    for(const [key,n] of held)if(!expansion.grantHeld(d,key,n))return false;
    onClaim?.(d);
  }});
}
function claimSignIn(){
  const index=signIndex(),reward=signIn[index];
  const ok=grantTaskBundle(reward,taskReceipt(0,0),d=>{
    d.signInCount++;
    d.claimed.push(taskId(0,0));
  });
  if(ok)taskPrize(activityIcon(reward),'第 '+(index+1)+' 天簽到',Object.entries(reward).map(signText).join('<br>'));
  return ok;
}
function claimTask(kind,n){
  if(page!=='task'||!Number.isInteger(n))return;
  if(AcornTasks.expired(data,platform.clock.now())){
    refresh(true);tasks();notice('新的一天，任務已更新。');return;
  }
  if(kind==='stamp'){
    if(!taskMarks[tab])return;
    const mark=activity(tab).marks[n];
    if(!mark||mark.done)return;
    const label=(tab===1?'每日':'每週')+'活躍 '+mark.goal+' 點';
    if(!mark.ready)return previewItems(label,mark.reward);
    if(grantTaskBundle(mark.reward,mark.claimId)){
      taskPrize(activityIcon(mark.reward),label,Object.entries(mark.reward).map(signText).join('<br>'));return;
    }
  }else if(tab===0){
    if(n!==0||taskDone(0,0)||claimSignIn())return;
  }else{
    const t=taskRows(tab).find(r=>r.j===n);
    if(!t?.ready||t.done)return;
    if(grantTaskBundle(t.bundle||{},taskReceipt(tab,n),d=>{
      d[group(tab)].push(taskId(tab,n));
      if(tab===1)offers.earn(d,t.points);
    })){
      if(tab===3){
        taskPrize(activityIcon(t.bundle),t.title,Object.entries(t.bundle).map(signText).join('<br>'));return;
      }
      play('coin');tasks();notice((tab===2?'每週':'每日')+'活躍 +'+t.points);return;
    }
  }
  syncProgress();tasks();notice('領取未完成，請確認進度與儲存空間。');
}
const chapterItems={...prizeKinds,energy:['bolt','體力'],bow:['bow',ACORN_TABLES.equipment.slots[0].name],
  signItem5000:['scroll',signNames.signItem5000],signItem147:['promiseShovel',signNames.signItem147]};
function trackLoot(items){
  return '<div class="trackLoot">'+Object.entries(items).map(([key,n])=>{
    const [icon,label]=chapterItems[key];
    return `<div>${I(icon)}<b>${label}</b><strong>× ${fmt(n)}</strong></div>`;
  }).join('')+'</div>';
}
function claimChapter(key){
  if(page!=='chest')return;
  const row=chapterTrack()[chestIndex];
  if(!row?.ready||row.key!==key)return;
  const {bow,...reward}=row.items;
  if(!grantTaskBundle(reward,'chapter:'+row.id+'-'+row.goal,d=>{
    if(bow){d.gearItems.push({id:d.gearNext++,slot:0,grade:0,source:'drop'});AcornTasks.event(d,'gear')}
    if(row.last)d.gifts.push(row.id);
    else d.redeemed[row.paidKey]=true;
  })){
    syncProgress();chest();notice('領取未完成，請確認進度與儲存空間。');return;
  }
  play('coin');rewardBack='chest';
  dialog('reward-common','關卡獎勵',trackLoot(row.items)+btn('collect','收下','green'),{close:'collect',cls:'prizes'});
}
const rewardTabs=[
  {id:'hardStars',name:'困難星級挑戰',stars:true,mode:'H'},
  {id:'stars',name:'星級挑戰',stars:true,mode:'N'},
  {id:'hardChest',name:'困難通關獎勵',stars:false,mode:'H'},
  {id:'chest',name:'通關寶箱',stars:false,mode:'N'}
];
function prizeTabs(starPage){
  return '<div class="tabs rewardTabs" aria-label="獎勵分頁">'+rewardTabs.map(t=>{
    const active=t.stars===starPage&&t.mode===modeKey(),difficult=t.mode==='H';
    const ready=t.stars?readyStar(t.mode)>=0:chapterNext(t.mode)?.ready;
    return `<button type="button" data-action="rewardTab:${t.id}" class="${difficult?'hard ':''}${active?'active':''}"
      aria-pressed="${active}" aria-label="${t.name}${ready?'，可領取':''}">${I(t.stars?'star':'chest')}<span>${t.name}</span>${badge(ready)}</button>`;
  }).join('')+'</div>';
}
function prizeHeader(){
  const difficult=rewardHard(),mode=modeKey();
  const count=totalStars(),total=maps.length*3,progress=count/total;
  const bar=`<span class="xp"><i style="width:${Math.min(progress*100,100)}%"></i></span>`;
  const banner='prizeBanner'+(difficult?' hard':'');

  const i=readyStar(),ready=i>=0,next=starRewards[mode].find(r=>!data.starClaims[starKey(r)]);
  const text=ready?'可領 '+next.goal+' 星獎勵':next?'距下一箱還差 '+(next.goal-count)+' 星':'已領完全部寶箱';
  const intro=`${I('star')}<span class="starSummary"><b>${count} / ${total} 星</b>${bar}<small>${text}</small></span>`;
  const icon=`<span class="starBox">${I('chest')}<b>${ready?'領取':'星級寶箱'}</b></span>`;
  return `<div class="${banner}">${B('starChest',intro+(ready?'':icon),'starProgress','查看星級寶箱，累計 '+count+' 星')}
    ${ready?B('starClaim:'+i,icon+badge(true),'quickStar','直接領取 '+next.goal+' 星獎勵'):''}</div>`;
}
function chest(index){
  const list=chapterTrack(),difficult=rewardHard(),first=list.findIndex(r=>!r.done);
  chestIndex=Number.isInteger(index)?Math.min(list.length-1,Math.max(0,index)):first<0?list.length-1:first;
  const current=list[chestIndex];
  const card=offset=>{
    const row=list[chestIndex+offset];
    if(!row)return '';
    const {chapter,goal,unit,progress,done}=row;
    const cls=offset<0?'previous':offset>0?'following':'goalNext';
    return `<div class="trackCard ${cls}" data-key="${row.key}" ${offset?'aria-hidden="true"':'aria-current="step"'}>
      <b>第 ${chapter} 章　${maps[chapter-1]}</b>
      <span class="trackGoal">${chapter}-${goal}</span>
      ${I('chest')}${done?I('check'):''}
      <span class="xp"><i style="width:${Math.min(100,progress*100/goal)}%"></i></span>
      <small>${Math.min(goal,progress)} / ${goal} ${unit}</small></div>`;
  };
  const action=current.ready?btn('mile:'+current.key,'領取獎勵','green trackClaim'):
    `<div class="trackStatus">${current.done?'已領取':`第 ${current.chapter} 章完成 ${current.goal} ${current.unit}領取`}</div>`;
  dialog('chest',difficult?'困難通關獎勵':'通關寶箱',`<div class="chapterTrack">
    ${card(-1)}${card(1)}${card(0)}
    ${B('chestPrev',I('arrow'),'round chestPrev','上一檔',chestIndex===0)}
    ${B('chestNext',I('arrow'),'round chestNext','下一檔',chestIndex===list.length-1)}
    </div>${trackLoot(current.items)}${action}${prizeTabs(false)}`,{cls:'stageRewards'+(difficult?' hardTrack':'')});
  const track=overlay.querySelector('.chapterTrack');
  let drag;
  track.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
    drag=e;track.setPointerCapture(e.pointerId);
  };
  track.onpointercancel=()=>{drag=null};
  track.onpointerup=e=>{
    if(drag?.pointerId!==e.pointerId)return;
    const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;
    drag=null;
    if(Math.abs(dx)>Math.max(30,Math.abs(dy)*1.3))chest(chestIndex-Math.sign(dx));
  };
}
function focusRow(action){
  if(!action)return;
  const b=overlay.querySelector('button[data-action="'+action+'"]'),row=b?.closest('.row');
  if(!row)return;
  row.classList.add('goalNext');row.setAttribute('aria-current','step');
  row.scrollIntoView({block:'nearest',behavior:'instant'});
}
function stars(){
  const difficult=rewardHard();
  const rows=maps.map((name,i)=>{
    const info=Forest.plan(i+1,difficult),blocked=Forest.allowed(data,i+1,difficult);
    const best=data.stars[(i+1)+modeKey()]||0;
    const goal=info.timed?'擊敗 '+info.goal+' 隻':clock(info.time)+' 內通關';
    const label=blocked?'未解鎖':data.energy<stamina.entry?'練習':(difficult?'準備':'出發')+I('bolt')+stamina.entry;
    return `<div class="row"><div><b>${name}</b><span class="trialStars" aria-label="最高 ${best} 星">${starPips(best)}</span>
      <small>${goal}</small><small>受擊 ≤ ${info.hits} 次　·　不復活</small></div>${btn('starStart:'+i,label,'green mini',!!blocked)}</div>`;
  }).join('');
  dialog('star-list',difficult?'困難星級挑戰':'星級挑戰',`${prizeHeader()}
    <div class="rows" data-scroll tabindex="0" aria-label="各章星級條件">${rows}</div>${prizeTabs(true)}`,{cls:'stageRewards starSheet'});
}
function starChest(){
  const count=totalStars(),list=starRewards[modeKey()];
  const rows=list.map((r,i)=>{
    const done=data.starClaims[starKey(r)],ready=count>=r.goal;
    return `<div class="row${done?' collectedPrize':''}">${I(prizeIcon(r))}<div>${prizeText(r)}<small>累計 ${r.goal} 星</small></div>
      ${btn('starClaim:'+i,done?I('check')+'已領取':ready?'領取':'差 '+(r.goal-count)+' 星','green',!!done||!ready)}</div>`;
  }).join('');
  dialog('star-chest',rewardHard()?'困難星級寶箱':'星級寶箱',`<div class="starTally">${I('star')}累計 ${count} / ${maps.length*3} 星</div>
    <div class="rows" data-scroll tabindex="0" aria-label="累計星數獎勵">${rows}</div>`,{close:'stars',icon:'chest',cls:'starLoot'});
  const next=list.findIndex(r=>!data.starClaims[starKey(r)]);
  if(next>=0)focusRow('starClaim:'+next);
}
function claimStar(n){
  const r=starRewards[modeKey()][n];
  if(!['star-chest','star-list'].includes(page)||!r||totalStars()<r.goal||data.starClaims[starKey(r)])return;
  if(page==='star-list'&&n!==readyStar())return;
  const key=starKey(r),resource=prizeKey(r);
  if(platform.transact({[resource]:r[resource]},{claimId:'stars:'+key,mutate:d=>{d.starClaims[key]=true}})){
    taskPrize(prizeIcon(r),prizeText(r),(rewardHard()?'困難':'普通')+'累計 '+r.goal+' 星','starChest');
  }else notice('尚未入帳，請確認進度與儲存空間。');
}
function records(){
  dialog('records','冒險紀錄',`<div class="lead">${camp.name()}　Lv. ${lv()}　·　擊敗 ${data.kills} 隻怪物</div>
  <div class="recordPower">${I('shield')}戰力 <b>${fmt(power())}</b></div>
  <small>${xpText()}　·　最快時間與星數含舊版紀錄</small>
  <div class="rows" data-scroll tabindex="0" aria-label="各章最快通關"><div class="row table"><b>最快通關</b><b>普通</b><b>困難</b></div>
  ${maps.map((t,i)=>`<div class="row table"><b>${t}</b>${['N','H'].map(k=>{const id=(i+1)+k;return `<strong>${data.best[id]!=null?clock(data.best[id]):'—'}${data.stars[id]!=null?' ★'+data.stars[id]:''}</strong>`}).join('')}</div>`).join('')}</div>
  <p>共冒險 ${data.runs} 次　通關 ${data.wins} 次</p>${btn('home','回大廳')}`,{icon:'trophy',cls:'records-sheet'});
}
// 左側抽屜。點遮罩或下方關閉鈕回大廳。
function menu(){
  const entry=(id,ic,t)=>B(id,I(ic)+'<span>'+t+'</span>','drawerItem',t);
  dialog('side-menu','選單',`<div class="drawerHead"><span class="face"><img alt="" src="art/fox.png"></span>
    <b>${camp.name()}</b><small>Lv. ${lv()}</small></div>
    <div class="drawerList">${entry('settings','settings','設定')}${entry('inventory','bag','背包')}
    ${entry('help','bow','玩法說明')}${entry('stats','trophy','冒險紀錄')}</div>`,{cls:'drawer sideDrawer'});
}
function settings(){
  const toggle=(id,ic,t,v)=>B(id,`${I(ic)}${t}<b class="switch ${v?'yes':''}">${v?'開':'關'}</b>`,'row toggle');
  dialog('settings','設定',`<div class="rows">${toggle('music','music','音樂',data.music)}${toggle('sfx','speaker','音效',data.sfx)}</div>`,
    {icon:'settings',close:'menu'});
}
function help(){
  dialog('help','玩法說明',`<div class="tips"><p>${I('boot')}拖曳畫面、按方向鍵或 WASD 移動，避開敵人和紅色警示。</p>
    <p>${I('bow')}放開手指或按鍵，狐狸就會自動瞄準最近的敵人射擊。</p>
    <p>${I('cards')}累積經驗選技能。夥伴只在這一局跟隨，出發時會重新抽選。</p>
    <p>${I('map')}波次關清場後原地接戰，房間關從上方出口換房。女武神、天使和幸運輪盤在場地中央，靠近後可選擇獎勵。</p>
    <p>${I('leaf')}點葉子或按空白鍵施放落葉狂風，清除敵方飛彈，冷卻 12 秒。</p>
    <p>${I('pause')}按 Esc 或點暫停可休息。每次冒險可用一瓶藥水復活。</p></div>${btn('home','知道了','green')}`,{close:'menu'});
}
function map(){
  dialog('map','選擇關卡',`<div class="lead">${hard?'困難':'普通'}模式　·　選擇冒險地點</div><div class="rows">${maps.map((name,i)=>{
    const m=Forest.maps[i],locked=Forest.allowed(data,i+1,hard);
    const id=(i+1)+(hard?'H':'N');
    const icon={wave:'leaf',room:'wing',timed:'acorn'}[m.mode],length=m.mode==='timed'?m.time+' 秒':m.count+' '+m.unit;
    return B('map:'+i,`${I(icon)}<div>${name}<small>${locked||(m.title+' · '+length+' · '+bosses[i])}</small></div>${I(locked?'lock':i+1===stage?'check':'arrow')}${badge(data.clears.includes(id)&&!data.gifts.includes(id))}`,'row toggle '+(stage===i+1?'marked':''),`第 ${i+1} 章 ${name}`)
  }).join('')}</div><div class="pair">${btn('mode',hard?'普通模式':'困難模式')}${btn('scout','關卡情報','green')}</div>`,{icon:'map',cls:'map-sheet'});
}
let focus=1,reserveView=false;
function scout(n=1,selected=0,reserve=false){
  const rules=plan();
  reserveView=reserve&&rules.timed;
  focus=Math.max(1,Math.min(rules.count,n||1));
  const part=rules.chapters[focus-1];
  const units=reserveView?part.reinforcements.flatMap(g=>g.units):[...part.units,...(rules.timed&&part.king?[part.king]:[])];
  const target=units[selected]||units[0],point=target?.spawn;
  const title=rules.timed?(part.at-rules.timing.segmentSeconds+'–'+part.at+' 秒'):'第 '+focus+' '+rules.unit;
  const {atk,hp}=camp.stats(growth.stats());
  const events=part.events.map(id=>id==='bargain'?'契約機會':visitNames[id]);
  if(rules.walk&&rules.exploration.wheelAfter.includes(focus))events.push(visitNames.wheel);
  const recommended=rules.art?'':rules.focus?.map(id=>perk(id).name).join('、');
  const heading=`<div class="lead">${maps[stage-1]} · ${hard?'困難':'普通'}　${title}</div>${recommended?`<p class="scoutFocus">推薦能力　${recommended}</p>`:''}`;
  const nav=`<div class="pair">${btn('scan:'+(focus-1),'上一頁','mini',focus===1)}<b>${focus} / ${rules.count}</b>${btn('scan:'+(focus+1),'下一頁','mini',focus===rules.count)}</div>`;
  const groups=rules.walk?'<div class="scoutGroups">'+rules.chapters.filter(c=>c.n%rules.span===1)
    .map(c=>B('scan:'+c.n,c.n+'–'+(c.n+rules.span-1),c.rank===part.rank?'current':'')).join('')+'</div>':'';
  if(part.visit){
    const gift=part.visit==='gift';
    dialog('scout','關卡情報',heading+groups+`<div class="scoutVisit">${I(gift?'wing':'heart')}
      <b>${visitNames[part.visit]}</b><p>${gift?'選一張能力卡，最多出現兩張。':'選擇回復生命或獲得祝福。'}</p>
      <small>本${rules.unit}沒有敵人。選完直接進入下一戰。</small></div>${nav}
      ${btn('map','返回地圖','green mini')}`,{icon:'target',close:'map',cls:'intel'});
    return;
  }
  dialog('scout','關卡情報',`${heading}${groups}
    ${rules.timed?btn('reserve',reserveView?'增援名單　·　查看固定敵群':'固定敵群　·　查看增援','green mini'):''}
    <div class="formation">
      <canvas id="layout" aria-label="本段敵方預設位置"></canvas>
      <div class="${units.length>6?'scoutList':''}">${units.length>6?'<strong>敵群　'+units.length+' 隻</strong>':''}${units.map((e,i)=>B('enemy:'+i,`<b>${i+1}</b>${e.name}${reserveView?'<small>'+e.spawn.at+' 秒</small>':''}`,i===selected?'inspected':'')).join('')}</div>
    </div>
    <div class="foes"><div><b>${target.name}</b><b>生命</b><b>攻擊</b><b>經驗</b></div>
      <div><b>${target.skill}</b><b>${target.life}</b><b>${target.atk}</b><b>${target.xp}</b></div></div>
    <small>${point.pattern} · 座標 ${point.x}, ${point.y} · ${point.at?'段內第 '+point.at+' 秒':'開場'}<br>${target.tactic}</small>
    ${nav}
      <small>${!rules.timed&&part.children.length?'開場 '+units.length+' 隻 · 分裂 '+part.children.length+' 隻 · 合計 '+(units.length+part.children.length)+' 隻':'我方攻擊 '+atk+' · 生命 '+hp+' · '+(events.join('、')||(part.end?'首領戰':'一般戰'))}<br>${reserveView?'清空才有增援 · 不計金幣、經驗與擊殺任務':Forest.grade({},rules,false).labels.join(' · ')}</small>
    ${btn('map','返回地圖','green mini')}`,{icon:'target',close:'map',cls:'intel'});
  const list=$('.formation .scoutList');
  if(list&&selected){
    const pick=list.querySelector('.inspected');
    if(pick)list.scrollTop=pick.offsetTop-(list.clientHeight-pick.offsetHeight)/2;
  }
  drawFormation($('#layout'),units,selected);
}
let sceneList=[];
function inspectLive(n=0){
  const foes=sceneList;
  if(!foes.length||!['damage-report','field-log'].includes(page))return;
  if(page==='damage-report')remember();
  const pos=(n+foes.length)%foes.length,e=foes[pos];
  const actions={rush:'突進',jump:'震地',shoot:'射擊',nova:'環射',contact:'追蹤碰觸'};
  const contact=e.action==='contact';
  const state=e.landing?'落地判定中':e.warning?(e.track?'追蹤預警':'預警'):e.salvo?'連射中':e.moving?'進行中':'準備';
  const phase=e.phaseAt?(e.second?'第二階段':'第一階段')+'　·　':'';
  const detail=contact?'接觸我方時造成傷害':e.count?(e.turn?'追蹤':'發射')+' '+e.count+' 顆'+
    (e.salvo?'，剩 '+e.salvo+' 輪':e.repeat?' × '+e.repeat+' 輪':'')+
    (e.fragment?'，每顆分裂 '+e.fragment+' 發':'')+(e.summon?'，召喚上限 '+e.summon+' 隻':'')+
    (e.bounce?'，反彈 '+e.bounce+' 次':''):
    e.radius?'震地半徑 '+e.radius:'最遠突進 '+e.reach;
  dialog('field-log','敵方觀察',`<div class="lead">${e.summoned?'召喚 · ':e.reinforcement?'增援 · ':''}${e.name}　·　${e.skill}</div>
    <div class="recipe"><b>生命 ${e.hp} / ${e.life}　攻擊 ${e.atk}</b>
    <small>出生點　${e.sx}, ${e.sy}<br>現在位置　${e.x}, ${e.y}</small></div>
    <div class="recipe forecast"><b>${contact?actions.contact:state+' · '+actions[e.action]+'　約 '+e.remaining.toFixed(2)+' 秒'}</b>
    <small>${detail}${e.slowed?'　減速中':''}${contact?'':'<br>'+phase+(e.next===e.action?'連續':'接著')+actions[e.next]}</small></div>
    <div class="pair">${btn('track:'+(pos-1),'上一隻','mini')}<b>${pos+1} / ${foes.length}</b>${btn('track:'+(pos+1),'下一隻','mini')}</div>
    ${btn('returnView','回到傷害統計','green')}`,{close:'returnView',icon:'target'});
}
function events(){
  dialog('events','首勝好禮',`<div class="pair">${btn('camp','英雄與符文','green')}${btn('daily','金幣洞窟')}</div><div class="rows" data-scroll tabindex="0" aria-label="各章首勝獎勵">${maps.map((name,i)=>['N','H'].map(k=>{
    const id=(i+1)+k,last=chapterTrack(k).find(r=>r.id===id&&r.last);
    const loot=Object.entries(last.items).map(([key,n])=>chapterItems[key][1]+' × '+fmt(n)).join('、');
    return `<div class="row short">${I('chest')}<div>${name} · ${k==='N'?'普通':'困難'}<small>${last.done?'已領取':loot}</small></div>${btn('gift:'+id,'查看','green')}</div>`;
  }).join('')).join('')}</div>`,{icon:'calendar',cls:'events-sheet'});
}
function store(){
  refresh();
  market.store(stage);
}
function energy(){
  refresh();
  dialog('energy','冒險體力',`<div class="wallet">${money(3)} / ${energyCap()}</div><p>每 ${stamina.stepMinutes} 分鐘回復 1 點。每次出發消耗 ${stamina.entry} 點，體力不足時可自由練習。</p>
    <p>練習不消耗體力或藥水，也不計入任務、獎勵和紀錄。</p>${btn('store','前往商店')}`,{icon:'bolt'});
}
const perk=id=>PERKS.find(i=>i.id===id);
function huntQuote(now=platform.clock.now()){
  const elapsed=now-data.huntAt;
  const steps=Math.max(0,Math.min(huntRules.maxSteps,Math.floor(elapsed/huntInterval)));
  if(!steps&&data.legacyHuntAt===data.huntAt&&elapsed>=600000)
    return {steps:1,duration:600000,gold:8,xp:1,legacy:true};
  return {steps,duration:steps*huntInterval,...huntYield(steps)};
}
function huntYield(steps,quick=false){
  const chapter=huntRules.chapters.findLastIndex((_,i)=>!i||data.clears.includes(i+'N'));
  const rate=huntRules.chapters[chapter];
  const bonus=!quick&&offers.active(122)?1.2:1;
  return {chapter:chapter+1,gold:Math.floor(steps*rate.gold*bonus/(quick?huntRules.normalGoldMultiplier:1)),xp:Math.floor(steps*rate.xp*bonus)};
}
let huntReturn='home';
function openHunt(quick=false){
  if(page==='task')huntReturn='tasks';
  else if(page!=='quick-hunt'&&page!=='hunt'&&page!=='reward-common')huntReturn='home';
  refresh();
  if(huntPending&&platform.status==='ok'&&platform.transact({}))huntPending=false;
  if(quick){
    const {quickLimit,quickEnergy:cost,quickSteps:step}=huntRules;
    const left=Math.max(0,quickLimit-data.quickCount),{gold,xp,chapter}=huntYield(step,true);
    const times=offers.active(122)?Math.min(left,Math.floor(data.energy/cost)):0;
    const label=!left?'今日已用完':cost>data.energy?'體力不足':I('bolt')+cost+'　立即遊獵';
    dialog('quick-hunt','快速遊獵',`<div class="prize">${I('wing')}</div>
      <p>第 ${chapter} 章　快速遊獵 ${step*huntRules.stepMinutes/60} 小時</p>
      <div class="huntYield">${I('coin')}${gold}　·　帳號經驗 +${xp}</div>
      <p>今日剩餘 ${left} / ${quickLimit} 次　${money(3)}</p>
      <small>每次消耗 ${cost} 體力，每日午夜重置。<br>不套用一般遊獵的金幣加倍，不影響累積時間。</small>
      <div class="pair">${btn('hunt','返回')}${btn('quickClaim',label,'green',!left||data.energy<cost||platform.clock.day()!==data.huntDay)}</div>
      ${times>1?btn('quickMany:'+times,I('bolt')+cost*times+'　連續遊獵 '+times+' 次','mini'):''}`,{close:'hunt'});
  }else{
    const {gold,xp,chapter}=huntYield(1);
    dialog('hunt','森林遊獵',`<div class="prize">${I('leaf')}</div>
      <p class="huntTime"></p><div class="huntYield"></div><p class="huntNext"></p>
      <small>每 ${huntRules.stepMinutes} 分鐘累積一次，最多 ${huntRules.maxSteps} 次。<br>第 ${chapter} 章每次 ${gold} 金幣和 ${xp} 帳號經驗。</small>
      <div class="pair">${btn('quickHunt','快速遊獵')}${btn('huntClaim','領取收益','green',!huntQuote().steps)}</div>`,{close:huntReturn});
    updateHunt();
  }
}
function updateHunt(){
  const now=platform.clock.now(),{steps:n,duration,gold,xp,legacy}=huntQuote(now);
  const wait=Math.ceil((data.huntAt+(legacy?1:n+1)*huntInterval-now)/1000);
  $('.huntTime').textContent=legacy?'舊版已累積 10 分鐘，可先領取':'已累積 '+duration/60000+' / '+(huntRules.maxSteps*huntRules.stepMinutes)+' 分鐘';
  $('.huntYield').innerHTML=I('coin')+gold+'　·　帳號經驗 +'+xp;
  $('.huntNext').textContent=n===huntRules.maxSteps?'收益已滿，領取後繼續累積':now<data.huntAt?'等待裝置時間恢復':'下次收益　'+clock(wait);
  $('#overlay button[data-action="huntClaim"]').disabled=n===0;
}
function claimHunt(quick,times=1){
  if(page!==(quick?'quick-hunt':'hunt'))return;
  const now=platform.clock.now();
  if(platform.clock.day(now)!==data.huntDay){
    refresh();openHunt(quick);notice('日期已變更，請確認今日次數。');return;
  }
  refresh();
  if(!Number.isInteger(times)||times<1||times>1&&(!quick||!offers.active(122)))return;
  const quote=quick?{steps:huntRules.quickSteps,...huntYield(huntRules.quickSteps,true)}:huntQuote(now);
  const n=quote.steps,gold=quote.gold*times,xp=quote.xp*times,cost=quick?huntRules.quickEnergy*times:0;
  if(!n||cost>data.energy||(quick&&data.quickCount+times>huntRules.quickLimit)){openHunt(quick);return}
  const wasFull=data.energy>=energyCap();
  const ok=platform.transact({gold,accountXp:xp,energy:-cost},{mutate:d=>{
    d.huntCount+=times;
    AcornTasks.event(d,'hunt',times);
    if(quick){
      d.quickCount+=times;
      AcornTasks.event(d,'quick',times);
      if(wasFull)d.regen=now;
    }else{
      d.huntAt=n===huntRules.maxSteps?now:d.huntAt+quote.duration;
      delete d.legacyHuntAt;
    }
  }});
  if(!ok){notice('尚未入帳，請確認進度與儲存空間。');return}
  taskPrize('coin','金幣 × '+gold,'帳號經驗 +'+xp+(cost?'　·　體力 −'+cost:''),quick?'quickHunt':'hunt');
}
function start(practice=false){
  if(lock()){map();notice(lock());return}
  if(!hard){fight(0,practice);return}
  const free=practice||data.energy<stamina.entry,p=plan();
  dialog('hard-prep','困難挑戰',`<p class="big">${maps[stage-1]}</p><div class="huntYield">${progressText()}</div>
    <p>${p.timed?'擊敗 '+p.goal+' 隻':clock(p.time)+' 內通關'}　·　受擊 ≤ ${p.hits}　·　不復活</p>
    <div class="wallet">${money(3)} / ${energyCap()}</div>
    <small>${free?'自由練習不消耗體力，不計入獎勵與紀錄。':'確認才扣 '+stamina.entry+' 體力。主動退出不退體力，<br>不獲得本局收益，也不更新最佳進度。'}</small>
    <div class="pair">${btn('home','取消')}${B('confirmHard',free?'自由練習':'確認出發','btn green')}</div>`,{icon:'fire'});
  $('#overlay button[data-action="confirmHard"]').dataset.practice=free?'1':'0';
}
// 同一筆本機存檔保存入場費、道具和戰役。另一個分頁接手後，原分頁不得再次結算。
const restorable=Arena.canRestore;
let runOwner='';
function offerRun(){
  const run=data.activeRun,s=run?.state;
  if(!run||run.run!==data.runs||!Number.isSafeInteger(run.bonus)||run.bonus<100||run.bonus>250||!restorable?.(s)){
    L.log('error','checkpoint',{reason:!run?'missing':run.run!==data.runs?'run':!restorable?.(s)?'state':'bonus',savedRun:run?.run,runs:data.runs});
    delete data.activeRun;
    notice('這場冒險的紀錄無法讀取，已保留帳號進度。');return;
  }
  const m=Forest.stageData(s.stage,s.routeVersion);
  const where='第 '+Math.max(1,s.wave)+' '+m.unit+(s.eventRoom?' · '+visitNames[s.eventRoom]:'');
  const status=s.phase==='dead'?'等待復活':s.phase==='choosing'?(s.kind==='wheel'?'輪盤待領':'待選能力'):s.exitOpen?'出口開啟':'戰鬥中';
  dialog('continue-run','繼續冒險',`<div class="savedRun">${I('map')}<div>${m.name} · ${s.hard?'困難':'普通'}<small>${where}　·　${status}</small></div></div>
    <div class="choiceStats">${I('heart')}${s.hp} / ${s.maxHp}　Lv. ${s.level}</div>
    <p>回到上次記錄的位置<br>不再扣體力或增加出發次數</p>
    <div class="pair">${btn('abandonRun','結束這局')}${btn('resumeRun','繼續冒險','green')}</div>`,{icon:'leaf',close:null});
}
function resumeRun(drop=false){
  const run=data.activeRun;
  if(!run||!restorable(run.state))return home();
  stage=run.state.stage;hard=run.state.hard;body.dataset.stage=stage;
  fight(0,false,null,run);
  if(drop&&arena)finish(arena.snapshot(),true);
}
function keepRun(state){
  if(!runOwner||!state)return;
  L.scope('checkpoint',()=>{
    data.activeRun={owner:runOwner,run:data.runs,bonus:runGoldPercent,state};
    save();
  });
}
function superseded(){
  if(!runOwner||data.activeRun?.owner===runOwner)return false;
  runOwner='';fair.dispose();arena?.dispose();arena=null;
  home();notice('這局已由另一個分頁接手，請依最新紀錄繼續。');L.end({reason:'superseded'});return true;
}
function fight(floor,practice=false,journey=null,run=null){
  clearHubBackdrop();
  outing=journey;journal.length=0;summary=null;
  goals=floor||journey?null:Forest.plan(stage,hard,0,!!run&&run.state.routeVersion===undefined,run?.state.routeVersion);
  if(goals?.legacy)goals.walk=run.state.explore;
  refresh(true);towerFloor=floor;training=!run&&!floor&&(practice||data.energy<stamina.entry);
  revived=!!run?.state.reviveUsed;speed=1;
  runGoldPercent=run?.bonus??(100+Math.round(growth.stats().goldBonus*100));
  runOwner=goals&&!training?Date.now().toString(36)+'-'+Math.random().toString(36).slice(2):'';
  if(floor)body.dataset.floor=floor;
  if(outing?.goldCave)body.dataset.goldCave='';
  if(goals?.art)body.dataset.campaignArt=goals.art;
  else delete body.dataset.campaignArt;
  if(runOwner&&!run){if(data.energy>=energyCap())data.regen=Date.now();data.energy-=stamina.entry;data.runs++;data.dayRuns++}
  lobby.hidden=overlay.hidden=true;field.hidden=false;overlay.innerHTML='';body.classList.add('inGame');
  change(hudName());Sound.scene('battle');play('launch');
  hud.innerHTML=`<div class="hudTop">${B('pause',I('pause'),'round','暫停')}
  <div class="meter" role="group" aria-label="戰鬥進度"><div class="read"><b id="level"></b><span class="waveCounter" id="wave"></span></div>
  <div class="xp" role="progressbar" aria-label="${floor?'本波清場進度':'經驗值'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
  ${goals?.art&&!goals.timed?'<div class="waveTrack" aria-hidden="true"><div class="waveTrackNumbers"></div></div>':''}</div>
  <span class="hudCoins" role="status" aria-label="本局金幣">${I('coin')}<b>0</b></span></div>
  ${B('speed','1×','round speed','切換速度')}
  ${goals?`<div class="starGoals" role="group" aria-label="三星條件">${[goals.timed?'target':'clocktower','shield','potion'].map((icon,i)=>
    `<div class="starGoal" data-goal="${i}">${I('star')}${I(icon)}<b></b></div>`).join('')}</div>`:''}
  ${goals?.walk?'<div class="roomRoute" role="status"></div>':''}
  ${B('cast',I('leaf')+'<b></b>','castBtn','落葉狂風，空白鍵施放')}
  <div class="guide"></div>`;
  showWave=bindWaveCounter($('#wave'),$('.waveTrack'),goals?.chapters);
  const owner=runOwner,loadout=camp.stats(growth.stats());
  // 出戰面板的各來源。grown 是英雄與符文之前的合計，pct 是裝備品質的百分點。
  const {total:grown,...parts}=GrowthMath.progress(data);
  // 驗收面板指定的種子只用在下一局新開的主線或通天塔，用過就清掉。
  const fixed=run||outing?undefined:L.nextSeed;
  if(fixed!==undefined)L.nextSeed=undefined;
  const opened=L.begin({mode:floor?'tower':outing?'outing':training?'practice':'campaign',stage,hard:!floor&&!outing&&hard,floor,
    outing:outing?.name,resumed:!!run,seeded:fixed!==undefined||undefined,cost:owner&&!run?stamina.entry:0,energy:data.energy,goldPct:runGoldPercent,loadout,sources:{...parts,grown:{atk:grown.atk,hp:grown.hp},...camp.sources()},
    goals:goals&&{timed:goals.timed,goal:goals.goal,time:goals.time,hits:goals.hits}});
  let restoredChoice=run?.state.phase==='choosing',shownChoiceLevel;
  arena=Arena($('#arena'),{stage:floor||outing?1:stage,hard:!floor&&!outing&&hard,floor,...loadout,canSkipSkill:()=>offers.active(121),rerolls:(loadout.rerolls||0)+Number(offers.active(121)),
    clearedStage:maps.reduce((best,_,i)=>data.clears.includes((i+1)+'N')?i+1:best,0),
    gateArt:fair.gateArt,restore:run?.state,onCheckpoint:owner?keepRun:undefined,
    outing,seed:outing?.seed??fixed,opening:!!outing||growth.stats().opening,log:L.battle,
    sound:play,onHud:update,onChoice:(options,kind,s)=>{
      shownChoiceLevel=choice(options,kind,s,!restoredChoice,shownChoiceLevel)??shownChoiceLevel;
      restoredChoice=false;
    },onDeath:()=>transaction(()=>{if(arena&&owner===runOwner)L.scope('death',dead)}),
    onEnd:s=>transaction(()=>{if(arena&&owner===runOwner)L.scope('settle',()=>finish(s))})});
  if(opened)opened.seed=arena.snapshot().seed;
  if(owner&&data.activeRun?.owner!==owner)keepRun(arena.checkpoint());
  update(arena.snapshot());
}
// 編隊表內有編號的波次才進入預告。額外抽出的契約、轉盤不占用下一個波次。
function bindWaveCounter(label,track,chapters){
  const numbers=track?.firstElementChild,nodes=new Map();
  const names={start:'起點',battle:'一般戰鬥',gift:'女武神',blessing:'天使',boss:'首領',wheel:'幸運轉盤',bargain:'惡魔',door:'岔路'};
  const kinds=track?chapters.map(c=>names[c.visit]?c.visit:c.end?'boss':'battle'):[];
  const kindOf=n=>n===0?'start':kinds[n-1]||'battle';
  const art={
    start:'<path fill="white" d="M10 27h12l-4-4h-3v-6l12-5-14-7v17z"/>',
    battle:'<path fill="#e2f5ff" d="M4 3l6 1 16 18-4 4L4 9zm24 0-6 1L6 22l4 4L28 9z"/><path stroke="#ffbd43" stroke-width="3.4" d="M17 25l8-8m-18 0 8 8m-9 1 4-4m12 0 4 4"/>',
    gift:'<path fill="#ffdf6c" d="M4 9l6 3 6-9 6 9 6-3-4 15-6 4V16h-4v12l-6-4z"/><path fill="#fff6ce" d="M4 17L1 6l10 9zm24 0 3-11-10 9z"/><path fill="#e63d27" d="M16 6l3 5-3 3-3-3z"/>',
    blessing:'<ellipse cx="16" cy="7" rx="8" ry="3.1" fill="none" stroke="#ffe13c" stroke-width="2.6"/><path fill="#f2fffb" d="M16 22Q14 12 1 12q2 12 10 11l-2 3 7 2 7-2-2-3q8 1 10-11-13 0-15 10"/>',
    boss:'<path fill="#ffecdb" d="M9 23C-3 16 6 6 16 7c10-1 19 9 7 16v5H9z"/><path fill="#2f1826" d="M6 14l8 4q-7 6-8-4m20 0-8 4q7 6 8-4M15 24l1-3 1 3z"/><path fill="#ffd253" d="M10 10L8 3l5 3 3-5 3 5 5-3-2 7z"/>',
    wheel:'<circle cx="16" cy="16" r="12" fill="#ffd659"/><path d="M16 16V4a12 12 0 0 1 12 12H4a12 12 0 0 0 12 12z" fill="#e65742"/>',
    bargain:'<path fill="#ff7754" d="M4 4l8 7h8l8-7v13L16 28 4 17z"/>',
    door:'<path fill="#ffeeba" d="M6 28V13a10 10 0 0 1 20 0v15h-6V13a4 4 0 0 0-8 0v15z"/>'
  };
  const badge=n=>'<svg class="waveIcon" viewBox="0 0 32 32" aria-hidden="true" stroke="#392537" stroke-linejoin="round" stroke-linecap="round">'+art[kindOf(n)]+'</svg>';
  let milestone;
  if(track){
    numbers.insertAdjacentHTML('afterend','<b class="waveTitle">波次</b><i class="waveArrows"></i><span class="waveFuture"></span>');
    milestone=track.querySelector('.waveFuture');
    const lane=document.createElement('div');
    lane.className='waveLane';
    track.append(lane);lane.append(numbers);
  }
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer,origin=0,lastWave=0,lastCompleted=0,entering=false;
  function later(ms,callback){
    clearTimeout(timer);
    timer=setTimeout(()=>{if(track.isConnected)callback()},ms);
  }
  function hide(){
    clearTimeout(timer);
    entering=false;
    delete track.dataset.phase;
    numbers.replaceChildren();
    nodes.clear();
  }
  function close(){
    track.dataset.phase='close';
    later(200,hide);
  }
  function center(wave,total,from=wave){
    const first=Math.max(0,Math.min(wave,from)-1),last=Math.min(total,Math.max(wave,from)+1);
    const target=track.dataset.phase==='open'?Math.min(wave+1,total):wave;
    const next=kinds.findIndex((kind,i)=>i>=target+1&&kind!=='battle')+1;
    milestone.hidden=!next;
    milestone.dataset.wave=next||'';
    milestone.dataset.kind=next?kindOf(next):'';
    milestone.innerHTML=next?badge(next)+'<b>'+next+'/'+total+'</b>':'';
    track.dataset.last=wave===total;
    for(const [n,node] of nodes){
      if(n>=first&&n<=last)continue;
      node.remove();nodes.delete(n);
    }
    for(let n=first;n<=last;n++){
      let node=nodes.get(n);
      if(!node){
        node=document.createElement('span');
        node.className='waveNode';node.dataset.wave=n;node.dataset.kind=kindOf(n);
        node.innerHTML=badge(n)+'<b>'+(n||'')+'</b>';
        node.style.setProperty('--wave-position',n-origin);
        nodes.set(n,node);numbers.append(node);
      }
      node.dataset.current=n===wave;
    }
    numbers.style.setProperty('--wave-offset',origin-wave);
  }
  function open(wave,total){
    hide();
    origin=wave;
    track.dataset.phase='open';
    center(wave,total);
  }
  function slide(from,wave,total){
    entering=false;
    const duration=Math.round(380/speed);
    numbers.style.setProperty('--wave-slide',duration+'ms');
    track.dataset.phase='slide';
    center(wave,total,from);
    later(duration,()=>{
      track.dataset.phase='hold';
      center(wave,total);
      later(300,close);
    });
  }
  return s=>{
    const wave=s.wave+'/'+s.waves;
    const current=s.timed?clock(s.remaining):towerFloor?'第 '+(s.currentFloor??towerFloor)+' 層 · '+
      (s.towerTime?clock(Math.ceil(s.towerRemaining)):wave):wave;
    if(label.textContent!==current){
      label.textContent=current;
      if(track){
        label.dataset.kind=kindOf(s.wave);
        label.insertAdjacentHTML('afterbegin',badge(s.wave));
        label.setAttribute('aria-label','第 '+s.wave+' 波，共 '+s.waves+' 波，'+names[kindOf(s.wave)]);
      }
    }
    if(!track||s.timed)return;
    const from=lastWave,advanced=from>0&&s.wave>from;
    const cleared=from>0&&s.phase==='running'&&!s.eventRoom&&s.completed===s.wave&&s.completed>lastCompleted;
    lastWave=s.wave;lastCompleted=s.completed;
    const phase=track.dataset.phase;
    if(reduced.matches){
      if(phase)hide();
      return;
    }
    const visible=phase&&phase!=='close';
    if(advanced){
      if(visible)slide(from,s.wave,s.waves);
      else{
        open(from,s.waves);
        entering=true;
        later(130,()=>slide(from,s.wave,s.waves));
      }
    }else if(cleared&&!entering&&phase!=='slide'){
      if(!visible)open(s.wave,s.waves);
      later(900,close);
    }
  };
}
function update(s){
  const put=(sel,value)=>{const node=$(sel);if(node.textContent!==value)node.textContent=value};
  showWave(s);
  put('#level','Lv. '+s.level);
  const bar=$('#hud .xp'),percent=s.xp*100;
  bar.firstElementChild.style.width=percent+'%';
  bar.setAttribute('aria-valuenow',Math.round(percent));
  put('#hud .hudCoins b',fmt(s.coins));
  // 右側三星條件即時讀數，星星只在條件仍成立時亮起。
  if(goals){
    const met=[goals.timed?s.kills>=goals.goal:s.seconds<=goals.time,s.hits<=goals.hits,!revived];
    const reads=[goals.timed?s.kills+'/'+goals.goal:clock(s.seconds),s.hits+'/'+goals.hits,Number(revived)+'/0'];
    for(const node of hud.querySelectorAll('.starGoal')){
      const i=+node.dataset.goal,lit=met[i]?'1':'0';
      if(node.dataset.met!==lit)node.dataset.met=lit;
      if(node.lastElementChild.textContent!==reads[i])node.lastElementChild.textContent=reads[i];
    }
  }
  if(goals?.walk){
    const route=$('.roomRoute');
    route.dataset.open=s.exitOpen?'1':'0';
    route.dataset.gate=s.exitKind;
    // 出口或中央奇遇開放後，為讀屏與回看提供目的地。
    const dest=goals.chapters[s.wave];
    const place=dest?'第 '+dest.n+' '+s.unit+(dest.visit?' · '+visitNames[dest.visit]:dest.end?' · 首領':''):'通關';
    const center=['gift','blessing','wheel'].includes(s.exitKind);
    const destination=center?'場地中央 · '+visitNames[s.exitKind]:visitNames[s.nextEvent]||place;
    put('.roomRoute',s.exitOpen?destination:'');
  }
  const alert=s.bossIncoming?'首領即將登場':s.timed&&s.enemies.some(e=>e.reinforcement)?'增援':'';
  put('.guide',s.exitOpen?'':alert);
  const cooldown=Math.ceil(s.cooldown||0);
  $('.castBtn').disabled=s.exitOpen||!!cooldown;put('.castBtn b',cooldown?cooldown+'':'');
}
function unmask(){change(hudName());overlay.hidden=true;overlay.innerHTML=''}
const choiceRanks=['','精良','稀有','史詩','傳說'];
function skillIcon(card){
  const shared={blood:'fieldBlood',breeze:'fieldBreeze',might:'fieldMight',cadence:'fieldCadence',pulse:'fieldMight'};
  return I(shared[card.id]??card.id)||I(card.icon);
}
function choiceCard(option,index,tone='',role=''){
  const quality=Number.isInteger(option.quality)&&choiceRanks[option.quality]?option.quality:'neutral';
  const rank=choiceRanks[quality];
  const icon=skillIcon(option);
  if(rank){
    return `<button type="button" class="card rankCard" data-action="pick:${option.id}" data-quality="${quality}"
      ${option.contractPct?'aria-describedby="contract-price"':''}>
      <i class="rankFace"><i class="rankBody" aria-hidden="true"></i>
        <strong class="choiceRank">${rank}</strong><b class="rankTitle">${option.name}</b>
        <i class="rankArt">${icon}</i><span class="rankDesc">${option.desc}</span>
      </i></button>`;
  }
  const badge=tone?`<strong class="fairQuality">${role}</strong>`:'';
  const friend=Forest.cards.ids.includes(option.id);
  return `<button type="button" data-action="pick:${option.id}" data-quality="${quality}"${option.contractPct?' aria-describedby="contract-price"':''}
    class="card${tone?' fair-'+tone:''}${friend?' newFriend':''}"><em>${index+1}</em>${badge}
    ${tone?`<i class="fairSeal">${icon}</i>`:icon}<b>${option.name}</b><span>${option.desc}</span></button>`;
}
// 成局時已完成抽選與存檔。滾動圖帶只用現有圖示，不取用戰鬥或抽選亂數。
const activeRolls=new WeakMap();
function showRankRoll(sheet,kind){
  const cards=[...sheet.querySelectorAll('.rankCard')];
  if(!cards.length||cards.length!==sheet.querySelectorAll('.card').length)return;
  sheet.classList.add('skillDeal');
  if(!sheet.classList.contains('choiceEntering')||!sheet.animate||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const end=+cards[0].dataset.quality;
  if(!cards.every(card=>+card.dataset.quality===end))return;
  const angel=kind==='blessing',start=Math.min(end,['gift','bargain'].includes(kind)?2:1);
  // 12/20 第 2 局 17 波，從暗場到綠框 0.79 秒、藍框 1.62 秒、紫框 2.62 秒。
  // 女武神升金另有翻牌。天使依本作需求保留短滾動，固定治療格不參加抽選。
  const steps=[{rank:start,at:angel?290:760}];
  for(let rank=start+1;rank<=end;rank++)steps.push({rank,at:steps.at(-1).at+[0,0,850,1000,1210][rank]});
  const firstStop=steps.at(-1).at+(angel?510:640),gap=angel?180:330;
  const openAt=firstStop+gap*(cards.length-1)+(angel?230:450),duration=openAt+300;
  sheet.dataset.rolling='true';
  const motions=[];
  function animate(el,frames,delay,duration,fill='none',easing='linear'){
    const animation=el.animate(frames,{delay,duration,fill,easing});
    motions.push(animation);
    return animation;
  }
  function soundAt(motion,name){
    motion.finished.then(()=>{
      if(sheet.isConnected&&activeRolls.has(sheet)&&!document.hidden)play(name);
    },()=>{});
  }
  function settle(){
    if(!activeRolls.delete(sheet))return;
    delete sheet.dataset.rolling;
    for(const a of motions)a.cancel();
    for(const reel of sheet.querySelectorAll('.rankReel'))reel.remove();
  }
  activeRolls.set(sheet,settle);
  // 同一條時間軸結束才允許選卡。點選可提前看結果，避免把跳過當成選卡或重抽。
  const timeline=animate(sheet,[{opacity:.92},{opacity:1,offset:.06},{opacity:1}],0,duration);
  timeline.finished.then(settle,settle);
  const strip=angel?['fieldBlood','fieldBreeze','fieldMight','fieldCadence','fieldSpring']:
    ['fieldHoming','fieldBurn','field10706','field14002','fieldFrost','field10804'];
  for(const [index,card] of cards.entries()){
    const face=card.querySelector('.rankFace'),stop=firstStop+index*gap;
    const reel=document.createElement('i');
    reel.className='rankReel';reel.setAttribute('aria-hidden','true');
    const preview=angel&&card.dataset.action==='pick:heal'?['heart','fieldSpring','heart','fieldVitality','heart']:strip;
    const track=[...preview,preview[0]].map(id=>'<i>'+I(id)+'</i>').join('');
    reel.innerHTML=steps.map(({rank})=>'<i class="rollTier" data-step="'+rank+'"><i class="rankAura"></i>'+
      '<strong>'+choiceRanks[rank]+'</strong><i class="rollRim"></i></i>').join('')+
      '<i class="rollWindow"><i class="rollTrack">'+track+'</i></i><i class="rollFlare"></i><i class="rollStar"></i>';
    card.append(reel);
    const star=reel.querySelector('.rollStar'),flare=reel.querySelector('.rollFlare');
    animate(star,[{opacity:0,scale:'.1'},{opacity:1,scale:'1.14',offset:.55},{opacity:0,scale:'.5'}],
      steps[0].at-240,310);
    const spin=stop-steps[0].at,loops=Math.max(1,Math.round(spin/(preview.length*138)));
    const windowEl=reel.querySelector('.rollWindow');
    animate(windowEl,[{opacity:0},{opacity:1}],steps[0].at-40,95,'backwards');
    const run=reel.querySelector('.rollTrack').animate(
      [{transform:'translateY(-'+preview.length*100+'%)'},{transform:'translateY(0)'}],
      {duration:spin/loops,delay:steps[0].at,iterations:loops,fill:'both'});
    motions.push(run);
    const tiers=reel.querySelectorAll('.rollTier');
    steps.forEach(({rank,at},i)=>{
      const until=steps[i+1]?.at??stop+160;
      animate(tiers[i],[{opacity:1},{opacity:1}],at,until-at);
      if(!i)return;
      const build=rank===4?1080:rank===3?650:390;
      const glow=document.createElement('i');
      glow.className='rankBurst';glow.dataset.step=rank;
      reel.append(glow);
      animate(glow,[{opacity:0,scale:'1 1'},{opacity:.83,scale:'.56 1.2',offset:.44},
        {opacity:.25,scale:'.15 1',offset:.59},{opacity:.96,scale:'.85 1.23',offset:.81},
        {opacity:0,scale:'1.22 1.03'}],at-build,build+150);
      if(rank===4){
        animate(reel,[{transform:'perspective(420px) rotateY(0deg)'},{transform:'perspective(420px) rotateY(360deg)'}],
          at-970,790,'none','ease-in-out');
        for(let j=0;j<10;j++){
          const spark=document.createElement('i'),angle=j*Math.PI/5;
          spark.className='rankSpark';reel.append(spark);
          animate(spark,[{opacity:0},{opacity:1,offset:.16},
            {opacity:0,transform:'translate('+Math.round(63*Math.cos(angle))+'px,'+Math.round(110*Math.sin(angle))+'px) scale(.3)'}],
            at-160,600);
        }
      }
      const flash=animate(flare,[{opacity:0},{opacity:.95,offset:.44},{opacity:0}],at-150,315);
      if(index===0)soundAt(flash,'coin');
    });
    const settled=animate(reel,[{opacity:1},{opacity:0}],stop,150,'forwards');
    soundAt(settled,'click');
    const pop='cubic-bezier(.22,.85,.32,1.17)';
    animate(face.querySelector('.rankArt'),[{transform:'translateY(-26px) scale(.84)',opacity:0},{transform:'none',opacity:1}],stop,225,'backwards',pop);
    for(const el of face.querySelectorAll('.rankTitle,.choiceRank'))
      animate(el,[{opacity:0,translate:'0 7px'},{opacity:1,translate:'0 0'}],stop+92,165,'backwards','ease-out');
    animate(face.querySelector('.rankBody'),[{opacity:0,transform:'scaleY(.26)'},{opacity:1,transform:'scaleY(1)'}],
      openAt,245,'backwards',pop);
    animate(face.querySelector('.rankDesc'),[{opacity:0,translate:'0 -6px'},{opacity:1,translate:'0 0'}],
      openAt+80,210,'backwards','ease-out');
  }
}
function choiceGain(card,before,after,id,paid){
  const accepted=after.learnedCards.slice(before.learnedCards.length).find(skill=>skill.id===id);
  let feedback='skill',delta,label=accepted?.name;
  if(paid!==undefined&&accepted){
    feedback='cost';delta=-paid;
    label=paid>0?accepted.name+' · 生命上限 −'+fmt(paid):accepted.name;
  }else if(id==='oath'){
    feedback='cost';delta=after.maxHp-before.maxHp;
    label=delta<0?'生命上限 −'+fmt(-delta):accepted?.name;
  }else if(id==='heal'||id==='rest'){
    feedback=id==='rest'?'rest':'heal';delta=Math.max(0,after.hp-before.hp);
    label=delta>0?'恢復 '+fmt(delta)+' 生命':id==='rest'?'安然離開':'生命已滿';
  }
  if(!label)return;
  game.querySelector('.choiceGain')?.remove();
  const gain=document.createElement('div'),icon=card.querySelector('.icon');
  gain.className='choiceGain';gain.setAttribute('role','status');
  gain.dataset.choiceId=id;gain.dataset.choiceKind=before.kind;gain.dataset.feedback=feedback;
  gain.dataset.quality=card.dataset.quality;
  if(delta!==undefined)gain.dataset.delta=delta;
  if(icon)gain.append(icon.cloneNode(true));
  gain.append(label);game.append(gain);
  setTimeout(()=>gain.remove(),1100);
}
function choose(id){
  const current=arena;
  if(!current)return;
  const card=[...overlay.querySelectorAll('.picking[data-choice-kind] .card')].find(node=>node.dataset.action==='pick:'+id);
  const before=card?current.snapshot():null;
  const paid=before?.choiceRules===1&&before.kind==='bargain'?
    Forest.cards.contractCost(Forest.cards.restoreResearch('bargain',Forest.cards.researchById.get(id)),before.maxHp):undefined;
  if(!current.pick(id)||arena!==current)return;
  const after=current.snapshot();
  if(after.phase==='running')unmask();
  if(id==='decline')game.querySelector('.choiceGain')?.remove();
  else if(card)choiceGain(card,before,after,id,paid);
}
function choice(options,kind,s,animate,shownLevel){
  const canRoll=s.rerolls&&['gift','level','opening'].includes(kind);
  if(kind==='wheel'||kind==='door'){fair.show(kind,options,s,canRoll);return}
  const level=kind==='level'?s.level+Number(!!s.floor):null;
  if(Object.hasOwn(visitNames,kind))fair.show(kind,options,s,canRoll);
  else{
    const title=level?'等級提升 · Lv. '+level:outing?'金幣洞窟':s.choiceRules?'天賦 · 榮耀':'天賦啟程';
    const lead=level?'挑一項本局能力':outing?'選一項能力，挑戰五波敵人':'開局先選一項能力';
    dialog('skill-select',title,`<div class="lead">${lead}</div>
      <div class="choiceStats">${I('heart')}${s.hp} / ${s.maxHp}　${I('bow')}${s.atk}</div>
      <div class="cards">${options.map((p,i)=>choiceCard(p,i)).join('')}</div>
      <div class="reportActions">${level&&offers.active(121)?btn('pick:decline','放棄','mini') : ''}${canRoll?btn('reroll','重抽 · 剩 '+s.rerolls+' 次','green mini'):''}${btn('learned',I('cards')+'已學能力 · '+s.learnedCards.length,'mini')}</div>`,{close:'',icon:level?'star':'cards',cls:'picking'});
  }
  const sheet=overlay.querySelector('.picking');
  sheet.dataset.choiceKind=kind;
  if(level){
    sheet.dataset.choiceLevel=level;
    if(animate&&level>1&&level!==shownLevel)sheet.querySelector('h2').innerHTML=I('star')+
      `<span>等級提升 · Lv. <span class="choiceLevelCount"><i class="choiceLevelOld" aria-hidden="true" data-previous="${level-1}"></i><b>${level}</b></span></span>`;
  }
  if(animate)sheet.classList.add('choiceEntering');
  showRankRoll(sheet,kind);
  return level;
}
function objectives(s,grade){
  const labels=[goals.timed?'擊敗 '+s.kills+' / '+goals.goal:clock(s.seconds)+' / '+clock(goals.time),
    '受擊 '+s.hits+' / '+goals.hits,'復活 '+Number(revived)+' / 0'];
  return `<small class="earned">${s.win?'通關 · '+grade.stars+' 星':'未通關 · 本局 0 星'}</small>
    <div class="criteria">${labels.map((label,i)=>`<small class="${s.win&&grade.tests[i]?'met':''}">${s.win&&grade.tests[i]?'✓ ':''}${label}</small>`).join('')}</div>`;
}
function reportButtons(s){
  return `<div class="reportActions">${btn('damage',I('target')+'傷害統計','mini green')}${btn('learned',I('cards')+'已學能力 · '+s.learnedCards.length,'mini')}</div>`;
}
// 檢閱畫面暫存原本節點，返回選卡不重抽，返回結算不重發獎勵。
function remember(){
  activeRolls.get(overlay.querySelector('.skillDeal'))?.();
  overlay.querySelector('.choiceEntering')?.classList.remove('choiceEntering');
  const scroll=Array.from(overlay.querySelectorAll('[data-scroll]'),el=>[el,el.scrollTop]);
  journal.push({id:page,children:[...overlay.childNodes],scroll});
}
function returnView(){
  const prior=journal.pop();
  if(!prior)return;
  change(prior.id);
  overlay.replaceChildren(...prior.children);
  for(const [node,top] of prior.scroll)node.scrollTop=top;
}
function damageReport(){
  const s=arena?arena.snapshot():summary;
  const fromPause=page==='pause';
  remember();
  const rows=[...s.damageRows].sort((a,b)=>b.value-a.value);
  dialog('damage-report','傷害統計',`<div class="combatTotals"><div>造成傷害<b>${fmt(s.damage)}</b></div><div>承受傷害<b>${fmt(s.taken)}</b></div></div>
    <div class="sourceList" data-scroll tabindex="0" aria-label="各來源傷害">${rows.map(row=>{
      const percent=s.damage?row.value*100/s.damage:0;
      return `<div class="hitLine" data-source="${row.id}" data-value="${row.value}"><strong>${row.name}</strong>
        <b>${fmt(row.value)}</b><small>${percent.toFixed(2)}%</small><i style="width:${percent}%"></i></div>`;
    }).join('')}</div>
    ${fromPause?expansion.support(s):''}
    ${fromPause&&sceneList.length?btn('track:0',I('target')+'觀察敵方','mini'):''}
    <div class="pair">${btn('explain','統計說明','mini')}${btn('returnView','返回','mini green')}</div>`,{icon:'target',close:'returnView'});
}
function damageExplanation(){
  remember();
  dialog('damage-info','統計說明',`<div class="tips"><p>${I('target')}造成傷害只計敵人實際扣除的生命，超過剩餘生命的部分不計。</p>
    <p>${I('bow')}一般射擊包含暴擊、穿透等加成。獨立追加的傷害、夥伴和落葉狂風分開計算。</p>
    <p>${I('heart')}承受傷害只計受擊時失去的生命。護盾、契約和治療不列入，復活也不會清零。</p>
    <p>${I('cards')}各列占比依實際傷害分別四捨五入，合計可能略有差異。</p></div>
    ${btn('returnView','知道了','green')}`,{close:'returnView'});
}
function learnedGrade({quality}){
  const rank=Number.isInteger(quality)&&choiceRanks[quality];
  if(!rank)return {frame:'',badge:''};
  return {quality,frame:` data-quality="${quality}"`,badge:`<strong class="skillRank">${rank}</strong>`};
}
function abilities(index=-1){
  const cards=(arena?arena.snapshot():summary).learnedCards;
  const chosen=cards[index],detail=!!chosen,grade=detail&&learnedGrade(chosen);
  const list=overlay.querySelector('.abilityList');
  const offset=list?.scrollTop||0;
  if(page!=='ability-info')remember();
  dialog(detail?'ability-info':'ability-list','已學能力',`<small>本局共 ${cards.length} 項　·　含持續生效的祝福</small>
    <div class="abilityList" data-scroll>${cards.length?cards.map((p,i)=>
      `<button type="button" class="skillTile${i===index?' chosen':''}" data-action="ability:${i}" aria-label="${p.name}"${learnedGrade(p).frame}>${skillIcon(p)}<span>${p.name}</span></button>`).join(''):'<p>尚未獲得能力</p>'}</div>
    ${detail?`<div class="recipe skillInfo"${grade.frame}><b>${skillIcon(chosen)}${chosen.name}</b>${grade.badge}<small>${chosen.desc}</small></div>`:
      cards.length?'<small>點選圖示查看效果</small>':''}
    ${btn('returnView',detail?'回到清單':'返回','green')}`,{icon:'cards',close:'returnView'});
  const current=overlay.querySelector('.abilityList');
  current.scrollTop=offset;
  const tile=current.querySelector('.chosen');
  if(tile)tile.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
}
function pause(){
  if(!arena||page!==hudName()||!arena.pause())return;
  pausePanel();
}
function pausePanel(){
  const s=arena.snapshot();
  sceneList=s.enemies;
  dialog('pause','暫停',`<section class="pauseSkills" aria-labelledby="pauseSkillsTitle">
    <div class="pauseSkillHeader"><h3 id="pauseSkillsTitle">已獲得技能</h3>${B('damage',I('target')+'傷害統計','pauseStats')}</div>
    <div class="pauseSkillGrid" data-scroll>${s.learnedCards.length?s.learnedCards.map((card,index)=>
      `<button type="button" class="pauseSkill" data-action="pauseSkill:${index}" aria-label="${card.name}" aria-controls="pauseSkillDetail" aria-pressed="false"${learnedGrade(card).frame}>${skillIcon(card)}</button>`).join(''):
      '<p class="pauseEmpty">尚未獲得技能</p>'}</div>
    <div class="pauseSkillDetail" id="pauseSkillDetail" role="status" hidden></div>
    </section><div class="pauseActions">${btn('quit','退出戰鬥','pauseQuit')}${btn('resume','繼續遊戲','green')}</div>
    <div class="pauseEnergy" aria-label="體力">${I('bolt')}${data.energy} / ${energyCap()}</div>
    ${towerFloor||outing?'':btn('retry','再來一局<small>'+(data.energy<stamina.entry?'自由練習':I('bolt')+stamina.entry)+'</small>','pauseRetry')}`,{close:null,cls:'pauseBoard'});
}
function pauseSkill(index){
  if(page!=='pause')return;
  const card=arena.snapshot().learnedCards[index];
  if(!card)return;
  const detail=$('.pauseSkillDetail'),open=detail.dataset.index!==String(index);
  for(const [i,button] of overlay.querySelectorAll('.pauseSkill').entries())button.setAttribute('aria-pressed',open&&i===index);
  detail.hidden=!open;
  delete detail.dataset.quality;
  if(open){
    const grade=learnedGrade(card);
    detail.dataset.index=index;
    if(grade.quality)detail.dataset.quality=grade.quality;
    detail.innerHTML=`<b>${card.name}</b>${grade.badge}<small>${card.desc}</small>`;
  }else{
    delete detail.dataset.index;
    detail.replaceChildren();
  }
}
function dead(){
  syncProgress();
  if(superseded())return;
  if(revived)return finish(arena.snapshot());
  const free=towerFloor||training;
  const buy=!free&&!data.potions;
  const text=free?'免費復活':buy?I('coin')+potionPrice+' 復活':'藥水 × 1';
  const note=free?(towerFloor?'試煉':outing?'洞窟':'練習')+'不扣藥水':buy?
    '沒有藥水 · 持有 '+fmt(data.gold)+' 金幣'+(data.gold<potionPrice?'（不足）':''):'復活藥水剩餘 '+data.potions+' 瓶';
  dialog('relive','再給我一次！',`<div class="prize">${I('potion')}</div>
    <p>滿血回到戰場，每局限一次。${free?'':'<br>復活後無法取得「不復活」星。'}</p>
    <small>${note}</small>
    ${buy?'<small>按商店價格買一瓶，立即使用</small>':''}
    <div class="pair">${btn('giveup','放棄並結算')}${btn(buy?'buyRevive':'revive',text,'green',buy&&data.gold<potionPrice)}</div>`,{close:null});
}
const completedProgress=s=>s.timed?Math.min(s.elapsed,goals.time):s.win?s.waves:s.completed;
// 各模式結束都記同一組戰況，獎勵欄位由各自的結算補上。
const runEnd=(s,quit,extra)=>L.end({reason:quit?'quit':s.win?'win':s.timedOut?'timeout':'dead',win:s.win,seconds:s.seconds,elapsed:s.elapsed,wave:s.wave,waves:s.waves,
  completed:s.completed,level:s.level,hits:s.hits,taken:s.taken,revived:!!revived,kills:s.kills,bonusKills:s.bonusKills,coins:s.coins,
  damage:s.damage,by:Object.fromEntries(s.damageRows.map(r=>[r.id,r.value])),learned:s.learnedCards.map(c=>c.id),...extra});
function finish(s,quit=false){
  if(!arena)return;
  syncProgress();if(superseded())return;
  fair.dispose();arena.dispose();arena=null;Sound.scene('off');if(!s.win)play('lose');
  game.querySelector('.choiceGain')?.remove();
  refresh();
  if(runOwner){delete data.activeRun;runOwner=''}
  // 洞窟結算會先刷新大廳，等它完成後才保留這一局的快照。
  if(outing){camp.finish(outing,s,quit);summary=s;runEnd(s,quit);return}
  summary=s;
  if(towerFloor){expansion.finish(s,quit);runEnd(s,quit);return}
  if(hard&&quit&&!training){
    save();home();notice('已退出困難挑戰，未取得本局收益。');runEnd(s,quit,{forfeit:true});return;
  }
  const id=stateKey(),first=s.win&&!data.clears.includes(id)&&!training;
  const coins=training?0:Math.floor(s.coins*runGoldPercent/100);
  const grade=Forest.grade(s,goals,revived);
  const xp=training?0:s.kills*account.xpPerKill+(s.win?(hard?account.hardClearXp:account.clearXp):0);
  let record=false,saved=true;
  let drops=[];
  let loot='';
  if(!training){
    data.gold+=coins;data.kills+=s.kills;AcornTasks.kills(data,s);
    data.accountXp+=xp;
    const completed=completedProgress(s);
    const current=Forest.maps[stage-1],timed=current.mode==='timed';
    // 已通關的舊路線保留通關狀態，未通關的普通房數保留原值。
    const progress=s.win?(timed?current.time:current.count):
      timed&&!s.timed?timedProgressFromRooms(completed,goals,current):
      goals.legacy?Math.floor(completed*current.count/s.waves):completed;
    record=progress>data.bestProgress[id];
    data.bestProgress[id]=Math.max(data.bestProgress[id],progress);
    // 舊章節續玩沿用原房間。結算時將進度換成現行通關寶箱的單位。
    const score=Math.floor(progress/progressStep(current));
    data.milestones[id]=Math.max(score,data.milestones[id]||0);
    loot=growth.settle(s,stage,hard,first);
    if(hard)drops=camp.battleDrop(stage,score);
    if(s.win){
      if(first)data.clears.push(id);
      if(data.best[id]!=null&&data.stars[id]==null){
        data.legacyBest??={};data.legacyBest[id]=data.best[id];delete data.best[id];
      }
      if(s.timed){
        data.reserveBest??={};
        data.reserveBest[id]=Math.max(data.reserveBest[id]||0,s.bonusKills);
      }
      data.stars[id]=Math.max(data.stars[id]||0,grade.stars);
      data.dayWins++;data.weekWins++;data.wins++;data.best[id]=Math.min(s.seconds,data.best[id]??Infinity);
    }
    saved=save();
  }
  finalStats={s,first,coins,loot,grade,xp,drops,record,saved};results();
  if(saved&&coins>0)queueCurrency({gold:coins});
  runEnd(s,quit,{training,first,stars:grade.stars,tests:grade.tests,limit:goals.timed?goals.goal:goals.time,hitLimit:goals.hits,
    gold:coins,xp,loot,drops:drops.length});
}
// 只用本局結算收據，從統計或符文詳情返回時不再結算。
function resultLoot({coins,xp,loot,drops}){
  if(training)return '<h3>自由練習</h3><div class="resultPractice">本局不計獎勵與紀錄</div>';
  if(!coins&&!xp&&!loot&&!drops.length)return '<h3>本局未獲得獎勵</h3>';
  const tile=(kind,art,label,value,hint)=>`<button type="button" class="${kind}" aria-label="${label}，${hint}">${art}${value}</button>`;
  const rewards=[
    coins?tile('resultChip',I('coin'),'金幣','<b class="wallet">+'+coins+'</b>','可用於強化裝備'):'',
    xp?tile('xpReport','<span>EXP</span>','帳號經驗','<b>+'+xp+'</b>','可提升帳號等級'):''
  ];
  let gear='',receipt='';
  for(const line of loot.split(' · ').filter(Boolean)){
    const slot=ACORN_TABLES.equipment.slots.find(slot=>line.includes(slot.name));
    if(slot){
      const end=line.indexOf(slot.name)+slot.name.length;
      const item=line.slice(0,end),status=line.slice(end);
      gear=tile('resultGear gro-q'+ACORN_TABLES.equipment.grades.findIndex(g=>item.startsWith(g)),
        I(slot.id),item,'',status);
      receipt='<span class="resultDrop">'+item+'　'+status+'</span>';
    }else{
      const [label,value]=line.split(' '),scroll=label==='卷軸';
      rewards.push(tile('resultChip',I(scroll?'scroll':'crateKey'),label,'<b>'+value+'</b>',
        scroll?'可用於強化裝備':'可開啟裝備箱'));
    }
  }
  return `<h3>獲得獎勵</h3><div class="resultItems">${rewards.join('')}${gear}${camp.receipt(drops)}</div>
    <div class="lootCaption" role="status">${receipt}</div>`;
}
function results(){
  const {s,first,grade,record,saved}=finalStats;
  const {level,earned,target}=accountProgress(),free=data.energy<stamina.entry;
  const progress=completedProgress(s),value=s.timed?clock(progress):progress;
  const metric=s.timed?'生存時間':s.unit==='間'?'房間數':'波數';
  const retry=free?'自由練習':hard?'準備挑戰':'再來一局';
  const xp=training?'<b class="practiceMark">自由練習</b>':`<div class="resultLevel">
    <b>Lv.${level}</b><div class="xp"><i style="width:${target?earned/target*100:100}%"></i>
    <span>${target?earned+' / '+target:'已達等級上限'}</span></div></div>`;
  const caption=first?'首次通關':record?'最佳紀錄':'';
  dialog('battle-result',s.win?'關卡勝利':'關卡結束',`
    <div class="resultEnergy">${I('bolt')}${data.energy} / ${energyCap()}</div>
    <div class="resultCrest">
      <div class="resultStage">
        <span>${hard?'困難':'普通'} · ${metric}</span>
        <strong class="${s.timed?'timed':''}">${value}</strong>
        <b>第 ${stage} 章　${maps[stage-1]}</b>
      </div>
      ${caption?'<b class="resultBest">'+caption+'</b>':''}
      <div class="stars" aria-label="${grade.stars} 星">${grade.tests.map(ok=>`<span class="${s.win&&ok?'':'empty'}">${I('star')}</span>`).join('')}</div>
      ${xp}
      <div class="resultRecord">${progressText()}</div>
    </div>
    <div class="reportActions">
      ${B('damage',I('target')+'傷害統計')}
      ${B('learned',I('cards')+'已學能力 <span>'+s.learnedCards.length+'</span>')}
    </div>
    <section class="resultAwards">
      ${resultLoot(finalStats)}
      ${!saved?'<div class="resultWarning">進度未儲存，請先確認存檔狀態</div>':first?'<div class="resultFirst">首次通關，可回大廳領取關卡寶箱</div>':''}
    </section>
    <details class="resultFacts">
      <summary>本局 Lv. ${s.level}　·　擊敗 ${s.kills} 隻</summary>
      <div class="resultCriteria">${objectives(s,grade)}${expansion.support(s)}</div>
    </details>
    ${s.timed?'<div class="reserveScore">增援擊退 '+s.bonusKills+' 隻'+(training?'':'　·　通關最佳 '+(data.reserveBest?.[stateKey()]??'—'))+'</div>':''}
    <div class="pair">
      ${B('home','點擊空白處回大廳','cross resultDismiss','回大廳')}
      ${B('start','<span aria-hidden="true">↻</span><b>'+retry+(free?'':'<small>'+I('bolt')+' × '+stamina.entry+'</small>')+'</b>','resultRetry')}
    </div>`,{close:null,cls:'runResult'+(s.win?' won':'')});
  overlay.querySelector('.shade').dataset.action='home';
  // 按住獎勵也能先讀說明，不會在放開手指時順帶關掉結算。
  const tiles=overlay.querySelector('.resultItems');
  if(!tiles)return;
  function hint(e){
    const tile=e.target.closest('button:not(.runeReceipt)');
    if(tile)overlay.querySelector('.lootCaption').textContent=tile.getAttribute('aria-label');
  }
  tiles.addEventListener('pointerdown',hint);
  tiles.addEventListener('click',hint);
}
function route(cmd,sourceSection){
  const [id,arg]=cmd.split(':'),n=Number(arg);
  if(id==='levelGoal'&&page==='lobby-home')return levelGoal.open();
  if(id==='claimLevelGoal'&&page==='level-goal')return levelGoal.claim();
  if(id==='island'&&page==='lobby-home')return island.enter();
  if(id==='isle'&&page==='island')return island.handle(cmd.slice(5));
  if(id==='pvp'&&page==='activities')return pvp.enter();
  if(id==='ca'&&page==='cross-arena')return pvp.handle(cmd.slice(3));
  if(id==='tasks'&&page==='lobby-home')tab=1;
  if(page==='task'&&id==='featInfo')return featInfo(n);
  if(page==='task'&&id==='signInfo'&&tab===0&&signIn[n])return previewItems('第 '+(n+1)+' 天',signIn[n]);
  if(offers.handle(id,n))return;
  if(page==='talents'&&['taskBook','collection'].includes(id))growth.rememberTalents();
  if(id==='home'||id==='collection'||Object.hasOwn(hubLinks,id))origins.clear();
  if(id==='collection')return growth.commands.talents();
  // 祈願石的捷徑開啟整個收藏頁，切換卡冊不改變返回位置。
  if(page==='inventory'&&id==='taskBook'){
    const back=market.inventoryBack();
    origins.set('talents',back);
    origins.set('task-book',back);
  }
  if(page==='store'&&id==='shopBook'){
    origins.set('talents','shopTab:2');
    origins.set('task-book','shopTab:2');
    return seals.commands.taskBook();
  }
  if(page==='inventory'&&id==='sideShop'){
    origins.set('store',market.inventoryBack());
    market.store(stage);return market.shopTab(1);
  }
  if(page==='energy'&&id==='store'&&origins.has('energy'))origins.set('store',origins.get('energy'));
  const next=hubLinks[page]?.[id];
  if(next)origins.set(next,page==='inventory'?market.inventoryBack():id==='tower'?'activityTab:1':page);
  if(id==='daily'||id==='camp'){
    if(page==='activities'||page==='events'){
      origins.set('daily',page);origins.set('camp',page);
    }
  }
  if(Object.hasOwn(seals.commands,id))return seals.commands[id](n);
  if(Object.hasOwn(rankings,id))return rankings[id](n);
  if(Object.hasOwn(market.commands,id))return market.commands[id](n,sourceSection);
  if(Object.hasOwn(runePacks.commands,id))return runePacks.commands[id](n);
  const pages={home,menu,settings,store,help,stats:records,tasks,chest,events,energy,start,pause,stars,starChest,
    hunt:()=>openHunt(false),quickHunt:()=>openHunt(true)};
  if(Object.hasOwn(pages,id))return pages[id]();
  if(Object.hasOwn(camp.commands,id))return camp.commands[id](n);
  if(Object.hasOwn(smith.commands,id))return smith.commands[id](n);
  if(Object.hasOwn(growth.commands,id))return growth.commands[id](n);
  if(Object.hasOwn(expansion.commands,id))return expansion.commands[id](n);
  switch(id){
    case 'starClaim':claimStar(n);break;
    case 'rewardTab':{
      const t=rewardTabs.find(row=>row.id===arg);
      if(!t||!['chest','star-list'].includes(page))break;
      rewardPreview=t.mode==='H';
      if(t.stars)stars();else chest();
      break;
    }
    case 'starStart':
      if(page==='star-list'&&maps[n]&&!Forest.allowed(data,n+1,rewardHard())){hard=rewardHard();stage=n+1;home();start(data.energy<stamina.entry)}
      break;
    case 'huntClaim':case 'quickClaim':claimHunt(id==='quickClaim');break;
    case 'quickMany':claimHunt(true,n);break;
    case 'next':case 'prev':stage=(stage-1+maps.length+(id==='next'?1:-1))%maps.length+1;home();break;
    case 'hard':case 'mode':
      hard=!hard;home();
      if(id==='mode')map();
      else{
        const toggle=lobby.querySelector('.difficulty');
        toggle.classList.add('switching');
        toggle.focus({preventScroll:true});
        notice(hard?'困難模式，敵人更強，獎勵更多！':'普通模式');
      }
      break;
    case 'map':if(arg===undefined)map();else if(maps[n]){stage=n+1;home()}break;
    case 'music':data.audioChosen=true;data.music=!data.music;Sound.setMusic(data.music);save();settings();break;
    case 'sfx':data.audioChosen=true;data.sfx=!data.sfx;Sound.setSfx(data.sfx);save();settings();break;
    case 'scout':scout();break;
    case 'reserve':scout(focus,0,!reserveView);break;
    case 'scan':scout(n,0,reserveView);break;
    case 'enemy':scout(focus,n,reserveView);break;
    case 'track':inspectLive(n);break;
    case 'pauseSkill':pauseSkill(n);break;
    case 'damage':damageReport();break;
    case 'explain':damageExplanation();break;
    case 'learned':abilities();break;
    case 'ability':abilities(n);break;
    case 'lootRune':{
      const r=finalStats?.drops.find(v=>v.uid===n);
      if(page==='battle-result'&&r)camp.lootDetail(r);
      break;
    }
    case 'backResult':if(page==='rune-drop')results();break;
    case 'returnView':returnView();break;
    case 'mile':claimChapter(arg);break;
    case 'chestNext':case 'chestPrev':
      if(page==='chest')chest(chestIndex+(id==='chestNext'?1:-1));
      break;
    case 'hardChest':chest();break;
    case 'cast':arena.cast();break;
    case 'tab':if(Number.isInteger(n)&&n>=0&&n<=3){tab=n;tasks()}break;
    case 'claim':case 'stamp':claimTask(id,n);break;
    case 'collect':
      if(rewardBack==='tasks')tasks();
      else if(['hunt','quickHunt','chest','starChest'].includes(rewardBack))route(rewardBack);
      else {home();if(rewardBack!=='home')route(rewardBack)}
      break;
    case 'gift':
      if(page==='events'&&/^\d+[HN]$/.test(arg)&&maps[Number(arg.slice(0,-1))-1]){
        rewardPreview=arg.endsWith('H');
        origins.set('chest','events');origins.set('star-list','events');
        chest();
      }
      break;
    case 'speed':speed=3-speed;arena.speed(speed);$('.speed').textContent=speed+'×';break;
    case 'pick':choose(arg);break;
    case 'spin':fair.spin();break;
    case 'skipSpin':fair.skip();break;
    case 'takeSpin':fair.take();break;
    case 'resumeRun':resumeRun();break;
    case 'abandonRun':
      dialog('abandon-run','結束這局？',`<p>結束後無法再繼續，體力不退還。</p>
        <small>${data.activeRun.state.hard?'退出困難挑戰沒有收益，也不更新進度。':'依上次記錄結算金幣、經驗與掉落，無通關星。'}</small>
        <div class="pair">${btn('cancelDrop','取消')}${btn('dropRun','確定結束','red')}</div>`,{close:'cancelDrop',icon:'map'});
      break;
    case 'cancelDrop':offerRun();break;
    case 'dropRun':resumeRun(true);break;
    case 'reroll':arena.reroll();break;
    case 'resume':if(arena.resume())unmask();break;
    case 'quit':dialog('quit-confirm','退出戰鬥？',`<p>本局將立即結束，無法再繼續。</p><small>${outing?'退出不退還洞窟入場券，不計入紀錄或發放首勝獎勵。':towerFloor?'退出不退還通天塔入場券，也不保存本局進度。':training?'自由練習不計獎勵與戰績。':hard?'主動退出困難挑戰不退體力，本局無收益，不更新最佳進度。':'不退還入場體力。保留已獲金幣和經驗，按進度結算掉落，無通關星。'}</small><div class="pair">${btn('back','取消')}${btn('exit','確定','red')}</div>`,{close:'back'});break;
    case 'retry':dialog('retry-confirm','再來一局？',`<p>本局將立即結束，重新挑戰${maps[stage-1]}。</p><small>本局依退出戰鬥規則結算。${hard?'困難模式會再次確認並扣除入場體力。':''}</small><div class="pair">${btn('back','取消')}${btn('restart','確定','green')}</div>`,{close:'back'});break;
    case 'restart':finish(arena.snapshot(),true);start();break;
    case 'back':pausePanel();break;
    case 'exit':case 'giveup':finish(arena.snapshot(),id==='exit');break;
    case 'revive':case 'buyRevive':{
      const free=towerFloor||training,buy=id==='buyRevive';
      if(!free&&(buy?data.potions>0||data.gold<potionPrice:!data.potions)){dead();break}
      const pay=state=>commitChange(draft=>{
        if(buy)draft.gold-=potionPrice;else draft.potions--;
        if(runOwner)draft.activeRun={owner:runOwner,run:draft.runs,bonus:runGoldPercent,state};
      });
      if(arena.revive(free?null:pay)){
        revived=true;
        unmask();update(arena.snapshot());
      }
      break;
    }
  }
}
const writes=new Set(['hero','rune','depart','start','climb','music','sfx','confirmShop','sideDraw','sidePay','keyBuy','claim','stamp','mile','drawTalent','openCrate','forge','revive','buyRevive','giveup','exit']);
for(const id of [...offers.writes,'claimLevelGoal','autoDig','quickMany','ticketConfirm'])writes.add(id);
for(const id of ['resumeRun','dropRun','relicBreak','relicTrade','againSeal'])writes.add(id);
for(const id of ['buy','specialOffer','supplyBuy','runeOffer','runeBuy','island','isle','pvp','ca'])writes.add(id);
for(const id of ['againCrate','againSide','againSeal','againTalent'])writes.add(id);
for(const id of ['confirmHard','starStart','starClaim','hunt','quickHunt','huntClaim','quickClaim'])writes.add(id);
for(const id of ['gearOff','gearWear','gearConfirm','smithFuse','sealDraw','sealBuy','sealStar','forgeMax','wearHero','wearRune','upgradeHero','startRuins','payRuins','digRune'])writes.add(id);
function dispatch(b){
  if(page==='lobby-home'||b.closest('.nav'))origins.clear();
  const cmd=b.dataset.action,id=cmd.split(':')[0];
  if(!writes.has(id))return L.op(cmd,()=>route(cmd,b.closest('[data-section]')?.dataset.section));
  // 寫入中斷後若能重新讀到同一局的存檔，恢復平台的交易鎖再嘗試一次。
  if(platform.status==='unavailable'&&platform.reason==='write'&&page==='relive'&&runOwner){
    if(!platform.sync())return;
    // 先把讀進來的變動記成 sync，被別的分頁接手時也有來源。
    L.flush('sync');
    if(superseded())return;
    restoreProgress();L.flush('sync');growth=createGrowth(shared);soundPreference();
  }
  transaction(()=>L.op(cmd,()=>{
    if(!b.isConnected||b.disabled||b.closest('[inert]')||(!overlay.hidden&&!overlay.contains(b)))return;
    if(syncProgress()){
      if(!arena){home();notice('另一個分頁已更新進度，請重新選擇。');return}
      if(superseded())return;
    }
    if(id==='start')return start(b.dataset.practice==='1');
    if(id==='confirmHard'){
      if(page!=='hard-prep'||!hard||lock())return;
      if(b.dataset.practice!=='1'&&data.energy<stamina.entry)return start(true);
      return fight(0,b.dataset.practice==='1');
    }
    if(id==='forge'||id==='forgeMax'||id==='smithFuse')refresh();
    rewardButton=b;
    try{route(cmd,b.closest('[data-section]')?.dataset.section)}
    finally{rewardButton=null}
  }));
}
game.addEventListener('click',e=>{
  const peek=overlay.querySelector('.task-preview');
  if(peek){peek.remove();return}
  const b=e.target.closest('[data-action]');
  const finish=activeRolls.get(overlay.querySelector('.skillDeal[data-rolling]'));
  if(finish&&overlay.contains(e.target)){
    finish();
    if(b?.dataset.action!=='learned')return;
  }
  if(!b||b.disabled||(!overlay.hidden&&!overlay.contains(b)))return;
  const cmd=b.dataset.action;
  play(['tasks','equip','menu','store','events','chest'].includes(cmd)?'open':'click');
  dispatch(b);
});
addEventListener('pointerdown',()=>Sound.unlock(),{capture:true});
addEventListener('keydown',e=>{
  if(e.repeat)return;Sound.unlock();
  if(e.code==='Space'&&page===hudName()){e.preventDefault();arena.cast();return}
  if(e.key==='Escape'){
    e.preventDefault();if(page===hudName())pause();
    else if(page==='lobby-home')menu();
    else if(page==='island')overlay.querySelector('.isDismiss,.isMain:not([inert]) .isExit')?.click();
    else if(page==='cross-arena')overlay.querySelector('.caBack')?.click();
    else{
      const close=overlay.querySelector(page==='pause'?'button[data-action="resume"]':'.sheet:not([inert]) .cross');
      if(close)close.click();else if(overlay.querySelector('.hubPage'))home();
    }
  }
  if(['skill-select','blessing','gift-select','bargain','door'].includes(page)&&/^[123]$/.test(e.key)){
    const decline=page==='bargain'&&e.key==='2'?overlay.querySelector('[data-action="pick:decline"]'):null;
    (decline||overlay.querySelectorAll('.card')[+e.key-1])?.click();
  }
  if(e.code==='Space'&&page==='lobby-home'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();dispatch(lobby.querySelector('[data-action=start]'))}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('blur',pause);addEventListener('resize',fit);
setInterval(()=>L.scope('timer',()=>{
  market.refresh(page);
  runePacks.tick();
  offers.tick();
  if(page==='daily'&&overlay.querySelector('[data-entry-day]')?.dataset.entryDay!==platform.clock.day())camp.commands.daily();
  if((page==='tower'||page==='tower-buy')&&overlay.querySelector('[data-entry-day]')?.dataset.entryDay!==expansion.tickets().day)
    expansion.commands.retower();
  if(page==='lobby-home'){
    if(syncProgress()||refresh())home();
    const button=lobby.querySelector('[data-action="hunt"]');
    if(button&&!!button.querySelector('.badge')!==(huntQuote().steps>0))home();
  }else if(page==='hunt'||page==='quick-hunt'){
    const quick=page==='quick-hunt';
    if(syncProgress()||platform.clock.day()>data.huntDay||(quick&&refresh()))openHunt(quick);
    else if(!quick)updateHunt();
  }else if(page==='task'&&AcornTasks.expired(data,platform.clock.now()))tasks();
  else if(page==='task')for(const el of overlay.querySelectorAll('time[data-reset]'))el.textContent=AcornTasks.left(el.dataset.reset,platform.clock.now());
}),1000);
$('#leaves').innerHTML=Array.from({length:23},(_,i)=>`<i style="--x:${(i*47)%100}%;--d:-${i*4.725}s;--t:${8+i%8}s"></i>`).join('');
// 開啟時各模組補上的欄位另記一筆，不算在第一次操作頭上。
L.flush('restore');
fit();home();
if(platform.status!=='ok')temporary();
})();
