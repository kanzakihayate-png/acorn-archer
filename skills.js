/* 各池不放回抽選。卡面與判定共用技能 ID。 */
(()=>{
 'use strict';
 const {perks,companions,requires,gift,effects,events:templates,research}=window.ACORN_TABLES.skills;
 const ids=companions.map(p=>p.id),extra=gift.cards;
 // 卡面與戰鬥共用一份效果數值。少量詞用中文數字，未列出的數值維持阿拉伯數字。
 const digits='零一兩三四五六七八九';
 function describe(row){
   const desc=row.desc.replace(/\{([a-zA-Z]+)(:zh)?\}/g,(_,key,zh)=>{
     const value=effects[row.id][key];
     if(!zh)return String(value);
     return key==='every'&&value===2?'二':digits[value]??String(value);
   });
   return {...row,desc};
 }
 const events=Object.fromEntries(Object.entries(templates).map(([name,rows])=>[name,rows.map(describe)]));
 window.PERKS=perks.map(describe);
 const prerequisites=new Map(requires.map(({id,mode,cards})=>[id,owned=>
   mode==='all'?cards.every(id=>owned.has(id)):cards.some(id=>owned.has(id))]));
 const eligible=(p,owned)=>!owned.has(p.id)&&(!prerequisites.has(p.id)||prerequisites.get(p.id)(owned));
 const weight=(p,kind)=>p.weight*(kind==='gift'&&extra.includes(p.id)?gift.multiplier:1);
 function draw(kind,owned,rng,first,revise=[]){
   const used=new Set(revise);
   const {blessing}=events;
   if(kind==='blessing'){
     const boost=blessing[1+Math.floor(rng()*(blessing.length-1))];
     const spread=ACORN_TABLES.skills.healSpread;
     if(!spread)return [blessing[0],boost];
     const pct=effects.heal.healPct-spread+Math.floor(rng()*(2*spread+1));
     return [{...blessing[0],healPct:pct/100,desc:templates.blessing[0].desc.replace('{healPct}',pct)},boost];
   }
   if(kind==='door'||kind==='bargain')return events[kind].slice();
   let pool=PERKS.filter(p=>eligible(p,owned));
   const result=[];
   const slots=kind==='gift'?gift.slots:3;
   while(result.length<slots&&pool.length){
     // 首升先保障夥伴。每一格優先抽新卡，該池用盡才允許上輪的卡重新出現。
     const pets=first&&!result.length?pool.filter(p=>ids.includes(p.id)):[];
     const eligibleNow=pets.length?pets:pool;
     const fresh=eligibleNow.filter(p=>!used.has(p.id));
     const from=fresh.length?fresh:eligibleNow;
     const w=p=>weight(p,kind);
     let r=rng()*from.reduce((sum,p)=>sum+w(p),0);
     const found=from.find(p=>(r-=w(p))<0)||from.at(-1);
     result.push(found);pool=pool.filter(p=>p.id!==found.id);
   }
   return result.length?result:[blessing[0],blessing[3]];
 }
 const decline={id:'decline',name:'婉拒',icon:'leaf',desc:''};
 const researchById=new Map([...(research?.perks??[]),decline].map(card=>[card.id,card]));
 const researchPool={opening:'InitBaseGroup',level:'BaseGroup',gift:'Treasure',bargain:'ContractDevil'};
 const researchSlots={opening:3,level:3,gift:2,bargain:1};
 function weighted(rows,weightOf,rng){
   let cursor=rng()*rows.reduce((total,row)=>total+weightOf(row),0);
   return rows.find(row=>(cursor-=weightOf(row))<0)||rows.at(-1);
 }
 function restoreResearch(kind,card){
   if(kind==='door'||kind==='blessing')return card;
   const id=card.id;
   if(id==='decline')return kind==='bargain'?decline:null;
   const pool=research?.pools[researchPool[kind]];
   if(!pool||!Object.hasOwn(pool.cards,id))return null;
   const option=researchById.get(id);
   if(!option)return null;
   return kind==='bargain'?{...option,contractPct:research.contractHealthPct[option.quality]}:option;
 }
 function contractCost(card,maxHp){
   return Math.min(maxHp-1,Math.round(maxHp*card.contractPct/100));
 }
 // 觀察到的進階條件包含兩種欄位。植物、旋轉球有 RealFlag，元素分支在 SkillFlag。
 // UnlockStage 暫按帳號已通過的普通章節處理，重打第一章仍可使用已解鎖系列。
 function available(card,owned,{clearedStage=0,counts={}}={}){
   if((card.unlockStage||0)>clearedStage)return false;
   if((counts[card.id]??Number(owned.has(card.id)))>=(card.maxCount??1))return false;
   if(!card.needFlag)return true;
   for(const id of owned){
     const prev=researchById.get(id);
     if(prev?.realFlag?.includes(card.needFlag)||prev?.skillFlag?.includes(card.needFlag))return true;
   }
   return false;
 }
 function drawResearch(kind,owned,rng,revise=[],progress){
   if(kind==='door')return draw(kind,owned,rng,false,revise);
   if(kind==='blessing'){
     const [heal,blessing]=draw(kind,owned,rng,false,revise);
     return [blessing,heal];
   }
   const pool=research?.pools[researchPool[kind]],slots=researchSlots[kind];
   if(!pool||!slots)return [];
   const byGrade=new Map();
   for(const [id,poolWeight] of Object.entries(pool.cards)){
     const card=researchById.get(id),quality=card.quality;
     if(!available(card,owned,progress))continue;
     if(!byGrade.has(quality))byGrade.set(quality,[]);
     byGrade.get(quality).push({card,poolWeight});
   }
   const tiers=[...byGrade].sort(([a],[b])=>a-b);
   const fullTiers=tiers.filter(([,rows])=>rows.length>=slots);
   if(!fullTiers.length)return kind==='bargain'?[decline]:[];
   const [quality,baseChoices]=weighted(fullTiers,
     ([quality,rows])=>pool.weights?.[quality]??rows.reduce((total,row)=>total+row.poolWeight,0),rng);
   // 62401 的 LevelUpSkillUpRate% 有配表依據。原作加成算法未證實，暫在原品質抽選後
   // 整排判定一次，最多升一階。沒有加成或下一階湊不滿時不消耗額外亂數。
   const rate=kind==='level'?progress?.levelUpSkillUpRatePct:0;
   const next=rate>0?byGrade.get(quality+1):undefined;
   const choices=next?.length>=slots&&rng()<rate/100?next:baseChoices;
   const remaining=choices.slice(),selected=[],used=new Set(revise);
   while(selected.length<slots){
     const fresh=remaining.filter(({card})=>!used.has(card.id));
     const chosen=weighted(fresh.length?fresh:remaining,row=>row.poolWeight,rng);
     remaining.splice(remaining.indexOf(chosen),1);
     selected.push(restoreResearch(kind,chosen.card));
   }
   return kind==='bargain'?[...selected,decline]:selected;
 }
 window.Forest.cards={draw,drawResearch,available,researchById,restoreResearch,contractCost,ids,extra,eligible,weight,effects,events};
})();
