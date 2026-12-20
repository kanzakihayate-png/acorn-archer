/* 橡果神射手 — 常駐的裝備、卡片與結算掉落。 */
(() => {
  'use strict';
  const {equipment,talents:book}=window.ACORN_TABLES;
  const {base:initial,grades,qualityStats,drops,crate:chest,sideCrates=[]}=equipment;
  const slots=equipment.slots.map(({id,name})=>[id,name]);
  const forgeCosts=equipment.forge.map(({gold,scrolls})=>[gold,scrolls]);
  const effects={
    atk:'攻擊',hp:'生命',goldPct:'結算金幣',opening:'開局選技',rerolls:'每局重抽',
    speedPct:'攻速',movePct:'移速',critPct:'暴擊率',critDmgPct:'暴擊傷害',dodgePct:'閃避率',heal:'升級回血',flatGuard:'固定減傷'
  };
  const rarities=['','普通','稀有','史詩'];
  const gradeRates=book.gradeWeights.map((w,i)=>
    `<span class="talent-grade${i+1}">${rarities[i+1]} <b>${w/100}%</b></span>`).reverse().join('');
  // 逐星表記錄該星的總加成。沒有逐星表的卡，沿用每星固定增量。
  function cardValue(card,rank){
    const stars=bounded(rank,card.cap);
    return stars===0?0:card.values?card.values[stars-1]:card.step*stars;
  }
  const talentUnit=stat=>stat.endsWith('Pct')?'%':stat==='opening'||stat==='rerolls'?' 次':'';
  const deck=book.cards.map(card=>({...card,effect:rank=>effects[card.stat]+' +'+cardValue(card,rank)+talentUnit(card.stat)}));
  function talentBonuses(ranks){
    const bonuses=Object.fromEntries(Object.keys(effects).map(id=>[id,0]));
    deck.forEach((card,i)=>{bonuses[card.stat]+=cardValue(card,ranks[i])});
    return bonuses;
  }
  const drawCosts=book.draws.map(r=>r.gold),drawLevels=book.draws.map(r=>r.level);
  const bounded=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
  const total=a=>a.reduce((sum,n)=>sum+n,0);
  // 舊版保留的 gear[0..5] 和 talent[0..2] 直接沿用原有階數。
  function read(d={}){
    return {
      gear:slots.map((_,i)=>bounded(d.gear?.[i],forgeCosts.length)),
      quality:slots.map((_,i)=>bounded(d.quality?.[i],grades.length-1)),
      talent:deck.map((card,i)=>bounded(d.talent?.[i],card.cap)),
      scrolls:bounded(d.scrolls??drops.initialScrolls),dryDrops:bounded(d.dryDrops,drops.pity)
    };
  }
  // gear 記錄部位強化。gearWorn 為穿戴編號（0 代表空位），quality 保留舊版讀取介面。
  function validGear({gearItems,gearWorn,gearNext,quality,sideStreaks}){
    if(sideStreaks!==undefined&&(!sideStreaks||typeof sideStreaks!=='object'||Array.isArray(sideStreaks)||
      !Object.values(sideStreaks).every(n=>Number.isSafeInteger(n)&&n>=0)))return false;
    if(gearItems===undefined&&gearWorn===undefined&&gearNext===undefined)return true;
    if(!Array.isArray(gearItems)||!Array.isArray(gearWorn)||gearWorn.length!==slots.length||
      !Number.isSafeInteger(gearNext)||!Array.isArray(quality)||quality.length!==slots.length)return false;
    const byId=new Map(),owned=new Set();
    for(const item of gearItems){
      if(!item||!Number.isSafeInteger(item.id)||item.id<1||item.id>=gearNext||byId.has(item.id)||
        !Number.isInteger(item.slot)||!slots[item.slot]||!Number.isInteger(item.grade)||!grades[item.grade]||
        !['legacy','drop','crate','smith','qa'].includes(item.source)||
        item.pool!==undefined&&(item.source!=='crate'||typeof item.pool!=='string'))return false;
      byId.set(item.id,item);owned.add(item.slot);
    }
    return owned.size===slots.length&&gearWorn.every((id,i)=>id===0?quality[i]===0:
      byId.get(id)?.slot===i&&byId.get(id).grade===quality[i]);
  }
  function initGear(data){
    // 平台先合併舊存檔，再將原來六個部位各轉成一件，重載和跨分頁同步不會重複發放。
    if(data.gearItems===undefined){
      data.gearItems=data.quality.map((grade,slot)=>({id:slot+1,slot,grade,source:'legacy'}));
      data.gearWorn=data.gearItems.map(item=>item.id);
      data.gearNext=slots.length+1;
    }
  }
  function maxed(){
    return {gear:slots.map(()=>forgeCosts.length),quality:slots.map(()=>grades.length-1),
      talent:deck.map(card=>card.cap),scrolls:0,dryDrops:0};
  }
  function pieceStats(grade,rank,stat){
    const {base,step,bonusPct}=qualityStats[grade];
    return {base:base[stat],step:step[stat],bonusPct,amount:base[stat]+rank*step[stat]};
  }
  // 研究文件 handoff/20261220-power 第二輪。攻血白值與戰鬥面板共用，
  // 戰力在百分比、英雄加成和面板取整前分流。
  function baseAttributes(data){
    const d=read(data),gear={atk:0,hp:0},quality={atk:0,hp:0},pct={atk:0,hp:0};
    equipment.slots.forEach(({stat},i)=>{
      // 舊檔及試算資料未記錄穿戴編號，只有明確卸下的部位不計入。
      if(data?.gearWorn?.[i]===0)return;
      const piece=pieceStats(d.quality[i],d.gear[i],stat);
      quality[stat]+=piece.base;
      gear[stat]+=piece.amount-piece.base;
      pct[stat]+=piece.bonusPct;
    });
    const {atk,hp,goldPct,...combat}=talentBonuses(d.talent),talent={atk,hp};
    const seals=window.SealMath?.bonus(data??{})||{atk:0,hp:0};
    const relic=window.RelicMath?.bonus(data??{})||{atk:0,hp:0,atkPct:0,hpPct:0,special:{}};
    const parts={base:{...initial},gear,quality,talent,seals,relics:{atk:relic.atk,hp:relic.hp}};
    if(Object.keys(relic.special).length)combat.relicSpecial={...relic.special};
    // 同屬性的品質百分點先相加，對固定值總和取整一次；英雄及符文由出戰配置另計。
    const sum=stat=>total(Object.values(parts).map(part=>part[stat]));
    const fixedAtk=sum('atk'),fixedHp=sum('hp');
    return {parts,fixedAtk,fixedHp,pct,combat,goldPct,relic,grades:d.quality};
  }
  function progress(data){
    const {parts,fixedAtk,fixedHp,pct,combat,goldPct,relic}=baseAttributes(data);
    const qualityBonus={atk:Math.round(fixedAtk*pct.atk/100),hp:Math.round(fixedHp*pct.hp/100)};
    pct.atk+=relic.atkPct;pct.hp+=relic.hpPct;
    const attack=Math.round(fixedAtk*(100+pct.atk)/100),health=Math.round(fixedHp*(100+pct.hp)/100);
    const relicBonus={atk:attack-fixedAtk-qualityBonus.atk,hp:health-fixedHp-qualityBonus.hp};
    return {...parts,pct,qualityBonus,relicBonus,total:{atk:attack,hp:health,goldBonus:goldPct/100,...combat}};
  }
  const stats=d=>progress(d).total;
  // 與 check-numeric-source.py 的 Equip_Equip 品質對應一致。星耀是 30，精良 20
  // 尚無單獨實測，暫按未跨過稀有門檻處理。未驗證的高階不沿用品質索引計分。
  const qualityIds=Object.freeze([10,20,30]);
  function powerTier(quality){
    switch(quality){
      case 0:case 10:case 20:return 0;
      case 30:return 1;
      case 40:case 41:case 42:return 2;
      default:throw new RangeError('未對應戰力的裝備品質 '+quality);
    }
  }
  function powerScore(atk,hp,n,k=equipment.power.k){
    const {attackWeight,d,fixed}=equipment.power;
    // k 和 d 為萬分比，先做整數乘法，整筆只捨去一次小數。
    return Math.floor((attackWeight*atk+hp)*(k+d*n)/10000)+fixed;
  }
  function playerPower(data,{runes=[],frame}={}){
    const {fixedAtk,fixedHp,grades}=baseAttributes(data);
    let atk=fixedAtk+(frame?.atk??0),hp=fixedHp+(frame?.hp??0),n=0;
    for(const r of runes){
      atk+=r.atk??0;
      hp+=r.hp??0;
    }
    grades.forEach((grade,i)=>{
      if(data?.gearWorn?.[i]!==0)n+=powerTier(qualityIds[grade]);
    });
    return powerScore(atk,hp,n);
  }
  function drawInfo(data,level){
    const {talent}=read(data);
    const count=total(talent),complete=count>=drawCosts.length;
    const incomplete=deck.map((card,i)=>i).filter(i=>talent[i]<deck[i].cap);
    const gate=complete?0:Math.max(drawLevels[count],Math.min(...incomplete.map(i=>deck[i].level)));
    const eligible=level>=gate?incomplete.filter(i=>level>=deck[i].level):[];
    // 公示為品級綜合機率。缺池時只加總有效權重，級內暫按未滿星卡片均分。
    const pools=book.gradeWeights.map((weight,i)=>({weight,ids:eligible.filter(id=>deck[id].grade===i+1)}))
      .filter(p=>p.ids.length);
    const weight=total(pools.map(p=>p.weight)),odds=deck.map(()=>0);
    for(const p of pools)for(const id of p.ids)odds[id]=p.weight/weight/p.ids.length;
    return {count,complete,gate,cost:drawCosts[count]||0,eligible,pools,weight,odds};
  }
  // 抽選的驗收記錄。沒有記錄核心時（測試直接載入這個檔）什麼都不做；擲值都是原本就會擲的那一次。
  const told=(type,row)=>window.AcornLog?.log('loot',type,row);
  function rollTalent(draw,random=Math.random){
    let roll=Math.floor(random()*draw.weight);
    for(const {weight,ids} of draw.pools){
      if(roll<weight)return ids[Math.floor(random()*ids.length)];
      roll-=weight;
    }
  }
  const atRandom=array=>array[Math.floor(Math.random()*array.length)];
  const rareChance=(stage,hard)=>(drops.starPct[stage-1]||drops.starPct.at(-1))[hard?'hard':'normal'];
  // 週箱的免費資格依週一判定，收據末尾仍保存實際成交日期，供裝置日期回撥檢查。
  const sidePrefix=(pool,day,week)=>'shop:'+pool.id+':'+(pool.freePeriod==='week'?week:day)+':';
  function sideState(data,index,day,week){
    const pool=sideCrates[index],claims=data.platformClaims||[];
    if(!Number.isInteger(index)||!pool)return {free:false,streak:0,blocked:true};
    const prefix=sidePrefix(pool,day,week);
    const blocked=data.huntDay>day||claims.some(id=>id.startsWith('shop:')?id.slice(-10)>day:
      id.startsWith('exchange:')&&id.slice(9,19)>day);
    const streak=bounded(data.sideStreaks?.[pool.id],pool.pity);
    return {free:!blocked&&!claims.some(id=>id.startsWith(prefix)),streak,blocked};
  }
  function wear(draft,item){
    draft.gearWorn[item.slot]=item.id;
    draft.quality[item.slot]=item.grade;
  }
  function receive(draft,slot,grade,source,equip){
    const item={id:draft.gearNext++,slot,grade,source};
    draft.gearItems.push(item);
    if(equip)wear(draft,item);
    return item;
  }
  window.GrowthMath={stats,progress,pieceStats,powerScore,powerTier,playerPower,maxed,drawInfo,rollTalent,rareChance,validGear,cardValue,sideState,receiveGear:receive,wearGear:wear,
    qualityIds,forgeCosts,drawCosts,drawLevels,cardCaps:deck.map(c=>c.cap),cardLevels:deck.map(c=>c.level)};

  // 補購後只更新餘額並重畫上一批結果，不重播也不再派獎。
  window.createDrawPage=({dialog,I,btn,fmt})=>({id,kind,title,source,rewards,detail,choices,close,back},animate=true)=>{
    const buttons=choices.map(({action,n=1,icon,have,need=n,disabled,label,price},i)=>{
      const cost=price??(I(icon)+fmt(have)+' / '+fmt(need)+(have<need&&!disabled?' · 補足':''));
      return btn(action,`<b>${label||'再抽 '+n+' 次'}</b><span>${cost}</span>`,i||choices.length===1?'green':'',disabled);
    }).join('');
    const emblem=kind==='gear'?'openChest':kind==='seal'?'star':'';
    dialog(id,title,`<div class="drawSource">${source}</div>
      ${rewards}
      ${emblem?`<div class="drawEmblem" aria-hidden="true">${I('wing')}${I(emblem)}${I('wing')}</div>`:''}
      <div class="drawDetail">${detail}</div>
      <div class="drawActions">${buttons}</div>
      ${back?btn(close,back,'drawDismiss'):''}`,{close,cls:'drawPage drawPage-'+kind});
    if(animate)window.revealDraw(kind,I(kind==='gear'?'chest':kind==='seal'?'star':'cards'));
  };

  // 揭曉期間可跳過或離開，不能誤觸下一筆交易。
  window.revealDraw=function(kind,art){
    const panel=window.document?.querySelector?.('#overlay .sheet > :is(.crateResults,.sealResults,.gro-reveal)');
    if(!panel?.getAnimations||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const cards=[...panel.children];
    if(!cards.length)return;
    const skip=document.createElement('button');
    skip.type='button';
    skip.className='drawSkip draw-'+kind;
    skip.setAttribute('aria-label','跳過揭曉動畫');
    skip.style.setProperty('--drawStep',kind==='talent'?0:cards.length-1);
    skip.innerHTML=`<span class="drawLight" aria-hidden="true">${art}</span><span class="drawHint">跳過 »</span>`;
    panel.classList.add('drawPlaying');
    cards.forEach((card,i)=>card.style.setProperty('--drawStep',kind==='talent'?0:i));
    panel.append(skip);
    const actions=panel.parentElement.querySelector('.drawActions');
    if(actions)actions.inert=true;
    function finish(){
      if(!skip.isConnected)return;
      skip.remove();
      panel.classList.remove('drawPlaying');
      if(actions)actions.inert=false;
      cards.forEach(card=>card.style.removeProperty('--drawStep'));
    }
    const last=cards.at(-1).getAnimations().find(a=>a.animationName==='drawOpen'||a.animationName==='drawTurnCard');
    if(!last){finish();return}
    skip.addEventListener('click',finish);
    last.addEventListener('finish',finish);
    last.addEventListener('cancel',finish);
  };

  window.createGrowth=({loadout=v=>v,loadoutSources=()=>({runes:[]}),powerChange,activeRelics=()=>({}),data,save,I,B,btn,badge=()=>'',smithReady,bookTabs=()=>'',dialog,notice,play,home,lv,fmt,money,
    isShop=()=>false,shopTab,pageId,shopDay=()=>new Date().toLocaleDateString('sv-SE'),shopWeek,shopClaim,shopTransact,taskEvent,
    commitChange=mutate=>{if(mutate(data)===false)return false;save();return true}})=>{
    Object.assign(data,read(data));
    initGear(data);
    data.keys=bounded(data.keys);
    data.crateStreak=bounded(data.crateStreak,chest.pity);
    let selected=0,filter=0,sorting=0,filterOpen=false,detailId=0,confirmId=0;
    const filters=['全部','弓','戒指','墜飾','獵帽','護盾','短靴'];
    const sorts=['品級 ↓','部位 ↑','等級 ↓'];
    // 對話框把原頁移至背景時，瀏覽器可能清空捲動值，先保存原頁的實際位置。
    let gearTop=0,talentTop=0;
    const showDraw=window.createDrawPage({dialog,I,btn,fmt});
    const grid=()=>window.document?.querySelector?.('#overlay .gearHub .gro-grid');
    const rememberGear=()=>{gearTop=grid()?.scrollTop??gearTop};
    const talentGrid=()=>window.document?.querySelector?.('#overlay .talent-grid');
    const rememberTalents=()=>{talentTop=talentGrid()?.scrollTop??talentTop};
    const worn=item=>data.gearWorn[item.slot]===item.id;
    const spare=id=>data.gearItems.find(item=>item.id===id&&!worn(item));
    // 保底看整個持有庫存，卸下或換回低品都不會重置最高紀錄。
    function bestGrades(inventory=data){
      const best=slots.map(()=>0);
      for(const item of inventory.gearItems)best[item.slot]=Math.max(best[item.slot],item.grade);
      return best;
    }
    function settle(s,stage,hard,first){
      const kills=bounded(s.kills);
      let paper=Math.min(drops.scrollCap,Math.floor(kills/drops.killsPerScroll))+(s.win?drops.winScrolls:0);
      let item='';
      if(s.win||(kills>=drops.minKills&&s.wave>=drops.minWave)){
        const best=bestGrades(),pending=best.map((_,i)=>i).filter(i=>best[i]<grades.length-1);
        const guaranteed=pending.length>0&&((s.win&&first)||data.dryDrops>=drops.pity);
        const i=guaranteed?atRandom(pending):Math.floor(Math.random()*slots.length);
        const roll=Math.random()*100,odds=rareChance(stage,hard),dry=data.dryDrops;
        const rolled=roll<odds?2:1;
        const grade=guaranteed?Math.max(best[i]+1,rolled):rolled,better=grade>best[i];
        receive(data,i,grade,'drop',better);
        taskEvent?.(data,'gear');
        data.dryDrops=better||!pending.length?0:Math.min(drops.pity,data.dryDrops+1);
        told('drop',{pool:'drop',stage,hard:!!hard,forced:guaranteed,why:guaranteed?(s.win&&first?'first':'pity'):undefined,roll,odds,slot:i,grade,better,
          streak:[dry,data.dryDrops],pity:drops.pity});
        item=grades[grade]+slots[i][1]+(better?'已換上':'入背包');
      }
      data.scrolls+=paper;
      if(s.win)data.keys++;
      return [item,paper?'卷軸 +'+paper:'',s.win?'鑰匙 +1':''].filter(Boolean).join(' · ');
    }
    let keyQuote=null,keySerial=0,lastCrate=null;
    // 抽取與機率表共用萬分比，避免浮點運算在分界或補數產生誤差。
    const crateWeight=pct=>Math.round(pct*100);
    const lowPct=pct=>(10000-crateWeight(pct))/100;
    // rolled 是最近一次擲高品質的值，只給驗收記錄用。保底觸發時不擲。
    let rolled;
    const rollHigh=pct=>(rolled=Math.random())<crateWeight(pct)/10000;
    const crateBack=shop=>shop?'shopTab:1':'crate';
    const pityNote=()=>data.crateStreak===chest.pity?'下一箱保證'+grades[2]+'！':'距離保底最多 '+(chest.pity+1-data.crateStreak)+' 箱';
    function crate(){
      keyQuote=null;
      showDraw({id:'supply',kind:'supply',title:'橡果工坊',source:'裝備寶箱',close:'store',
        rewards:`<div class="supplyChest">${I('wing')}${I('chest')}${I('wing')}</div>`,
        detail:`<b>${pityNote()}</b><small>每次開箱使用 1 把鑰匙，持有 ${fmt(data.keys)} 把</small>
          <small>戰役通關可獲得鑰匙，重複裝備會收入背包。</small>
          ${btn('crateRates','查看機率','drawDismiss')}`,
        choices:chest.drawCounts.map(n=>({action:'openCrate:'+n,n,label:'抽 '+n+' 次',icon:'crateKey',have:data.keys}))},false);
    }
    function rateTable(range,highPct,guaranteed){
      const rows=range.map((grade,index)=>{
        const base=index?highPct:lowPct(highPct);
        return `<div class="gro-q${grade}"><b>${grades[grade]}</b><span>${base}%</span><strong>${guaranteed?(index?100:0):base}%</strong></div>`;
      }).join('');
      return `<div class="crateRates"><div><b>品質</b><b>基本機率</b><b>下一箱</b></div>${rows}</div>`;
    }
    function crateRates(){
      const close=crateBack(isShop()),guaranteed=data.crateStreak===chest.pity;
      dialog('crate-rates','裝備箱機率',`${rateTable([1,2],chest.starPct,guaranteed)}
        <div class="recipe"><b>${pityNote()}</b><small>連續開出 ${chest.pity} 件${grades[1]}後，下一件必為${grades[2]}。抽到${grades[2]}時保底歸零。</small></div>
        <p>每箱消耗 1 把鑰匙，單抽與連抽共用保底。每次抽到${grades[2]}都優先補齊尚未持有該品質的部位。</p>
        <small>重複裝備會收進背包，符合拆解條件時可換 ${chest.duplicateScrolls} 張卷軸。</small>
        ${btn(close,'返回裝備箱','green')}`,{close,icon:'chest',cls:'gro-sheet'});
    }
    function offerKeys(n,shop,repeat){
      const count=n-data.keys,cost=count*chest.keyPrice,short=cost-data.gems,close=repeat?'resumeCrate':crateBack(shop);
      keyQuote={token:++keySerial,n,count,cost,shop,repeat,day:shopDay()};
      dialog('key-buy','補買鑰匙',`<div class="keyOffer">
        <strong>${I('chest')} 寶箱鑰匙 × ${count}</strong>
        <p>開 ${n} 箱需要 ${n} 把，目前有 ${fmt(data.keys)} 把<br>每把 ${chest.keyPrice} 寶石，合計 ${fmt(cost)} 寶石</p>
        <b>${I('gem')}持有 ${fmt(data.gems)}　${short>0?'還差 '+fmt(short)+' 寶石':'購買後剩 '+fmt(-short)}</b>
        <small>只補足鑰匙，購買後可自行${repeat?'再抽':'開箱'}。</small>
        <div class="pair">${btn(close,'取消')}${btn('keyBuy:'+keyQuote.token,'確認購買','green',short>0)}</div>
      </div>`,{close,icon:'gem'});
    }
    function keyBuy(token){
      if(!keyQuote||token!==keyQuote.token||pageId&&pageId()!=='key-buy')return;
      const {n,count,cost,shop,day,repeat}=keyQuote;
      keyQuote=null;
      const back=()=>repeat?resumeCrate():shop?shopTab(1):crate();
      if(day!==shopDay()||n-data.keys!==count||data.gems<cost){
        back();notice('報價已變動或寶石不足，請重新確認。');return;
      }
      if(!commitChange(draft=>{draft.gems-=cost;draft.keys+=count})){
        back();notice('補買未完成，沒有扣除寶石。');return;
      }
      play('buy');back();notice('寶箱鑰匙 +'+count+'　寶石 −'+cost);
    }
    function resumeCrate(){
      if(pageId?.()!=='key-buy'||!lastCrate)return;
      keyQuote=null;
      crateResult(false);
    }
    function openCrate(n=1,repeat=false){
      if(Number.isNaN(n)&&!repeat)n=1;
      if(!chest.drawCounts.includes(n))return;
      if(repeat?(!lastCrate||pageId?.()!=='supply-result'):pageId&&!['store','supply'].includes(pageId()))return;
      const shop=repeat?lastCrate.shop:isShop();
      keyQuote=null;
      if(data.keys<n)return offerKeys(n,shop,repeat);
      const results=[],rows=[];
      if(!commitChange(draft=>{
        const best=bestGrades(draft);
        for(let j=0;j<n;j++){
          const streak=draft.crateStreak,forced=streak===chest.pity;
          rolled=undefined;
          const grade=forced||rollHigh(chest.starPct)?2:1;
          const candidates=slots.map((_,i)=>i).filter(i=>grade===1||best[i]<2);
          const i=candidates.length?atRandom(candidates):Math.floor(Math.random()*slots.length);
          results.push(receive(draft,i,grade,'crate',grade>best[i]));
          draft.crateStreak=grade===2?0:draft.crateStreak+1;
          rows.push({pool:'crate',pay:'key',forced,roll:rolled,odds:crateWeight(chest.starPct)/10000,slot:i,grade,better:grade>best[i],
            streak:[streak,draft.crateStreak],pity:chest.pity});
          best[i]=Math.max(best[i],grade);
        }
        draft.keys-=n;
        taskEvent?.(draft,'draw',n);
        taskEvent?.(draft,'gear',n);
      }))return;
      for(const row of rows)told('crate',row);
      play('coin');
      lastCrate={results,shop};
      crateResult(true);
    }
    function crateResult(animate){
      const {results,shop}=lastCrate,n=results.length;
      // 同批先抽到的裝備可能被後一件替換，以最終穿戴編號判斷去向。
      const cards=results.map(rewardCard).join('');
      showDraw({id:'supply-result',kind:'gear',title:'寶箱開啟！',source:'橡果工坊',
        rewards:`<div class="crateResults${n===1?' single':''}">${cards}</div>`,
        detail:`<b>${pityNote()}</b><small>使用 ${n} 把鑰匙，持有 ${fmt(data.keys)} 把</small>`,
        choices:chest.drawCounts.map(n=>({action:'againCrate:'+n,n,icon:'crateKey',have:data.keys})),
        close:crateBack(shop),back:'返回裝備箱'},animate);
    }
    function rewardCard({id,slot,grade}){
      return `<div class="crateReward gro-q${grade}">
        ${I(slots[slot][0])}<b>${slots[slot][1]}</b><small>${grades[grade]} · ${data.gearWorn[slot]===id?'已換上':'入背包'}</small></div>`;
    }
    let sideQuote=null,sideSerial=0,lastSide=null;
    const sideBack='shopTab:1';
    const sideButton=()=>btn(sideBack,'返回裝備箱','green');
    const sideDialog=(page,title,html)=>dialog(page,title,html,{close:sideBack,icon:'chest',cls:'gro-sheet sideCrate'});
    const sideName=pool=>pool.item==='dewKeys'?'晨露鑰匙':'暮星鑰匙';
    const resetText=pool=>pool.freePeriod==='week'?'每週一':'每天';
    const hasPity=(pool,streak)=>pool.pity>0&&streak===pool.pity;
    function sideNote(pool,streak){
      if(!pool.pity)return '本箱沒有保底';
      const high=grades[pool.grades[1]];
      return hasPity(pool,streak)?'下一箱必得'+high:'再開 '+(pool.pity+1-streak)+' 箱內必得'+high;
    }
    function sideRates(index){
      const pool=sideCrates[index];
      if(!isShop()||!Number.isInteger(index)||!pool)return;
      const {streak}=sideState(data,index,shopDay(),shopWeek());
      const detail=pool.pity?'連續 '+pool.pity+' 件'+grades[pool.grades[0]]+'後，下一件必為'+grades[pool.grades[1]]+'。抽到高品質就重新計數。':'每次抽取機率相同。';
      sideDialog('side-rates',pool.name+'機率',`${rateTable(pool.grades,pool.highPct,hasPity(pool,streak))}
        <div class="recipe"><b>${sideNote(pool,streak)}</b><small>${detail}</small></div>
        <p>${resetText(pool)} 00:00 更新免費次數。用完後優先使用 1 把${sideName(pool)}，沒有鑰匙可花 ${fmt(pool.price)} 寶石開一箱。</p>
        <small>本箱獨立計算，免費、鑰匙和寶石抽取的機率相同。</small>${sideButton()}`);
    }
    function sideCancel(message){
      shopTab(1);notice(message);
    }
    function resumeSide(){
      if(pageId?.()!=='side-buy'||!lastSide)return;
      sideQuote=null;
      sideResult(false);
    }
    function sideDraw(index,repeat=false){
      const pool=sideCrates[index];
      if(!Number.isInteger(index)||!pool)return;
      if(repeat?(pageId?.()!=='side-result'||lastSide?.pool!==pool):!isShop())return;
      sideQuote=null;
      const day=shopDay(),week=shopWeek(),state=sideState(data,index,day,week);
      if(state.blocked)return sideCancel('裝置日期早於上次紀錄，請確認日期。');
      if(state.free||data[pool.item]>0)return openSide(pool,state,day,week);
      const short=pool.price-data[pool.cost];
      sideQuote={index,token:++sideSerial,day,week,price:pool.price};
      const close=repeat?'resumeSide':sideBack;
      dialog('side-buy',pool.name,`<div class="keyOffer sideOffer">
        <strong>${I('chest')}${sideNote(pool,state.streak)}</strong>
        <p>${sideName(pool)}已用完<br>花費 <em>${fmt(pool.price)} 寶石</em> 開一箱？</p>
        <b class="${short>0?'gro-short':''}">${I('gem')}持有 ${fmt(data[pool.cost])}　${short>0?'還差 '+fmt(short)+' 寶石':'購買後剩 '+fmt(-short)}</b>
        <small>${resetText(pool)} 00:00 可再免費抽一次</small>
        <div class="pair">${btn(close,'取消')}${btn('sidePay:'+sideQuote.token,'確認抽取','green',short>0)}</div>
      </div>`,{close,icon:'chest',cls:'gro-sheet sideCrate'});
    }
    function sidePay(token){
      if(!sideQuote||sideQuote.token!==token||pageId()!=='side-buy')return;
      const {index,day,week,price}=sideQuote;
      sideQuote=null;
      const pool=sideCrates[index],state=sideState(data,index,day,week);
      if(day!==shopDay()||week!==shopWeek()||state.blocked||state.free||data[pool.item]>0||
        price!==pool.price||data[pool.cost]<price)return sideCancel('報價或餘額已變動，請重新確認。');
      openSide(pool,state,day,week);
    }
    function openSide(pool,{free,streak},day,week){
      const key=!free&&data[pool.item]>0;
      const delta=free?{}:key?{[pool.item]:-1}:{[pool.cost]:-pool.price};
      const claimId=free?sidePrefix(pool,day,week)+'1:'+day:undefined;
      if(free&&shopClaim(claimId))return sideCancel('本次免費機會已使用。');
      let reward,row;
      const ok=shopTransact(delta,{claimId,mutate:draft=>{
        rolled=undefined;
        const forced=hasPity(pool,streak),high=forced||rollHigh(pool.highPct);
        const grade=pool.grades[high?1:0],best=bestGrades(draft);
        const candidates=slots.map((_,i)=>i).filter(i=>!high||best[i]<grade);
        const slot=candidates.length?atRandom(candidates):Math.floor(Math.random()*slots.length);
        reward=receive(draft,slot,grade,'crate',grade>best[slot]);
        taskEvent?.(draft,'draw');
        taskEvent?.(draft,'gear');
        reward.pool=pool.id;
        draft.sideStreaks??={};
        draft.sideStreaks[pool.id]=high||!pool.pity?0:streak+1;
        row={pool:pool.id,pay:free?'free':key?'key':'gems',forced,roll:rolled,odds:crateWeight(pool.highPct)/10000,slot,grade,better:grade>best[slot],
          streak:[streak,draft.sideStreaks[pool.id]],pity:pool.pity};
      }});
      if(!ok)return sideCancel('未能儲存，沒有扣除資源或次數。');
      told('crate',row);
      play('coin');
      const payment=free?'本次免費　'+resetText(pool)+' 00:00 更新':
        key?'使用 1 把'+sideName(pool)+'，剩餘 '+fmt(data[pool.item])+' 把':
        '花費 '+fmt(pool.price)+' 寶石，剩餘 '+fmt(data[pool.cost])+' 寶石';
      lastSide={pool,reward,payment};
      sideResult(true);
    }
    function sideResult(animate){
      const {pool,reward,payment}=lastSide,index=sideCrates.indexOf(pool);
      const state=sideState(data,index,shopDay(),shopWeek()),qty=data[pool.item];
      const price=state.free?'免費':qty?I(pool.item==='dewKeys'?'dewKey':'duskKey')+fmt(qty)+' / 1':
        I('gem')+fmt(data[pool.cost])+' / '+fmt(pool.price);
      showDraw({id:'side-result',kind:'gear',source:pool.name,title:'寶箱開啟！',
        rewards:`<div class="crateResults single">${rewardCard(reward)}</div>`,
        detail:`<b>${sideNote(pool,state.streak)}</b><small>${payment}</small>`,
        choices:[{action:'againSide:'+index,price,disabled:state.blocked}],
        close:sideBack,back:'返回裝備箱'},animate);
    }
    const inventory=()=>`<div class="wallet">${money()}<span class="money">${I('scroll')}${fmt(data.scrolls)}</span></div>`;
    const ruleBtn=(what,word)=>btn(what,word,'mini');
    const rosterTabs=()=>`<div class="tabs gro-roster">${[['equip','裝備'],['rosterRune','符文']]
      .map(([id,label])=>B(id,label,id==='equip'?'active':'')).join('')}</div>`;
    const track=n=>`<span class="gro-track" aria-label="強化 ${n} / ${forgeCosts.length} 階">${forgeCosts.map((_,j)=>`<i class="${j<n?'lit':''}"></i>`).join('')}</span>`;
    // 依目前階數查下一筆消耗。穿戴欄、按鈕與實際扣款共用此判定。
    function quote(i){
      const {name,id,stat:key}=equipment.slots[i],n=data.gear[i],q=data.quality[i];
      const max=n>=forgeCosts.length,[cost,scrolls]=forgeCosts[n]||[0,0];
      const missingGold=Math.max(0,cost-data.gold),missingPaper=Math.max(0,scrolls-data.scrolls);
      const equipped=!!data.gearWorn[i],piece=pieceStats(q,n,key);
      return {name,id,key,n,q,equipped,max,cost,scrolls,missingGold,missingPaper,gain:piece.step,
        quality:piece.base,bonusPct:piece.bonusPct,amount:equipped?piece.amount:0,
        stat:key==='atk'?'攻擊':'生命',canForge:equipped&&!max&&!missingGold&&!missingPaper};
    }
    function forgePlan(p,all){
      let rank=p.n,gold=0,paper=0;
      if(p.canForge)do{
        const [cost,scrolls]=forgeCosts[rank];
        if(gold+cost>data.gold||paper+scrolls>data.scrolls)break;
        gold+=cost;paper+=scrolls;rank++;
      }while(all&&rank<forgeCosts.length);
      return {rank,gold,paper};
    }
    function preview(p,target=p.n+1){
      const current=loadout(stats(data))[p.key];
      if(p.max)return {current,after:current,delta:0};
      // 強化後重新套用角色、符文和取整，角色的增量可能不同於部位本身。
      const gear=data.gear.slice();gear[selected]=target;
      const after=loadout(stats({...data,gear}))[p.key];
      return {current,after,delta:after-current};
    }
    const grade=q=>`<em class="gro-q${q}">${grades[q]}</em>`;
    function equip(resetScroll=false){
      detailId=confirmId=0;
      if(resetScroll===true||window.document?.querySelector?.('#overlay')?.hidden)gearTop=0;
      else rememberGear();
      const value=loadout(stats(data)),parts=slots.map((_,j)=>quote(j));
      const slot=j=>{
        const {id,name,equipped,n,q,canForge}=parts[j];
        if(!equipped)return B('item:'+j,I(id)+'<span>＋</span>','item gro-empty-slot',name+' 空位，選擇裝備');
        return B('item:'+j,I(id)+`<span>+${n}</span>`+(canForge?'<i class="gro-ready">↑</i>':''),'item gro-q'+q,
          grades[q]+name+' 強化 '+n+(canForge?'，可強化':'')+'，查看裝備詳情');
      };
      // 只排序未穿戴的實例，不改動存檔。備品沿用各部位的強化等級。
      const shown=data.gearItems.filter(item=>!worn(item)&&(!filter||item.slot===filter-1)).sort((a,b)=>{
        const first=sorting===1?a.slot-b.slot:sorting===2?data.gear[b.slot]-data.gear[a.slot]:0;
        return first||b.grade-a.grade||a.slot-b.slot||a.id-b.id;
      });
      const tile=item=>{
        const {id,name,equipped,n}=parts[item.slot];
        return B('gearInspect:'+item.id,
          `<span class="item gro-q${item.grade}">${I(id)}${sorting===2?'<span>+'+n+'</span>':''}</span><b>${name}</b>`,
          'gro-tile','備品，'+grades[item.grade]+name+'，編號 '+item.id+'，比較並'+(equipped?'替換':'穿戴'));
      };
      const empty=`<div class="gro-empty">${I('bag')}<b>${filter?'沒有'+slots[filter-1][1]+'備品':'目前沒有備品'}</b>
        <small>通關戰役或開啟裝備箱即可取得</small></div>`;
      const ready=!!smithReady?.();
      dialog('equipment','裝備',`
        <div class="wardrobe">
          <div>${[0,1,2].map(slot).join('')}</div>
          <div class="gro-fox" role="img" aria-label="小狐狸"></div>
          <div>${[3,4,5].map(slot).join('')}</div>
          ${B('growthSheet',`<span>${I('bow')} ${fmt(value.atk)}</span><span>${I('heart')} ${fmt(value.hp)}</span><i>i</i>`,'power gro-summary','攻擊 '+fmt(value.atk)+'，生命 '+fmt(value.hp)+'，查看屬性明細')}
        </div>
        ${rosterTabs()}
        <div class="gro-tools">
          <b>備品 <em>${shown.length}</em></b>
          ${B('lootRules','i','gro-guide','掉落說明')}
          ${B('gearSort',sorts[sorting],'gro-sort','排序：依'+sorts[sorting]+(sorting===2?'，沿用部位強化等級':''))}
          ${B('gearFilters',(filter?filters[filter]:'篩選')+(filterOpen?' ▴':' ▾'),filterOpen||filter?'active':'','篩選部位：'+filters[filter])}
          ${B('smith','鐵匠鋪'+badge(ready),'gro-smith','鐵匠鋪'+(ready?'，可合成':''))}
        </div>
        ${filterOpen?`<div class="gro-filters">${filters.map((label,i)=>B('gearFilter:'+i,label,filter===i?'active':'',i?slots[i-1][1]:'全部部位')).join('')}</div>`:''}
        <div class="gro-grid" data-scroll>${shown.map(tile).join('')||empty}</div>
        <small class="gro-tip">${filter&&!data.gearWorn[filter-1]?'點選下方備品穿戴，沿用部位強化 +'+data.gear[filter-1]:sorting===2?'等級依部位強化排序，替換後保留':'點上方裝備強化　·　點備品比較與替換'}</small>`,
        {icon:'gear',cls:'hubPage gearHub',tools:inventory()});
      const pane=grid();
      if(pane)pane.scrollTop=gearTop;
    }
    function gearFilter(i){
      if(!Number.isInteger(i)||i<0||i>slots.length)return;
      filter=i;filterOpen=false;equip(true);
    }
    function gearSwap(i){
      if(!Number.isInteger(i)||!slots[i])return;
      gearFilter(i+1);
    }
    function showPiece(receipt=''){
      if(!data.gearWorn[selected])return gearSwap(selected);
      rememberGear();detailId=data.gearWorn[selected];confirmId=0;
      const p=quote(selected),{current,after,delta}=preview(p);
      const plan=forgePlan(p,true);
      const row=(label,from,to,gain)=>`<div><span>${label}</span><b>${fmt(from)}</b>
        ${p.max?'<strong>滿階</strong>':`<span>→</span><b>${fmt(to)}</b><strong>+${fmt(gain)}</strong>`}</div>`;
      const material=(icon,name,owned,need,missing)=>`<div class="gro-cost ${missing?'gro-short':'gro-ok'}">
        ${I(icon)}<b>${name}</b><span>${fmt(owned)} / ${fmt(need)}</span><strong>${missing?'缺 '+fmt(missing):'足夠'}</strong></div>`;
      dialog('gear-info','裝備詳情',`
        <div class="gro-detail gro-piece">
          <span class="gro-emblem gro-q${p.q}">${I(p.id)}</span>
          <div><div class="gro-title">${grade(p.q)}${p.name}</div>${track(p.n)}
            <small>強化 +${p.n}　·　${p.stat} +${p.amount}</small></div>
        </div>
        <div class="gro-origin"><span>基礎 +${p.quality} ＋ 強化 +${p.n*p.gain}</span>
          ${ruleBtn('gearSwap:'+selected,'替換')}${ruleBtn('gearOff:'+selected,'卸下')}</div>
        <div class="gro-preview ${p.max?'gro-max':''}">
          <div><span>${p.stat}</span><b>現在</b>${p.max?'<b>狀態</b>':'<span></span><b>下一階</b><b>增量</b>'}</div>
          ${row('裝備',p.amount,p.amount+p.gain,p.gain)}
          ${row('出戰',current,after,delta)}
        </div>
        <small>${p.bonusPct?p.stat+' +'+p.bonusPct+'%　':''}出戰數值已計入英雄與符文加成。</small>
        ${p.max?`<div class="gro-at-cap">${I('star')} 已達最高階</div>`:`<div class="gro-materials">
          <div class="gro-list-label"><b>強化 +${p.n} → +${p.n+1}</b><small>持有 / 需求</small></div>
          ${material('coin','金幣',data.gold,p.cost,p.missingGold)}
          ${material('scroll','卷軸',data.scrolls,p.scrolls,p.missingPaper)}
        </div>`}
        ${receipt?`<div class="gro-receipt" role="status">${receipt}</div>`:''}
        <div class="pair">${btn('equip','回裝備','green')}
          ${btn('forge',p.max?'已滿級':p.canForge?'強化 +'+(p.n+1):'材料不足','',!p.canForge)}</div>
        ${!p.max?btn('forgeMax',plan.rank>p.n?`一鍵強化至 +${plan.rank}　${I('coin')}${fmt(plan.gold)}　${I('scroll')}${fmt(plan.paper)}`:'一鍵強化 · 材料不足','gro-auto',!p.canForge):''}`,
        {icon:'gear',cls:'gro-sheet',close:'equip'});
    }
    const score=()=>playerPower(data,loadoutSources());
    function gearOff(i){
      if(!Number.isInteger(i)||!slots[i]||!data.gearWorn[i])return;
      const before=score();
      if(!commitChange(draft=>{draft.gearWorn[i]=0;draft.quality[i]=0}))return;
      home();gearSwap(i);
      if(!powerChange?.(before,score()))notice(slots[i][1]+'已收進背包，保留強化 +'+data.gear[i]);
    }
    function gearWear(id){
      const item=spare(id);
      if(!item)return;
      const replacing=!!data.gearWorn[item.slot],before=score();
      if(!commitChange(draft=>wear(draft,item)))return;
      home();equip();
      if(!powerChange?.(before,score()))notice((replacing?'已替換':'已穿戴')+grades[item.grade]+slots[item.slot][1]);
    }
    function scrapValue(item){
      // 保留原有裝備和每部位至少一件最高品質，避免誤拆後永久降低收藏或重刷保底。
      if(item.source==='legacy'||!data.gearItems.some(other=>other.slot===item.slot&&other.id!==item.id&&other.grade>=item.grade))return 0;
      return item.source==='crate'?chest.duplicateScrolls:drops.duplicateScrolls;
    }
    function gearInspect(id,confirm=false){
      const item=spare(id);
      if(!item)return;
      const p=quote(item.slot),value=scrapValue(item);
      rememberGear();detailId=0;confirmId=confirm&&value?id:0;
      const quality=data.quality.slice(),gearWorn=data.gearWorn.slice();
      quality[item.slot]=item.grade;gearWorn[item.slot]=id;
      const now=loadout(stats(data))[p.key],after=loadout(stats({...data,quality,gearWorn}))[p.key];
      const piece=pieceStats(item.grade,p.n,p.key);
      const source=sideCrates.find(pool=>pool.id===item.pool)?.name||
        {legacy:'原有裝備',crate:'裝備箱',drop:'戰役掉落',smith:'鐵匠鋪',qa:'QA 工具'}[item.source];
      const row=(label,from,to)=>`<div><span>${label}</span><b>${fmt(from)}</b><span>→</span>
        <b>${fmt(to)}</b><strong class="${to<from?'gro-short':''}">${to>from?'+':''}${fmt(to-from)}</strong></div>`;
      dialog('gear-compare','換裝比較',`
        <div class="gro-detail gro-piece"><span class="gro-emblem gro-q${item.grade}">${I(p.id)}</span>
          <div><div class="gro-title">${grade(item.grade)}${p.name}</div>${track(p.n)}
            <small>${source} · 編號 ${id} · 基礎 +${piece.base}${piece.bonusPct?' · '+p.stat+' +'+piece.bonusPct+'%':''}</small></div></div>
        <p>${p.equipped?'穿戴中　'+grades[p.q]+p.name:'目前為空位'}　→　${grades[item.grade]}</p>
        <div class="gro-preview"><div><span>${p.stat}</span><b>現在</b><span></span><b>換裝後</b><b>變化</b></div>
          ${row('裝備',p.amount,piece.amount)}${row('出戰',now,after)}</div>
        <small>沿用部位強化 +${p.n}${p.equipped?'，原裝備會收進背包':''}。穿戴後可強化。</small>
        ${confirmId?`<div class="gro-materials"><p>拆解這件${grades[item.grade]}${p.name}？<br>可收回 ${value} 張卷軸，拆解後無法復原。</p>
          <div class="pair">${btn('gearInspect:'+id,'取消','green')}${btn('gearConfirm:'+id,'確認拆解','red')}</div></div>`:
        `<div class="pair">${btn('equip','回裝備')}${btn('gearWear:'+id,p.equipped?'替換':'穿戴','green')}</div>
          ${value?btn('gearScrap:'+id,'拆解可得　'+I('scroll')+value,'mini'):
          '<small>'+(item.source==='legacy'?'原有裝備保留，無法拆解':'此部位唯一的最高品質裝備，無法拆解')+'</small>'}`}`,
        {icon:'gear',cls:'gro-sheet',close:confirmId?'gearInspect:'+id:'equip'});
    }
    function gearConfirm(id){
      const item=spare(id);
      if(!item||confirmId!==id)return;
      const value=scrapValue(item);
      if(!value)return;
      if(!commitChange(draft=>{
        const index=draft.gearItems.findIndex(piece=>piece.id===id);
        if(index<0)return false;
        draft.gearItems.splice(index,1);
        draft.scrolls+=value;
      }))return;
      home();equip();
      notice('拆解完成　卷軸 +'+value);
    }
    function statOverview(actual,active){
      const {ratePct,damagePct}=equipment.critical;
      const merged={speedPct:'AttackSpeed%',movePct:'MoveSpeed%',critPct:'CritRate%',critDmgPct:'CritValue%',dodgePct:'Miss%'};
      const line=(key,name,value,unit,note='')=>`<div class="statLine" data-stat="${key}">
        <div>${name}${note?' <small>'+note+'</small>':''}</div><strong>${value}${unit}</strong></div>`;
      const group=(name,rows)=>rows.length?`<section><h3>${name}</h3>${rows.join('')}</section>`:'';
      const core=Object.entries(merged).map(([key,relic])=>{
        const base=key==='critPct'?ratePct:key==='critDmgPct'?damagePct:0;
        const talent=actual[key]||0,extra=active[relic]||0;
        const sources=[base&&'基礎 '+base+'%',talent&&'天賦 +'+talent+'%',extra&&'聖物 +'+(+extra.toFixed(4))+'%'].filter(Boolean);
        return line(key,effects[key],+(base+talent+extra).toFixed(4),'%',sources.length>1?sources.join('　'):'');
      });
      const offense=[],defense=[];
      for(const [key,v] of Object.entries(active)){
        if(Object.values(merged).includes(key))continue;
        const {name,value,unit}=window.SealMath.specialStat(key,v);
        (key.startsWith('HurtReduce')||key==='HurtDecrease%'?defense:offense).push(line(key,name,value,unit));
      }
      const simple=key=>line(key,effects[key],actual[key]||0,talentUnit(key));
      const other=[simple('opening'),simple('rerolls'),line('goldPct','主線結算金幣',Math.round(actual.goldBonus*100),'%')];
      if(actual.levelUpSkillUpRatePct)other.push(line('levelUpSkillUpRatePct','技能升階機率',actual.levelUpSkillUpRatePct,'%','主線升級時，整排技能升一階'));
      return group('戰鬥屬性',[...core,simple('flatGuard'),simple('heal')])+group('傷害加成',offense)+
        group('防禦加成',defense)+group('選技與獎勵',other);
    }
    function statSources(p,actual,active,{hero,runes,frame}){
      const d=read(data);
      const {relics,seals}=window.ACORN_TABLES;
      const bonus={atk:actual.atk-p.total.atk-(frame?.atk??0),hp:actual.hp-p.total.hp-(frame?.hp??0)};
      const rows=[['狐狸基礎',p.base],['裝備基礎',p.quality],['裝備強化',p.gear],['天賦卡',p.talent],['聖物',p.relics],
        ...[['舊收藏',p.seals],['品質加成',p.qualityBonus],['聖物加成',p.relicBonus],['英雄與符文',bonus]].filter(([,v])=>v.atk||v.hp),
        ...(frame?[[frame.name,frame]]:[]),
        ['出戰數值',actual]];
      const table=`<div class="gro-stats gro-total">
        <div><b>來源</b><b>攻擊</b><b>生命</b></div>
        ${rows.map(([name,v])=>`<div><b>${name}</b><b>${fmt(v.atk)}</b><b>${fmt(v.hp)}</b></div>`).join('')}</div>`;
      const signed=n=>(n>0?'+':'')+fmt(+n.toFixed(4));
      const values=v=>['atk','hp','atkPct','hpPct'].filter(k=>v[k]).map(k=>
        effects[k.replace('Pct','')]+' '+signed(v[k])+(k.endsWith('Pct')?'%':''));
      const row=(name,parts)=>parts.length?`<div class="statItem"><b>${name}</b><span>${parts.map(part=>'<span>'+part+'</span>').join(' ')}</span></div>`:'';
      const list=(name,items)=>{
        const shown=items.filter(Boolean);
        return shown.length?`<details><summary>${name}<span>${shown.length}</span></summary>${shown.join('')}</details>`:'';
      };
      const gear=equipment.slots.map(({name,stat},i)=>{
        if(data.gearWorn?.[i]===0)return;
        const rank=d.gear[i],grade=d.quality[i],piece=pieceStats(grade,rank,stat);
        return row(grades[grade]+name,[effects[stat]+' +'+piece.base,rank&&'強化 +'+rank*piece.step,
          piece.bonusPct&&'品質 +'+piece.bonusPct+'%'].filter(Boolean));
      });
      const worn=runes.map(r=>row(window.RuneInventory.catalog.get(r.id).name,[...values(r),
        r.levelUpSkillUpRatePct&&'技能升階 +'+r.levelUpSkillUpRatePct+'%'].filter(Boolean)));
      const cards=deck.map((card,i)=>d.talent[i]&&row(card.name,[card.effect(d.talent[i])]));
      const items=relics.items.map(item=>{
        const lv=item.levels[data.relics?.[item.id]?.stars];
        if(!lv)return;
        const specials=Object.entries(lv.special).filter(([k,v])=>v&&(k==='Attack%'||k==='HPMax%'||active[k]));
        return row(item.name,[...values(lv),...specials.map(([k,v])=>window.SealMath.specialText(k,v))]);
      });
      const sets=relics.sets.map(set=>{
        const lv=set.levels[window.RelicMath.setTier(data,set)];
        return lv&&row(set.name,values(lv));
      });
      const legacy=seals.items.map(item=>row(item.name,values(window.SealMath.effect(item,data.sealBook?.[item.id]?.stars))));
      const character=hero&&window.ACORN_OPERATIONS.heroes.find(h=>h.id===hero.id);
      return table+list('出戰英雄',[character&&row(character.name,values(hero))])+list('已穿戴裝備',gear)+
        list('已裝符文',worn)+list('天賦卡',cards)+list('聖物',items)+list('聖物套裝',sets)+list('舊收藏',legacy);
    }
    function statTab(i){
      const root=document.querySelector('#overlay .statSheet');
      if(!root||i!==0&&i!==1)return;
      root.querySelectorAll('.statTabs button').forEach((button,index)=>{
        button.classList.toggle('active',i===index);
        button.setAttribute('aria-pressed',String(i===index));
      });
      root.querySelector('.statOverview').hidden=i!==0;
      root.querySelector('.statSources').hidden=i!==1;
      root.querySelector('.statScroll').scrollTop=0;
    }
    function growthSheet(){
      rememberGear();
      // 明細與出戰合計共用同一份時效快照，避免在到期瞬間分列錯誤。
      const p=progress(data),sources=loadoutSources(),actual=loadout(p.total,sources),active=activeRelics(actual.relicSpecial);
      dialog('growth-detail','屬性明細',`
        <div class="statPower"><span>${I('bow')}攻擊 <b>${fmt(actual.atk)}</b></span><span>${I('heart')}生命 <b>${fmt(actual.hp)}</b></span></div>
        <div class="tabs statTabs">${B('statTab:0','屬性總覽','active')}${B('statTab:1','加成來源')}</div>
        <div class="statScroll" data-scroll tabindex="0">
          <div class="statOverview">${statOverview(actual,active)}</div>
          <div class="statSources" hidden>${statSources(p,actual,active,sources)}</div>
        </div>
        ${btn('equip','返回裝備','green')}`,{icon:'target',close:'equip',cls:'gro-sheet statSheet'});
      statTab(0);
    }
    function lootRules(){
      rememberGear();
      const full=bestGrades().every(q=>q===2);
      dialog('loot-rules','戰利品',`
        <div class="tips">
          <p>${I('scroll')}戰役每擊敗 ${drops.killsPerScroll} 隻敵人給 1 張卷軸，最多 ${drops.scrollCap} 張。通關再加 ${drops.winScrolls} 張。練習、通天塔與金幣洞窟不計。</p>
          <p>${I('chest')}通關或進入第 ${drops.minWave} 段且擊敗至少 ${drops.minKills} 隻，掉落 1 件。超過部位最高品質會自動換上。重複裝備存入背包，可拆成 ${drops.duplicateScrolls} 張卷軸。</p>
          <p>${I('star')}每個難度首次通關，或連續 ${drops.pity} 次掉落未提升品質，下件必定提升一個部位的最高品質。穿戴和背包一起計算。</p>
        </div>
        <div class="gro-stats lootOdds" data-scroll tabindex="0" aria-label="各章${grades[2]}機率">
          <div><b>${grades[2]}機率</b><b>普通</b><b>困難</b></div>
          ${ACORN_TABLES.campaign.stages.map(({id:n})=>`<div><b>第 ${n} 章</b><b>${rareChance(n,false)}%</b><b>${rareChance(n,true)}%</b></div>`).join('')}
        </div>
        <small>保底前的機率，其他皆為${grades[1]}。</small>
        <p>${full?'已集齊'+grades[2]+'，後續掉落收入背包':data.dryDrops===drops.pity?'下次保證提升品質':'連續未提升 '+data.dryDrops+' / '+drops.pity}</p>
        ${btn('equip','返回裝備','green')}`,{icon:'chest',close:'equip',cls:'gro-sheet'});
    }
    function forge(all=false){
      const p=quote(selected);
      if(!detailId||detailId!==data.gearWorn[selected]||!p.canForge)return;
      const plan=forgePlan(p,all),{delta}=preview(p,plan.rank),before=score();
      if(!commitChange(draft=>{
        draft.gold-=plan.gold;draft.scrolls-=plan.paper;draft.gear[selected]=plan.rank;
        draft.dayUp=bounded(draft.dayUp)+plan.rank-p.n;
      }))return;
      const message=p.name+' +'+data.gear[selected]+'　出戰'+p.stat+' +'+fmt(delta);
      play('level');home();
      showPiece(message);
      powerChange?.(before,score());
    }
    const stars=(rank,cap)=>`<span class="talent-stars" aria-label="${rank} / ${cap} 星">${Array.from({length:cap},(_,i)=>
      `<i class="${i<rank?'lit':''}">${I('star')}</i>`).join('')}</span>`;
    const tier=card=>'talent-grade'+card.grade;
    const cardArt=(card,rank)=>rank?I(card.icon):'<span class="talent-unknown" aria-hidden="true">?</span>';
    function talents(){
      const draw=drawInfo(data,lv());
      // 只改展示順序。存檔、抽池、詳情都沿用配表序號。
      const order=deck.map((_,i)=>i).sort((a,b)=>
        Number(!!data.talent[b])-Number(!!data.talent[a])||deck[b].grade-deck[a].grade||a-b);
      const locked=lv()<draw.gate,poor=data.gold<draw.cost;
      const label=draw.complete?'天賦已集滿':locked?'Lv. '+draw.gate+' 開放下一抽':`抽取天賦　${I('coin')} ${fmt(draw.cost)}`;
      const hint=draw.complete?'所有卡片都已滿星':locked?'繼續冒險，提升帳號等級':poor?'還差 '+fmt(draw.cost-data.gold)+' 金幣':'每抽提升一星，滿星卡不再出現';
      const cardTile=(card,i)=>{
        const rank=data.talent[i],action='talentInfo:'+i;
        const art=`<span class="talent-art">${cardArt(card,rank)}</span>`;
        if(!rank)return B(action,art,'talent-card unowned','未知天賦，查看詳情');
        const state=rank===card.cap?'complete':'owned',effect=card.effect(rank);
        return B(action,`${stars(rank,card.cap)}${art}<b>${card.name}</b><small>${effect}</small>`,
          'talent-card '+tier(card)+' '+state,
          rarities[card.grade]+card.name+'，'+rank+' / '+card.cap+' 星，'+effect+'，查看詳情');
      };
      dialog('talents','天賦卡冊',`
        ${bookTabs('talents')}
        <div class="talent-grid" data-scroll>${order.map(i=>cardTile(deck[i],i)).join('')}</div>
        <div class="talent-actions"><small>${hint}</small>
          ${btn('drawTalent',label,'',draw.complete||locked||poor)}</div>`,
        {icon:'cards',cls:'hubPage talentHub'});
      const pane=talentGrid();
      if(pane)pane.scrollTop=talentTop;
    }
    function talentPanel(i,reveal=false){
      const card=deck[i],rank=data.talent[i],max=rank===card.cap;
      const note=max?'已滿星，不再進入卡池':reveal?'已永久提升，下一場冒險生效':'';
      const rewards=`<div class="talent-panel ${tier(card)}${reveal?' gro-reveal':''}">
          <b>${rarities[card.grade]} · ${card.name}</b>
          ${stars(rank,card.cap)}<div class="prize">${cardArt(card,rank)}</div>
          <strong>${rank} / ${card.cap} 星</strong>
        </div>`;
      const values=`<div class="talent-values">
          <div><span>${reveal?'升星前':'目前效果'}</span><b>${card.effect(reveal?rank-1:rank)}</b></div>
          <div><span>${reveal?'升星後':max?'滿星效果':'下一星'}</span><b>${card.effect(reveal||max?rank:rank+1)}</b></div>
        </div>`;
      if(!reveal)return dialog('talent-info','天賦詳情',`${rewards}${values}${note?`<p>${note}</p>`:''}
        ${btn('talents','返回卡冊','green')}`,{icon:'star',close:'talents',cls:'gro-sheet'});
      const draw=drawInfo(data,lv());
      const reason=draw.complete?'天賦已集滿':!draw.eligible.length?'Lv. '+draw.gate+' 開放下一抽':
        data.gold<draw.cost?'還差 '+fmt(draw.cost-data.gold)+' 金幣':'';
      showDraw({id:'talent-reveal',kind:'talent',source:'天賦卡冊',title:rank===1?'新天賦！':'天賦升星！',
        rewards,detail:values+'<small>'+note+'</small><span class="drawBalance">'+I('coin')+'持有 '+fmt(data.gold)+'</span>',
        choices:[{action:'againTalent',disabled:!!reason,price:reason||I('coin')+fmt(draw.cost)}],
        close:'talents',back:'收入卡冊'});
    }
    function talentInfo(i){
      if(!Number.isInteger(i)||!deck[i])return;
      rememberTalents();talentPanel(i);
    }
    function drawOdds(){
      rememberTalents();
      const bonuses=talentBonuses(data.talent);
      const order=['atk','hp','speedPct','movePct','critPct','critDmgPct','dodgePct','flatGuard','heal','goldPct','opening','rerolls'];
      dialog('draw-odds','天賦說明',`
        <h3 class="talent-heading">品級綜合機率</h3>
        <div class="talent-rates">${gradeRates}</div>
        <h3 class="talent-heading">詳情</h3>
        <dl class="talent-bonuses" aria-label="已持有天賦的總加成">${order.map(stat=>`
          <div class="${bonuses[stat]?'active':''}"><dt>${effects[stat]}</dt><dd>+${fmt(bonuses[stat])}${talentUnit(stat)}</dd></div>`).join('')}</dl>
        ${btn('talents','返回卡冊','green')}`,{icon:'scroll',close:'talents',cls:'gro-sheet'});
    }
    function drawTalent(repeat=false){
      if(pageId&&pageId()!==(repeat?'talent-reveal':'talents'))return;
      const draw=drawInfo(data,lv());
      if(!draw.eligible.length||data.gold<draw.cost)return;
      const rolls=[];
      const index=rollTalent(draw,()=>{const roll=Math.random();rolls.push(roll);return roll});
      rememberTalents();
      if(!commitChange(draft=>{
        draft.talent[index]++;
        draft.gold-=draw.cost;
        taskEvent?.(draft,'talent');
      }))return;
      told('talent',{pool:'talent',n:draw.count,cost:draw.cost,weight:draw.weight,pools:draw.pools.map(p=>[p.weight,p.ids.length]),rolls,card:index});
      play('level');talentPanel(index,true);
    }
    return {commands:{equip,talents,crate,openCrate,crateRates,keyBuy,sideRates,sideDraw,sidePay,gearFilter,
      againCrate:n=>openCrate(n,true),againSide:i=>sideDraw(i,true),resumeCrate,resumeSide,
      drawTalent:()=>drawTalent(),againTalent:()=>drawTalent(true),
      gearStock:()=>gearFilter(0),
      gearSort(){sorting=(sorting+1)%sorts.length;equip(true)},
      gearFilters(){filterOpen=!filterOpen;equip()},
      gearSwap,gearOff,gearWear,gearInspect:id=>gearInspect(id),gearScrap:id=>gearInspect(id,true),gearConfirm,
      item(i){if(Number.isInteger(i)&&slots[i]){selected=i;showPiece()}},
      forge:()=>forge(),forgeMax:()=>forge(true),growthSheet,statTab,lootRules,talentInfo,drawOdds},rememberTalents,stats:()=>stats(data),settle};
  };
})();
