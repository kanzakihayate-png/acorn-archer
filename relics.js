/* 聖物模型。資料只放星級、碎片和聖物之心，圖鑑順序和套裝效果隨時重算。 */
'use strict';
window.RelicMath=(()=>{
  const {items,sets}=window.ACORN_TABLES.relics;
  const byId=new Map(items.map(item=>[String(item.id),item]));
  const lookup=id=>typeof id==='number'||typeof id==='string'?byId.get(String(id)):undefined;
  const universalGrades=[...new Set(items.filter(i=>i.universal).map(i=>i.grade))];
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  function init(data){
    if(data.relics===undefined)data.relics=Object.fromEntries(items.map(i=>[i.id,{stars:-1,shards:0}]));
    if(data.relicUniversal===undefined)data.relicUniversal=Object.fromEntries(universalGrades.map(q=>[q,0]));
    if(data.relicHearts===undefined)data.relicHearts=0;
    return data;
  }
  function valid(data){
    if(!record(data))return false;
    const {relics,relicUniversal,relicHearts}=data;
    if(relics===undefined&&relicUniversal===undefined&&relicHearts===undefined)return true;
    if(!record(relics)||!record(relicUniversal)||!count(relicHearts)||
      Object.keys(relics).length!==items.length||Object.keys(relicUniversal).length!==universalGrades.length)return false;
    return universalGrades.every(q=>Object.hasOwn(relicUniversal,q)&&count(relicUniversal[q]))&&items.every(item=>{
      const r=relics[item.id];
      return Object.hasOwn(relics,item.id)&&record(r)&&Object.keys(r).length===2&&
        count(r.shards)&&Number.isInteger(r.stars)&&r.stars>=-1&&r.stars<item.levels.length;
    });
  }
  function add(data,id,amount=1){
    const item=lookup(id);
    if(!item||!count(amount)||amount===0)return false;
    init(data);
    const r=data.relics[item.id];
    if(!count(r.shards+amount))return false;
    r.shards+=amount;
    return true;
  }
  function payment(data,id){
    const item=lookup(id),r=item&&data.relics?.[item.id];
    if(!r||r.stars>=item.levels.length-1)return;
    const cost=r.stars<0?item.activate:item.levels[r.stars].cost;
    // 啟動只收本件碎片。升星暫按先扣本件，差額用同階通用碎片一比一抵扣。
    const own=Math.min(cost,r.shards),common=cost-own;
    if(common&&(r.stars<0||!item.universal||!(data.relicUniversal[item.grade]>=common)))return;
    return {r,grade:item.grade,own,common};
  }
  function ready(data,id){return !!payment(data,id)}
  function upgrade(data,id){
    const bill=payment(data,id);
    if(!bill)return false;
    const {r,grade,own,common}=bill;
    r.shards-=own;
    if(common)data.relicUniversal[grade]-=common;
    r.stars++;
    return true;
  }
  function salvageValue(data){
    let hearts=0;
    for(const item of items){
      const r=data.relics?.[item.id];
      if(r?.stars===item.levels.length-1)hearts+=r.shards*item.breakValue;
    }
    return hearts;
  }
  function salvage(data){
    const hearts=salvageValue(data);
    if(!hearts||!count(data.relicHearts+hearts))return false;
    for(const item of items){
      const r=data.relics[item.id];
      if(r.stars===item.levels.length-1)r.shards=0;
    }
    data.relicHearts+=hearts;
    return true;
  }
  function exchange(data,id,amount=1){
    const item=lookup(id);
    if(!item?.price||!count(amount)||!amount)return false;
    const cost=item.price*amount;
    if(!count(cost)||!(data.relicHearts>=cost)||!add(data,id,amount))return false;
    data.relicHearts-=cost;
    return true;
  }
  function setTier(data,set){
    const minStar=Math.min(...set.members.map(id=>data.relics?.[id]?.stars??-1));
    return Math.floor(minStar/3);
  }
  function bonus(data){
    let atk=0,hp=0,atkPct=0,hpPct=0;
    const special={};
    for(const item of items){
      const level=item.levels[data.relics?.[item.id]?.stars];
      if(!level)continue;
      atk+=level.atk;hp+=level.hp;
      for(const [key,value] of Object.entries(level.special)){
        if(key==='Attack%')atkPct+=value;
        else if(key==='HPMax%')hpPct+=value;
        else special[key]=(special[key]||0)+value;
      }
    }
    for(const set of sets){
      const level=set.levels[setTier(data,set)];
      if(level){atkPct+=level.atkPct;hpPct+=level.hpPct}
    }
    return {atk,hp,atkPct,hpPct,special};
  }
  // 以原主表列序重播兩輪圖鑑的 .NET 排序：已啟動優先、再比品質。
  // 同階未設 ID 次序。54 項的三數中位分割與短段插入排序會交換相同鍵的位置。
  function order(data){
    const list=items.slice();
    const active=item=>Number(data.relics?.[item.id]?.stars>=0);
    const compare=(a,b)=>active(b)-active(a)||b.grade-a.grade;
    function swap(i,j){[list[i],list[j]]=[list[j],list[i]]}
    function pair(i,j){if(compare(list[i],list[j])>0)swap(i,j)}
    function sort(lo,hi){
      if(hi<=lo)return;
      if(hi-lo===1)return pair(lo,hi);
      const mid=(lo+hi)>>1;
      if(hi-lo<16&&hi-lo>2){
        for(let i=lo+1;i<=hi;i++){
          const value=list[i];
          let j=i;
          while(j>lo&&compare(value,list[j-1])<0){list[j]=list[j-1];j--}
          list[j]=value;
        }
        return;
      }
      pair(lo,mid);pair(lo,hi);pair(mid,hi);
      if(hi-lo===2)return;
      const pivot=list[mid];
      swap(mid,hi-1);
      let i=lo,j=hi-1;
      for(;;){
        do{i++}while(compare(list[i],pivot)<0);
        do{j--}while(compare(list[j],pivot)>0);
        if(i>=j)break;
        swap(i,j);
      }
      swap(i,hi-1);
      sort(lo,i-1);sort(i+1,hi);
    }
    sort(0,list.length-1);
    return list;
  }
  return {init,valid,add,ready,upgrade,salvageValue,salvage,exchange,setTier,bonus,order};
})();
