/* 共用本機經濟。各頁只送出動作，收據、道具和餘額在同一次交易寫入。 */
'use strict';
window.OfferLedger=(()=>{
  const dayMs=86400000;
  const today=p=>Math.floor(Date.parse(p.clock.day()+'T00:00:00Z')/dayMs);
  const fresh=()=>({last:0,gifts:{},cards:{},goods:{},taken:{},locks:{},free:{},hero:0});
  const state=d=>d.offers??fresh();
  const stamp=(d,now)=>{
    const o=d.offers??=fresh();
    if(now<o.last)throw Error('日期早於最後一筆紀錄');
    o.last=now;
    return o;
  };
  const valid=o=>{
    if(o===undefined)return true;
    const count=n=>Number.isSafeInteger(n)&&n>=0;
    const record=a=>a&&typeof a==='object'&&!Array.isArray(a);
    const map=(a,fn)=>record(a)&&Object.values(a).every(fn);
    return record(o)&&count(o.last)&&count(o.hero)&&o.hero<7&&map(o.goods,count)&&map(o.free,count)&&
      map(o.cards,count)&&map(o.taken,x=>x===true)&&map(o.gifts,count)&&map(o.locks,count)&&
      (!o.pass||record(o.pass)&&count(o.pass.start)&&count(o.pass.xp)&&count(o.pass.index));
  };
  function season(o,now,t){
    const s=o.pass?{...o.pass}:{start:now,xp:0,index:t.season};
    if(now>=s.start+t.seasonDays){
      const n=Math.floor((now-s.start)/t.seasonDays);
      s.start+=n*t.seasonDays;s.index+=n;
      s.xp=n>1?0:t.inherit.findLast(([threshold])=>threshold<=s.xp)[1];
    }
    return s;
  }
  function earn(d,p,xp){
    if(!xp)return;
    const now=today(p),o=stamp(d,now);
    o.pass=season(o,now,ACORN_TABLES.offers);
    o.pass.xp+=xp;
  }
  function active(d,p,id){
    const o=state(d),now=today(p),until=o.cards[id];
    return now>=o.last&&(until===0||until>now);
  }
  const caveBonus=()=>ACORN_TABLES.offers.cards.find(c=>c.id===123).privileges.find(([id])=>id===3)[1];
  // 商店與禮包共用道具分流。錢包增減由平台檢核，其他物品只修改同一筆交易的草稿。
  const wallet={1:'gold',2:'gems',105:'scrolls',109:'scrolls',110:'scrolls',111:'dewKeys',112:'duskKeys',113:'keys',115:'wishStones',133:'aurora',5000:'scrolls'};
  const gear={250140:2,110240:0,130240:1,150240:2};
  function deposit(d,o,pairs,taskEvent){
    const relics=ACORN_TABLES.relics.items;
    for(const [id,n] of pairs){
      if(!Number.isSafeInteger(n)||n<=0)return false;
      if(wallet[id])continue;
      if(id===125||id===147||id===279){
        const key='signItem'+id;
        d.signItems??={};
        d.signItems[key]=(d.signItems[key]||0)+n;
      }else if(gear[id]!=null||id===150110||id===150210){
        const grade=gear[id]!=null?2:0;
        for(let i=0;i<n;i++)GrowthMath.receiveGear(d,gear[id]??2,grade,'crate',false);
        taskEvent?.(d,'gear',n);
      }else if(id===64003||id===65004){
        const r=relics.find(r=>r.id===id);
        if(!r||!RelicMath.add(d,id,n*r.levels[0].cost))return false;
      }else if(relics.some(r=>r.universal===id)){
        const {grade}=relics.find(r=>r.universal===id);
        RelicMath.init(d);
        d.relicUniversal[grade]+=n;
      }else{
        const shard=relics.find(r=>r.shard===id);
        if(shard){
          if(!RelicMath.add(d,shard.id,n))return false;
        }else o.goods[id]=(o.goods[id]||0)+n;
      }
    }
    return valid(o);
  }
  return {today,state,valid,stamp,season,earn,active,caveBonus,wallet,gear,deposit};
})();

