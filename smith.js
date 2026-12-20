'use strict';
window.createSmith=({data,I,B,btn,dialog,notice,commitChange,play},currentPage)=>{
  const {slots,grades,smithCount:need}=ACORN_TABLES.equipment;
  // 裝備箱與戰役掉落提供精良或星耀。合成只挑精良備品，不以欄位順序推斷穿戴。
  let selection=null;
  function groups(d){
    const worn=new Set(d.gearWorn),rows=slots.map(({id,name,stat},slot)=>({id,name,stat,slot,ids:[]}));
    for(const item of d.gearItems){
      if(item.grade===1&&item.source!=='legacy'&&!worn.has(item.id))rows[item.slot].ids.push(item.id);
    }
    for(const r of rows)r.ids.sort((a,b)=>a-b);
    return rows.sort((a,b)=>b.ids.length-a.ids.length||a.slot-b.slot);
  }
  function workshop(){
    selection=null;
    const list=groups(data).map(({id,name,ids,slot})=>{
      const ready=ids.length>=need;
      return B('smithPick:'+(ids[0]||-(slot+1)),
        `${I(id)}<span>${name}<small>${grades[1]}備品　${ids.length} / ${need}</small></span>
        <b>${ready?'合成 ›':'差 '+(need-ids.length)+' 件'}</b>`,
        'row smithGroup',name+'，已有 '+ids.length+' 件，需 '+need+' 件'+(ready?'，預覽合成':''),!ready);
    }).join('');
    dialog('smith','鐵匠鋪',`
      <div class="smithBanner">${I('acorn')} ${grades[1]} × ${need}　→　${I('star')} ${grades[2]} × 1</div>
      <div class="rows">${list}</div>
      <small>同部位備品才能合成，保留穿戴中及原有裝備。</small>`,
      {close:'equip',cls:'smithShop'});
  }
  function pick(first){
    if(currentPage()!=='smith')return;
    const row=groups(data).find(r=>r.ids[0]===first&&r.ids.length>=need);
    if(!row)return;
    const {slot,id,name,stat,ids}=row;
    const result=window.GrowthMath.pieceStats(2,data.gear[slot],stat);
    const gain=result.amount-window.GrowthMath.pieceStats(1,data.gear[slot],stat).amount;
    selection={slot,ids:ids.slice(0,need)};
    const materials=selection.ids.map(n=>`<span>${I(id)}<small>#${n}</small></span>`).join('');
    dialog('smith-confirm','確認合成',`
      <div class="smithRecipe"><b>消耗 ${need} 件${grades[1]}${name}</b>
        <div class="smithInputs">${materials}</div>
        <div class="smithOutput">${I('star')} ${grades[2]}${name}
          <small>穿戴後${stat==='atk'?'攻擊':'生命'} +${gain}（比${grades[1]}），另加 ${result.bonusPct}%</small></div>
      </div>
      <p>這批備品會消失，合成後無法復原。</p>
      <div class="pair">${btn('smith','取消','green')}${btn('smithFuse','確認合成')}</div>`,
      {close:'smith'});
  }
  function fuse(){
    if(currentPage()!=='smith-confirm'||!selection)return;
    const {slot,ids}=selection,parts=new Set(ids);
    const valid=d=>parts.size===need&&groups(d).some(r=>r.slot===slot&&ids.every(id=>r.ids.includes(id)));
    if(!valid(data)){workshop();notice('備品已變更，請重新選擇。');return}
    const result=data.gearNext;
    if(!commitChange(d=>{
      if(!valid(d)||d.gearNext!==result)return false;
      d.gearItems=d.gearItems.filter(item=>!parts.has(item.id));
      d.gearItems.push({id:d.gearNext++,slot,grade:2,source:'smith'});
      d.weekFuse++;
    }))return;
    selection=null;
    const {id,name}=slots[slot];
    play('level');
    dialog('smith-result','合成成功',`
      <div class="prize">${I(id)}</div>
      <strong>${grades[2]}${name}</strong>
      <p>已放入備品 · 編號 ${result}<br>可在裝備頁選取並替換。</p>
      ${btn('equip','回裝備','green')}`,{close:'smith'});
  }
  return {ready:()=>groups(data).some(row=>row.ids.length>=need),commands:{smith:workshop,smithPick:pick,smithFuse:fuse}};
};
