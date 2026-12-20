'use strict';
window.createSmith=({data,I,B,btn,dialog,notice,commitChange,play,taskEvent},currentPage)=>{
  const {slots,grades,smithCount:need}=ACORN_TABLES.equipment;
  // 只列本作可用的精良備品。預覽與寫入都重新排除穿戴中及原始裝備。
  function groups(d){
    const worn=new Set(d.gearWorn),rows=slots.map(({id,name,stat},slot)=>({id,name,stat,slot,ids:[]}));
    for(const item of d.gearItems){
      if(item.grade===1&&item.source!=='legacy'&&!worn.has(item.id))rows[item.slot].ids.push(item.id);
    }
    for(const row of rows)row.ids.sort((a,b)=>a-b);
    return rows.sort((a,b)=>b.ids.length-a.ids.length||a.slot-b.slot);
  }
  const orders=['可合成優先','依部位','最新取得'];
  let chosen=[],filter=0,order=0,filterOpen=false,pending=null;
  const art=(slot,grade)=>`<span class="smithPiece gro-q${grade}">${I(slots[slot].id)}</span>`;
  const slotOf=(rows,id)=>rows.find(row=>row.ids.includes(id));
  const visible=rows=>rows.filter(r=>!filter||r.slot===filter-1);
  function gainText(slot){
    const {stat}=slots[slot],value=grade=>GrowthMath.pieceStats(grade,data.gear[slot],stat);
    const result=value(2),gain=result.amount-value(1).amount;
    return `${stat==='atk'?'攻擊':'生命'} +${gain}（比${grades[1]}），另加 ${result.bonusPct}%`;
  }
  function workshop(){
    chosen=[];pending=null;filter=0;order=0;filterOpen=false;
    draw();
  }
  const offset=()=>window.document?.querySelector('#overlay .smithGrid')?.scrollTop||0;
  let returnTop=0;
  function draw(top=offset()){
    const rows=visible(groups(data)),main=slotOf(rows,chosen[0]);
    const full=chosen.length===need,ready=rows.some(r=>r.ids.length>=need);
    const inventory=rows.flatMap(row=>row.ids.map(id=>({row,id})));
    if(order===1)inventory.sort((a,b)=>a.row.slot-b.row.slot);
    if(order===2)inventory.sort((a,b)=>b.id-a.id);
    const tiles=inventory.map(({row,id})=>{
      const index=chosen.indexOf(id),picked=index!==-1;
      const state=picked?(index?'材料':'主裝'):row.name;
      const badge=picked?I('check'):row.ids.length>=need?'<i>↑</i>':'';
      return B('smithPick:'+id,art(row.slot,1)+badge+'<b>'+state+'</b>',
        'smithItem'+(picked?' picked':''),row.name+' #'+id+(picked?'，取消選取':'，選取'));
    }).join('');
    const inputs=Array.from({length:need},(_,i)=>{
      const id=chosen[i],label=i?'材料':'主裝';
      return id?B('smithOut:'+i,art(main.slot,1)+'<small>'+label+'</small>','smithIn','取下'+label+' #'+id):
        `<div class="smithIn"><span class="smithVacant">+</span><small>${label}</small></div>`;
    }).join('');
    const bubble=!main?(inventory.length?'選一件精良備品，<br>我來幫你配材料！':'帶三件同部位的精良備品來，<br>我能合成星耀裝備！'):
      full?`<b>${grades[2]}${main.name}</b><small>${gainText(main.slot)}</small>`:
      `還差 ${need-chosen.length} 件${grades[1]}${main.name}，<br>就能合成${grades[2]}！`;
    const filters=`<div class="smithFilters">${['全部',...slots.map(s=>s.name)].map((label,i)=>
      B('smithFilter:'+i,i?I(slots[i-1].id):label,i===filter?'active':'',label)).join('')}</div>`;
    dialog('smith','鐵匠鋪',`
      ${B('smithGuide','!','round smithHelp','合成說明')}
      <div class="smithScene">
        <div class="smithSpeech">${bubble}</div>
        <div class="smithTarget${main?' forged':''}">${main?art(main.slot,2):I('star')}</div>
      </div>
      <div class="smithBench">
        <div class="smithInputs">${inputs}</div>
        <div class="smithActions">${btn('smithQuick','一鍵合成','',!ready)}${btn('smithPreview','合成','green',!full)}</div>
      </div>
      <div class="smithTools"><b>備品 <em>${inventory.length}</em></b>
        ${B('smithOrder',orders[order],'','排序，'+orders[order])}
        ${B('smithFilters',(filter?slots[filter-1].name:'篩選')+(filterOpen?' ▴':' ▾'),filter?'active':'','篩選部位')}</div>
      ${filterOpen?filters:''}
      <div class="smithGrid" data-scroll>${tiles||`<div class="smithEmpty">${I('bag')}<b>${filter?'沒有此部位的精良備品':'目前沒有精良備品'}</b>
        <small>挑戰戰役或開啟裝備箱即可取得</small></div>`}</div>`,
      {close:'equip',cls:'drawPage smithShop'});
    const grid=window.document?.querySelector('#overlay .smithGrid');
    if(grid&&top)grid.scrollTop=top;
  }
  function pick(id){
    if(currentPage()!=='smith')return;
    const row=slotOf(visible(groups(data)),id);
    if(!row)return;
    const index=chosen.indexOf(id);
    if(index!==-1)return takeOut(index);
    if(!row.ids.includes(chosen[0])){
      chosen=[id,...row.ids.filter(n=>n!==id).slice(0,need-1)];
    }else if(chosen.length<need)chosen.push(id);
    else chosen[need-1]=id;
    draw();
  }
  function takeOut(i){
    if(currentPage()!=='smith'||!chosen[i])return;
    if(i===0)chosen=[];else chosen.splice(i,1);
    draw();
  }
  function guide(){
    if(currentPage()!=='smith')return;
    returnTop=offset();
    dialog('smith-guide','合成說明',`<div class="smithExample">${art(0,1)} × ${need} ${I('arrow')} ${art(0,2)}</div>
      <p>選一件精良備品當主裝，鐵匠會配上同部位的材料。點選材料可取下，點主裝可清空。</p>
      <p>一鍵合成會列出目前篩選範圍內的所有組合。確認後才會消耗備品。</p>
      <small>穿戴中與初始裝備不參與合成。強化等級保留在部位上。</small>
      ${btn('smithBack','知道了','green')}`,{close:'smithBack',cls:'smithGuide'});
  }
  function preview(all){
    if(currentPage()!=='smith')return;
    const rows=visible(groups(data)),plans=[];
    if(all){
      for(const {slot,ids} of rows)for(let i=0;i+need<=ids.length;i+=need){
        plans.push({slot,ids:ids.slice(i,i+need)});
      }
    }else{
      const row=slotOf(rows,chosen[0]);
      if(!row||chosen.length!==need||!chosen.every(id=>row.ids.includes(id)))return;
      plans.push({slot:row.slot,ids:chosen.slice()});
    }
    if(!plans.length)return;
    pending={plans,next:data.gearNext};
    const recipes=plans.map(({slot,ids})=>`<div class="smithRecipe">
      <div class="smithInputs">${ids.map(id=>`<span>${art(slot,1)}<small>#${id}</small></span>`).join('')}</div>
      <div class="smithOutput">${art(slot,2)}<div>${grades[2]}${slots[slot].name}<small>穿戴後${gainText(slot)}</small></div></div>
    </div>`).join('');
    returnTop=offset();
    dialog('smith-confirm','確認合成',`<b>消耗 ${plans.length*need} 件${grades[1]}備品，獲得 ${plans.length} 件${grades[2]}裝備</b>
      <div class="smithPlans" data-scroll>${recipes}</div>
      <small>確認後，這些備品將無法復原。</small>
      <div class="pair">${btn('smith','取消')}${btn('smithFuse','確認合成','green')}</div>`,
      {close:'smith',cls:'smithConfirm'});
  }
  function fuse(){
    if(currentPage()!=='smith-confirm'||!pending)return;
    const {plans,next}=pending,parts=new Set(plans.flatMap(p=>p.ids));
    const valid=d=>{
      if(d.gearNext!==next||parts.size!==plans.length*need)return false;
      const eligible=new Map(groups(d).map(row=>[row.slot,new Set(row.ids)]));
      return plans.every(({slot,ids})=>ids.length===need&&ids.every(id=>eligible.get(slot)?.has(id)));
    };
    if(!valid(data)){workshop();notice('備品已變更，請重新選擇。');return}
    if(!commitChange(d=>{
      if(!valid(d))return false;
      d.gearItems=d.gearItems.filter(item=>!parts.has(item.id));
      for(const {slot} of plans)d.gearItems.push({id:d.gearNext++,slot,grade:2,source:'smith'});
      d.weekFuse+=plans.length;
      taskEvent?.(d,'fuse',plans.length);
      taskEvent?.(d,'gear',plans.length);
    }))return;
    pending=null;chosen=[];
    play('level');
    const made=plans.map(({slot},i)=>`<div>${art(slot,2)}<b>${grades[2]}${slots[slot].name}</b><small>編號 ${next+i}</small></div>`).join('');
    dialog('smith-result','合成成功',`<div class="drawSource">鐵匠鋪</div>
      <div class="smithMade" data-scroll>${made}</div>
      <div class="drawDetail">已放入備品，共 ${plans.length} 件</div>
      <div class="pair">${btn('equip','回裝備')}${btn('smith','繼續合成','green')}</div>`,
      {close:'smith',cls:'drawPage smithResult'});
  }
  return {ready:()=>groups(data).some(row=>row.ids.length>=need),commands:{
    smith(){
      if(currentPage()!=='smith-confirm')return workshop();
      pending=null;
      draw(returnTop);
    },
    smithPick:pick,smithOut:takeOut,smithGuide:guide,smithBack:()=>draw(returnTop),
    smithPreview:()=>preview(false),smithQuick:()=>preview(true),smithFuse:fuse,
    smithOrder(){order=(order+1)%orders.length;draw(0)},
    smithFilters(){filterOpen=!filterOpen;draw()},
    smithFilter(i){
      if(!Number.isInteger(i)||i<0||i>slots.length)return;
      if(i!==filter){filter=i;chosen=[]}
      filterOpen=false;draw(0);
    }
  }};
};