window.createOffers=function(shared,platform){
  const {data,I,B,btn,dialog,home,fmt,notice,play,medal,pageId,taskEvent}=shared;
  const t=ACORN_TABLES.offers,ledger=window.OfferLedger;
  const day=()=>ledger.today(platform),state=()=>ledger.state(data);
  const active=id=>ledger.active(data,platform,id);
  const heroData=[['橘尾','acorn'],['赤焰','fire'],['冬青','leaf'],['小藍','skylark'],['辣椒','ember'],['棉花','luna'],['月弓','moonBow']];
  const heroes=heroData.map(([name,icon])=>({name,icon}));
  const cardInfo={
    119:['永久免廣告卡','wing','每日領鑽。橡果目前沒有廣告。'],
    120:['永久補給卡','gem','永久生效，每天可領一次。'],
    121:['月卡','calendar','每局重抽 +1，可放棄升級選技、跳過競技場戰鬥。續購延長 30 天。'],
    122:['遊獵勇者卡','leaf','體力上限 +20，掛機金幣與經驗 +20%，可連續快速遊獵。'],
    123:['洞窟探險家卡','goldCart','每日金幣洞窟入場券 +'+ledger.caveBonus()+' 張。遺跡開盤後可自動挖掘。'],
    124:['封印大師卡','watchShield','封印之戰額外挑戰與掃蕩。'],
    165:['禁域征服者卡','skyTower','每日通天塔挑戰次數 +3。'],
    194:['黯潮勇士證明','crescent','賽季天賦重置與額外方案。'],
    278:['貿易特權卡','store','飛艇貿易次數、泊位和航速提升。']
  };
  const {wallet,gear}=ledger;
  const icons={105:'scroll',109:'scroll',133:'aurora',250140:'acorn',310740:'swiftArrow',310940:'potion',320741:'bow',501:'acorn',73203:'hat',273:'cards',1:'coin',2:'gem',111:'dewKey',112:'duskKey',113:'crateKey',115:'star',125:'shovel',147:'promiseShovel',187:'mist',279:'map',5000:'scroll',
    110240:'bow',130240:'ring',150240:'acorn',64003:'boot',65004:'trophy',20096:'chest',20086:'cards',20114:'star'};
  const relics=ACORN_TABLES.relics.items;
  const heroIndex=id=>t.targets.indexOf(+id);
  function itemName(id){
    const stored=window.RunePackItems?.[id];
    if(stored)return (id>=340140?'銘刻・':'')+stored[0];
    const h=heroIndex(id);
    if(h>=0)return heroes[h].name+'碎片';
    if(gear[id]!=null)return '星耀'+ACORN_TABLES.equipment.slots[gear[id]].name;
    return ({105:'強化卷軸',109:'強化卷軸',1:'金幣',2:'鑽石',5000:'強化卷軸',20096:'抽獎道具自選箱',20086:'角色碎片自選箱',20114:'傳說聖物碎片自選箱'})[id]||
      t.items[id]||ACORN_OPERATIONS.shop.itemNames[id]||relics.find(r=>r.id===+id)?.name||'道具 '+id;
  }
  function items(pairs){
    return pairs.map(([id,n])=>{
      const label=itemName(id)+' × '+fmt(n);
      return '<span class="offerLoot" title="'+label+'" aria-label="'+label+'">'+I(heroes[heroIndex(id)]?.icon||icons[id]||window.RunePackItems?.[id]?.[1]||'bag')+'<b>'+fmt(n)+'</b></span>';
    }).join('');
  }
  const api={...shared,tables:t,items};
  const screens=window.offerBenefits(api),value=window.offerValue(api);
  let selected=0,tab=0,stage=0,hero=0,order=null,enteredDay=0,previousScroll=0;
  const free=k=>state().free[k]!==day();
  function newPlayer(){
    const tiers=t.starter.map(({id,days})=>{
      const start=state().gifts[id],owned=start!=null;
      const elapsed=owned?Math.min(days.length,Math.max(0,day()-start+1)):0;
      const claimed=days.map((_,i)=>!!state().taken['starter:'+id+':'+i]);
      return {owned,day:Math.max(1,elapsed),claimed,ready:claimed.findIndex((was,i)=>!was&&i<elapsed)};
    });
    return {index:selected,tiers};
  }
  function privileges(){
    const cards=t.cards.map(c=>{
      const [name,icon,info]=cardInfo[c.id];
      const on=active(c.id),left=on&&c.days?state().cards[c.id]-day():0;
      const price=c.price??(c.id===119?330:null);
      return {name,icon,info,price,estimate:c.price==null,active:on,left,
        enabled:price!=null&&[119,120,121,122,123].includes(c.id),
        ready:on&&c.daily.length>0&&free(c.id)};
    });
    return {cards,free:free('privilege'),ready:free('privilege')||cards.some(c=>c.ready)};
  }
  const pass=()=>ledger.season(state(),day(),t);
  const progression=k=>k===1?pass().xp:k===2?ACORN_TABLES.campaign.stages.reduce((n,m)=>data.clears.includes(m.id+'N')?Math.max(n,m.id):n,0):data.belfry.best.length;
  const series=k=>k===1?[t.pass]:k===2?t.adventure:t.tower;
  const trackKey=(k,i)=>k===1?'pass:'+pass().index:(k===2?'adventure:':'tower:')+i;
  function fund(k,i){
    const all=series(k),rows=all[i],progress=progression(k),key=trackKey(k,i);
    const prices=k===1?t.prices.pass:[t.prices[k===2?'adventure':'tower'][i]];
    const tracks=[0,...prices].map((price,n)=>({
      name:['免費','進階','豪華'][n],price:price??520,estimate:price==null,
      active:!n||!!state().taken[key+':buy:'+n]
    }));
    const rewards=rows.map(({need,tracks:loot},r)=>({need,tracks:loot.map((bundle,n)=>{
      const id=key+':'+r+':'+n,claimed=!!state().taken[id];
      return {id,loot:bundle,claimed,ready:!!bundle.length&&!claimed&&progress>=need&&tracks[n].active};
    })}));
    const level=rows.filter(row=>row.need<=progress).length;
    const base=rows[level-1]?.need??0,next=rows[level]?.need??base;
    return {key,progress,rows:rewards,tracks,level,xp:progress-base,next:next-base,
      ready:rewards.some(row=>row.tracks.some(a=>a.ready)),stages:all.length,stage:i};
  }
  const available=k=>k===0?free('value'):series(k).some((_,i)=>fund(k,i).ready);
  const defaultStage=k=>k<2?0:Math.max(0,series(k).findIndex((rows,i)=>fund(k,i).ready||rows.at(-1).need>progression(k)));
  function countdown(){
    const end=new Date(platform.clock.now());
    end.setHours(0,0,0,0);
    end.setDate(end.getDate()+(tab===1?pass().start+t.seasonDays-day():1));
    const sec=Math.max(0,Math.ceil((end-platform.clock.now())/1000));
    if(tab===1&&sec>=86400)return Math.floor(sec/86400)+' 天 '+Math.floor(sec/3600)%24+' 時';
    return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function daily(){
    const o=state(),lock=o.locks.day===day(),mask=lock?o.locks.mask:0;
    if(lock)hero=o.hero;
    const offers=t.deals.map((offer,i)=>{
      const bought=!!(mask&(1<<i));
      return {...offer,bought,enabled:!bought&&(i!==3||!mask)&&!(mask&8)};
    });
    return {offers,locked:lock,hero,heroes,free:free('value'),shards:o.goods[t.targets[hero]]||0,boxes:o.goods[20096]||0};
  }
  function render(scroll){
    enteredDay=day();
    if(tab===-2)screens.starter(newPlayer());
    else if(tab===-1)screens.privilege(privileges());
    else{
      value({tab,stage,tabs:[0,1,2,3].map(available),season:pass().index,remaining:countdown(),
        ...(tab?fund(tab,stage):daily())});
    }
    const box=document.querySelector('#overlay [data-scroll]');
    if(box&&scroll!=null)box.scrollTop=scroll;
  }
  function enter(k){
    order=null;tab=k;stage=defaultStage(k);selected=0;hero=state().hero;
    document.getElementById?.('notice')?.classList.remove('on');
    if(tab===-2)selected=Math.max(0,newPlayer().tiers.findIndex(tier=>tier.ready>=0));
    render();
  }
  function lobby(){
    const starter=newPlayer(),pending=starter.tiers.some(x=>x.ready>=0);
    return (starter.tiers.every(x=>x.claimed.every(Boolean))?'':medal('starter','starterPack','新手禮包',pending))+
      medal('privilege','privilegeCard','特權卡',privileges().ready)+medal('value','valuePass','超值',[0,1,2,3].some(available));
  }

  function merged(pairs){
    const sum=new Map();
    for(const [id,n] of pairs)sum.set(id,(sum.get(id)||0)+n);
    return [...sum];
  }
  const summary=pairs=>merged(pairs).map(([id,n])=>itemName(id)+' × '+fmt(n)).join('、');
  function grant(pairs,mutate=()=>true,cost=0,receipt){
    const now=day();
    if(enteredDay!==now||!Number.isSafeInteger(cost)||cost<0||state().last>now)return false;
    const delta=cost?{aurora:-cost}:{};
    for(const [id,n] of pairs){
      if(!Number.isSafeInteger(n)||n<=0)return false;
      const k=wallet[id];
      if(k)delta[k]=(delta[k]||0)+n;
    }
    return platform.transact(delta,{claimId:receipt,mutate:d=>{
      const o=ledger.stamp(d,now);
      if(mutate(o,d)===false)return false;
      return ledger.deposit(d,o,pairs,taskEvent);
    }});
  }
  const getScroll=()=>document.querySelector('#overlay [data-scroll]')?.scrollTop||0;
  function done(ok,text,offset=getScroll()){
    order=null;
    render(offset);
    if(ok)play('coin');
    notice(ok?text:state().last>day()?'請確認裝置日期':'未能寫入，請重新確認餘額與領取狀態。');
  }
  function confirm(name,cost,detail,run,crystal=false,estimate=false){
    if(!Number.isSafeInteger(cost)||cost<=0)return;
    previousScroll=getScroll();
    order={day:day(),run};
    const price=crystal?I('aurora')+fmt(cost)+' 極光晶':'NT$ '+fmt(cost);
    const low=crystal&&data.aurora<cost;
    dialog('offer-confirm',crystal?'確認兌換':'模擬購買',
      '<div class="offerQuote"><strong>'+name+'</strong><p>'+detail+'</p><b>'+price+'</b><small>'+
      (crystal?'持有 '+fmt(data.aurora)+' 極光晶'+(low?'，餘額不足':'，兌換後剩餘 '+fmt(data.aurora-cost)):
       (estimate?'模擬標價。':'')+'只更新本機存檔，不會實際扣款。')+'</small></div>'+
      '<div class="pair">'+btn('offerCancel','取消')+btn('offerConfirm',low?'極光晶不足':crystal?'確認兌換':'確認購買','green',low)+'</div>',
      {cls:'offerModal',close:'offerCancel'});
  }
  function purchaseStarter(i){
    const tier=t.starter[i];
    if(i!==selected||!tier||newPlayer().tiers[i].owned)return;
    const key='starter:'+tier.id;
    confirm('新手禮包 · 三日獎勵',tier.price,'首日立即獲得 '+summary(tier.days[0])+'。之後每日解鎖一份，回到本頁領取。',()=>{
      const ok=grant(tier.days[0],(o,d)=>{
        if(o.gifts[tier.id]!=null)return false;
        o.gifts[tier.id]=day();o.taken[key+':0']=true;
        taskEvent?.(d,'topup');
      },0,key);
      done(ok,'已領取第 1 天獎勵',previousScroll);
    });
  }
  function claimStarter(i){
    const tier=t.starter[i],index=newPlayer().tiers[i]?.ready;
    if(i!==selected||!tier||!(index>=0))return;
    const key='starter:'+tier.id+':'+index;
    done(grant(tier.days[index],o=>{o.taken[key]=true},0,key),'已領取第 '+(index+1)+' 天獎勵');
  }
  function buyCard(id){
    const i=t.cards.findIndex(c=>c.id===id),c=t.cards[i],v=privileges().cards[i];
    if(!v?.enabled||v.active&&id!==121)return;
    confirm(v.name+(v.active?' · 續購':''),v.price,'立即獲得 '+summary(c.instant)+'。'+
      (c.days?'有效 '+c.days+' 天。':'永久有效。')+(c.daily.length?'每日另領 '+summary(c.daily)+'。':'')+
      (id===121?'不會自動續訂。':'')+(id===123?'好友體驗卡會存入物品，暫無送禮功能。':''),()=>{
      const ok=grant(c.instant,(o,d)=>{
        if(active(id)&&id!==121)return false;
        if(id===122&&d.energy>=ACORN_OPERATIONS.energy.cap)d.regen=platform.clock.now();
        o.cards[id]=c.days?Math.max(day(),o.cards[id]||0)+c.days:0;
        taskEvent?.(d,'topup');
      },0,id===121?undefined:'privilege:'+id+':'+day());
      done(ok,v.name+(v.active?'已續購':'已啟用'),previousScroll);
    },false,v.estimate);
  }
  function claimCards(which){
    const p=privileges(),keys=[],pairs=[];
    if((which==='all'||which==='free')&&p.free){
      pairs.push([2,t.free.cards]);keys.push('privilege');
    }
    t.cards.forEach((c,i)=>{
      if((which==='all'||which===c.id)&&p.cards[i].ready){
        keys.push(c.id);pairs.push(...c.daily);
      }
    });
    if(!keys.length)return;
    done(grant(pairs,o=>{for(const k of keys)o.free[k]=day()}),'已領取 '+summary(pairs));
  }
  function changeTab(k){
    if(![0,1,2,3].includes(k))return;
    if(k===1&&!state().pass&&!grant([],o=>{o.pass=pass()}))return notice('無法儲存本期進度');
    enter(k);
  }
  function buyTrack(n){
    const f=fund(tab,stage),track=f.tracks[n];
    if(!n||!track||track.active)return;
    const name=['','通行證','冒險基金','通天塔基金'][tab],key=f.key+':buy:'+n;
    confirm(name+' · '+track.name,track.price,(tab===1?'本地第 '+pass().index+' 期':'第 '+(stage+1)+' 階段')+
      '，解鎖'+track.name+'獎勵。各軌獨立，已達成的獎勵可回本頁補領。',()=>{
      done(grant([],(o,d)=>{
        o.taken[key]=true;
        taskEvent?.(d,'topup');
      },0,key),'已解鎖'+track.name+'獎勵',previousScroll);
    },false,track.estimate);
  }
  function claimTracks(slot){
    const f=fund(tab,stage),ready=[];
    f.rows.forEach((row,i)=>row.tracks.forEach((a,k)=>{
      if(a.ready&&(slot==null||slot===i*3+k))ready.push(a);
    }));
    if(!ready.length)return;
    const pairs=ready.flatMap(r=>r.loot);
    const ok=grant(pairs,o=>{
      if(tab===1)o.pass=pass();
      for(const r of ready)o.taken[r.id]=true;
    });
    done(ok,ready.length===1?'已領取 '+summary(pairs):'已領取 '+ready.length+' 份獎勵');
  }
  function randomCount(){
    let roll=platform.random()*t.drops.reduce((sum,[,w])=>sum+w,0);
    for(const [n,w] of t.drops)if((roll-=w)<0)return n;
    return t.drops.at(-1)[0];
  }
  function buyDeal(i){
    const row=daily().offers[i];
    if(!row?.enabled)return;
    const id=t.targets[hero],name=heroes[hero].name;
    confirm(['超值禮包','優選禮包','尊享禮包','合購三檔'][i]+' · '+name,row.cost,
      '鑽石 × '+row.gems+'、'+name+'碎片 × '+row.fixed+'、隨機碎片包 × '+row.random+'、抽獎道具自選箱 × '+row.boxes+
      '。碎片包立即開啟，購買後今日鎖定角色。',()=>{
      if(!daily().offers[i].enabled||data.aurora<row.cost)return done(false,'',previousScroll);
      let count=row.fixed;
      for(let j=0;j<row.random;j++)count+=randomCount();
      const pairs=[[2,row.gems],[id,count],[20096,row.boxes]];
      const ok=grant(pairs,o=>{
        o.hero=hero;
        const mask=o.locks.day===day()?o.locks.mask:0;
        o.locks={day:day(),mask:mask|(1<<i)};
      },row.cost,'deal:'+day()+':'+i);
      done(ok,'鑽石 +'+row.gems+'　'+name+'碎片 +'+count+'　自選箱 +'+row.boxes,previousScroll);
    },true);
  }
  function claimFree(){
    if(!free('value'))return;
    done(grant([[2,t.free.deals]],o=>{o.free.value=day()}),'已領取 '+t.free.deals+' 鑽石');
  }

  function details(){
    const rules=[
      '每日可領一次福利。付費後當天固定角色，單買任一檔便無法合購。隨機包會直接開啟，碎片及自選箱可在本頁查看。<br><br>每包碎片機率<br>'+
      t.drops.map(([n,w])=>n+' 片　'+w/100+'%').join('<br>'),
      '領取每日任務活躍點數可提升通行證。每期 '+t.seasonDays+' 天，購買只解鎖所選軌道。請在本期結束前領取。<br><br>累計經驗與下期繼承量<br>'+
      t.inherit.map(([base,n])=>fmt(base)+' 以上　→　'+n).join('<br>'),
      '依普通戰役已通關章節領取。各階段分開解鎖，購買後可補領已達成的進階獎勵。',
      '依通天塔已通關樓層領取。各階段分開解鎖，購買後可補領已達成的進階獎勵。'
    ];
    previousScroll=getScroll();
    dialog('offer-info','獎勵說明','<div class="offerRules" data-scroll>'+rules[tab]+'</div>'+btn('offerCancel','返回','green'),{cls:'offerModal',close:'offerCancel'});
  }
  const boxes=[20096,20086,20114];
  function stash(){
    const goods=Object.entries(state().goods).filter(([,v])=>v>0);
    dialog('offer-bag','禮包物品','<div class="offerStorage" data-scroll>'+
      (goods.map(([key,n])=>'<div>'+items([[key,n]])+'<span>'+itemName(key)+'</span>'+
        (boxes.includes(+key)?btn('offerBox:'+key,'開啟','green mini'):'')+'</div>').join('')||'<p>目前沒有碎片或禮包物品。</p>')+
      '</div><small>碎片與未開放用途的物品保存在本機。</small>'+btn('offerCancel','返回','green'),{cls:'offerModal',close:'offerCancel'});
  }
  let boxId;
  const options=id=>id===20096?t.choice:id===20086?t.targets.map(n=>[n,1]):relics.filter(r=>r.grade===5).map(r=>[r.id,1]);
  function chooseBox(id){
    if(!boxes.includes(id))return;
    boxId=id;
    const have=state().goods[id]||0;
    dialog('offer-box',itemName(id),'<p>持有 '+have+' 個　·　每次選擇一項</p><div class="offerStorage" data-scroll>'+
      options(id).map(([k,n],i)=>B('offerSelect:'+i,items([[k,n]])+'<span>'+itemName(k)+(id===20114?'碎片':'')+'</span>'+I('arrow'),'offerPick','',!have)).join('')+
      '</div>'+btn('offerBag','禮包物品','green'),{cls:'offerModal',close:'offerCancel'});
  }
  function redeem(i){
    const pair=options(boxId)[i];
    if(!pair||!state().goods[boxId])return;
    const [id,n]=pair;
    const ok=grant(boxId===20114?[]:[pair],(o,d)=>{
      if(!o.goods[boxId])return false;
      o.goods[boxId]--;
      return boxId!==20114||RelicMath.add(d,id,n);
    });
    if(ok){
      if(state().goods[boxId])chooseBox(boxId);else stash();
      play('coin');notice(itemName(id)+(boxId===20114?'碎片':'')+' +'+n);
    }else notice('開啟失敗，未消耗自選箱。');
  }
  function expiry(){
    if(day()===enteredDay)return false;
    order=null;render();notice('日期已變更，請重新確認。');return true;
  }
  function buy(){
    if(!order||pageId()!=='offer-confirm')return;
    const current=order;order=null;
    if(current.day!==day())return expiry();
    current.run();
  }
  const validPage=k=>pageId()===k;
  const valuePage=()=>validPage('value');
  const leafPage=()=>valuePage()&&tab===0;
  const trackPage=()=>valuePage()&&tab>0;
  const commands={
    starter:()=>enter(-2),privilege:()=>enter(-1),value:()=>enter(0),
    offerBack:()=>{order=null;home()},offerConfirm:buy,
    offerCancel:()=>{order=null;render(previousScroll)},
    starterTab:i=>{if(validPage('starter')&&t.starter[i]){selected=i;render()}},
    starterBuy:i=>validPage('starter')&&purchaseStarter(i),
    starterTake:i=>validPage('starter')&&claimStarter(i),
    cardBuy:i=>validPage('privilege')&&buyCard(i),
    cardTake:i=>validPage('privilege')&&claimCards(i),
    cardAll:()=>validPage('privilege')&&claimCards('all'),
    cardFree:()=>validPage('privilege')&&claimCards('free'),
    valueFree:()=>leafPage()&&claimFree(),
    valueTab:k=>valuePage()&&changeTab(k),
    valueInfo:()=>valuePage()&&details(),
    valueStage:i=>{if(trackPage()&&tab>1&&series(tab)[i]){stage=i;render()}},
    valueTrack:i=>trackPage()&&buyTrack(i),
    valueTake:i=>trackPage()&&claimTracks(i),
    valueAll:()=>trackPage()&&claimTracks(),
    valueHero:i=>{if(leafPage()&&heroes[i]&&!daily().locked){hero=i;render(getScroll())}},
    valueBuy:i=>leafPage()&&buyDeal(i),
    valueBoxes:()=>{if(leafPage()){previousScroll=getScroll();chooseBox(20096)}},
    valueBag:()=>{if(leafPage()){previousScroll=getScroll();stash()}},
    offerBag:stash,offerBox:id=>validPage('offer-bag')&&chooseBox(id),
    offerSelect:i=>validPage('offer-box')&&redeem(i)
  };
  function handle(id,n){
    if(!Object.hasOwn(commands,id))return false;
    if(!['starter','privilege','value','offerBack','offerCancel'].includes(id)&&expiry())return true;
    commands[id](n);
    return true;
  }
  function tick(){
    if(['starter','privilege','value'].includes(pageId())&&!expiry()&&valuePage()){
      const timer=document.querySelector('[data-offer-time]');
      if(timer)timer.textContent=countdown();
    }
  }
  return {handle,lobby,tick,active,earn:(draft,xp)=>ledger.earn(draft,platform,xp),
    writes:['starterTake','cardFree','cardAll','cardTake','offerConfirm','offerSelect','valueFree','valueAll','valueTake','valueTab']};
};
