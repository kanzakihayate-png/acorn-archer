/* 森林奇遇。戰鬥端先決定這次的選項和落點，畫面只負責呈現與確認。 */
(() => {
  'use strict';
  const ink='#291b1a', paper='#fff4cc', gold='#ffc342';
  const svg=(cls,w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4">${body}</svg>`;
  const path=(d,fill='none',width=2.4,line=ink)=>`<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${width}"/>`;
  const dot=(x,y,r,fill,width=0)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke-width="${width}"/>`;
  const star=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">${path('M0 -9 Q1 -2 7 0 Q1 2 0 9 Q-1 2 -7 0 Q-1 -2 0 -9Z','#fff8bf',1.7)}</g>`;
  const mirror=part=>part+`<g transform="translate(88 0) scale(-1 1)">${part}</g>`;
  const hosts={
    gift:['gift-select','女武神的贈禮','挑一份贈禮，強化本局能力','wing','#d95232'],
    blessing:['blessing','天使的花園','選擇治療或一項本局祝福','heart','#339972'],
    bargain:['bargain','惡魔契約','簽下契約會失去部分生命上限','fire','#724976'],
    door:['door','蜂巢岔路','選一扇門，決定下一間的挑戰','map','#ce7d24']
  };

  // 共用一對森林小精靈的翅膀，利用頭盔、光環與角辨識各自的事件。
  function portrait(kind){
    const wings=mirror(path('M27 32C16 30 10 21 5 16Q0 27 10 34Q5 41 17 44Q13 51 27 51L33 38Z',paper)+
      path('M10 34L18 37M17 44L22 44','none',1.8));
    const face=path('M22 37C22 8 65 8 66 37Q71 56 51 58L44 62L37 58Q17 56 22 37Z',kind==='bargain'?'#f68858':'#ffe195')+
      path('M26 46Q24 30 44 40Q64 30 62 46Q60 56 44 57Q28 56 26 46Z',paper,0)+
      mirror(path('M36 38Q34 40 36 44','none',4.7)+dot(36,39,.9,'white')+dot(30,47,2.5,'#f1865f'))+
      path('M40 48Q44 53 48 48','none',2);
    const insignia={
      gift:path('M20 38C21 3 67 3 68 38Q56 26 44 35Q32 26 20 38Z',gold)+
        mirror(path('M25 25Q19 18 17 9Q30 10 34 20L33 26Z',paper)+path('M27 23L23 17','none',1.6))+
        path('M44 7Q33 14 39 29L44 35L49 29Q55 14 44 7Z','#e55237')+dot(44,23,4,'#fcdf6a',1.8),
      blessing:path('M29 24Q14 17 26 14Q23 5 35 9Q42 0 49 9Q63 4 60 15Q72 19 60 25Q39 18 29 24Z',paper)+
        path('M30 21Q44 9 58 21M29 20Q44 28 59 20','none',5)+
        path('M30 21Q44 9 58 21M29 20Q44 28 59 20','none',2.7,gold)+
        path('M23 33Q34 34 42 24Q34 12 26 21Q11 19 23 33Z','#61c69a')+dot(27,24,4,gold,1.8),
      bargain:mirror(path('M29 31Q9 24 19 5Q22 17 38 17Z','#563653'))+
        path('M18 36Q20 13 44 13Q68 13 70 36Q55 26 44 38Q33 26 18 36Z','#7a486b')+
        path('M44 32Q28 28 44 5Q44 14 52 16Q59 29 44 32Z','#f05c32')+path('M44 30Q38 28 45 17Q52 27 44 30Z',gold,0)
    };
    const sign=path('M39 11Q44 6 49 11L50 61H39Z','#ae642e')+
      path('M21 16H65V33H21L11 25Z','#ffc04d')+path('M26 34H65L76 43L65 52H26Z','#6fc199')+
      path('M22 25H39M27 21L22 25L27 29M64 43H49M59 39L64 43L59 47')+
      dot(45,24,2,ink)+dot(44,43,2,ink)+path('M43 62Q30 45 16 57Q26 65 43 62Q57 46 71 57Q58 66 43 62Z','#50a257');
    return svg('fairHost',88,68,dot(44,36,28,hosts[kind][4],2.4)+dot(44,36,24,'#ffefb2',1.5)+
      (kind==='door'?sign:wings+face+insignia[kind])+star(10,55,.7)+star(76,12,.8));
  }

  function distinction(kind,p){
    if(kind==='gift')return ['normal',''];
    if(kind==='blessing')return p.id==='heal'?['life','治療']:['normal','祝福'];
    if(kind==='door')return p.id==='raid'?['rare','挑戰']:['life','休整'];
    return p.id==='oath'?['cost','契約']:['life','休整'];
  }
  const amount=p=>p.id==='gift'?'二選一':p.id==='pulse'||p.id==='heal'?('+'+p.amount+'%'):('+'+p.amount+' 經驗');
  const prize=p=>p.name+' · '+amount(p);
  const spinTime=2800;
  const wheelColors=['#fdb979','#ccb0ee','#ffdf85','#9be0cc','#ffaea0','#97d7e2'];

  window.createFair=function({I,B,btn,dialog,choose,choiceCard}){
    // 入口和進門後的選擇窗共用同一張角色圖。預載不會抽取技能或轉盤結果。
    const gateArt={wheelColors};
    for(const kind of ['gift','blessing']){
      const img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(portrait(kind));
      gateArt[kind]=img;
    }
    let active=null,frame=0,timer=0;
    function choice(kind,options,s,canRoll){
      const [id,title,lead,icon]=hosts[kind];
      const contract=kind==='bargain'&&s.choiceRules===1;
      const offers=contract?options.filter(option=>option.id!=='decline'):options;
      const cards=offers.map((p,i)=>{
        const [tone,label]=contract?['cost','契約']:distinction(kind,p);
        if(kind!=='door')return choiceCard(p,i,tone,label);
        const friend=window.Forest.cards.ids.includes(p.id);
        return B('pick:'+p.id,`<em>${i+1}</em><strong class="fairQuality">${label}</strong>
          <i class="fairSeal">${I(p.icon)}</i><b>${p.name}</b><span>${p.desc}</span>`,
          'card fair-'+tone+(friend?' newFriend':''));
      }).join('');
      const cost=contract&&offers.length?Forest.cards.contractCost(offers[0],s.maxHp):null;
      const intro=contract&&!offers.length?'目前沒有可簽訂的能力':lead;
      const decline=contract?btn('pick:decline','拒絕契約','mini contractDecline'):'';
      dialog(id,title,`<div class="fairIntro">${portrait(kind)}
        <div><div class="lead">${intro}</div>
        <div class="choiceStats">${I('heart')}${s.hp} / ${s.maxHp}　${I('bow')}${s.atk}</div>
        ${cost===null?'':`<div id="contract-price" class="contractPrice" data-contract-cost="${cost}">生命上限 −${cost.toLocaleString('zh-TW')}</div>`}</div></div>
        ${cards?`<div class="cards">${cards}</div>`:''}
        <div class="reportActions">${decline}${canRoll?btn('reroll','重抽 · 剩 '+s.rerolls+' 次','green mini'):''}
        ${btn('learned',I('cards')+'已學能力 · '+s.learnedCards.length,'mini')}</div>`,
        {close:'',icon,cls:'picking fairChoice fair-'+kind+(contract?' fairContract':'')});
    }

    // 指針固定朝正上方，第一格的中心為零度。盤面和文字同轉，停下時得獎格正讀。
    function wheel(rows,index){
      const rotate=(deg,body)=>`<g transform="rotate(${deg} 141 141)">${body}</g>`;
      const art=(id,x,y,w)=>`<g transform="translate(${x-w/2} ${y-w/2}) scale(${w/64})">${I(id)}</g>`;
      const label=(text,y,size,color)=>`<text x="141" y="${y}" fill="${color}" stroke="none" font-size="${size}" font-weight="900" text-anchor="middle">${text}</text>`;
      const lights=Array.from({length:24},(_,n)=>rotate(n*15,dot(141,12,4,n%2?paper:'#fba731',1.45)+dot(140,11,1.5,'#fff9cf'))).join('');
      const sectors=rows.map((p,i)=>{
        const winner=i===index;
        const color=winner?'#ffe26f':wheelColors[i];
        const fill=path('M141 141L81.5 37.94A119 119 0 0 1 200.5 37.94Z',color,2)+
          path('M141 141L86 44Q141 23 196 44Z','#fff6cb76',0)+
          path('M141 141L106 78Q141 52 176 78Z','#fffbde9e',0)+
          path('M93 43Q108 35 120 33M189 43Q174 35 162 33','none',2,'#fffade');
        const text=label(p.name,48,13,ink)+label(amount(p),63,11.5,'#643320');
        const motif=art(p.icon,141,86,36)+dot(141,31,2.25,ink);
        const shine=winner?star(109,53,.85)+star(174,46,1.1):'';
        return rotate(i*60,fill+text+motif+shine+(index>=0&&!winner?path('M141 141L81.5 37.94A119 119 0 0 1 200.5 37.94Z','#42203660',0):''));
      }).join('');
      const hub=dot(141,141,26,'#843222',3)+dot(141,141,21,gold,2)+dot(141,141,17,paper)+art('acorn',141,141,32);
      const pointer=path('M125 7Q141 0 157 7L144 30Q141 35 138 30Z','#e8442b',2.8)+
        path('M131 10L138 26','none',2.2,'#ffc568')+dot(141,13,5,gold,2)+dot(140,12,1.7,paper);
      return svg('fairBoard',282,282,
        dot(141,142,137,'#863323',3)+dot(141,140,135,gold,2)+dot(141,141,133,'#b63d28',1)+lights+
        dot(141,141,123,'#ffdf76',2)+
        `<g class="fairDisk" transform="rotate(${index<0?0:-index*60} 141 141)" font-family="Microsoft JhengHei, PingFang TC, sans-serif">${sectors}</g>`+
        hub+pointer);
    }
    function renderWheel(done){
      const {rows,index}=active;
      const reward=rows[index];
      const detail=done?prize(reward):'轉動一次，獲得一份本局獎勵';
      dialog(done?'wheel-result':'wheel',done?'幸運降臨！':'幸運輪盤',
        `<div class="fairWheel" role="img" aria-label="${done?'指針停在'+detail:rows.map(prize).join('，')}">${wheel(rows,done?index:-1)}</div>
        <div class="fairReadout" role="status">${done?I(reward.icon):''}${detail}</div>
        ${done?btn('takeSpin','領取獎勵','green'):btn('spin','轉動輪盤','red')}`,
        {close:'',cls:'fairSpin'+(done?' fairWon':''),icon:done?'trophy':'star'});
    }
    function stopRotation(){
      if(frame)cancelAnimationFrame(frame);
      if(timer)clearTimeout(timer);
      timer=frame=0;
    }
    function dispose(){
      stopRotation();
      active=null;
    }
    function show(kind,options,s,canRoll){
      dispose();
      if(kind!=='wheel')return choice(kind,options,s,canRoll);
      const rows=window.ACORN_TABLES.skills.wheel;
      const [result]=options;
      const index=rows[result.index]?.id===result.id?result.index:rows.findIndex(p=>p.id===result.id);
      if(index<0)throw Error('輪盤獎項不在配表內');
      active={rows,index,phase:'ready'};
      renderWheel(false);
    }
    function spin(){
      if(active?.phase!=='ready')return false;
      const run=active;
      run.phase='spinning';
      const sheet=document.querySelector('#overlay .fairSpin');
      const disk=sheet.querySelector('.fairDisk');
      const button=sheet.querySelector('[data-action="spin"]');
      button.dataset.action='skipSpin';
      button.textContent='跳過動畫';
      button.classList.remove('red');
      sheet.querySelector('.fairReadout').textContent='輪盤轉動中…';
      const start=performance.now(),degrees=1800-run.index*60;
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      function turnDial(now){
        if(active!==run||run.phase!=='spinning')return;
        const t=Math.min(1,Math.max(0,(now-start)/spinTime));
        const angle=degrees*(1-(1-t)**3);
        disk.setAttribute('transform',`rotate(${angle} 141 141)`);
        if(t<1)frame=requestAnimationFrame(turnDial);
      }
      if(!reduced)frame=requestAnimationFrame(turnDial);
      timer=setTimeout(()=>{if(run===active)skip()},reduced?350:spinTime);
      return true;
    }
    function skip(){
      if(active?.phase!=='spinning')return false;
      stopRotation();
      active.phase='won';
      renderWheel(true);
      return true;
    }
    function take(){
      if(active?.phase!=='won')return false;
      const id=active.rows[active.index].id;
      dispose();
      choose(id);
      return true;
    }
    return {show,spin,skip,take,dispose,gateArt};
  };
})();
