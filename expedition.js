'use strict';
// 用 uid 區分重複掉落的實體。舊版只有一枚選取值，遷移時沿用原加成及原裝備狀態。
window.RuneInventory=(()=>{
  const {runes,runeDrops:{pools,grades,ruins}}=ACORN_OPERATIONS;
  const types=pools.flatMap((p,i)=>Array(p.slots).fill(i));
  const catalog=new Map();
  for(const [type,pool] of pools.entries()){
    pool.names.forEach((name,i)=>catalog.set(String(pool.start+i*100),{name,icon:pool.icons[i],type}));
  }
  runes.slice(1).forEach((r,type)=>catalog.set(r.id,{...r,type,legacy:true}));
  function init(d){
    if(d.runeBag!==undefined)return;
    d.runeBag=[];d.runeSlots=types.map(()=>0);
    runes.slice(1).forEach(({requires,id},i)=>{
      if(!d.clears.includes(requires))return;
      const n=d.runeRanks?.[id];
      d.runeBag.push({uid:i+1,id,grade:Number.isSafeInteger(n)?Math.min(grades.length-1,Math.max(0,n)):0,source:'legacy'});
      if(d.rune===id)d.runeSlots[types.indexOf(i)]=i+1;
    });
    if(!d.runeSlots.some(Boolean))d.rune='empty';
  }
  function valid(d){
    if(d.runeBag===undefined)return d.runeSlots===undefined&&d.ruins===undefined;
    const slots=d.runeSlots,bag=d.runeBag;
    if(!Array.isArray(bag)||!Array.isArray(slots)||slots.length!==types.length)return false;
    const ids=new Map(),worn=new Set();
    for(const r of bag){
      if(!r||!Number.isSafeInteger(r.uid)||r.uid<=0||ids.has(r.uid)||!catalog.has(r.id)||
        !Number.isInteger(r.grade)||!grades[r.grade]||!['legacy','battle','ruins'].includes(r.source))return false;
      ids.set(r.uid,r.id);
    }
    for(const [i,uid] of slots.entries()){
      if(uid===0)continue;
      const id=ids.get(uid);
      if(!id||worn.has(id)||types[i]!==catalog.get(id).type)return false;
      worn.add(id);
    }
    const run=d.ruins;
    if(run===undefined)return true;
    return typeof run?.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(run.day)&&
      Array.isArray(run.tiles)&&run.tiles.length===9&&['keys','doubles','upgrades'].every(k=>run.tiles.filter(v=>v===k).length===ruins[k])&&
      Array.isArray(run.open)&&new Set(run.open).size===run.open.length&&run.open.every(i=>Number.isInteger(i)&&i>=0&&i<9)&&
      Array.isArray(run.awards)&&run.awards.every(uid=>ids.has(uid))&&
      (run.open.filter(i=>run.tiles[i]==='keys').length===2)===(run.awards.length>0);
  }
  return {init,valid,catalog,types};
})();
window.createCamp=function({data,dialog,B,btn,I,notice,fight,home,clock,reportButtons,fmt=String,pageId},platform){
  const {heroes,daily,heroGrowth,runeGrowth,runeDrops}=ACORN_OPERATIONS;
  const {catalog,types,init}=RuneInventory;
  const {grades,pools,ruins}=runeDrops;
  init(data);
  const itemOf=uid=>data.runeBag.find(r=>r.uid===uid);
  const spec=r=>catalog.get(r.id);
  const title=r=>spec(r).name;
  const unlocked=item=>!item.requires||data.clears.includes(item.requires);
  const current=()=>heroes.find(v=>v.id===data.hero&&unlocked(v))||heroes[0];
  const unlockText=item=>'通過'+(item.requires.endsWith('H')?'困難':'普通')+'第 '+item.requires.slice(0,-1)+' 章';
  function rankOf(item){
    const n=data.heroRanks?.[item.id];
    return Number.isSafeInteger(n)&&n>0?Math.min(n,heroGrowth.costs.length):0;
  }
  function bonus(item,n=rankOf(item)){
    const step=n*heroGrowth.bonusStep;
    return {atk:item.atk+step,hp:item.hp+step};
  }
  function runeBonus(r){
    const s=spec(r);
    if(!s.legacy){
      const pool=pools[s.type],rate=runeDrops.skillRate;
      const result={atk:pool.atk[r.grade],hp:pool.hp[r.grade]};
      // 存檔固定使用系列首階 ID。史詩金穗對應 Rune_Rune 330340 → Skill_Main 62401。
      if(r.id===rate.id&&r.grade===rate.grade)result.levelUpSkillUpRatePct=rate.levelUpSkillUpRatePct;
      return result;
    }
    const step=r.grade*runeGrowth.bonusStep;
    return {atkPct:s.atk?s.atk+step:0,hpPct:s.hp?s.hp+step:0};
  }
  function combine(base,h,slots=data.runeSlots){
    let atk=0,hp=0,atkPct=h.atk,hpPct=h.hp,levelUpSkillUpRatePct=0;
    for(const uid of slots)if(uid){
      const r=runeBonus(itemOf(uid));
      atk+=r.atk||0;hp+=r.hp||0;atkPct+=r.atkPct||0;hpPct+=r.hpPct||0;
      levelUpSkillUpRatePct+=r.levelUpSkillUpRatePct||0;
    }
    return {...base,atk:Math.round(base.atk*(100+atkPct)/100)+atk,hp:Math.round(base.hp*(100+hpPct)/100)+hp,
      ...(levelUpSkillUpRatePct?{levelUpSkillUpRatePct}:{})};
  }
  const stats=base=>combine(base,bonus(current()));
  // 出戰的英雄與已裝符文各自的加成，給驗收記錄用。算法以 combine 為準。
  const sources=()=>({hero:{id:current().id,atkPct:bonus(current()).atk,hpPct:bonus(current()).hp},runes:data.runeSlots.filter(Boolean).map(uid=>({id:itemOf(uid).id,...runeBonus(itemOf(uid))}))});
  const effect=v=>[v.atk&&`攻擊 ${v.atk>0?'+':''}${v.atk}%`,v.hp&&`生命 ${v.hp>0?'+':''}${v.hp}%`].filter(Boolean).join('  ')||'無加成';
  function runeText(r){
    const v=runeBonus(r);
    return spec(r).legacy?effect({atk:v.atkPct,hp:v.hpPct}):[v.atk&&'攻擊 +'+v.atk,v.hp&&'生命 +'+v.hp,
      v.levelUpSkillUpRatePct&&'主線升級時有 '+v.levelUpSkillUpRatePct+'% 機率讓整排技能升一階'].filter(Boolean).join('　');
  }
  const runeReady=()=>data.runeBag.length>0;
  const note='困難戰役完成首段後，結算可掉落符文。';
  function camp(){
    const rows=heroes.map((item,i)=>{
      const chosen=current()===item,can=unlocked(item);
      const info=can?effect(bonus(item)):unlockText(item);
      return `<div class="row short">${I(item.icon)}<div>${item.name}<small>${info}</small></div>${btn('hero:'+i,chosen?'使用中':can?'選擇':'未解鎖',chosen?'green':'',chosen||!can)}</div>`;
    }).join('');
    const bag=data.runeBag.map(r=>{
      const worn=data.runeSlots.includes(r.uid);
      return `<div class="row short">${I(spec(r).icon)}<div>${grades[r.grade]} · ${title(r)}<small>${runeText(r)}</small></div>${btn('rune:'+r.uid,worn?'卸下':'裝備',worn?'green':'')}</div>`;
    }).join('');
    dialog('camp','行前整備',`<div class="rows">${rows}</div><b>符文　${data.runeSlots.filter(Boolean).length} / ${types.length}</b>
      <div class="rows campBag" data-scroll>${bag||'<small>'+note+'</small>'}</div>${btn('daily','前往金幣洞窟','green mini')}`,{close:'events'});
  }
  function select(i,quick=false){
    if(!Number.isInteger(i)||!heroes[i]||!unlocked(heroes[i]))return;
    if(!platform.transact({},{mutate:d=>{d.hero=heroes[i].id}}))return notice('未能儲存選擇，請重新載入');
    if(quick)camp();else roster();
  }
  function upgrade(i){
    const item=heroes[i];
    if(!Number.isInteger(i)||!item||!unlocked(item))return;
    const n=rankOf(item),cost=heroGrowth.costs[n];
    if(!cost||data.gold<cost.gold||data.scrolls<cost.scrolls)return;
    const ok=platform.transact({gold:-cost.gold,scrolls:-cost.scrolls},{
      mutate:d=>{d.heroRanks={...d.heroRanks,[item.id]:n+1}}
    });
    if(!ok)return notice('未能儲存升級，請重新載入');
    roster(i,item.name+' 已升至 '+(n+1)+' 階');
  }
  function materials(cost){
    if(!cost)return '<div class="gro-at-cap">已滿階</div>';
    function line(icon,name,have,need){
      const missing=need-have;
      return `<div class="gro-cost ${missing>0?'gro-short':'gro-ok'}">${I(icon)}${name}<span>${fmt(have)} / ${fmt(need)}</span><strong>${missing>0?'缺 '+fmt(missing):'足夠'}</strong></div>`;
    }
    return `<div class="gro-materials"><div class="gro-list-label"><b>升級材料</b><small>持有 / 需求</small></div>
      ${line('coin','金幣',data.gold,cost.gold)}${line('scroll','卷軸',data.scrolls,cost.scrolls)}</div>`;
  }
  function roster(index,receipt=''){
    const worn=current(),i=index??heroes.indexOf(worn),item=heroes[i];
    if(!Number.isInteger(i)||!item)return;
    const owned=unlocked(item),using=worn===item;
    const n=rankOf(item),{costs}=heroGrowth,cost=costs[n];
    const canGrow=owned&&cost&&data.gold>=cost.gold&&data.scrolls>=cost.scrolls;
    const cards=heroes.map((entry,j)=>{
      const held=unlocked(entry),active=entry===worn,state=active?'出戰中':held?'已持有':'未解鎖';
      const cls='roster-card'+(entry===item?' chosen':'')+(active?' worn':'')+(held?'':' locked');
      const text=entry.name+(held?' +'+rankOf(entry):'');
      return B('seeHero:'+j,`${I(entry.icon)}<b>${text}</b><span>${state}</span>`,cls,text+' '+state);
    }).join('');
    const base=GrowthMath.stats(data);
    const preview=value=>combine(base,value);
    const before=stats(base),after=preview(bonus(item));
    const row=(label,values,ref)=>{
      const cell=k=>`<b class="${!ref||ref[k]===values[k]?'':values[k]>ref[k]?'roster-up':'roster-down'}">${fmt(values[k])}</b>`;
      return `<div><b>${label}</b>${cell('atk')}${cell('hp')}</div>`;
    };
    const details=owned?materials(cost):`<div class="roster-unlock">${I('lock')}${unlockText(item)}解鎖</div>`;
    const wallet=`<div class="wallet"><span class="money">${I('coin')}${fmt(data.gold)}</span><span class="money">${I('scroll')}${fmt(data.scrolls)}</span></div>`;
    dialog('roster-hero','角色',`
      <section class="wardrobe roster-display">
        <header class="roster-summary"><b>出戰　${worn.name}　·　符文 ${data.runeSlots.filter(Boolean).length} 枚</b>
          <small>持有 ${heroes.filter(unlocked).length} / ${heroes.length}</small></header>
        <figure class="roster-portrait"><div class="gro-fox"></div>${I(item.icon)}</figure>
        <section class="gro-stats roster-stats">
          <div><b>出戰預覽</b><b>攻擊</b><b>生命</b></div>
          ${row('目前',before)}
          ${using?'':row(owned?'換上後':'解鎖換上後',after,before)}
          ${owned&&cost?row(using?'升級後':'升級換上後',preview(bonus(item,n+1)),after):''}
        </section>
        <footer class="roster-focus"><b role="status">${receipt||item.name+(owned?'　'+n+' / '+costs.length+' 階':'　未解鎖')}</b>
          <span>${effect(bonus(item))}</span>
          ${owned&&cost?`<small>下一階　${effect(bonus(item,n+1))}</small>`:''}</footer>
      </section>
      ${rosterTabs('rosterHero')}
      <section class="roster-controls">
        <div class="roster-book">${cards}</div>
        ${details}
        <div class="pair">${btn('wearHero:'+i,using?'出戰中':'出戰','',!owned||using)}
          ${btn('upgradeHero:'+i,!owned?'升級':!cost?'已滿階':canGrow?'升級 +'+(n+1):'資源不足','green',!canGrow)}</div>
      </section>`,
      {cls:'hubPage gearHub roster-sheet',icon:'acorn',tools:wallet});
  }
  function rosterTabs(selected){
    return '<div class="tabs gro-roster">'+[['rosterHero','角色'],['equip','裝備'],['rosterRune','符文']].map(([id,label])=>
      B(id,label,id===selected?'active':'')).join('')+'</div>';
  }
  let filter=0;
  const source=r=>({legacy:'舊版保留',battle:'戰役掉落',ruins:'符文遺跡'})[r.source];
  const shape=r=>' runeGrade'+r.grade+' runeType'+spec(r).type;
  const gem=r=>`<span class="runeStone${shape(r)}">${I(spec(r).icon)}</span>`;
  function changeSlots(r){
    const slots=data.runeSlots.slice(),worn=slots.indexOf(r.uid);
    if(worn>=0){slots[worn]=0;return slots}
    if(slots.some(uid=>uid&&itemOf(uid).id===r.id))return null;
    const index=slots.findIndex((uid,i)=>!uid&&types[i]===spec(r).type);
    if(index<0)return null;
    slots[index]=r.uid;
    return slots;
  }
  function wearRune(uid,quick=false){
    const r=itemOf(uid);
    if(!r)return;
    const slots=changeSlots(r);
    if(!slots)return notice('請先卸下同名或同類的符文。');
    const last=slots.includes(uid)?uid:slots.find(Boolean);
    const selector=quick?'.campBag':'.runeBag';
    const top=window.document?.querySelector(selector)?.scrollTop||0;
    const ok=platform.transact({},{mutate:d=>{
      d.runeSlots=slots;d.rune=last?itemOf(last).id:'empty';
    }});
    if(!ok)return notice('未能儲存裝備，請重新載入。');
    if(quick)camp();else runePage(uid);
    const scroll=window.document?.querySelector(selector);
    if(scroll)scroll.scrollTop=top;
  }
  function runePage(uid){
    const r=itemOf(uid),worn=data.runeSlots,base=GrowthMath.stats(data),before=stats(base);
    const selected=item=>r===item?' chosen':'';
    const slot=(type,i)=>{
      const item=itemOf(worn[i]),cls='runeSocket runeType'+type;
      return item?B('seeRune:'+item.uid,gem(item),cls+selected(item),'已裝備 '+grades[item.grade]+title(item)):
        `<span class="${cls} empty">${I(['bow','shield','star'][type])}</span>`;
    };
    const sockets=types.map(slot);
    const group=t=>sockets.filter((_,i)=>types[i]===t).join('');
    const free=data.runeBag.filter(item=>!worn.includes(item.uid)&&(!filter||filter===spec(item).type+1));
    const tiles=free.slice().reverse().map(item=>B('seeRune:'+item.uid,gem(item)+'<b>'+title(item)+'</b>',
      'runeTile'+selected(item),grades[item.grade]+title(item)+' '+pools[spec(item).type].name+'符文')).join('');
    let detail=`<div class="runeHint">${I('scroll')}<span>${runeReady()?'攻擊 4 孔　防禦 4 孔　特殊 2 孔':'尚未取得符文'}<small>${runeReady()?'同名限裝一枚。銘刻尚未開放。':note}</small></span></div>`;
    if(r){
      const plan=changeSlots(r),after=plan?combine(base,bonus(current()),plan):before;
      const band=pools[spec(r).type],remove=worn.includes(uid);
      const duplicate=worn.some(k=>k&&itemOf(k).id===r.id);
      detail=`<div class="runeSpec">${gem(r)}<div><b>${title(r)}　${grades[r.grade]} · ${band.name}</b>
        <small>${source(r)}　${runeText(r)}</small></div>${btn('wearRune:'+uid,remove?'卸下':'裝備',remove?'mini':'mini green',!plan)}</div>
        <div class="runeCompare">${plan?`攻擊 ${fmt(before.atk)} → ${fmt(after.atk)}　 生命 ${fmt(before.hp)} → ${fmt(after.hp)}`:duplicate?'已裝備同名符文，請先卸下。':band.name+'孔已滿，請先卸下一枚。'}</div>`;
    }
    const old=window.document?.querySelector('.runeBag')?.scrollTop||0;
    dialog('roster-rune','符文',`<section class="wardrobe runeBoard">
      <aside>${group(0)}</aside>
      <figure><div class="gro-fox"></div><div class="runeSpecial">${group(2)}</div>
        <figcaption aria-label="銘刻尚未開放">${('<i>'+I('lock')+'</i>').repeat(3)}</figcaption></figure>
      <aside>${group(1)}</aside>
      <footer>${I('bow')} ${fmt(before.atk)}　${I('heart')} ${fmt(before.hp)}</footer></section>
      ${rosterTabs('rosterRune')}
      <div class="runeFilters">${['全部',...pools.map(p=>p.name)].map((label,i)=>B('runeFilter:'+i,label,i===filter?'chosen':'',label,i===filter)).join('')}</div>
      <div class="runeBag" data-scroll>${tiles||'<small>'+(runeReady()?'沒有可用的備品':'戰役掉落的符文會放在這裡')+'</small>'}</div>
      <section class="runeDetail">${detail}</section>`,{cls:'hubPage gearHub roster-sheet runeSheet',icon:'shield',
      tools:`<div class="wallet">已裝 ${worn.filter(Boolean).length} / ${types.length}　持有 ${data.runeBag.length}</div>`});
    if(r&&old)window.document.querySelector('.runeBag').scrollTop=old;
  }
  // heard 收下一段抽選裡每次擲出的值與總權重，只給驗收記錄用。
  let heard=null;
  const told=(type,row)=>window.AcornLog?.log('loot',type,row);
  function draw(weights){
    const total=weights.reduce((sum,n)=>sum+n,0);
    let v=platform.random()*total;
    heard?.push([v,total]);
    return weights.findIndex(n=>(v-=n)<0);
  }
  function addRune(d,type,grade,origin){
    const pool=pools[type],id=String(pool.start+draw(pool.weights)*100);
    const uid=d.runeBag.reduce((max,r)=>Math.max(max,r.uid),0)+1;
    const r={uid,id,grade,source:origin};
    d.runeBag.push(r);
    return r;
  }
  function battleDrop(stage,segments){
    const weights=runeDrops.amountWeights[runeDrops.hardPools[stage-1]];
    if(!Number.isInteger(segments)||segments<runeDrops.minSegments||!weights)return [];
    heard=[];
    const runes=Array.from({length:draw(weights)+1},()=>addRune(data,draw([1,1]),0,'battle'));
    told('rune',{pool:'rune',stage,segments,weights,rolls:heard,runes:runes.map(r=>r.id)});
    heard=null;
    return runes;
  }
  const todayRun=()=>data.ruins?.day===platform.clock.day()?data.ruins:null;
  const ruinsDone=()=>!!todayRun()?.awards.length;
  const pairs=(run,k)=>run.open.filter(i=>run.tiles[i]===k).length;
  const boxes=['鏽跡','堅固','光輝'];
  function digRune(i){
    if(!runeReady()||!Number.isInteger(i)||i<0||i>=9||ruinsDone()||todayRun()?.open.includes(i))return;
    const day=platform.clock.day();
    if(data.ruins?.day>day)return notice('請確認日期後重試。');
    let fresh=false;
    heard=[];
    const ok=platform.transact({},{mutate:d=>{
      if(d.ruins?.day!==day){
        fresh=true;
        const tiles=['keys','doubles','upgrades'].flatMap(k=>Array(ruins[k]).fill(k));
        for(let n=tiles.length-1;n>0;n--){
          const j=Math.floor(platform.random()*(n+1));
          [tiles[n],tiles[j]]=[tiles[j],tiles[n]];
        }
        d.ruins={day,tiles,open:[],awards:[]};
      }
      const run=d.ruins;
      run.open.push(i);
      if(pairs(run,'keys')===2){
        const tier=Math.floor(pairs(run,'upgrades')/2);
        const count=pairs(run,'doubles')>=2?2:1;
        for(let j=0;j<count;j++){
          const grade=tier+draw([ruins.lowerWeight,ruins.higherWeight]);
          run.awards.push(addRune(d,draw([1,1,1]),grade,'ruins').uid);
        }
      }
    }});
    const rolls=heard;
    heard=null;
    if(!ok)return notice('挖掘未儲存，請重新載入。');
    told('dig',{pool:'ruins',at:i,tile:data.ruins.tiles[i],fresh,rolls,awards:data.ruins.awards.map(uid=>data.runeBag.find(r=>r.uid===uid)).filter(Boolean).map(r=>[r.id,r.grade])});
    runeRuins();
  }
  function runeRuins(){
    const run=todayRun(),done=ruinsDone(),ready=runeReady();
    const seen=k=>run?pairs(run,k):0;
    const icons={keys:'ruinKey',doubles:'chest',upgrades:'star'};
    const tier=Math.floor(seen('upgrades')/2),count=seen('doubles')>=2?2:1;
    const grid=Array.from({length:9},(_,i)=>{
      const tile=run?.open.includes(i)?run.tiles[i]:'';
      const label=({keys:'鑰匙',doubles:'×2',upgrades:'升檔'})[tile];
      return B('digRune:'+i,tile?I(icons[tile])+'<span>'+label+'</span>':!ready?I('lock'):'?',
        'ruinTile '+tile,'第 '+(i+1)+' 格 '+(label||'未挖掘'),!ready||done||!!tile);
    }).join('');
    const result=done?run.awards.map(uid=>{
      const r=itemOf(uid);return '<span>'+gem(r)+grades[r.grade]+' · '+title(r)+'</span>';
    }).join(''):'';
    dialog('rune-ruins','符文遺跡',`<div class="ruinsTitle">${I('chest')}${boxes[tier]}寶箱 × ${count}　${I('ruinKey')}${seen('keys')} / 2</div>
      <div class="ruinsGrid">${grid}</div>
      ${done?'<div class="ruinsResult">'+result+'</div><small>已放入符文背包，明日再來！</small>':
        ready?`<b>找齊兩把鑰匙即可開箱</b><small>兩個 ×2 翻倍，兩個升檔提升寶箱品質。<br>每日免費一盤，午夜重置。</small>`:
        '<b>獲得第一枚符文後開放</b><small>'+note+'</small>'}
      ${btn('activities','返回活動','green mini')}`,{icon:'ruinKey',cls:'ruinsSheet',close:'activities'});
  }
  function receipt(items){
    return items.map(r=>B('lootRune:'+r.uid,gem(r)+title(r),'runeReceipt',grades[r.grade]+title(r)+' 查看符文')).join('');
  }
  function lootDetail(r){
    dialog('rune-drop','符文入庫',`<div class="runeReward">${gem(r)}<b>${grades[r.grade]} · ${title(r)}</b>
      <span>${pools[spec(r).type].name}符文　${runeText(r)}</span>
      <small>已放入「裝備」的符文背包</small></div>${btn('backResult','返回結算','green')}`,{icon:'shield',close:'backResult'});
  }
  // 金幣洞窟共用一套波次。各階建議戰力與成長係數取自難度表。
  const caveLevels=window.ACORN_TABLES.challenges.cave.levels,caveCap=caveLevels.length;
  const validLevel=n=>Number.isInteger(n)&&n>=1&&n<=caveCap;
  let caveLevel=null;
  function caveStats(level){
    const row=caveLevels[level-1];
    // 只取金幣欄的相對成長，沿用本作每日首勝的起始獎勵與固定寶石。
    return {level,suggestPower:row.suggestPower,gold:Math.round(daily.gold*row.golds[0]/caveLevels[0].golds[0]),gems:daily.gems};
  }
  function caveBest(day,level){
    const best=data.trail.find(r=>r.day===day&&(r.level??1)===level);
    return best?'本階今日最佳　'+clock(best.seconds):'';
  }
  function today(){
    const day=platform.clock.day(),d=new Date(day+'T00:00:00');
    const start=+d,end=d.setDate(d.getDate()+1);
    const seed=Math.floor(Date.parse(day)/86400000);
    const last=data.trail?.[0]?.level;
    const level=caveLevel??(validLevel(last)?last:1);
    return {...caveStats(level),name:'金幣洞窟 · 難度 '+level,goldCave:true,
      seed,startTime:start,endTime:end,day,claim:daily.id+'-'+day};
  }
  function dailyPage(){
    const t=today(),done=platform.claimed(t.claim);
    const arrow=(step,label)=>B('caveStep:'+step,I('arrow'),'caveArrow',label,!validLevel(t.level+step));
    dialog('daily','金幣洞窟',`<div class="drawSource">每日副本</div>
      <div class="caveCart">${I('goldCart')}</div>
      <div class="caveDial">
        <div class="caveSelect">${arrow(-1,'降低難度')}<b>難度 <output for="caveLevel">${t.level}</output> / ${caveCap}</b>${arrow(1,'提高難度')}</div>
        <input id="caveLevel" aria-label="洞窟難度" type="range" min="1" max="${caveCap}" step="1" value="${t.level}">
      </div>
      <div class="caveReward"><b>${done?'今日首勝已領取':'今日首勝獎勵'}</b>
        <div>${I('coin')}<span data-cave-gold>${fmt(t.gold)}</span>　${I('gem')}${fmt(t.gems)}</div>
        <small>${done?'本階獎勵預覽，明日可再領':'所有難度共用，每日午夜重置'}</small></div>
      <div class="drawDetail"><b>擊退四波敵人，再打倒洞窟首領</b>
        <small>建議戰力 <strong data-cave-power>${fmt(t.suggestPower)}</strong></small>
        <small data-cave-best>${caveBest(t.day,t.level)}</small></div>
      <div class="pair">${btn('camp','英雄與符文')}${btn('depart',done?'再挑戰':'挑戰','green')}</div>`,
      {cls:'drawPage caveSheet',close:'events'});
    const slider=document.getElementById('caveLevel');
    slider.addEventListener('input',()=>selectLevel(slider.valueAsNumber));
    slider.style.setProperty('--fill',caveFill(t.level));
  }
  const caveFill=n=>100*(n-1)/(caveCap-1)+'%';
  function selectLevel(level){
    if((pageId&&pageId()!=='daily')||!validLevel(level))return;
    const sheet=document.querySelector('#overlay .caveSheet');
    if(!sheet)return;
    caveLevel=level;
    // 拖曳或連點時保持焦點，不重建整張副本頁。
    const slider=sheet.querySelector('#caveLevel');
    slider.value=level;
    slider.style.setProperty('--fill',caveFill(level));
    sheet.querySelector('output').value=level;
    sheet.querySelector('[data-cave-power]').textContent=fmt(caveLevels[level-1].suggestPower);
    sheet.querySelector('[data-cave-best]').textContent=caveBest(platform.clock.day(),level);
    sheet.querySelector('[data-cave-gold]').textContent=fmt(caveStats(level).gold);
    sheet.querySelector('[data-action="caveStep:-1"]').disabled=level===1;
    sheet.querySelector('[data-action="caveStep:1"]').disabled=level===caveCap;
  }
  function caveStep(step){
    if(step===-1||step===1)selectLevel(today().level+step);
  }
  function finish(t,s,quit){
    const active=platform.event({start:t.startTime,end:t.endTime}).active;
    const claimed=platform.claimed(t.claim);
    let message=quit?'已退出，未計入紀錄':'挑戰失敗，再試一次！';
    if(s.win&&!quit){
      if(!active)message='已過午夜，請重新挑戰金幣洞窟。';
      else {
        const recorded=platform.transact(claimed?{}:{gold:t.gold,gems:t.gems},{
          claimId:claimed?undefined:t.claim,
          mutate:d=>{
            const best=Math.min(s.seconds,d.trail.find(r=>r.day===t.day&&(r.level??1)===t.level)?.seconds??Infinity);
            d.trail=[{day:t.day,seconds:best,level:t.level},...d.trail.filter(r=>r.day!==t.day||(r.level??1)!==t.level)].slice(0,7);
          }
        });
        message=!recorded?'未能寫入紀錄與獎勵':claimed?'今日獎勵已領，已保留最佳成績':`首勝！金幣 +${t.gold}　寶石 +${t.gems}`;
      }
    }
    home();
    dialog('expedition-result',s.win?'洞窟通關':'挑戰結束',`<div class="lead">${t.name}　·　${clock(s.seconds)}</div><p>${message}</p>${reportButtons?.(s)??""}<div class="pair">${btn('home','回大廳')}${btn('daily','返回洞窟','green')}</div>`);
  }
  return {stats,sources,today,name:()=>current().name,finish,runeReady,ruinsDone,battleDrop,receipt,lootDetail,commands:{
    camp,daily:dailyPage,caveStep,hero:i=>select(i,true),rune:i=>wearRune(i,true),depart:()=>fight(0,true,today()),
    rosterHero:()=>roster(),rosterRune:()=>{filter=0;runePage()},
    seeHero:roster,seeRune:uid=>{if(itemOf(uid))runePage(uid)},runeFilter:i=>{if(Number.isInteger(i)&&i>=0&&i<=pools.length){filter=i;runePage()}},
    wearHero:select,wearRune,upgradeHero:upgrade,runeRuins,digRune
  }};
};
