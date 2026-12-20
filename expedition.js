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
        !Number.isInteger(r.grade)||!grades[r.grade]||!['legacy','battle','ruins','qa','arena','pack'].includes(r.source))return false;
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
      ((run.mode===undefined&&run.tool===undefined)||
       (Number.isInteger(run.mode)&&Number.isInteger(run.tool)&&ACORN_TABLES.challenges.ruins.modes[run.mode]?.tool===run.tool))&&
      (run.multiplier===undefined||run.multiplier===1||run.multiplier===5)&&
      Array.isArray(run.tiles)&&run.tiles.length===9&&['keys','doubles','upgrades'].every(k=>run.tiles.filter(v=>v===k).length===ruins[k])&&
      Array.isArray(run.open)&&new Set(run.open).size===run.open.length&&run.open.every(i=>Number.isInteger(i)&&i>=0&&i<9)&&
      Array.isArray(run.awards)&&run.awards.every(uid=>ids.has(uid))&&
      (run.open.filter(i=>run.tiles[i]==='keys').length===2)===(run.awards.length>0);
  }
  function receive(d,id,grade,source){
    const uid=d.runeBag.reduce((max,r)=>Math.max(max,r.uid),0)+1;
    const r={uid,id,grade,source};
    d.runeBag.push(r);
    return r;
  }
  return {init,valid,catalog,types,receive};
})();
window.createCamp=function({data,dialog,B,btn,I,notice,fight,home,clock,reportButtons,fmt=String,pageId,play,taskEvent,taskKills,runePackEntry},platform){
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
  const frameBonus=()=>window.AcornLeague?.frameBonus?.(data.crossArena?.league,platform.clock.now())??null;
  function combine(base,h,slots=data.runeSlots,frame=frameBonus()){
    // 限時框的加成順序尚無實測，暫與固定值符文一起在英雄百分比之後相加。
    let atk=frame?.atk??0,hp=frame?.hp??0,atkPct=h.atk,hpPct=h.hp,levelUpSkillUpRatePct=0;
    for(const uid of slots)if(uid){
      const r=runeBonus(itemOf(uid));
      atk+=r.atk||0;hp+=r.hp||0;atkPct+=r.atkPct||0;hpPct+=r.hpPct||0;
      levelUpSkillUpRatePct+=r.levelUpSkillUpRatePct||0;
    }
    return {...base,atk:Math.round(base.atk*(100+atkPct)/100)+atk,hp:Math.round(base.hp*(100+hpPct)/100)+hp,
      ...(levelUpSkillUpRatePct?{levelUpSkillUpRatePct}:{})};
  }
  const stats=(base,source)=>combine(base,bonus(current()),data.runeSlots,source?.frame);
  const sources=()=>({
    hero:{id:current().id,atkPct:bonus(current()).atk,hpPct:bonus(current()).hp},
    runes:data.runeSlots.filter(Boolean).map(uid=>({id:itemOf(uid).id,...runeBonus(itemOf(uid))})),
    frame:frameBonus()
  });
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
    return '<div class="tabs gro-roster">'+[['equip','裝備'],['rosterRune','符文']].map(([id,label])=>
      B(id,label,id===selected?'active':'')).join('')+'</div>';
  }
  let filter=0,previewUid=0;
  // 同一類的篩選標記、孔位與實物共用外輪廓，底色另外表示品質。
  const runeCuts=[
    'M0 -30 26 -15V15L0 30 -26 15V-15Z',
    'M0 -31 11 -19 27 -16 22 0 27 16 11 19 0 31 -11 19 -27 16 -22 0 -27 -16 -11 -19Z',
    'M0 -28a28 28 0 1 0 0 56 28 28 0 1 0 0 -56Z'
  ];
  const runeFrames=runeCuts.map(d=>`<svg class="runeFrame" viewBox="-35 -35 70 70" aria-hidden="true" stroke-linejoin="round">
    <path d="${d}" fill="var(--rim)" stroke="var(--edge,#2e1a19)" stroke-width="6"/>
    <path d="${d}" fill="var(--shade)" stroke="var(--rim)" stroke-width="3" transform="scale(.86)"/>
    <path d="${d}" fill="var(--face)" transform="translate(0 -1.6) scale(.73)"/>
    <path d="M-12 -15 -5 -20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  </svg>`);
  const source=r=>({legacy:'舊版保留',battle:'戰役掉落',ruins:'符文遺跡',qa:'QA 工具',arena:'競技場商店',pack:'符文禮包'})[r.source];
  function gem(r){
    const {type,icon}=spec(r);
    return `<span class="runeStone runeGrade${r.grade} runeType${type}">${runeFrames[type]}${I(icon)}</span>`;
  }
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
    if(quick)camp();else runePage();
    const scroll=window.document?.querySelector(selector);
    if(scroll)scroll.scrollTop=top;
  }
  function runePage(uid){
    const r=itemOf(uid),worn=data.runeSlots,base=GrowthMath.stats(data),before=stats(base);
    previewUid=r?.uid||0;
    const selected=item=>r===item?' chosen':'';
    const slot=(type,i)=>{
      const item=itemOf(worn[i]),cls='runeSocket runeType'+type;
      return item?B('seeRune:'+item.uid,gem(item),cls+selected(item),'已裝備 '+grades[item.grade]+title(item)+'，'+runeText(item)):
        `<span class="${cls} empty" role="img" aria-label="${pools[type].name}空孔">${runeFrames[type]}${I(['bow','shield','acorn'][type])}</span>`;
    };
    const sockets=types.map(slot);
    const group=t=>sockets.filter((_,i)=>types[i]===t).join('');
    const free=data.runeBag.filter(item=>!worn.includes(item.uid)&&(!filter||filter===spec(item).type+1));
    const tiles=free.slice().reverse().map(item=>B('seeRune:'+item.uid,gem(item)+'<b>'+title(item)+'</b>',
      'runeTile'+selected(item),grades[item.grade]+title(item)+' '+pools[spec(item).type].name+'符文')).join('');
    let detail='';
    if(r){
      const plan=changeSlots(r),after=plan?combine(base,bonus(current()),plan):before;
      const band=pools[spec(r).type],remove=worn.includes(uid);
      const duplicate=worn.some(k=>k&&itemOf(k).id===r.id);
      detail=`<div class="runeSpec">${gem(r)}<div><b>${title(r)}　${grades[r.grade]} · ${band.name}</b>
        <small>${source(r)}　${runeText(r)}</small></div>${btn('wearRune:'+uid,remove?'卸下':'裝備',remove?'mini':'mini green',!plan)}</div>
        <div class="runeCompare">${plan?`攻擊 ${fmt(before.atk)} → ${fmt(after.atk)}　 生命 ${fmt(before.hp)} → ${fmt(after.hp)}`:duplicate?'已裝備同名符文，請先卸下。':band.name+'孔已滿，請先卸下一枚。'}</div>`;
    }
    const old=window.document?.querySelector('.runeBag')?.scrollTop||0;
    const empty=runeReady()?(filter?'沒有備用的'+pools[filter-1].name+'符文':'目前沒有備用符文'):note;
    dialog('roster-rune','符文',`<section class="wardrobe runeBoard">
      <aside>${group(0)}</aside>
      <figure><div class="gro-fox"></div><div class="runeSpecial">${group(2)}</div>
        <figcaption aria-label="銘刻尚未開放">${('<i>'+I('lock')+'</i>').repeat(3)}</figcaption></figure>
      <aside>${group(1)}</aside>
      <footer>${I('bow')} ${fmt(before.atk)}　${I('heart')} ${fmt(before.hp)}</footer></section>
      ${rosterTabs('rosterRune')}
      <div class="runeFilters">${['全部',...pools.map(p=>p.name)].map((label,i)=>
        B('runeFilter:'+i,(i?runeFrames[i-1]:'')+label,(i?'runeType'+(i-1):'all')+(i===filter?' chosen':''),label,i===filter)).join('')}</div>
      <div class="runeBag" data-scroll>${tiles||'<small>'+I('bag')+empty+'</small>'}</div>
      ${detail?'<section class="runeDetail">'+detail+'</section>':''}`,{cls:'hubPage gearHub roster-sheet runeSheet',icon:'shield',
      tools:`<div class="runeCounts"><span>已裝備 <b>${worn.filter(Boolean).length} / ${types.length}</b></span>
        <span>持有 <b>${fmt(data.runeBag.length)}</b></span></div>`});
    const bag=window.document?.querySelector('.runeBag');
    if(bag&&uid!==undefined){
      bag.scrollTop=old;
      bag.querySelector('.runeTile.chosen')?.scrollIntoView({block:'nearest'});
    }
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
    return RuneInventory.receive(d,id,grade,origin);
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
  // 一盤可跨日繼續。舊版已挖到一半的盤面按單次處理，毋須再次入場。
  const ruinsPending=()=>!!data.ruins&&!data.ruins.awards.length;
  const ruinsDone=()=>!!data.ruins?.awards.length;
  const pairs=(run,k)=>run.open.filter(i=>run.tiles[i]===k).length;
  const boxes=['鏽跡','堅固','光輝'];
  const boxTier=run=>Math.floor(pairs(run,'upgrades')/2);
  const boxCount=run=>pairs(run,'doubles')>=2?2:1;
  const {modes,doubleRate}=ACORN_TABLES.challenges.ruins;
  // 商城 390057 指向主武器／流星。尚無當期活動排程，固定使用該組，不混抽其他應許池。
  const entrances=[1,3];
  let mode=data.ruins?.mode??entrances[0];
  const promised=()=>modes[mode].tool===147;
  const shovelName=()=>promised()?'應許遺跡鏟':'遺跡鏟';
  const shovelIcon=tool=>tool===147?'promiseShovel':'shovel';
  const shovels=()=>data.signItems?.['signItem'+modes[mode].tool]??0;
  const sumWeights=groups=>groups.reduce((n,g)=>n+g.weight,0);
  function ruinMode(tool){
    if(ruinsPending()||quote||pageId?.()!=='rune-ruins')return;
    const next=entrances.find(id=>modes[id].tool===tool);
    if(!next||mode===next)return;
    mode=next;
    runeRuins();
  }
  // 表中是整盤機率。以第 2 把鑰匙出現時的箱階及箱數分組，組內等機率選一種揭曉順序。
  // 九格的個別機率未實測。雙倍參數按每盤一次解讀，開箱時不再額外擲一次。
  let patterns;
  function rollBoard(){
    if(!patterns){
      patterns=boxes.map(()=>[[],[]]);
      const kinds=['keys','upgrades','doubles'],remaining=kinds.map(k=>ruins[k]),order=[];
      function enumerate(){
        if(order.length===9){
          const prefix=order.slice(0,order.lastIndexOf('keys'));
          const count=k=>prefix.filter(x=>x===k).length;
          patterns[Math.floor(count('upgrades')/2)][Number(count('doubles')>=2)].push(order.slice());
          return;
        }
        kinds.forEach((key,i)=>{
          if(!remaining[i])return;
          remaining[i]--;order.push(key);enumerate();order.pop();remaining[i]++;
        });
      }
      enumerate();
    }
    const tier=draw(modes[mode].boxes.map(sumWeights));
    const options=patterns[tier][Number(platform.random()*10000<doubleRate)];
    return options[Math.floor(platform.random()*options.length)].slice();
  }
  function revealTile(run,i){
    // 新盤的未開格依序存放剩餘記號，按到哪一格就在該格揭曉。舊盤維持已保存的固定位置。
    if(run.mode!==undefined){
      const rest=run.tiles.filter((_,j)=>!run.open.includes(j)),next=rest.shift();
      run.tiles=run.tiles.map((v,j)=>run.open.includes(j)?v:j===i?next:rest.shift());
    }
    run.open.push(i);
  }
  const priceFor=n=>{
    const {tool,gemPrice}=modes[mode],tools=Math.min(shovels(),n);
    return {mode,tool,n,tools,gems:(n-tools)*gemPrice};
  };
  const costText=({tool,tools,gems})=>[tools&&I(shovelIcon(tool))+' '+tools,gems&&I('gem')+' '+fmt(gems)].filter(Boolean).join(' + ');
  let quote=null,quoteId=0;
  function startRuins(n){
    if(![1,5].includes(n)||!runeReady()||ruinsPending()||pageId&&!['rune-ruins','ruins-result'].includes(pageId()))return;
    const cost=priceFor(n);
    if(!cost.gems)return openBoard(cost);
    const short=cost.gems-data.gems;
    quote={...cost,id:++quoteId,fromResult:pageId?.()==='ruins-result'};
    dialog('ruins-cost','挖掘遺跡',`<div class="ruinsCost">
      <b>挖掘一盤　獎勵 × ${n}</b>
      <p>${shovelName()}不足，每缺 1 把可用 ${modes[mode].gemPrice} 寶石代替。</p>
      <strong>${costText(cost)}</strong>
      <small>${short>0?'尚缺 '+fmt(short)+' 寶石':'挖掘後剩餘 '+fmt(-short)+' 寶石'}</small>
      <div class="pair">${btn('cancelRuins','取消')}${btn('payRuins:'+quote.id,'確認挖掘','green',short>0)}</div>
    </div>`,{close:'cancelRuins',icon:shovelIcon(cost.tool)});
  }
  function cancelRuins(){
    const result=quote?.fromResult;
    quote=null;
    if(result&&ruinsDone())ruinRewards();
    else runeRuins();
  }
  function payRuins(id){
    if(!quote||quote.id!==id||pageId&&pageId()!=='ruins-cost')return;
    const cost=quote;
    if(cost.mode!==mode||cost.tools!==priceFor(cost.n).tools||data.gems<cost.gems){
      cancelRuins();notice('餘額已變動，請重新確認。');return;
    }
    openBoard(cost);
  }
  function openBoard({n,tool,tools,gems}){
    if(ruinsPending()||!runeReady())return;
    const day=platform.clock.day();
    if(data.ruins?.day>day)return notice('請確認日期後重試。');
    const ok=platform.transact(gems?{gems:-gems}:{},{mutate:d=>{
      if(tools){
        const key='signItem'+tool;
        if(!(d.signItems?.[key]>=tools))return false;
        d.signItems[key]-=tools;
      }
      d.ruins={day,mode,tool,multiplier:n,tiles:rollBoard(),open:[],awards:[]};
      // 一盤只計一次，倍率影響獎勵。回到尚未挖完的盤面不會再計。
      taskEvent?.(d,'ruins');
    }});
    if(!ok)return notice('無法儲存，未扣除遺跡鏟或寶石。');
    quote=null;
    runeRuins();
  }
  const canAutoDig=()=>runeReady()&&ruinsPending()&&window.OfferLedger?.active(data,platform,123);
  function autoDig(){
    if(pageId?.()!=='rune-ruins'||!canAutoDig())return;
    finishFlight?.();
    // 只處理已入場的這一盤。按格號挖，不看未開格子的內容。
    for(let i=0;i<9&&canAutoDig();i++){
      if(data.ruins.open.includes(i))continue;
      digRune(i,true);
      if(!data.ruins.open.includes(i))break;
    }
    if(ruinsDone()){play?.('coin');ruinRewards()}
    else runeRuins();
  }
  function digRune(i,auto=false){
    if(!runeReady()||!ruinsPending()||pageId&&pageId()!=='rune-ruins'||
      !Number.isInteger(i)||i<0||i>=9||data.ruins.open.includes(i))return;
    heard=[];
    const ok=platform.transact({},{mutate:d=>{
      const run=d.ruins;
      revealTile(run,i);
      if(pairs(run,'keys')!==2)return;
      // 五倍只挖一盤，每箱的最終獎勵按倍率逐件入庫。
      const groups=modes[run.mode??1].boxes[boxTier(run)];
      for(let j=0;j<boxCount(run);j++){
        // 先抽該箱的品質組，再按組內逐件權重抽完整符文編號。逐件取整差不影響箱階或品質。
        const {drops}=groups[draw(groups.map(g=>g.weight))];
        const [id]=drops[draw(drops.map(row=>row[1]))];
        const r=RuneInventory.receive(d,String(Math.floor(id/100)*100+10),id%100/10-1,'ruins');
        run.awards.push(r.uid);
        for(let copy=1;copy<(run.multiplier||1);copy++){
          const uid=r.uid+copy;
          d.runeBag.push({...r,uid});
          run.awards.push(uid);
        }
      }
    }});
    const rolls=heard;
    heard=null;
    if(!ok)return notice('挖掘未儲存，請重新載入。');
    const run=data.ruins;
    told('dig',{pool:'ruins',mode:run.mode??1,at:i,tile:run.tiles[i],fresh:run.open.length===1,multiplier:run.multiplier||1,rolls,
      awards:run.awards.map(uid=>itemOf(uid)).map(r=>[r.id,r.grade])});
    if(!auto)revealDig(run,i);
  }
  // 鎖舌伸進箱蓋，鎖芯轉動後收回。兩道鎖的狀態只取自盤面。
  function ruinLock(side,unlocked){
    return `<g class="ruinLock${unlocked?' unlocked':''}" data-lock="${side}" transform="translate(${side===1?74:150} 97)">
      <g class="lockBolt">
        <path d="M-9 -12V-32L-5 -36H5L9 -32V-12Z" fill="#e49632" stroke-width="4"/>
        <path d="M-5 -19V-30H5" stroke="#fff190" stroke-width="4"/>
      </g>
      <circle r="22" fill="#ad5924" stroke-width="4"/>
      <circle cy="-1.6" r="19" fill="#ffbe3e" stroke="none"/>
      <path d="M-17 -7Q-11 -21 5 -18" stroke="#fff5b7" stroke-width="3.5"/>
      <circle class="lockFace" r="15" stroke-width="3"/>
      <g class="lockTurn">
        <path class="lockSlot" d="M-3.5 .6a6 6 0 1 1 7 0L6 10H-6Z" stroke="none"/>
      </g>
    </g>`;
  }
  function ruinCoffer(tier,keys=0,front=true){
    const blue=promised();
    const trim=tier===2?'#ffbe2e':tier===1?'#a6d9ed':'#df9750';
    const shadow=tier===2?'#bd591f':tier===1?'#477aa3':'#8e4129';
    const edge=tier===2?'#fff091':tier===1?'#edfffe':'#ffdb87';
    const face=blue?['#214b9d','#3341bd','#0856ae'][tier]:['#ae512c','#16719c','#7236a8'][tier];
    const light=blue?['#318ff1','#968dff','#2ee4ff'][tier]:['#ef9242','#3ac8db','#c07aff'][tier];
    const inlay=blue?'#142758':['#743420','#174062','#452071'][tier];
    const gem=blue?'#67faff':['#6ad8a0','#44fffa','#ff477f'][tier];
    const mirror=part=>part+'<g transform="translate(224 0) scale(-1 1)">'+part+'</g>';
    const flank=blue?mirror(`<g class="cofferFin">
      <path d="M42 53L7 23Q5 43 16 56L8 51Q9 69 28 80L20 79L37 93L48 72Z" fill="#32c8ff"/>
      <path d="M15 38L37 58M19 62L34 73" stroke="#e6fffb" stroke-width="4"/>
      <path d="M33 50L45 64L32 79L20 65Z" fill="${trim}" stroke-width="3"/>
      <path d="M32 57L39 65L32 73L26 65Z" fill="${gem}" stroke-width="2"/></g>`):tier===0?'':mirror(`<g class="cofferFin">
      <path d="${tier===1?'M43 45 20 37 21 67 38 83Z':'M42 51 8 30Q6 50 20 62L11 60Q18 79 38 84Z'}" fill="${trim}"/>
      <path d="M37 58 16 43 27 60 38 68" stroke="none" fill="${edge}"/>
      <path d="M24 53L36 64" fill="none" stroke="${shadow}" stroke-width="3"/></g>`);
    const crest=tier===2?`<g class="cofferCrest">
      <path d="M79 28 69 7 95 19 112 2 129 19 155 7 145 28Z" fill="${trim}"/>
      <path d="M101 19 112 7 123 19 112 32Z" fill="${gem}" stroke-width="3"/>
      <path d="M106 19 112 12 114 17Z" fill="white" stroke="none"/></g>`:'';
    const straps=mirror(`<path d="M48 72V46Q48 27 60 20H77Q65 29 65 48V72Z" fill="${trim}" stroke-width="3.5"/>
      <path d="M52 52V45Q52 33 60 25" fill="none" stroke="${edge}" stroke-width="4"/>
      <circle cx="57" cy="43" r="2.8" fill="${shadow}" stroke-width="1.5"/>`);
    return `<svg class="coffer" viewBox="0 0 224 148" aria-hidden="true" fill="none" stroke="#2a1821" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="112" cy="135" rx="91" ry="10" fill="#170c297d" stroke="none"/>
      <path d="M33 64H191V125Q191 134 181 134H43Q33 134 33 125Z" fill="${face}"/>
      <path d="M37 80H187V92H37Z" fill="${light}" stroke="none"/>
      <path d="M35 101H189M36 120H188" stroke="${inlay}" stroke-width="4"/>
      ${tier===0&&!blue?'<path d="M43 94l24 -1m26 21 15 -2m46 11 23 -2M51 111l12 1" stroke="#f99a49" stroke-width="3"/>':
        '<path d="M65 125 92 107 112 120 132 107 159 125M53 111 72 127M171 111 152 127" stroke="'+trim+'" stroke-width="4"/>'}
      <path d="M30 77H194V63L183 45H41L30 63Z" fill="${inlay}"/>
      <path d="M39 72 47 57H177L185 72Z" fill="#fff4aa" stroke="${trim}" stroke-width="4"/>
      <g class="cofferInside">
        <path d="M39 66 35 25H189L185 66Z" fill="${trim}"/>
        <path d="M49 63 46 32H178L175 63Z" fill="${inlay}" stroke-width="3"/>
        <path d="M55 50 66 39H158L169 50" stroke="${shadow}" stroke-width="3"/>
      </g>
      <g class="cofferLid">
        <path d="M30 69V48Q31 19 58 19H166Q193 19 194 48V69Z" fill="${face}"/>
        <path d="M35 42Q38 22 60 22H164Q185 22 189 42Z" fill="${light}" stroke="none"/>
        <path d="M39 46H185" stroke="${inlay}" stroke-width="3"/>
        <path d="M75 30H103M113 30H125" stroke="${edge}" stroke-width="5"/>
        ${straps}${crest}
        <path d="M28 59H196V78H28Z" fill="${trim}"/>
        <path d="M32 64H192" stroke="${edge}" stroke-width="4"/>
        <path d="M31 74H193" stroke="${shadow}" stroke-width="3"/>
        <path d="M112 42 134 65 112 91 90 65Z" fill="${trim}" stroke-width="4"/>
        <path d="M112 51 125 65 112 81 99 65Z" fill="${gem}" stroke-width="3"/>
        <path d="M112 55 116 62 103 65Z" fill="#fffce5" stroke="none"/>
      </g>
      <g class="cofferLight" stroke="none">
        <path d="M40 76 16 3 80 58 88 10 114 55 145 2 147 54 207 12 183 76Z" fill="#ffeb70a1"/>
        <path d="M44 76 56 37 94 68 116 27 134 60 180 34 180 76Z" fill="#fffed2"/>
        <path d="M42 76Q41 62 57 66Q61 57 76 59Q89 47 100 58Q110 48 124 56Q146 45 151 61Q169 55 181 76Z" fill="#ffbc30" stroke="#9e4818" stroke-width="3"/>
        <path d="M53 70 64 69M74 65 86 62M138 61 145 63M155 67 166 71" stroke="#fffaa7" stroke-width="5"/>
        <path d="M92 60 102 47H121L132 60 112 79Z" fill="${gem}" stroke="#492040" stroke-width="3"/>
        <path d="M98 59 104 51H114L109 60 111 70Z" fill="white"/>
      </g>
      <path d="M32 121H192V134H32Z" fill="${trim}" stroke-width="4"/>
      <path d="M38 125H186" stroke="${edge}" stroke-width="3"/>
      ${mirror(`<g class="cofferGuard">
        <path d="${tier===0?'M31 77H50V120H60V136H31Z':tier===1?'M31 76H56L48 97 63 134H31Z':'M29 79 55 74 46 97 73 120 58 136H30Z'}" fill="${trim}" stroke-width="4"/>
        <path d="M36 82V130H53" stroke="${edge}" stroke-width="4"/>
        <circle cx="41" cy="88" r="3" stroke-width="2" fill="${shadow}"/>
        <circle cx="43" cy="125" r="3" stroke-width="2" fill="${shadow}"/></g>`)}
      ${flank}
      ${front?ruinLock(1,keys>0)+ruinLock(2,keys>1):''}
    </svg>`;
  }
  const tileNames={keys:'鑰匙',upgrades:'升階',doubles:'加倍'};
  function ruinMark(key){
    if(key==='keys')return I('ruinKey');
    if(key==='doubles')return '<b class="doubleMark" aria-hidden="true">×2</b>';
    return `<svg class="riseMark" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M4 32 24 18 44 32V45L24 32 4 45Z" fill="#16b379" stroke="#183533" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M4 17 24 3 44 17V30L24 17 4 30Z" fill="#78f486" stroke="#183533" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M8 18 24 7 34 14" fill="none" stroke="#f6ffd0" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }
  function ruinDisplay(run,action=''){
    const tier=boxTier(run),keys=pairs(run,'keys'),double=boxCount(run)===2;
    return `<div class="ruinDisplay tier${tier} ${action}${double?' paired':''}" role="img" aria-label="${boxes[tier]}寶箱 ${boxCount(run)} 個，已開 ${keys} 道鎖">
      ${double?`<div class="extraBox">${ruinCoffer(tier,0,false)}</div>`:''}
      <div class="frontBox">${ruinCoffer(tier,keys)}</div>
    </div>`;
  }
  function ruinStage(run,action){
    const tier=boxTier(run);
    return `${ruinDisplay(run,action)}<div class="ruinPlate"><b>${boxes[tier]}寶箱${boxCount(run)===2?' × 2':''}</b>
      <span>${grades[tier]}・${grades[tier+1]}</span>
      ${run.multiplier===5?'<span class="ruinBet">獎勵 ×5</span>':''}</div>`;
  }
  function ruinMeters(run){
    return ['upgrades','doubles'].map(key=>{
      const up=key==='upgrades',max=up?4:2,n=Math.min(max,pairs(run,key));
      const pips=Array.from({length:max},(_,i)=>`<i data-pip="${key}-${i+1}" class="${i<n?'lit':''}"></i>`).join('');
      return `<div class="${key}" role="meter" aria-label="${tileNames[key]}" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${max}">
        ${ruinMark(key)}${n===max?(up?'滿階':'雙箱'):tileNames[key]}${pips}</div>`;
    }).join('');
  }
  function ruinHint(run){
    if(!run.open.length)return '點土塊挖掘，集齊兩把鑰匙開箱';
    const key=run.tiles[run.open.at(-1)],n=pairs(run,key);
    if(key==='keys')return n===1?'第一道鎖已開，還差一把鑰匙':'兩道鎖都開了！';
    if(key==='doubles')return ['再挖到一個 ×2，寶箱就會加倍','加倍成功！獲得兩個寶箱','已有兩個寶箱，無法再加倍'][n-1];
    const tier=boxTier(run);
    return n%2?'再挖到一個升階，就能升為'+boxes[tier+1]+'寶箱':'升階成功！獲得'+boxes[tier]+'寶箱';
  }
  const tileLabel=(i,key)=>'第 '+(i+1)+' 格 '+(key?'已挖掘，'+tileNames[key]:'未挖掘');
  function ruinBoard(run){
    const grid=run.tiles.map((key,i)=>{
      const open=run.open.includes(i);
      return B('digRune:'+i,open?ruinMark(key):'','ruinTile'+(open?' '+key:''),tileLabel(i,open&&key),open);
    }).join('');
    return `<div class="ruinsTitle">${ruinStage(run)}</div>
      <div class="ruinsTally">${ruinMeters(run)}</div>
      <div class="ruinsGrid">${grid}</div>
      <div class="ruinFeedback" role="status">${ruinHint(run)}</div>`;
  }
  // 以畫面內座標定位，在手機縮放及雙箱偏移下仍能命中鎖孔。
  function ruinPoint(sheet,target){
    const base=sheet.getBoundingClientRect(),r=target.getBoundingClientRect();
    return [(r.left+r.width/2-base.left)*sheet.offsetWidth/base.width,(r.top+r.height/2-base.top)*sheet.offsetHeight/base.height];
  }
  function ruinBurst(sheet,target,dust=false){
    const [x,y]=ruinPoint(sheet,target);
    for(let j=0;j<(dust?6:11);j++){
      const spark=document.createElement('i'),angle=j*2.4+.4;
      spark.className=dust?'ruinDust':'ruinSpark';
      sheet.append(spark);
      const dx=Math.cos(angle)*(dust?34:78)*(1+j%3*.19),dy=Math.sin(angle)*(dust?19:58);
      const pose=(u,v,s)=>`translate(${x+u}px,${y+v}px) rotate(${angle+u/45}rad) scale(${s})`;
      spark.animate([{transform:pose(0,0,0)},{transform:pose(dx*.7,dy*.7-15,1+j%3*.22),offset:.38},
        {transform:pose(dx,dy+(dust?24:4),0)}],{duration:(dust?265:420)+j%4*36,delay:j*5,easing:'ease-out'})
        .onfinish=()=>spark.remove();
    }
  }
  function skipRuins(){
    if(ruinsDone()&&pageId?.()==='rune-ruins')ruinRewards();
  }
  let finishFlight=null;
  function revealDig(run,i){
    // 存檔已提交。連點時先讓上一格到位，再找下一個落點。
    finishFlight?.();
    const sheet=globalThis.document?.querySelector('#overlay .ruinsSheet.digging');
    const done=!!run.awards.length;
    if(!sheet?.animate||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      if(done){play?.('coin');ruinRewards()}else runeRuins();
      return;
    }
    const find=s=>sheet.querySelector(s),active=()=>sheet.isConnected&&pageId?.()==='rune-ruins';
    const key=run.tiles[i],n=pairs(run,key),unlock=key==='keys',upgrade=key==='upgrades'&&n%2===0;
    const double=key==='doubles'&&n===2,full=key==='doubles'&&n>2;
    const tile=find(`[data-action="digRune:${i}"]`),mark=ruinMark(key);
    tile.disabled=true;
    tile.setAttribute('aria-label',tileLabel(i,key));
    tile.classList.add(key);
    tile.innerHTML=mark;
    tile.firstElementChild.animate([{transform:'translateY(7px) scale(.2)'},{transform:'translateY(-6px) scale(1.16)'},{transform:'none'}],260);
    ruinBurst(sheet,tile,true);
    const status=find('.ruinFeedback');
    status.textContent=full?ruinHint(run):'挖到'+tileNames[key]+'！';
    if(full)return;
    if(done){
      find('.ruinsGrid').inert=true;
      find('.ruinInfoButton').disabled=true;
      const gift=find('.rpEntry');
      if(gift)gift.disabled=true;
      const skip=find('.drawDismiss');
      skip.dataset.action='skipRuins';
      skip.textContent='跳過開箱';
    }
    const destination=unlock?`[data-lock="${n}"]`:`[data-pip="${key}-${n}"]`;
    // 連挖時箱子可能還在位移，先讓鎖孔停在最後位置。
    if(unlock)find('.ruinDisplay').classList.remove('doubling','upgrading');
    const [x,y]=ruinPoint(sheet,tile),[tx,ty]=ruinPoint(sheet,find(unlock?destination+' .lockFace':destination));
    const flight=document.createElement('div');
    flight.className='ruinFlight';
    flight.innerHTML=mark;
    sheet.append(flight);
    const bend=x>tx?-32:32;
    const pose=(u,v,s,r)=>`translate(${u-22}px,${v-22}px) scale(${s}) rotate(${r}deg)`;
    const path=[{transform:pose(x,y,.8,0),opacity:0},
      {transform:pose(x,y-12,1.24,-12),offset:.2,opacity:1},
      {transform:pose((x+tx)/2+bend,(y+ty)/2-15,1.14,16),offset:.58,opacity:1}];
    if(unlock){
      // 鑰匙斜向 41 度，對準孔心後插入。
      path.push({transform:pose(tx,ty-21,1,-41),offset:.84},{transform:pose(tx,ty-14,.86,-41)});
    }else path.push({transform:pose(tx,ty,.56,0)});
    const trip=flight.animate(path,{duration:460,easing:'ease-in-out',fill:'forwards'});
    if(upgrade||double)find('.frontBox .coffer').animate([{transform:'none'},{transform:'scale(1.08,.83)'}],{duration:135,delay:325,easing:'ease-in',fill:'forwards'});
    function land(){
      if(finishFlight!==land)return;
      finishFlight=null;
      trip.cancel();
      if(!active()){flight.remove();return}
      if(unlock){
        flight.style.translate=`${tx-22}px ${ty-22}px`;
        flight.classList.add('turning');
        flight.animate([{opacity:1,offset:.63},{opacity:0}],320).onfinish=()=>flight.remove();
      }else flight.remove();
      if(!unlock)find('.ruinsTally').innerHTML=ruinMeters(run);
      if(upgrade||double||unlock)find('.ruinsTitle').innerHTML=ruinStage(run,upgrade?'upgrading':double?'doubling':'');
      const target=find(destination);
      if(unlock)target.classList.add('justFreed');
      else target.animate([{scale:'.6'},{scale:'1.75'},{scale:'1'}],350);
      if(upgrade||double)ruinBurst(sheet,find('.ruinDisplay'));
      if(unlock)setTimeout(()=>{if(target.isConnected)ruinBurst(sheet,target.querySelector('.lockFace'))},260);
      status.textContent=ruinHint(run);
      play?.(upgrade||double?'level':unlock?'open':'coin');
      if(!done)return;
      setTimeout(()=>{
        if(!active())return;
        find('.ruinDisplay').classList.add('isOpen');
        ruinBurst(sheet,find('.frontBox'));
        play?.('coin');
        setTimeout(()=>{if(active())skipRuins()},725);
      },590);
    }
    finishFlight=trip.onfinish=land;
  }
  const ruinWallet=()=>`<div class="ruinsWallet"><span>${I(shovelIcon(modes[mode].tool))}${shovelName()} ${fmt(shovels())}</span><span>${I('gem')}寶石 ${fmt(data.gems)}</span></div>`;
  function ruinTabs(){
    return `<div class="ruinTabs">${entrances.map(id=>{
      const {tool}=modes[id],name=tool===147?'應許寶箱':'一般寶箱';
      return B('ruinMode:'+tool,I(shovelIcon(tool))+name,id===mode?'selected':'',name+(id===mode?'，已選取':''));
    }).join('')}</div>`;
  }
  function digChoices(repeat=false){
    return `<div class="drawActions">${[1,5].map(n=>btn('startRuins:'+n,
      '<b>'+(repeat?'再挖 ':'挖掘 ')+n+' 次</b><span>'+costText(priceFor(n))+'</span>',!repeat||n===5?'green':'')).join('')}</div>`;
  }
  function ruinRewards(){
    const run=data.ruins,mult=run.multiplier||1;
    const rewards=run.awards.filter((_,i)=>i%mult===0).map(uid=>{
      const r=itemOf(uid);
      return `<div>${gem(r)}<b>${title(r)}</b><small>${grades[r.grade]}　× ${mult}</small></div>`;
    }).join('');
    dialog('ruins-result','符文入庫！',`<div class="drawSource">${promised()?'應許遺跡':'符文遺跡'}</div>
      <div class="ruinsResult">${rewards}</div>
      ${ruinDisplay(run,'isOpen')}
      <div class="drawDetail"><b>${boxes[boxTier(run)]}寶箱 × ${boxCount(run)}　獎勵 × ${mult}</b>
        <small>已放入符文背包，共 ${run.awards.length} 枚</small></div>
      ${ruinWallet()}${digChoices(true)}${btn('runeRuins','返回遺跡','drawDismiss')}`,
      {cls:'drawPage ruinsSheet',close:'runeRuins'});
  }
  function ruinEntrance(){
    // 單箱置於石台，左右火盆為同一組裝飾，不與可挖的盤面混用。
    const brazier=`<g stroke="#291827" stroke-width="3.5" stroke-linejoin="round">
      <path d="M-10 7H10L14 69H-14Z" fill="#63547f"/>
      <path d="M-4 26H4V57H-4Z" stroke="none" fill="#3b3056"/>
      <path d="M-18 66H18L22 79H-22Z" fill="#9786ad"/>
      <path d="M-16 66H16" stroke="#e5ccba" stroke-width="3"/>
      <path d="M-15 0Q-26 -12 -13 -31Q-15 -19 -9 -19Q-11 -32 4 -49Q0 -34 11 -28Q16 -23 14 -15Q18 -17 20 -23Q23 -2 11 2Z" fill="#ff8025"/>
      <path d="M-9 1Q-13 -8 -5 -16L-4 -9Q1 -17 1 -28Q15 -9 9 1Z" fill="#fff89c" stroke="none"/>
      <path d="M-21 0H21Q15 17 6 17H-6Q-15 17 -21 0Z" fill="#af5629"/>
      <rect x="-23" y="-5" width="46" height="9" rx="3" fill="#ffc449"/>
      <path d="M-19 -2H14M-6 8L0 14 6 8" fill="none" stroke="#fff7b0" stroke-width="2.5"/>
    </g>`;
    return `<div class="ruinEntrance" aria-hidden="true">
      <svg viewBox="0 0 332 238" stroke-linecap="round">
        <g transform="translate(35 101)">${brazier}</g><g transform="translate(297 101)">${brazier}</g>
        <ellipse cx="166" cy="210" rx="159" ry="21" fill="#1b0e2d80"/>
        <g stroke="#26162c" stroke-width="4" stroke-linejoin="round">
          <path d="M49 150H283L321 185V202L290 217H42L11 202V185Z" fill="#554366"/>
          <path d="M11 185 51 200H281L321 185 288 148H44Z" fill="#baa4b3"/>
          <path d="M27 184 59 193H273L305 184 283 155H49Z" fill="#81728e" stroke="#ffdda3" stroke-width="3"/>
          <path d="M11 187 51 202H281L321 187M50 201V216M282 201V216M106 201V216M226 201V216" fill="none"/>
          <path d="M54 207H97M113 207H218M235 207H274" stroke="#a286a4" stroke-width="3"/>
          <path d="M140 201 166 191 192 201 166 222Z" fill="#f5ae42"/>
          <path d="M155 203 166 198 177 203 166 213Z" fill="#4ad7cf" stroke-width="2.5"/>
        </g>
      </svg>
      ${ruinCoffer(0)}
    </div>`;
  }
  function ruinsInfo(){
    if(pageId&&pageId()!=='rune-ruins')return;
    finishFlight?.();
    const {gemPrice,boxes:tiers}=modes[mode];
    const percent=(n,total)=>Number((100*n/total).toFixed(2))+'%';
    const total=tiers.reduce((n,groups)=>n+sumWeights(groups),0);
    dialog('ruins-info',promised()?'應許遺跡':'符文遺跡',`
      <p>中途離開，回來可繼續挖掘。</p>
      <div class="ruinsGuide">
        <span>${ruinMark('keys')}鑰匙</span><b>每把解一道鎖，集滿兩把開箱</b>
        <span>${ruinMark('upgrades')}升階</span><b>每兩個升一階，最多升兩階</b>
        <span>${ruinMark('doubles')}加倍</span><b>集滿兩個，可開兩個寶箱</b>
      </div>
      <b>開箱機率（不含保底）</b>
      <div class="ruinsPreview">${boxes.map((box,i)=>{
        const groups=tiers[i],sum=sumWeights(groups);
        return `<div>${ruinCoffer(i,0,false)}<b>${box} ${percent(sum,total)}</b>${groups.map((g,k)=>
          `<small>${grades[i+k]} ${percent(g.weight,sum)}</small>`).join('')}</div>`;
      }).join('')}</div>
      <div class="ruinNotes">
        <b>挖掘 5 次只玩一盤，每箱獎勵 ×5</b>
        <p>${shovelName()}每缺 1 把，可用 ${gemPrice} 寶石代替。</p>
      </div>
      ${btn('runeRuins','知道了','green')}`,{cls:'ruinsRules',close:'runeRuins'});
  }
  function runeRuins(){
    if(!runeReady())return;
    quote=null;
    const run=ruinsPending()?data.ruins:null;
    if(run)mode=run.mode??1;
    const packs=runePackEntry?.()??'';
    const body=run?ruinBoard(run)+packs:`${ruinTabs()}<div class="ruinSupplies">${ruinWallet()}${packs}</div>${ruinEntrance()}
      <div class="drawDetail"><b>${I('ruinKey')} ${promised()?'主武器・流星符文':'找到兩把鑰匙，開箱拿符文'}</b></div>${digChoices()}`;
    const back=btn('activities','返回活動','drawDismiss');
    const controls=canAutoDig()?`<div class="pair">${back}${btn('autoDig','自動挖掘','green mini')}</div>`:back;
    dialog('rune-ruins',promised()?'應許遺跡':'符文遺跡',`${B('ruinsInfo','!','round ruinInfoButton','查看遺跡玩法與開箱機率')}${body}
      ${controls}`,{cls:'drawPage ruinsSheet '+(promised()?'promised ':'')+(run?'digging':'atEntrance'),close:'activities'});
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
  // 所有難度共用。舊版只留首勝收據和通關紀錄，無法回推失敗或退出次數。
  function caveAccess(d,day,claim){
    const capacity=ACORN_TABLES.challenges.access.caveDaily+(window.OfferLedger?.active(d,platform,123)?OfferLedger.caveBonus():0);
    const ledger=d.caveEntry;
    const used=ledger?.day===day?ledger.used:Number(platform.claimed(claim)||d.trail?.some(r=>r.day===day)||false);
    return {capacity,used,remaining:ledger?.day>day?0:Math.max(0,capacity-used)};
  }
  const validLevel=(n,limit)=>Number.isInteger(n)&&n>=1&&n<=limit;
  // 舊檔只保留最近七筆通關紀錄，還沒有難度欄位的紀錄一律視為第 1 階。
  function clearedLevel(d){
    return d.caveCleared??(d.trail??[]).reduce((best,r)=>{
      const level=r.level??1;
      return validLevel(level,caveCap)?Math.max(best,level):best;
    },0);
  }
  data.caveCleared=clearedLevel(data);
  const caveLimit=()=>Math.min(caveCap,clearedLevel(data)+1);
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
  function caveRoute(level){
    const day=platform.clock.day(),d=new Date(day+'T00:00:00');
    const start=+d,end=d.setDate(d.getDate()+1);
    const seed=Math.floor(Date.parse(day)/86400000);
    const claim=daily.id+'-'+day;
    return {...caveStats(level),...caveAccess(data,day,claim),name:'金幣洞窟 · 難度 '+level,goldCave:true,
      seed,startTime:start,endTime:end,day,claim};
  }
  const today=()=>caveRoute(caveLimit());
  function dailyPage(){
    const limit=caveLimit();
    caveLevel=limit;
    const t=caveRoute(caveLevel),done=platform.claimed(t.claim);
    const arrow=(step,label)=>B('caveStep:'+step,I('arrow'),'caveArrow',label,!validLevel(t.level+step,limit));
    dialog('daily','金幣洞窟',`<div class="drawSource" data-entry-day="${t.day}">洞窟入場券
      <span class="entryTicket" data-ticket="caveTicket" title="金幣洞窟入場券" aria-label="持有 ${t.remaining} 張">${I('caveTicket')}${t.remaining}</span></div>
      <div class="caveCart">${I('goldCart')}</div>
      <div class="caveDial">
        <div class="caveSelect">${arrow(-1,'降低難度')}<b>難度 <output for="caveLevel">${t.level}</output></b>${arrow(1,'提高難度')}</div>
        <input id="caveLevel" aria-label="洞窟難度" type="range" min="1" max="${limit}" step="1" value="${t.level}"${limit===1?' disabled':''}>
        <div class="cavePower">${I('shield')}建議通關戰力 <strong data-cave-power>${fmt(t.suggestPower)}</strong></div>
      </div>
      <div class="caveReward"><b>${done?'今日首勝已領取':'今日首勝獎勵'}</b>
        <div>${I('coin')}<span data-cave-gold>${fmt(t.gold)}</span>　${I('gem')}${fmt(t.gems)}</div>
        <small>${done?'本階獎勵預覽，明日可再領':'所有難度共用，每日午夜重置'}</small></div>
      <div class="drawDetail"><b>擊退四波敵人，再打倒洞窟首領</b>
        <small><span data-cave-best>${caveBest(t.day,t.level)}</span><span>每日補至 ${t.capacity} 張，退出不退券</span></small></div>
      ${btn('depart',!t.remaining?'今日入場券已用完':(done?'再挑戰':'挑戰')+
        '<span class="ticketCost" aria-label="消耗 1 張金幣洞窟入場券">'+I('caveTicket')+' × 1</span>','green caveStart',!t.remaining)}`,
      {cls:'drawPage caveSheet',close:'events'});
    const slider=document.getElementById('caveLevel');
    slider.addEventListener('input',()=>selectLevel(slider.valueAsNumber));
    slider.style.setProperty('--fill',caveFill(t.level,limit));
  }
  const caveFill=(n,limit)=>limit===1?'0%':100*(n-1)/(limit-1)+'%';
  function selectLevel(level){
    const limit=caveLimit();
    if((pageId&&pageId()!=='daily')||!validLevel(level,limit))return;
    const sheet=document.querySelector('#overlay .caveSheet');
    if(!sheet)return;
    caveLevel=level;
    // 拖曳或連點時保持焦點，不重建整張副本頁。
    const slider=sheet.querySelector('#caveLevel');
    slider.value=level;
    slider.style.setProperty('--fill',caveFill(level,limit));
    sheet.querySelector('output').value=level;
    sheet.querySelector('[data-cave-power]').textContent=fmt(caveLevels[level-1].suggestPower);
    sheet.querySelector('[data-cave-best]').textContent=caveBest(platform.clock.day(),level);
    sheet.querySelector('[data-cave-gold]').textContent=fmt(caveStats(level).gold);
    sheet.querySelector('[data-action="caveStep:-1"]').disabled=level===1;
    sheet.querySelector('[data-action="caveStep:1"]').disabled=level===limit;
  }
  function caveStep(step){
    if(step===-1||step===1)selectLevel(caveLevel+step);
  }
  function depart(){
    const limit=caveLimit(),level=caveLevel??limit;
    if((pageId&&pageId()!=='daily')||!validLevel(level,limit))return;
    const route=caveRoute(level);
    if(!route.remaining)return notice('今日洞窟入場券已用完。');
    if(!platform.transact({},{mutate:d=>{
      const access=caveAccess(d,route.day,route.claim);
      if(!access.remaining||route.day!==platform.clock.day())return false;
      d.caveEntry={day:route.day,used:access.used+1};
      taskEvent?.(d,'cave');
    }}))return notice('未能儲存進度，請重新進入洞窟。');
    fight(0,true,route);
  }
  function finish(t,s,quit){
    const active=platform.event({start:t.startTime,end:t.endTime}).active;
    const claimed=platform.claimed(t.claim);
    let message=quit?'已退出，未計入紀錄':'挑戰失敗，再試一次！';
    if(s.win&&!quit&&validLevel(t.level,caveLimit())){
      if(!active)message='已過午夜，請重新挑戰金幣洞窟。';
      else {
        const recorded=platform.transact(claimed?{}:{gold:t.gold,gems:t.gems},{
          claimId:claimed?undefined:t.claim,
          mutate:d=>{
            d.caveCleared=Math.max(clearedLevel(d),t.level);
            taskKills?.(d,s);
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
  return {stats,sources,today,name:()=>current().name,finish,runeReady,ruinsDone,ruinsPending,battleDrop,addRune,gem,receipt,lootDetail,commands:{
    camp,daily:dailyPage,caveStep,hero:i=>select(i,true),rune:i=>wearRune(i,true),depart,
    rosterHero:()=>roster(),rosterRune:()=>{filter=0;runePage()},
    seeHero:roster,seeRune:uid=>{
      if(itemOf(uid))runePage(previewUid===uid&&pageId?.()==='roster-rune'?0:uid);
    },
    runeFilter:i=>{if(Number.isInteger(i)&&i>=0&&i<=pools.length){filter=i;runePage()}},
    wearHero:select,wearRune,upgradeHero:upgrade,runeRuins,ruinMode,ruinsInfo,startRuins,payRuins,cancelRuins,digRune,autoDig,skipRuins
  }};
};
