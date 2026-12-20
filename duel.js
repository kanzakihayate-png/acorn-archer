// 一般競技場。對戰在扣票的交易中一次算完，觀戰及重播不寫入存檔。
(() => {
  'use strict';
  const {sin,cos,PI,min,max,round}=Math;
  // 研究報告 §2.2 的減傷表，只列效果改變的門檻。戰力取平均、生命 ×10、
  // 對戰蓄力箭 ×4、逾時傷害相同由守方勝，皆為本作離線平衡參數。
  const reductions=[[0,35],[45001,40],[90001,45],[180001,55],[350001,65],[700001,75],
    [1800001,85],[4600001,95],[11500001,99]];
  const pool=['duet','tempo','power','cream','pierce','lucky','guard','echo','burn'];
  const {perks,effects}=window.ACORN_TABLES.skills;
  const burnPeriod=effects.burn.duration/effects.burn.count;
  const cards=Object.fromEntries(perks.map(p=>[p.id,p]));
  const limit=60,flight=.245;
  function random(seed){
    // 連續的重播編號也必須抽到不同首張牌。
    let n=Math.imul(seed,2654435761)>>>0;
    return ()=>{
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      return n/4294967296;
    };
  }
  function archer(hero,skills){
    const has=id=>skills.includes(id);
    const stat=id=>has(id)?1+effects[id].bonusPct/100:1;
    const hp=round(10*(hero.hp+(has('cream')?effects.cream.maxHp:0)));
    const count=has('duet')?effects.duet.count:1;
    return {hp,count,rate:.58/stat('tempo'),guard:has('guard')?0:Infinity,
      crit:has('lucky')?effects.lucky.chancePct/100:0,echo:has('echo'),
      burn:has('burn')?4*hero.atk*effects.burn.damagePct/100:0,
      attack:4*hero.atk*stat('power')*stat('pierce')*(count>1?count*effects.duet.damagePct/100:1)};
  }
  // 所有事件均按命中時間解算。精簡記錄只含種子、卡組和結果，重播才重建箭軌。
  function resolve(me,foe,seed,skills,trace){
    const rand=random(seed);
    const team=[archer(me,skills[0]),archer(foe,skills[1])];
    const hp=team.map(a=>a.hp),n=[0,0],next=rand()<.5?[.61,.79]:[.79,.61];
    const ignite=[Infinity,Infinity],burns=[0,0];
    const power=(me.power+foe.power)/2;
    const reduction=reductions.reduce((v,[threshold,pct])=>power>=threshold?pct:v,0);
    let t=0;
    while(hp[0]&&hp[1]){
      const burn=min(...ignite)<min(...next),queue=burn?ignite:next;
      const i=queue[0]<queue[1]?0:1,src=team[i],dst=team[1-i];
      t=min(queue[i],limit);
      if(queue[i]>limit)break;
      if(burn){
        const hit=min(hp[1-i],max(1,round(src.burn*(1-reduction/100))));
        hp[1-i]-=hit;
        trace?.push({i,t,hit,burn:true});
        ignite[i]=--burns[i]?t+burnPeriod:Infinity;
        continue;
      }
      const crit=rand()<src.crit;
      const echo=++n[i]%effects.echo.every===0&&src.echo;
      const force=src.attack*(1-reduction/100)*(.93+rand()*.14)*(crit?effects.lucky.critical:1)*
        (echo?1+effects.echo.damagePct/100:1);
      const blocked=t>=dst.guard;
      if(blocked)dst.guard=t+effects.guard.interval;
      const hit=blocked?0:min(hp[1-i],max(1,round(force)));
      hp[1-i]-=hit;
      // 紅糖霜再次命中會刷新剩餘次數，不延後下一次燃燒。
      if(hit&&src.burn){
        if(!burns[i])ignite[i]=t+burnPeriod;
        burns[i]=effects.burn.count;
      }
      trace?.push({i,t,crit,echo,hit,count:src.count});
      next[i]+=src.rate;
    }
    const damage=team[1].hp-hp[1],taken=team[0].hp-hp[0];
    return {seed,skills,won:!hp[1]||!!hp[0]&&damage>taken,damage,taken,seconds:Math.ceil(t)};
  }
  function simulate(me,foe,seed){
    const rand=random(seed),rounds=[],bag=pool.slice(),learned=[];
    let wins=0,losses=0;
    while(wins<2&&losses<2){
      // 實機實戰 004、005 顯示雙方同序保留前一局技能，再加三項。決勝局延續此規則。
      for(let j=0;j<3;j++)learned.push(bag.splice(Math.floor(rand()*bag.length),1)[0]);
      const pair=[learned.slice(),learned.slice()];
      const r=resolve(me,foe,Math.floor(rand()*4294967296),pair);
      rounds.push(r);
      if(r.won)wins++;else losses++;
    }
    return {won:wins===2,wins,losses,rounds};
  }

  const clamp=v=>max(0,min(v,1));
  const colors=['#42ecbc','#ff5942'],ink='#2b1915';
  function point(i,t,h){
    const a=i?PI:0;
    return {x:180+(i?55:-55)+sin(t*1.46+a+.43)*32+sin(t*2.1+a)*12,
      y:h*(i?.265:.735)+sin(t*1.9+a+.91)*27};
  }
  function projectile(c,shot,from,to,q){
    const {i,count,crit,echo}=shot,dx=to.x-from.x,dy=to.y-from.y;
    const dist=Math.hypot(dx,dy),len=31+(dist-31)*q;
    c.save();c.translate(from.x,from.y);c.rotate(Math.atan2(dy,dx));c.translate(len,0);
    for(let n=0;n<count;n++){
      c.save();c.translate(0,(n-(count-1)/2)*10*sin(PI*q));
      c.fillStyle=crit?'#fff969':colors[i];c.globalAlpha=.64;
      c.beginPath();c.moveTo(2,-4);c.lineTo(-min(len,echo?85:50),0);c.lineTo(2,4);c.fill();c.globalAlpha=1;
      c.lineWidth=4;c.strokeStyle=ink;c.beginPath();c.moveTo(-18,0);c.lineTo(0,0);c.stroke();
      c.lineWidth=1.8;c.strokeStyle=crit?'#fff969':'#ffbe42';c.stroke();
      c.lineWidth=1.6;c.strokeStyle=ink;c.fillStyle=echo?'#e7aaff':'#fffcdf';
      c.beginPath();c.moveTo(5,0);c.lineTo(-4,-4);c.lineTo(-2,0);c.lineTo(-4,4);c.closePath();c.fill();c.stroke();
      c.fillStyle=colors[i];c.fillRect(-20,-2,5,4);
      c.restore();
    }
    c.restore();
  }
  function spark(c,p,shot,q,fmt,reduced){
    const {hit,crit,echo,burn}=shot,accent=burn?'#ff903c':!hit?'#89dbff':crit?'#ffe950':echo?'#e9b0ff':'#fff8cf';
    c.save();c.translate(p.x,p.y-7);
    if(!reduced&&q<.56){
      c.fillStyle=accent;c.globalAlpha=1-q/.56;
      for(let i=0;i<9;i++){
        c.rotate(2*PI/9);c.fillRect(13+q*62,-1.8,12*(1-q),3.6);
      }
    }
    c.globalAlpha=clamp((1-q)*5);
    c.translate(burn?36:0,(burn?-20:-49)-(reduced?0:25*(1-(1-q)**2)));
    c.textAlign='center';c.fillStyle=accent;c.lineWidth=4;c.strokeStyle=ink;
    c.font='900 '+(hit&&crit?21:16)+'px "Arial Black","Microsoft JhengHei",sans-serif';
    const label=hit?'−'+fmt(hit):'格擋';
    c.strokeText(label,0,0,96);c.fillText(label,0,0,96);c.restore();
  }
  // 對手另繪於小畫布，一次處理整個角色的配色，保留弓弦與步伐的動態姿勢。
  function actors(canvas){
    const player=window.createDuelActor(canvas);
    const sprite=document.createElement('canvas'),rival=window.createDuelActor(sprite);
    const ctx=sprite.getContext('2d'),c=canvas.getContext('2d');
    sprite.width=sprite.height=300;
    ctx.setTransform(2.5,0,0,2.5,150,150);ctx.lineJoin=ctx.lineCap='round';
    return [player,(...pose)=>{
      ctx.clearRect(-60,-60,120,120);rival(...pose);
      c.filter='hue-rotate(-35deg) saturate(1.2)';
      c.drawImage(sprite,-60,-60,120,120);
    }];
  }
  function drawField(c,fox,h,t,trace,hp,reduced,fmt,after){
    c.clearRect(0,0,360,h);
    const points=[point(0,t,h),point(1,t,h)];
    for(let i=0;i<2;i++){
      const p=points[i],other=points[1-i];
      let last=-10,impact=-10,upcoming=Infinity;
      for(const s of trace){
        if(s.burn)continue;
        if(s.i===i){
          const d=s.t-flight;
          if(d<=t)last=d;
          else upcoming=min(upcoming,d);
        }else if(s.t<=t&&s.hit)impact=s.t;
      }
      const hurt=reduced?0:clamp(1-(t-impact)/.15);
      const aim=Math.atan2(other.y-p.y,other.x-p.x),dead=hp[i]===0;
      const recoil=clamp(1-(t-last)/.17),walk=dead?0:clamp((upcoming-t-.16)*7)*(1-recoil);
      c.save();
      c.translate(p.x-hurt*cos(aim)*5,p.y-hurt*sin(aim)*5);
      c.beginPath();c.ellipse(0,18,34,11,0,0,PI*2);
      c.fillStyle='#48231560';c.fill();
      c.lineWidth=5;c.strokeStyle=ink;c.stroke();c.lineWidth=3;c.strokeStyle=colors[i];c.stroke();
      if(dead){c.rotate(i?.95:-.95);c.globalAlpha=.66}
      fox[i]({x:0,y:0,face:i?-1:1,aim,walk,step:t*18,draw:upcoming-t,recoil},t,1.27,!dead);
      c.restore();
    }
    for(const s of trace){
      const q=(t-s.t)/flight;
      if(!s.burn&&q>=-1&&q<0)projectile(c,s,point(s.i,s.t-flight,h),point(1-s.i,s.t,h),1+q);
      else if(q>=0&&q+after/flight<2)spark(c,point(1-s.i,s.t,h),s,(q+after/flight)/2,fmt,reduced);
    }
  }
  function play(container,me,foe,result,{I,fmt,play:sound,canSkip,onEnd}){
    // 不完整的舊戰報只顯示已記錄的結算，不重抽技能或影響其他進度。
    const playable=r=>Number.isInteger(r.seed)&&r.seed>=0&&r.seed<=0xffffffff&&
      Array.isArray(r.skills)&&r.skills.length===2&&r.skills.every(ids=>Array.isArray(ids)&&
        [3,6,9].includes(ids.length)&&ids.every(id=>pool.includes(id)));
    if(!result.rounds.every(playable)){onEnd();return null}
    const root=document.createElement('section');
    root.className='dvMatch';
    root.setAttribute('aria-label','競技場自動對戰');
    const side='<section class="dvSide"><strong></strong><div class="dvBar"><i></i><b></b></div>'+
      '<div class="dvSkills"></div><small></small></section>';
    root.innerHTML='<header>'+side+'<div class="dvCenter"><span></span><b class="dvScore"></b>'+
      '<time class="dvTimer"></time></div>'+side+'</header>'+
      '<div class="dvGround"><div class="dvSeal">'+I('target')+'</div><canvas aria-hidden="true"></canvas>'+
      '<div role="status" class="dvCall"></div></div>'+
      '<footer><button type="button" class="dvSpeed" aria-label="切換觀戰速度">1×</button>'+
      '<span>自動對戰</span>'+(canSkip?'<button type="button" class="dvSkip">跳過</button>':'')+'</footer>';
    container.replaceChildren(root);
    const $=s=>root.querySelector(s);
    const sides=[...root.querySelectorAll('.dvSide')],players=[me,foe];
    sides.forEach((s,i)=>{s.querySelector('strong').textContent=players[i].name});
    const status=$('.dvCall'),score=$('.dvScore'),timer=$('.dvTimer'),speed=$('.dvSpeed');
    const canvas=$('canvas'),fox=actors(canvas),c=canvas.getContext('2d');
    const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let index=0,rate=1,frame=0,stopped=false,prev=0,clock=0,height=0,trace,totals,hp,end,phase,last;
    const tally=[0,0];
    function stop(){
      stopped=true;cancelAnimationFrame(frame);root.remove();
    }
    function finish(){
      if(stopped)return;
      stop();onEnd();
    }
    function meter(){
      sides.forEach((s,i)=>{
        s.querySelector('.dvBar i').style.width=(hp[i]/totals[i]*100)+'%';
        s.querySelector('.dvBar b').textContent=fmt(hp[i]);
        s.querySelector('small').textContent='傷害 '+fmt(totals[1-i]-hp[1-i]);
      });
    }
    function begin(){
      const r=result.rounds[index];
      // 延用每局已保存的技能與種子，兼容舊戰報雙方各自抽三張的規則。
      trace=[];resolve(me,foe,r.seed,r.skills,trace);
      totals=players.map((p,i)=>archer(p,r.skills[i]).hp);hp=totals.slice();
      end=r.seconds===limit&&r.damage<totals[1]&&r.taken<totals[0]?limit:trace.at(-1).t;
      sides.forEach((side,i)=>{
        side.querySelector('.dvSkills').innerHTML=r.skills[i].map(key=>{
          const {name,icon,quality}=cards[key];
          return '<div data-skill="'+key+'" data-quality="'+(quality||1)+'" role="img" aria-label="'+name+'" title="'+name+'">'+I(icon)+'</div>';
        }).join('');
      });
      $('.dvCenter span').textContent='第 '+(index+1)+' 局';
      score.textContent=tally.join(' : ');
      clock=-.78;last=-1;phase='intro';status.hidden=false;
      status.textContent=index===2?'決勝局':'第 '+(index+1)+' 局';meter();
    }
    function tick(now){
      if(stopped)return;
      if(!root.isConnected)return stop();
      const h=canvas.clientHeight;
      if(h!==height&&h>0){
        height=h;canvas.height=Math.round(h*2.5);
        c.setTransform(2.5,0,0,2.5,0,0);c.lineJoin=c.lineCap='round';
      }
      if(prev)clock+=min(.10,(now-prev)/1000)*rate;
      prev=now;
      if(clock>=0&&phase==='intro'){status.hidden=true;phase='fight'}
      const t=max(0,min(end,clock));
      timer.textContent=t<1?'01:00':'00:'+String(Math.ceil(limit-t)).padStart(2,'0');
      for(const s of trace){
        if(!s.burn&&last<s.t-flight&&s.t-flight<=t)sound?.('shoot');
        if(last<s.t&&s.t<=t){
          hp[1-s.i]-=s.hit;
          meter();sound?.('hit');
        }
      }
      last=t;
      drawField(c,fox,height,t,trace,hp,reduced,fmt,max(0,clock-end));
      if(clock>=end&&phase==='fight'){
        phase='end';
        const won=result.rounds[index].won;
        tally[won?0:1]++;score.textContent=tally.join(' : ');
        status.hidden=false;status.textContent=(end===limit?'時間到・':'')+(won?'本局勝利':'本局落敗');
      }
      if(clock>=end+.93){
        if(++index>=result.rounds.length)return finish();
        begin();
      }
      frame=requestAnimationFrame(tick);
    }
    speed.onclick=()=>{rate=rate%3+1;speed.textContent=rate+'×'};
    if(canSkip)$('.dvSkip').onclick=finish;
    begin();frame=requestAnimationFrame(tick);
    return stop;
  }
  window.AcornDuel=Object.freeze({simulate,play});
})();
