'use strict';
window.createMarket=function({data,I,B,btn,dialog,notice,play,fmt,runeReady,ruinsPending=()=>false,today,clock,isShop,pageId,syncShop},platform){
  const {energy}=ACORN_OPERATIONS;
  const stock={
    scrolls:['scroll','強化卷軸','冒險掉落，也可在裝備頁自行拆解重複裝備。','equip','強化裝備'],
    keys:['chest','寶箱鑰匙','通關取得鑰匙，每把能開一個裝備箱。','crate','查看裝備箱'],
    potions:['potion','復活藥水','主線戰鬥倒下時可使用，每局限一次。','store','森林商店'],
    gold:['coin','金幣','用於強化裝備、抽取天賦與購買補給。','tasks','任務獎勵'],
    gems:['gem','寶石','可從任務和首勝取得，用於開箱與補足祈願石。','events','首勝好禮'],
    energy:['bolt','冒險體力',`每 ${energy.stepMinutes} 分鐘回復 1 點，出發消耗 ${energy.entry} 點。`,'energy','體力說明'],
    wishStones:['star','祈願石','在聖物頁祈願，每抽消耗一顆。可用寶石補足。','taskBook','前往祈願'],
    dewKeys:['dewKey','晨露鑰匙','每日特惠可取得。先用免費次數，再用一把晨露鑰匙。','sideShop','前往裝備池'],
    duskKeys:['duskKey','暮星鑰匙','每週特惠可取得。先用免費次數，再用一把暮星鑰匙。','sideShop','前往裝備池']
  };
  const items=Object.keys(stock);
  const name=key=>stock[key][1],icon=key=>I(stock[key][0]);
  const count=key=>key==='energy'?platform.clock.regen(data.energy,data.regen,energy.cap,60000*energy.stepMinutes).value:data[key];

  // 商品與報價只引用企劃表。收據末尾帶成交日，週、月與永久商品也可查回撥。
  const {shop}=ACORN_OPERATIONS,{equipment,seals}=ACORN_TABLES;
  const periods=['day','week','month'],labels=['每日','每週','每月'];
  const groups=['每日','裝備','祈願','特惠','儲值'];
  let chapterIndex=0,root,scroll,active=0,order=null,shownDay='',serial=0;
  const recharge=['gems','gold','aurora'],labelsByKey={gems:'鑽石',gold:'金幣',aurora:'極光晶'};
  const walletIcon=k=>I(k==='aurora'?'aurora':stock[k][0]);
  const nt=n=>'NT$ '+n;
  const periodKey=(o,day)=>({day,week:platform.clock.week(),month:day.slice(0,7),once:'ever'})[o.period];
  const receipt=(o,day)=>'shop:'+o.id+':'+periodKey(o,day)+':';
  const stockLeft=(o,day)=>o.limit-data.platformClaims.filter(k=>k.startsWith(receipt(o,day))).length;
  // 舊版兌換收據繼續參與時鐘回撥檢查。
  const future=day=>data.huntDay>day||data.platformClaims.some(k=>
    k.startsWith('shop:')?k.slice(-10)>day:k.startsWith('exchange:')&&k.slice(9,19)>day);
  const gifts=o=>Object.entries(o.rewards).map(([k,v])=>[k,v==='fill'?Math.max(0,energy.cap-count(k)):v]);
  function reason(o,day){
    if(o.requires&&!data.clears.includes(o.requires))return '通過第 '+(o.stage-1)+' 章解鎖';
    if(stockLeft(o,day)<=0)return o.cost==='free'?'已領取':o.period==='once'?'已購買':'售罄';
    if(o.rewards.energy&&count('energy')>=energy.cap)return '體力已滿';
    if(future(day))return '請確認日期';
    return '';
  }
  const cost=o=>o.cost==='free'?'免費領取':o.cost==='twd'?nt(o.price):icon(o.cost)+fmt(o.price);
  const loot=o=>`<span class="shopLoot">${gifts(o).map(([k,v])=>`<span title="${name(k)}">${icon(k)}<b>${fmt(v)}</b></span>`).join('')}</span>`;
  const manifest=entries=>`<div class="shopManifest">${entries.map(([k,n])=>`<span>${icon(k)}${name(k)}<b>× ${fmt(n)}</b></span>`).join('')}</div>`;
  const artwork=()=>`<span class="shopArt" aria-hidden="true">${I('wing')}${I('wing')}${I('chest')}${I('gem')}${I('coin')}${I('coin')}${I('star')}</span>`;
  const chapterName=o=>ACORN_TABLES.campaign.stages[o.stage-1].name;
  function pack(){
    const o=shop.chapters[chapterIndex],state=reason(o,shownDay);
    return B('offerPreview',`<span class="shopRibbon">章節禮包</span>${artwork()}
      <span class="shopFeatureText"><span class="shopChapter">第 ${o.stage} 章　${chapterName(o)}</span>
        <strong>${o.name}</strong>${loot(o)}
        <span class="shopPrice">${state||cost(o)+'　限購一次'}</span></span>`,
      'shopFeature shopStage'+o.stage,o.name+'，'+(state||nt(o.price))+'，查看禮包')+
      `<div class="shopDots">${B('packStep:1','‹','','下一份禮包',chapterIndex>=shop.chapters.length-1)}
        ${shop.chapters.map((_,i)=>'<i class="'+(i===chapterIndex?'on':'')+'"></i>').join('')}
        ${B('packStep:-1','›','','上一份禮包',!chapterIndex)}</div>`;
  }
  function packStep(step){
    if(!isShop()||!shop.chapters[chapterIndex+step])return;
    chapterIndex+=step;
    root.querySelector('.shopCarousel').innerHTML=pack();
  }
  const countdown=p=>`<time data-reset="${p}"></time>`;
  // 距離下次每日、每週一或每月一日午夜重置的時間。任務頁共用。
  function resetLeft(p){
    const now=platform.clock.now(),d=new Date(now);
    d.setHours(0,0,0,0);
    if(p==='month')d.setMonth(d.getMonth()+1,1);
    else d.setDate(d.getDate()+(p==='week'?7-(d.getDay()+6)%7:1));
    const s=Math.ceil((d.getTime()-now)/1000),days=Math.floor(s/86400);
    return (days?days+'天 ':'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function tick(){
    for(const el of root.querySelectorAll('[data-reset]')){
      const text=resetLeft(el.dataset.reset)+' 更新';
      if(el.textContent!==text)el.textContent=text;
    }
  }
  function everyday(){
    const rows=shop.daily.map((o,i)=>{
      const [[k,v]]=gifts(o),state=reason(o,shownDay),left=stockLeft(o,shownDay);
      const discount=o.listPrice?'省 '+Math.round(100*(1-o.price/o.listPrice))+'%':o.cost==='free'?'贈送':'';
      return B('buy:'+i,`<b>${o.name}</b>${icon(k)}${discount?'<em>'+discount+'</em>':''}
        <small>${o.rewards.energy?count(k)+' / '+energy.cap:'× '+fmt(v)}　剩 ${left}</small>
        <span class="shopBuy">${state||cost(o)}</span>`,'shopProduct','',!!state);
    }).join('');
    return `<div class="shopCarousel">${pack()}</div><div class="shopHeading dailyAnchor">
      <b>每日商店</b>${countdown('day')}</div>
      <div class="shopShelf">${rows}</div>`;
  }
  function sideBoxes(){
    return '<div class="sideCrates">'+equipment.sideCrates.map((o,i)=>{
      const {free,streak,blocked}=GrowthMath.sideState(data,i,shownDay,platform.clock.week());
      const qty=data[o.item],method=blocked?'請確認日期':free?'免費抽一次':qty?icon(o.item)+' × 1':cost(o)+' 抽一次';
      const [low,high]=o.grades.map(j=>equipment.grades[j]);
      const note=o.pity?'最多 '+(o.pity+1-streak)+' 抽必得'+high:low+' 或 '+high;
      return `<div class="sideBox ${o.id}" data-method="${blocked?'blocked':free?'free':qty?'item':'gems'}">
        <b>${o.name}</b>${B('sideRates:'+i,'i','poolInfo',o.name+'機率')}
        <span class="poolArt">${I('chest')}${icon(o.item)}</span>
        <span class="poolKeys">${icon(o.item)} × ${fmt(qty)}</span>
        <small>${note}</small>
        ${free?'<span class="poolFree">'+(o.freePeriod==='day'?'每日':'每週')+'免費 1 次</span>':countdown(o.freePeriod)}
        ${B('sideDraw:'+i,method,'shopBuy','',blocked)}</div>`;
    }).join('')+'</div>';
  }
  function drawSection(gear){
    const pool=gear?equipment.crate:seals,k=gear?'keys':'wishStones';
    const free=shop.limited.findIndex(o=>o.id===shop.freeKeyId);
    const left=stockLeft(shop.limited[free],shownDay),blocked=reason(shop.limited[free],shownDay);
    const pity=gear?null:RelicWish.remaining(data);
    const top=gear?'裝備寶箱':'聖物祈願';
    const info=gear?(data.crateStreak===pool.pity?'下一箱必得'+equipment.grades[2]:'再開 '+(pool.pity+1-data.crateStreak)+' 箱內必得'+equipment.grades[2]):
      pity.epic+' 次內史詩 · '+pity.legend+' 次內傳說或神話';
    const action=gear?'openCrate':'sealDraw';
    const draws=pool.drawCounts.map(n=>B(action+':'+n,(gear?'開 ':'祈願 ')+n+' 次 '+icon(k)+'×'+n,
      'btn'+(n===1?'':' green'))).join('');
    const extra=gear?B('specialOffer:'+free,left?blocked||'每日免費鑰匙':'今日已領取','shopLink','',!!blocked):
      B('shopBook','查看聖物 '+I('arrow'),'shopLink');
    const art=gear?artwork():`<span class="shopConstellation">${RelicWish.groups.slice(0,4).map(g=>relicArt(g.ids[0])).join('')}${relicArt(RelicWish.groups[0].ids[1])}</span>`;
    return `<div class="shopHeading"><b>${top}</b><span>${icon(k)}${fmt(data[k])}</span>${extra}</div>
      <div class="drawStand ${gear?'gearStand':'wishStand'}">${art}<div class="drawNote">
        <strong>${gear?'橡果工坊':'聖物祈願'}</strong><b>${info}</b>
        ${B(gear?'crateRates':'sealRates','查看機率 '+I('arrow'),'shopLink')}</div>
        <div class="pair">${draws}</div></div>${gear?sideBoxes():''}`;
  }
  function limited(){
    return periods.map((p,i)=>`<div data-period="${i}"><div class="shopHeading"><b>${labels[i]}特惠</b>${countdown(p)}</div>
      ${shop.limited.map((o,j)=>{
        if(o.period!==p)return '';
        const state=reason(o,shownDay);
        return B('specialOffer:'+j,`<span><b>${o.name}</b><small>${labels[i]}剩 ${stockLeft(o,shownDay)} / ${o.limit}</small></span>
          ${loot(o)}<span class="shopBuy">${state||cost(o)}</span>`,'kitRow','',!!state);
      }).join('')}</div>`).join('');
  }
  function wallet(){
    return recharge.map((k,i)=>{
      const label=labelsByKey[k],symbol=walletIcon(k);
      let tier=0;
      const cards=shop.topups.map((o,j)=>{
        if(o.currency!==k)return '';
        tier++;
        const bundle=tier>3?I(tier===4?'bag':'chest')+symbol.repeat(tier-3):symbol.repeat(tier);
        return B('topup:'+j,`<span class="topupArt${tier>3?' bundled':''}">${bundle}</span>
          <strong>${fmt(o.amount)}</strong><span class="shopBuy">${nt(o.twd)}</span>`,
          'topupCard',label+' '+fmt(o.amount)+'，模擬購買 '+nt(o.twd));
      }).join('');
      return `<div data-wallet="${i}" class="topupGroup ${k}"><div class="shopHeading">
        <b>${label}商店</b>${k==='aurora'?'付費鑽石':''}<span>${symbol}${fmt(data[k])}</span></div>
        <div class="topupShelf">${cards}</div><small>模擬儲值 · 僅存入本機，不會扣款</small></div>`;
    }).join('');
  }
  // 垂直清單保留瀏覽器原生觸控慣性。只有章節卡接管水平手勢，滑鼠補做縱向拖曳。
  function gestures(){
    let drag=null,block=false;
    scroll.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      block=false;
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,top:scroll.scrollTop,card:e.target.closest('.shopFeature')};
    });
    scroll.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.axis){
        if(Math.hypot(dx,dy)<7)return;
        block=true;
        drag.axis=drag.card&&Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';
        // 觸控已由起點隱式捕捉，轉交給清單會先觸發子元素 lostpointercapture。
        if(e.pointerType!=='touch')scroll.setPointerCapture(e.pointerId);
      }
      if(drag.axis==='x')drag.card.style.translate=Math.max(-55,Math.min(55,dx*.45))+'px 0';
      else if(e.pointerType!=='touch')scroll.scrollTop=drag.top-dy;
    });
    function end(e){
      if(drag?.id!==e.pointerId||(e.type==='lostpointercapture'&&e.target!==scroll))return;
      const dx=e.clientX-drag.x;
      if(drag.card)drag.card.style.translate='';
      if(e.type==='pointerup'&&drag.axis==='x'&&Math.abs(dx)>30)packStep(Math.sign(dx));
      drag=null;
    }
    for(const type of ['pointercancel','pointerup','lostpointercapture'])scroll.addEventListener(type,end);
    scroll.addEventListener('click',e=>{
      if(block&&e.detail!==0){e.preventDefault();e.stopPropagation();block=false}
    },true);
  }
  function mark(selector,index){
    root.querySelectorAll(selector+' button').forEach((b,i)=>{
      b.classList.toggle('active',i===index);
      b.setAttribute('aria-pressed',String(i===index));
    });
  }
  let lastTop=0;
  function track(){
    lastTop=scroll.scrollTop;
    const line=scroll.scrollTop+Math.min(115,scroll.clientHeight*.30);
    function current(sel){
      let n=0;
      root.querySelectorAll(sel).forEach((el,i)=>{if(el.offsetTop<=line)n=i});
      return n;
    }
    active=current('[data-section]');
    root.dataset.shop=active;
    mark('.shopTabs',active);
    if(active===3)mark('.periodTabs',current('[data-period]'));
    if(active===4){
      const currentWallet=current('[data-wallet]');
      mark('.walletTabs',currentWallet);
      root.dataset.walletIndex=currentWallet;
    }
  }
  function locate(sel){
    const el=root.querySelector(sel);
    if(!el)return;
    scroll.scrollTop=Math.max(0,el.offsetTop-20);
    track();
  }
  function periodTab(i){if(isShop())locate('[data-period="'+i+'"]')}
  function walletTab(i){
    if(!isShop()||!Number.isInteger(i)||i<0||i>2)return;
    root.dataset.shop=4;
    locate('[data-wallet="'+i+'"]');
  }
  function shopTab(i){
    if(!groups[i])return;
    const old=active,prev=lastTop,returning=!isShop();
    if(returning)renderStore();
    root.dataset.shop=i;
    if(returning&&i===old&&prev!=null){
      scroll.scrollTop=prev;
      track();
      if(active===i)return;
    }
    locate(i===0?'.dailyAnchor':'[data-section="'+i+'"]');
  }
  function store(stage){
    chapterIndex=Math.max(0,shop.chapters.findIndex(o=>o.stage===stage));
    renderStore();
  }
  function renderStore(){
    order=null;
    syncShop();
    shownDay=platform.clock.day();
    const panes=[everyday(),drawSection(true),drawSection(false),limited(),wallet()];
    const bar=(cls,id,names)=>`<div class="${cls}">${names.map((label,i)=>B(id+':'+i,label)).join('')}</div>`;
    dialog('store','森林商店',`<div class="shopDisplay" data-shop="0">
      <div class="shopScroll" data-scroll>${panes.map((html,i)=>`<section data-section="${i}">${html}</section>`).join('')}</div>
      ${bar('periodTabs','periodTab',labels.map(t=>t+'特惠'))}
      ${bar('walletTabs','walletTab',recharge.map(k=>labelsByKey[k]))}
      ${bar('shopTabs','shopTab',groups)}</div>`,{cls:'hubPage shopHub',icon:'store',close:'home'});
    root=document.querySelector('#overlay .shopDisplay');
    scroll=root.querySelector('.shopScroll');
    const host=scroll;
    scroll.addEventListener('scroll',()=>{if(host===scroll&&root.isConnected&&isShop())track()},{passive:true});
    gestures();tick();track();
  }
  function redrawStore(){
    const y=scroll.scrollTop;
    renderStore();scroll.scrollTop=y;track();
  }
  function openOrder(o,index){
    if(!isShop()||!o)return;
    const day=platform.clock.day();
    if(shownDay!==day){refresh('store');return}
    const left=stockLeft(o,day);
    if(o.cost==='free')return settleOrder({o,day,left,index});
    const state=reason(o,day),cash=o.cost==='twd',missing=cash?0:o.price-data[o.cost],back='shopTab:'+index;
    const message=state||(cash?nt(o.price)+' · 本機模擬，不會扣款':missing>0?'還差 '+fmt(missing)+' '+name(o.cost):'花費 '+fmt(o.price)+' '+name(o.cost)+'　剩餘 '+fmt(data[o.cost]-o.price));
    order={o,day,left,index,token:++serial};
    dialog(o.stage?'offer-preview':'shop-confirm',o.name,`
      ${o.stage?`<div class="shopFeature shopStage${o.stage}">${artwork()}</div><b>第 ${o.stage} 章　${chapterName(o)}</b>`:''}
      ${manifest(gifts(o))}<div class="shopExample">${message}</div>
      <small>${o.stage?'每章限購一次':labels[periods.indexOf(o.period)]+'剩 '+left+' / '+o.limit+' 次'}</small>
      <div class="pair">${btn(back,'取消')}${btn('confirmShop:'+order.token,cash?'模擬購買':'確認購買','green',!!state||missing>0)}</div>`,
      {icon:o.stage?'chest':'store',cls:'shopPreview',close:back});
  }
  function confirmShop(token){
    if(token!==order?.token||!['shop-confirm','offer-preview','gem-preview'].includes(pageId()))return;
    if(order.topup)return confirmTopup();
    const quote=order;
    order=null;
    settleOrder(quote);
  }
  function settleOrder({o,day,left,index}){
    const free=o.cost==='free';
    syncShop(!free);
    const reject=msg=>{if(free)redrawStore();else shopTab(index);notice(msg)};
    if(day!==platform.clock.day()||left!==stockLeft(o,day))return reject('商品已更新，請重新選擇。');
    const state=reason(o,day),spend=!free&&o.cost!=='twd';
    if(state||spend&&data[o.cost]<o.price)return reject(free?state:(state||'餘額不足')+'，沒有扣款。');
    const entries=gifts(o),delta=Object.fromEntries(entries);
    if(spend)delta[o.cost]=(delta[o.cost]||0)-o.price;
    const claimId=receipt(o,day)+(o.limit-left+1)+':'+day;
    if(!platform.transact(delta,{claimId}))return reject(free?'無法儲存，領取未完成。':'無法儲存交易，沒有扣款。');
    if(free){
      redrawStore();
      play('coin');
      notice('已領取　'+entries.map(([k,n])=>name(k)+' +'+fmt(n)).join('、'));
      return;
    }
    play('buy');
    const back='shopTab:'+index;
    dialog('shop-receipt','已放入背包',`<b>${o.name}</b>${manifest(entries)}
      <p>${o.cost==='twd'?'模擬購買 '+nt(o.price)+' · 不會扣款':name(o.cost)+'餘額　'+fmt(data[o.cost])}</p>${btn(back,'收下','green')}`,
      {icon:'check',cls:'shopPreview',close:back});
  }
  // 僅寫入本機存檔。重複購買同一面額時，使用獨立的流水號區分每次確認。
  const nextTopup=o=>'topup:'+o.id+':'+(1+data.platformClaims.filter(id=>id.startsWith('topup:'+o.id+':')).length);
  function topup(i){
    const o=shop.topups[i];
    if(!o||!isShop())return;
    const k=o.currency,symbol=walletIcon(k),label=labelsByKey[k];
    order={topup:o,claimId:nextTopup(o),token:++serial};
    dialog('gem-preview',label+'儲值',`<div class="shopGemArt ${k}">${symbol.repeat(3)}</div>
      <div class="shopManifest"><span>${symbol}${label} × ${fmt(o.amount)}<b>${nt(o.twd)}</b></span></div>
      <div class="shopExample">${label}餘額　${fmt(data[k])} → ${fmt(data[k]+o.amount)}</div>
      <small class="shopPreviewNote">模擬購買，僅存入本機，不會扣款。</small>
      <div class="pair">${btn('shopTab:4','取消')}${btn('confirmShop:'+order.token,'模擬購買','green')}</div>`,
      {cls:'shopPreview',close:'shopTab:4'});
  }
  function confirmTopup(){
    const {topup:o,claimId}=order;
    order=null;
    const k=o.currency,label=labelsByKey[k];
    if(claimId!==nextTopup(o)||!platform.transact({[k]:o.amount},{claimId})){
      shopTab(4);notice('未能儲存這筆模擬購買，請確認餘額。');return;
    }
    play('buy');
    dialog('shop-receipt','儲值完成',`<div class="shopManifest"><span>${walletIcon(k)}${label}<b>+ ${fmt(o.amount)}</b></span></div>
      <p>${label}餘額　${fmt(data[k])}</p>
      <small class="shopPreviewNote">模擬購買 ${nt(o.twd)} · 不會扣款</small>${btn('shopTab:4','收下','green')}`,
      {icon:'check',cls:'shopPreview',close:'shopTab:4'});
  }
  let selected=0;
  const inventoryBack=()=>'inventory:'+selected;
  function inventory(index){
    selected=items[index]?index:0;
    const key=items[selected];
    const [,title,description,action,label]=stock[key];
    const tiles=items.map((item,i)=>{
      const n=count(item);
      return B('inventory:'+i,`${icon(item)}<b>${name(item)}</b><span>${fmt(n)}</span>`,
        'market-slot'+(selected===i?' active':'')+(n?'':' empty'),name(item)+'，持有 '+fmt(n)+(selected===i?'，已選取':''));
    }).join('');
    dialog('inventory','冒險背包',`
      <div class="tabs">${B('inventory:'+selected,'物資','active')}${B('gearStock','替換裝備')}</div>
      <div class="market-grid">${tiles}</div>
      <div class="market-detail"><b>${title}　× ${fmt(count(key))}${key==='energy'?' / '+energy.cap:''}</b>
        <small>${description}</small></div>
      ${btn(action,label,'green')}`,
      {cls:'market',icon:'bag'});
  }

  const activityGroups=[['競技','trophy'],['挑戰','skyTower'],['副本','map']];
  let selectedActivity=2;
  const visit=(label,key='')=>`<span class="festVisit">${key?I(key):''}${label}${I('arrow')}</span>`;
  function dungeons(route){
    const claimed=platform.claimed(route.claim),best=data.trail?.find(t=>t.day===route.day&&(t.level??1)===(route.level??1));
    const ready=runeReady(),pending=ready&&ruinsPending();
    const cave=B('daily',`<span class="festTreasure" aria-hidden="true">${I('coin')}${I('coin')}${I('goldCart')}</span>
      <strong>金幣洞窟</strong>
      <span class="festRoute">難度 ${route.level}${route.suggestPower?`<span>建議戰力 ${fmt(route.suggestPower)}</span>`:''}</span>
      <span class="festPrize">${claimed?I('check')+'首勝已領'+(best?'　最佳 '+clock(best.seconds):''):
        '今日首勝 '+I('coin')+route.gold+' '+I('gem')+route.gems}</span>
      ${visit('前往洞窟')}`,'festBanner festDaily');
    const ruins=B('runeRuins',`<span class="festTreasure" aria-hidden="true">${I('ruinKey')}${I('shovel')}${I('chest')}</span>
      <strong>符文遺跡</strong>
      <span class="festRoute">九格尋寶</span>
      <span class="festPrize">${!ready?'獲得第一枚符文後開放':pending?'已挖掘 '+data.ruins.open.length+' / 9 格':
        I('shovel')+' 遺跡鏟 × '+fmt(data.signItems?.signItem125??0)}</span>
      ${!ready?visit('預覽','lock'):visit(pending?'繼續挖掘':'前往挖掘')}`,'festBanner festRuins');
    return cave+ruins;
  }
  function challenge(){
    const {limit,groupSize}=ACORN_TABLES.challenges.tower;
    const cleared=Math.min(data.belfry.best.length,limit),start=Math.min(limit,cleared+1);
    const end=Math.min(limit,Math.ceil(start/groupSize)*groupSize);
    const range=start===end?'第 '+start+' 層':'第 '+start+'～'+end+' 層';
    return B('tower',`<span class="festSpire" aria-hidden="true">${I('skyTower')}</span>
      <strong>通天塔</strong>
      <span class="festRoute">${cleared===limit?'全層通關':range}</span>
      ${visit('前往通天塔')}`,'festBanner festTower');
  }
  function activityTab(i){
    if(!Number.isInteger(i)||!activityGroups[i])return;
    selectedActivity=i;
    const route=today();
    shownDay=route.day;
    const tabs=activityGroups.map(([label,key],index)=>B('activityTab:'+index,I(key)+label,
      index===i?'selected':'',label+(index===i?'，已選取':''))).join('');
    const reached=data.clears.some(key=>key.endsWith('N')&&Number(key.slice(0,-1))>=4);
    const arena=`<div class="festBanner festArena">
      <span class="festCup" aria-hidden="true">${I('wing')}${I('wing')}${I('trophy')}</span>
      <strong>競技場</strong><span class="festLocked">${reached?I('check')+'已達普通第 5 章 · 對戰籌備中':
        I('lock')+'開放條件　抵達普通第 5 章'}</span></div>`;
    dialog('activities','森林活動',`<div class="festDisplay" data-tab="${i}">
      <div class="festBanners">${i===2?dungeons(route):i===1?challenge():arena}</div>
      <div class="festTabs" role="group" aria-label="活動分類">${tabs}</div>
    </div>`,{icon:'calendar',cls:'hubPage activitiesHub'});
  }
  function refresh(page){
    if(page==='store'){
      if(shownDay!==platform.clock.day()){
        redrawStore();
        notice('商店已更新。');
      }else{
        tick();
        if(count('energy')!==data.energy)redrawStore();
      }
      return;
    }
    if(shownDay===platform.clock.day())return;
    if(page==='activities')activityTab(selectedActivity);
  }
  return {store,shopTab,resetLeft,commands:{shopTab,packStep,periodTab,walletTab,confirmShop,
    offerPreview(){openOrder(shop.chapters[chapterIndex],0)},
    buy(i){openOrder(shop.daily[i],0)},
    specialOffer(i,section){openOrder(shop.limited[i],section==='1'?1:3)},
    topup,inventory,activities:()=>activityTab(2),activityTab
  },refresh,inventoryBack};
};
