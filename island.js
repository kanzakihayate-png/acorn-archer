// 海島探寶。骰子與落點先存檔，移動與轉盤展演可隨時離開。
window.createIsland=function createIsland(ui,platform){
  'use strict';
  const {overlay,change,home,syncProgress,notice,fmt,B,I:art,badge,play,L}=ui;
  const rules=IslandRules.create(platform),A=IslandArt;
  const icons={tokens:A.token,points:A.score,dice:A.die(5),wheel:A.wheel,island:A.emblem,
    gold:art('coin'),gems:art('gem'),keys:art('crateKey'),scrolls:art('scroll'),wishStones:art('star')};
  const I=k=>icons[k]||art(k);
  const types={fate:'幸運',jackpot:'大獎',score:'積分'};
  const resources={points:'積分',supply:'補給',dice:'骰子',gems:'寶石',keys:'寶箱鑰匙',tokens:'寶藏幣',gold:'金幣',scrolls:'卷軸',wishStones:'祈願石'};
  const button=(action,html,cls='',disabled=false,label='')=>B('isle:'+action,html,cls,label,disabled);
  const loot=reward=>'<span class="isLoot">'+Object.entries(reward).map(([k,n])=>
    '<span aria-label="'+resources[k]+' '+n+'">'+I(k)+fmt(n)+'</span>').join('')+'</span>';
  const ready=x=>x.ready,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 航線與棋子共用座標。外側四角留給功能入口，保留原有格序和存檔位置。
  const route=Array.from({length:24},(_,i)=>{
    const t=i*Math.PI/12;
    return [Math.round(180-153*Math.sin(t)),Math.round(195+172*Math.cos(t))];
  });
  const place=i=>'left:'+(route[i][0]-19)+'px;top:'+(route[i][1]-18)+'px';
  let epoch=0,tick,hold,autoTimer,auto=false,busy=false,panel='',root,faces=[3,5],scrolls={},spinRun;
  const $=s=>root?.querySelector(s);
  function entry(){
    const v=rules.view(),dot=v.pending||v.rankReward||v.chests.some(ready)||v.tasks.some(ready)||v.packs[0].left;
    return B('island',A.emblem+'<span class="caption">海島探寶</span>'+badge(dot),'medal islandEntry','海島探寶');
  }
  function leave(){
    ++epoch;clearInterval(tick);clearTimeout(hold);clearTimeout(autoTimer);
    spinRun?.animation?.cancel();spinRun=null;
    root=null;auto=busy=false;panel='';scrolls={};
  }
  function enter(){
    const result=rules.act('enter');
    if(!result.ok)return notice(result.error);
    leave();change('island');overlay.hidden=false;
    overlay.innerHTML='<section class="isVoyage" aria-label="海島探寶">'+A.scene+
      '<div class="isMain"></div><div class="isLayer" hidden></div><div class="isToast" role="status"></div></section>';
    root=overlay.firstElementChild;
    // 只有中間的骰鈕接收擲骰手勢。長按啟動後，吞掉該次放手衍生的 click。
    let held=false;
    root.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      clearTimeout(hold);held=false;
      const b=e.target.closest('.isRoll');
      if(!b||busy||auto||b.disabled||!rules.view().dice)return;
      const id=epoch;
      hold=setTimeout(()=>{
        if(!b.isConnected||b.closest('[inert]')||document.hidden)return;
        held=true;
        later(id,()=>{
          if(!b.isConnected||b.closest('[inert]')||busy||auto)return;
          auto=true;roll();
        });
      },550);
    });
    root.addEventListener('click',e=>{
      if(held&&e.detail&&e.target.closest('.isRoll')){e.stopPropagation();held=false}
    },true);
    root.addEventListener('pointermove',e=>{
      if(!e.isPrimary||!e.buttons||!hold)return;
      const rect=$('.isRoll').getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)clearTimeout(hold);
    });
    for(const name of ['pointerup','pointercancel','pointerleave','contextmenu'])root.addEventListener(name,e=>{
      if(name==='contextmenu'&&e.target.closest('.isRoll'))e.preventDefault();
      else if(name!=='pointerleave'||e.target===root||e.target.matches('.isRoll'))clearTimeout(hold);
    },true);
    redraw();
    const p=rules.view().pending;
    if(p?.phase==='move')move(p);
    if(p?.phase==='wheel')wheel(p);
    tick=setInterval(()=>{
      const v=rules.view();
      if(!busy&&!v.pending&&(root.dataset.season!==String(v.season)||root.dataset.closing!==String(v.closing)||
        (!panel&&platform.data.island.day<Math.floor(platform.clock.now()/86400000)))){
        $('.isRefresh')?.click();return;
      }
      $('.isTime').textContent=countdown(v);
    },1000);
  }
  function countdown(v){
    const n=Math.floor(v.remaining/1000),pad=x=>String(x).padStart(2,'0');
    return (v.closing?'結算中 ':n>=86400?Math.floor(n/86400)+'天 ':'剩餘 ')+
      [Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(pad).join(':');
  }
  function cell(row,i){
    const {type,value}=row,w=types[type],label=w?w+'轉盤':resources[type]+(value?' '+value:'');
    const icon=({score:A.scoreWheel,jackpot:A.jackpot,fate:A.wheel,supply:I('chest')})[type]||I(type);
    return '<div style="'+place(i)+'" class="isTile t-'+type+(w?' isSpecial':'')+'" data-cell="'+i+'">'+
      button('cell:'+i,icon+(value?'<b>'+value+'</b>':''),'',false,label)+'</div>';
  }
  function pair(dice){return dice.map(n=>A.die(n)).join('')}
  function redraw(){
    const v=rules.view(),p=v.pending;
    root.dataset.season=v.season;root.dataset.closing=v.closing;
    const shortcuts=[['rank','trophy','排行',v.rankReward],['shop','store','兌換'],['chain','gem','贈禮',v.chain.some(ready)],
      ['packs','starterPack','禮包',v.packs[0].left],['tasks','scroll','任務',v.tasks.some(ready)]];
    const next=v.chests.find(c=>!c.claimed)||v.chests.at(-1);
    const progress=Math.min(1,v.roundPoints/next.goal);
    const mult=p?.mult||v.mult;
    const caption=auto?'自動':p?.phase==='move'?'前進中':v.closing?'結算中':!v.dice?'補充骰子':'長按自動';
    const label=auto?'點按停止自動擲骰':p||v.closing||!v.dice?caption:'點按擲骰，長按自動，每次消耗 '+mult+' 顆';
    const controls=button('roll',I('dice')+'<span>'+caption+'</span>',
      'isRoll'+(auto?' isOn':''),!auto&&!!(p||v.closing),label)+
      '<span class="isDiceCount" aria-label="持有骰子 '+v.dice+' 顆">'+A.die(3)+fmt(v.dice)+'</span>'+
      button('mult','×'+mult,'isMult',!!p||v.closing||auto,'擲骰倍率 ×'+mult)+
      button('act:skip','<i>'+(v.skip?'✓':'')+'</i>跳過動畫','isSkip'+(v.canSkip?'':' isLocked'),!!p||auto,
        v.canSkip?'跳過動畫':'累積 20,000 積分開啟跳過動畫');
    $('.isMain').innerHTML='<div class="isHead">'+button('page:rules','!','isCircle',false,'探寶指南')+
      '<div class="isSign">海島探寶<small class="isTime">'+countdown(v)+'</small></div>'+
      button('exit',I('close'),'isCircle isExit',false,'返回大廳')+'</div>'+
      button('page:chests','<b>第 '+v.round+' 輪</b><span class="isTrack"><i style="width:'+progress*100+
        '%"></i><strong>'+fmt(v.roundPoints)+'</strong></span><span class="isNext">'+I('chest')+'<b>'+fmt(next.goal)+'</b></span>'+badge(v.chests.some(ready)),
        'isMeter',false,'積分寶箱，本輪 '+v.roundPoints+' 分，目標 '+next.goal+' 分')+
      '<div class="isStage"><div class="isBoard">'+A.island+v.board.map(cell).join('')+
        '<div class="isPawn" aria-hidden="true"><i></i></div>'+
        '<div class="isDice">'+pair(p?.dice||faces)+'</div><div class="isSteps"></div></div></div>'+
      '<div class="isLinks">'+shortcuts.map(([page,icon,label,dot])=>button('page:'+page,I(icon)+'<span>'+label+'</span>'+badge(dot),'isLink')).join('')+'</div>'+
      '<div class="isFoot">'+controls+(v.forced?'<small class="isForced">QA · '+types[v.forced]+'轉盤</small>':'')+'</div>'+
      '<div hidden>'+button('refresh','','isRefresh')+button('page:qa','','isQA')+'</div>';
    $('.isRoll').setAttribute('aria-pressed',String(auto));
    $('.isSkip').setAttribute('aria-pressed',String(v.skip));
    position(v.pos);
  }
  function position(i){
    $('.isHere')?.classList.remove('isHere');
    $('[data-cell="'+i+'"]').classList.add('isHere');
    $('.isPawn').style.cssText=place(i);
  }
  function toast(html){
    const node=$('.isToast');
    node.innerHTML=html;
    node.getAnimations().forEach(a=>a.cancel());
    node.animate([{opacity:0,transform:'translateY(10px) scale(.86)'},{opacity:1,transform:'none',offset:.13},
      {opacity:1,offset:.8},{opacity:0,transform:'translateY(-14px)'}],{duration:1550});
  }
  function hide(){
    const layer=$('.isLayer');
    layer.hidden=true;layer.innerHTML='';$('.isMain').inert=false;panel='';
  }
  function modal({title,html,back},name){
    $('.isToast').getAnimations().forEach(a=>a.cancel());
    const layer=$('.isLayer');
    if(panel)scrolls[panel]=$('.isInner').scrollTop;
    panel=name;
    layer.hidden=false;$('.isMain').inert=true;
    layer.innerHTML='<section class="isBox" role="dialog" aria-modal="true" aria-label="'+title+'">'+
      '<h2>'+title+'</h2>'+button(back||'back',I(back?'arrow':'close'),'isCircle isDismiss',false,back?'返回':'關閉')+
      '<div class="isInner">'+html+'</div></section>';
    $('.isInner').scrollTop=scrolls[name]||0;
  }
  function show(name,n,qty){
    const v=rules.view();
    if(name==='qa'){
      const tests=[['qaDice:100','骰子 +100'],['qaTokens:20','寶藏幣 +20'],['qaPoints:20000','積分 +2 萬'],
        ['qaWheel:score','積分轉盤'],['qaWheel:fate','命運轉盤'],['qaWheel:jackpot','大獎轉盤'],['qaWheel:','取消指定']];
      return modal({title:'探寶測試',html:'<div class="isTest">'+tests.map(([a,t])=>button('act:'+a,t,'isGo')).join('')+
        '</div><p>指定轉盤只影響下一擲。測試資源會寫入本機存檔。</p>'},name);
    }
    const sheet=islandPanel(name,n,qty,v,{I,button,loot,fmt,gemBalance:platform.data.gems});
    if(sheet)modal(sheet,name);
  }
  // 延遲動作只在同一次進入中有效，並且和按鈕共用平台交易鎖。
  function later(id,callback){
    platform.transaction(()=>L.scope('isle:move',()=>{
      if(id!==epoch)return;
      if(syncProgress()){home();notice('另一個分頁已更新進度，請重新選擇。');return}
      callback();
    }));
  }
  async function move(p){
    const id=epoch,quick=reduced()||rules.view().skip;
    busy=true;faces=p.dice;redraw();
    if(!quick){
      $('.isDice').classList.add('isRolling');
      for(let j=0;j<5;j++){
        $('.isDice').innerHTML=pair([j+1,6-j]);
        await wait(72);if(id!==epoch)return;
      }
      $('.isDice').innerHTML=pair(faces);
      $('.isDice').classList.remove('isRolling');
      $('.isSteps').textContent=(p.dice[0]+p.dice[1]===p.steps?'':'QA · ')+p.steps+' 步';
      for(let i=1;i<=p.steps;i++){
        await wait(p.steps>12?65:112);if(id!==epoch)return;
        position((p.from+i)%24);
        $('.isPawn i').animate([{transform:'translateY(0)'},{transform:'translateY(-9px)'},{transform:'translateY(0)'}],{duration:108});
      }
      await wait(245);if(id!==epoch)return;
    }
    later(id,()=>{
      const r=rules.act('settle');
      busy=false;
      if(!r.ok){home();notice(r.error);return}
      if(r.pending){redraw();wheel(r.pending);return}
      const v=rules.view();
      if(!v.dice||v.closing)auto=false;
      redraw();prize(r.reward);
      if(auto)autoTimer=setTimeout(()=>{if(id===epoch&&auto&&!panel&&!busy&&!document.hidden)later(id,()=>{if(auto&&!busy&&!panel)roll()});
        else if(id===epoch&&auto&&document.hidden){auto=false;redraw()}},quick?650:1060);
    });
  }
  function roll(){
    const r=rules.act('roll');
    if(!r.ok){auto=false;redraw();notice(r.error);return}
    move(r.pending);
  }
  function prize(reward){
    play('coin');toast('獲得 '+loot(reward));
    const destinations={dice:'.isDiceCount',points:'.isTrack'};
    if(!reduced())for(const k of Object.keys(reward)){
      if(destinations[k])$(destinations[k])?.animate([{scale:1},{scale:1.12,filter:'brightness(1.4)'},{scale:1}],{duration:480});
    }
  }
  function disc(rows,boost){
    const marks=Array.from({length:8},(_,i)=>{
      const row=rows[i%rows.length];
      const [key,n]=Object.entries(row.reward)[0];
      const prize=boost?'<b data-factor="'+row.value+'">×'+row.value+'</b>':
        '<b>×'+fmt(n)+'</b>'+I(key);
      return '<span style="transform:rotate('+i*45+'deg)">'+prize+'</span>';
    });
    return '<div class="isWheel"><div class="isDisc">'+marks.join('')+'</div><i></i></div>';
  }
  function reel(rows){
    const cells=Array.from({length:rows.length*4+2},(_,i)=>{
      const value=rows[(i+rows.length-1)%rows.length].reward.points;
      return '<div>'+I('points')+'<b>×'+fmt(value)+'</b></div>';
    });
    return '<div class="isReel"><div class="isWindow"><div class="isReelStrip">'+cells.join('')+'</div></div></div>';
  }
  function wheel(p){
    const v=rules.view(),score=p.type==='score',layer=$('.isLayer');
    const title=types[p.type]+'轉盤';
    panel='wheel';layer.hidden=false;$('.isMain').inert=true;
    $('.isToast').getAnimations().forEach(a=>a.cancel());
    layer.innerHTML='<section class="isSpin isSpin-'+p.type+'" role="dialog" aria-label="'+title+'" aria-modal="true">'+
      button('blank','','isSpinBlank',true,'跳過動畫')+
      '<div class="isMachine">'+(score?disc(v.wheels.boost,true)+reel(v.wheels.score):
        '<h2>'+title+'</h2>'+disc(v.wheels[p.type],false))+'</div>'+
      '<div class="isPayout" role="status"></div><div class="isSpinActions">'+
        (auto?button('stop','停止自動','isStop'):button('spin','開始','isGo'))+'</div>'+
      button('exit',I('arrow'),'isDismiss isCircle',false,'保留轉盤並回大廳')+'</section>';
    if(auto){
      // 這一次已付過骰子。玩家按停止仍會開完本輪，不排下一擲。
      const id=epoch;
      autoTimer=setTimeout(()=>later(id,()=>{
        if(panel==='wheel'&&!busy&&rules.view().pending?.phase==='wheel')spin(rules.view());
      }),v.skip?260:600);
    }
  }
  function wheelResult(){
    $('.isSpinActions').innerHTML=auto?button('stop','停止自動','isStop'):button('back','完成','isGo');
  }
  function endWheel(){
    clearTimeout(autoTimer);
    const repeat=auto,v=rules.view();
    auto=repeat&&v.dice>0&&!v.closing&&!document.hidden;
    spinRun=null;hide();redraw();
    if(auto)roll();
  }
  async function spin(v){
    const id=epoch,p=v.pending,r=rules.act('spin');
    if(!r.ok){home();notice(r.error);return}
    busy=true;
    const run=spinRun={skip:reduced()||v.skip,animation:null};
    $('.isDismiss').hidden=true;
    const blank=$('.isSpinBlank');
    blank.disabled=false;
    const start=$('.isSpin .isGo');
    if(start){start.disabled=true;start.textContent='轉動中'}
    const motion=async(el,from,to,ms)=>{
      el.style.transform=to;
      if(run.skip)return;
      run.animation=el.animate([{transform:from},{transform:to}],{duration:ms,easing:'cubic-bezier(.15,.62,.19,1)'});
      await run.animation.finished.catch(()=>{});
      run.animation=null;
    };
    const score=p.type==='score',rows=v.wheels[p.type];
    if(score){
      const strip=$('.isReelStrip');
      const offset=44*(rows.length*3+r.index);
      await motion(strip,'translateY(0)','translateY(-'+offset+'px)',1600);
      if(id!==epoch)return;
      strip.dataset.value=rows[r.index].reward.points;
    }
    // 八個等分的顯示格可重複同一獎項，不讓排版改變既有獎池權重。
    const slot=score?r.boostIndex:r.index+(r.index+rows.length<8&&v.spent%2?rows.length:0);
    const dial=$('.isDisc');
    dial.dataset.slot=slot;
    await motion(dial,'rotate(0deg)','rotate('+(1080-slot*45)+'deg)',score?1500:2900);
    if(id!==epoch)return;
    busy=false;play('coin');redraw();
    $('.isPayout').innerHTML=loot(r.reward);
    blank.setAttribute('aria-label','完成');
    $('.isDismiss').outerHTML=button('back',I('close'),'isDismiss isCircle',false,'完成');
    wheelResult();
    if(auto)autoTimer=setTimeout(()=>later(id,()=>{
      if(panel==='wheel'&&auto&&!busy&&spinRun===run)endWheel();
    }),v.skip?720:1050);
  }
  function handle(cmd){
    const [kind,arg,raw,amount]=cmd.split(':'),n=Number(raw||0),qty=Number(amount||1);
    clearTimeout(hold);
    if(kind==='exit')return home();
    if(kind==='refresh')return enter();
    if(panel==='wheel'){
      if(kind==='stop'&&auto){
        auto=false;
        if(!busy&&spinRun){clearTimeout(autoTimer);wheelResult()}
        else $('.isSpinActions').innerHTML=button('spin','轉動中','isGo',true);
        return;
      }
      if(busy){
        if(kind==='blank'){spinRun.skip=true;spinRun.animation?.finish()}
        return;
      }
      if(spinRun&&(kind==='blank'||kind==='back'))return endWheel();
      if(kind==='spin'&&!spinRun&&!auto)return spin(rules.view());
      return;
    }
    if(kind==='roll'&&auto){
      clearTimeout(autoTimer);auto=false;
      if(busy){
        const b=$('.isRoll');
        b.classList.remove('isOn');b.disabled=true;b.setAttribute('aria-pressed','false');
        b.setAttribute('aria-label','完成本次擲骰後停止');b.querySelector('span').textContent='已停止';
      }
      else redraw();
      return;
    }
    if(busy)return;
    if(auto){clearTimeout(autoTimer);auto=false;redraw()}
    const v=rules.view();
    if(v.pending)return;
    if(kind==='back')return hide();
    if(kind==='page')return show(arg,n,qty);
    if(kind==='cell'){
      const row=v.board[+arg];
      toast(types[row.type]?I('wheel')+types[row.type]+'轉盤':resources[row.type]+' '+loot(row.reward));
      return;
    }
    if(kind==='roll'){
      if(v.dice===0)return show('packs');
      return roll();
    }
    if(kind==='mult'){
      const options=v.mults.filter(m=>m.enabled);
      if(options.length<2)return notice('持有 10 顆骰子可用 ×2');
      const value=(options.find(m=>m.value>v.mult)||options[0]).value;
      const result=rules.act('mult',value);
      if(!result.ok)return notice(result.error);
      redraw();toast('所有獎勵 ×'+value);return;
    }
    if(kind!=='act')return;
    const result=rules.act(arg,arg==='qaWheel'?raw:n,qty);
    if(!result.ok)return notice(result.error);
    redraw();
    if(arg.startsWith('qa'))hide();
    else if(panel)show(({shop:'shop',pack:'packs',chain:'chain'})[arg]||panel);
    if(result.reward)prize(result.reward);
  }
  return {entry,enter,leave,handle};
};
