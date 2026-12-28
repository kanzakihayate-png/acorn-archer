/* 橡果戰役的飛劍、旋轉球、流星、精靈、植物。選卡與觸發取自同一張表。
   飛行物與召喚物只留座標、計時與序號，暫停後可接續，繪製不消耗戰鬥亂數。 */
'use strict';
window.Forest.makeFieldAllies=function makeFieldAllies(env){
  const {world,p,has,state:s,attack,hp,maxHp,hit,gain,puff,nearest,random,dist,unit,element}=env;
  const rows=new Map(window.ACORN_TABLES.skills.research.perks.map(card=>[card.id,card]));
  const params=id=>rows.get(id).params;
  const trigger=env.trigger??(rate=>random()<rate);
  const {sin,cos,PI,hypot,atan2,min,max}=Math,turn=2*PI,deg=PI/180;
  const clamp=(v,a,b)=>max(a,min(b,v)),alive=e=>e.hp>0&&!(e.emerging>0);
  const height=e=>e.y-(e.z||0);
  const aim=(a,e)=>atan2(height(e)-a.y,e.x-a.x);
  const shift=(a,d,angle)=>({x:a.x+cos(angle)*d,y:a.y+sin(angle)*d});
  const colors={ice:'#76ebff',fire:'#ff8239',lightning:'#ffdc41',poison:'#abed44'};
  const elements=Object.keys(colors);
  const waves='field10707',counter='field10702',attackStar='field13000',shock='field13101',
    web='field108004',fireOrb='field10801',drain='field10805',laserOrb='field10808',
    guard='field17009',twins='field17008',hearts='field17016',vine='field17000';
  // Skill_Trigger 10701/3/6，107040 是 Item_battle 104 拾取動作。
  // 飛劍時刻的文案每秒一次，觸發列 p04 為 1.5，以下採觸發列。
  const ambush='field10701',swordRay='field10703',vial='field10704',clock='field10706',
    doubled='field107001',enchanted='field107003',sharpen='field107004',finisher='fieldBlade';
  const bladeTimers=[swordRay,clock];
  const bladeElements=[['fieldBurn','fire'],['fieldFrost','ice'],['field10501','poison'],['field10504','lightning']];
  const repeats=id=>env.count?.(id)??Number(has(id));
  const pursuit='field13001',twinStar='field13102',orbPower='field108002';
  const orbs=[fireOrb,drain,laserOrb,'field10806','field10802','field10803','field10804'];
  const tones=['#ff862d','#fe618f','#55defc','#f7d361',colors.poison,colors.ice,colors.lightning];
  const orbEffects={field10801:'fire',field10802:'poison',field10803:'ice',field10804:'lightning'};
  const frenzy='field14007',fairyPower='field14100',bomber='field14004';
  const rage='field17003',swarm='field17005',rebirth='field17012',bomb='field17013',root='field17014';
  const useHearts=()=>has(hearts)||has('field10603')||has('field10638')||has('field10649');
  // Skill_Main.p22 → Character_entity → Weapon_Weapon → Bullet_Bullet。
  // UTInterval 是 AI 更新間隔。光束按兩次起射的間距計時，淡出只影響繪製。
  // 20261220-事件觀察-2，第 24、27、28 波，實錄間距約 .42 秒、含淡出約 .35 秒，遊戲 1.5 倍速。
  const rayFairy='field14005',iceFairy='field14002';
  const fairies=[
    {id:'field14000',period:.5,color:colors.lightning,element:'lightning',power:.5}, // 120001 / 30001
    {id:'field14003',period:.5,color:colors.poison,element:'poison',power:.4}, // 120004 / 30004
    {id:rayFairy,period:.63,trail:.52,color:'#55e9ff',power:.5,reach:10,width:.1}, // 120006 / 30008
    {id:'field14006',period:.1,color:'#ffad37',power:.6,reach:2,width:.18}, // 120007 / 30006
    {id:'field14001',period:.5,color:colors.fire,element:'fire',power:.4}, // 120002 / 30002
    {id:iceFairy,period:.5,color:colors.ice,element:'ice',power:.5}, // 120003 / 30003
    {id:bomber,period:1.5,color:'#f66761',power:.4} // 120005 / 30005
  ];
  const elementalFairies=fairies.filter(f=>f.element);
  s.time??=0;s.serial??=0;s.ready??={};
  for(const key of ['shots','blades','stars','hearts','plants','rays','grenades','bombs','clones'])s[key]??=[];
  const ready=id=>s.time+1e-8>=(s.ready[id]??0);
  const arm=(id,duration)=>{s.ready[id]=s.time+duration};
  const visible=e=>alive(e)&&e.r>0;
  function heal(amount,id){
    const before=hp();
    if(before<=0||before>=maxHp())return;
    gain(amount,id);
    if(hp()>before)puff('label',p.x,p.y-28,12,'#9effbe',.55,0,-30,'+'+(hp()-before));
  }
  function queueBlades(id,amount){
    if(!has(id))return;
    const count=(amount??params(id).count)*(has(doubled)?params(doubled).ExSwardInc:1);
    const interval=params(waves).interval;
    for(let n=0;n<count;n++)s.blades.push({id,due:s.time+n*interval,angle:turn*n/count-PI/2});
    s.blades.sort((a,b)=>a.due-b.due);
  }
  function bladePotion(){queueBlades(vial,params(vial).count)}
  function launchBlade(){
    // 未強化的飛劍追擊延用 Arena 的箭矢與既有存檔。
    if(!has(finisher)||![doubled,enchanted,sharpen,swordRay].some(has))return false;
    if(nearest(p))queueBlades(finisher,rows.get(finisher).killBlade.count);
    return true;
  }
  function onHurt(loss){if(loss>0)queueBlades(counter)}
  function onWave(){
    // 已清場的箭彈不帶往下一間。計時戰場若仍有敵人，保留正在飛行的彈體。
    if(!world.enemies.some(alive)){s.shots=[];s.stars=[];s.rays=[];s.blades=[];s.grenades=[]}
    if(env.room)s.hearts=[];
    queueBlades(waves);
  }
  function fire(origin,target,id,options,offset=0){
    s.shots.push({x:origin.x,y:origin.y,id,angle:aim(origin,target)+offset,age:0,
      speed:30,size:.2,scale:1,follow:0,...options});
  }
  function fly(dt){
    // 空檔不累積定時劍。重新有目標時只觸發當下這一次。
    for(const id of bladeTimers)if(has(id)&&ready(id)&&world.enemies.some(visible)){
      const {count,interval}=params(id);
      queueBlades(id,repeats(id)*count);arm(id,interval);
    }
    if(s.blades.length){
      while(s.blades.length&&s.blades[0].due<=s.time+1e-8){
        const b=s.blades[0],target=nearest(p);
        if(!target)break;
        s.blades.shift();
        const origin=shift(p,2*unit,b.angle); // 一律以主角為起點。Const 48，Weapon 11
        const boost=has(sharpen)?1+params(sharpen).AttrValue:1;
        const color=has(enchanted)?colors[bladeElements.find(([id])=>has(id))?.[1]]:null;
        fire(origin,target,b.id,{scale:.75*boost,follow:200,color:color||'#9ff6e7',blade:true});
        if(has(swordRay)){
          // Weapon 21：射程 50、穿透 10、雷射 50%。暫以上膛方向投射一次。
          const end=shift(origin,unit*50,aim(origin,target));
          s.rays.push({a:origin,b:end,id:swordRay,life:.21,color:'#8af6ec'});
          for(const e of lineTargets(origin,end,.1).sort((a,b)=>dist(origin,a)-dist(origin,b)).slice(0,10))
            hit(e,attack()*.5*boost,swordRay);
        }
      }
    }
    for(const q of s.shots){
      q.age+=dt;
      if(q.follow){
        const target=q.visited?.length?world.enemies.filter(e=>visible(e)&&!q.visited.includes(e.allySerial))
          .sort((a,b)=>dist(a,q)-dist(b,q))[0]:nearest(q);
        if(target){
          const delta=aim(q,target)-q.angle,bound=q.follow*deg*dt;
          q.angle+=clamp(atan2(sin(delta),cos(delta)),-bound,bound);
        }
      }
      if(q.id===vine)q.speed=min(30,q.speed+dt*10);
      const travel=q.speed*dt*unit,side=q.snake?unit*(sin(10*q.age)-sin(10*(q.age-dt))):0;
      q.x+=travel*cos(q.angle)-side*sin(q.angle);q.y+=travel*sin(q.angle)+side*cos(q.angle);
      for(const e of world.enemies){
        if(!visible(e)||q.visited?.includes(e.allySerial)||hypot(q.x-e.x,q.y-height(e))>e.r+unit*q.size)continue;
        hit(e,attack()*q.scale,q.id);
        if(q.element)element(e,q.element,q.id);
        if(q.blade&&has(enchanted))for(const [id,type] of bladeElements)if(has(id))element(e,type,q.id);
        if(!q.visited){q.age=10;break}
        e.allySerial??=++s.serial;q.visited.push(e.allySerial);
        if(q.visited.length>=5){q.age=10;break}
      }
    }
    s.shots=s.shots.filter(q=>q.age<10&&q.x>-30&&q.x<390&&q.y>45&&q.y<595);
  }

  // Weapon 10011/21/31/41 與 10010。四元素抽法與落點追蹤未定，本作等權、出手鎖定地點。
  const fallTime=Math.sqrt(2*(25-.3)/15);
  function meteor(target,id,type){
    if(!target)return;
    const first={x:target.x,y:target.y,id,type:type??elements[Math.floor(random()*elements.length)],age:0};
    s.stars.push(first);
    // 13102 的 Value=50，第二顆沿同一落點，僅改變視覺上的入射方向。
    if(has(twinStar)&&trigger(params(twinStar).doublePct/100))s.stars.push({...first,second:true});
  }
  function onShot(target){
    if(!target)return;
    if(has(ambush)&&ready(ambush)&&trigger(params(ambush).rate)){
      queueBlades(ambush,params(ambush).count);arm(ambush,params(ambush).cooldown);
    }
    if(has(bomb)){
      s.fireCount=(s.fireCount??0)+1;
      if(s.fireCount>=params(bomb).FireCount){s.fireCount=0;growBombs(p,1,bomb)}
    }
    if(!has(attackStar)||!ready(attackStar))return;
    const {rate,cooldown}=params(attackStar);
    if(trigger(rate)){meteor(target,attackStar);arm(attackStar,cooldown)}
  }
  function poisonMeteor(id='field10108',type='poison'){meteor(nearest(p)||p,id,type)}
  function fall(dt){
    if(has(shock)){
      const interval=params(shock).interval;
      s.ready[shock]??=s.time-dt+interval;
      if(ready(shock)&&nearest(p)){meteor(nearest(p),shock);arm(shock,interval)}
    }
    for(const m of s.stars){
      m.age+=dt;
      if(m.age+1e-8<fallTime)continue;
      const power=attack(),wave=has(shock);
      puff('ring',m.x,m.y,2*unit,colors[m.type],.24);
      if(wave)puff('ring',m.x,m.y,5*unit,'#ffe187',.35);
      for(let i=0;i<6;i++)puff('spark',m.x,m.y,6,colors[m.type],.2,cos(i*turn/6)*95,sin(i*turn/6)*95);
      for(const e of world.enemies){
        if(!visible(e))continue;
        const edge=dist(e,m)-e.r;
        if(edge<=unit){hit(e,power*1.25,m.id);element(e,m.type,m.id)}
        if(alive(e)&&edge<=2*unit)hit(e,power*1.25*.333,m.id);
        if(alive(e)&&wave&&edge<=5*unit)hit(e,power,shock);
      }
    }
    s.stars=s.stars.filter(m=>m.age+1e-8<fallTime);
  }

  function lineTargets(a,b,width){
    const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
    if(!len)return [];
    return world.enemies.filter(e=>{
      if(!visible(e))return false;
      const u=clamp(((e.x-a.x)*dx+(height(e)-a.y)*dy)/len,0,1);
      return hypot(e.x-a.x-dx*u,height(e)-a.y-dy*u)<=e.r+width*unit;
    });
  }
  // 旋轉球接觸、雷射與連線各有獨立的同目標冷卻，敵人佇列換序不會重置。
  function contact(e,key,id,period,scale){
    const until=e.allyTimers??={};
    if(!alive(e)||until[key]>s.time+1e-8)return false;
    until[key]=s.time+period;
    hit(e,attack()*scale*(has(orbPower)?1+params(orbPower)['RotateBallAttack%']/100:1),id);
    return true;
  }
  function orbit(){
    const group=[];
    for(let half=0;half<2;half++)for(const [kind,id] of orbs.entries())if(has(id)){
      // 10802/3/4 各兩顆，Const 52 半徑相同，Weapon 17/18/19 附加各自元素。
      const {count,radius}=params(id);
      for(let i=0;i<count/2;i++)group.push({kind,id,radius});
    }
    // 角速度沿用橡果環繞物。近圈與遠圈的球錯開，避免互相遮住。
    for(const [index,b] of group.entries()){
      b.angle=5*s.time+turn*index/group.length;
      Object.assign(b,shift(p,unit*b.radius,b.angle));
    }
    return group;
  }
  function links(group,visit){
    if(!has(web))return;
    for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++)visit(group[i],group[j]);
  }
  function spin(){
    const balls=orbit();
    if(!balls.length)return;
    // Weapon 50 → 51，3 秒發射間隔，光束維持 1.5 秒。
    if(has(laserOrb)){
      s.ready.laser??=s.time+3;
      if(ready('laser')){s.laserEnd=s.time+1.5;arm('laser',3)}
    }
    for(const [i,b] of balls.entries()){
      const r=unit*(b.id===laserOrb?.5:.6);
      for(const e of world.enemies){
        if(!visible(e)||hypot(e.x-b.x,height(e)-b.y)>r+e.r||!contact(e,'ball'+i,b.id,.1,1.25))continue;
        if(orbEffects[b.id])element(e,orbEffects[b.id],b.id);
        if(b.id===drain&&ready(drain)){heal(maxHp()*.02,drain);arm(drain,.1)} // Weapon 20
      }
      if(b.id===laserOrb&&s.laserEnd>s.time){
        for(const e of lineTargets(b,shift(b,50*unit,b.angle),.2))contact(e,'beam'+i,laserOrb,.04,1);
      }
    }
    // Weapon 60。交叉線在同一個攻擊間隔內只計一次。
    links(balls,(a,b)=>{for(const e of lineTargets(a,b,.1))contact(e,web,web,.04,.2)});
  }
  function companionSpot(index){
    const side=index%2?-1:1,layer=index>>1;
    return {x:clamp(p.x+side*(23+layer*9),10,350),
      y:clamp(p.y+(p.y>145?-1:1)*(17-layer*19)+sin(6*s.time+index)*2,95,555)};
  }
  // 14007/14100 → Buff 10107/10108。兩項 SpriteFinalAttack 暫作同欄相加。
  const fairyBoost=()=>1+((has(frenzy)?params(frenzy).atkPct:0)+(has(fairyPower)?params(fairyPower).atkPct:0))/100;
  const fairySpeed=()=>has(frenzy)?1+params(frenzy).hastePct/100:1;
  function fairyAttack(f,a,target,id=f.id){
    const scale=f.power*fairyBoost();
    if(f.reach){
      const b=shift(a,50*unit,aim(a,target));
      const targets=lineTargets(a,b,f.width).sort((x,y)=>dist(a,x)-dist(a,y)).slice(0,f.reach);
      if(!targets.length)return;
      const end=id===rayFairy||targets.length===f.reach?targets.at(-1):b;
      s.rays.push({id,a,b:{x:end.x,y:height(end)},life:(f.trail??.21)/fairySpeed(),color:f.color});
      for(const e of targets)hit(e,attack()*scale,id);
    }else if(id===bomber){
      // Weapon 30005：蓄 0.8、4 發、間隔 0.2、落點偏移 ±2、半徑 2。
      for(let i=0;i<4;i++){
        const b=shift(target,(random()*4-2)*unit,random()*turn);
        s.grenades.push({a,b,scale,wait:(.8+.2*i)/fairySpeed(),age:0,duration:max(3*unit,dist(a,b))/(30*unit)});
      }
    }else fire(a,target,id,{scale,follow:30,size:.25,color:f.color,element:f.element});
  }
  function accompany(dt){
    for(const beam of s.rays)beam.life-=dt;
    s.rays=s.rays.filter(b=>b.life>0);
    for(const [i,f] of fairies.entries()){
      if(!has(f.id)||!ready(f.id))continue;
      const a=companionSpot(i),target=nearest(a);
      if(!target||dist(a,target)>unit*50||(!f.trail&&s.rays.some(b=>b.id===f.id))||s.shots.some(q=>q.id===f.id))continue;
      arm(f.id,f.period/fairySpeed());
      fairyAttack(f,a,target);
    }
    for(const clone of s.clones){
      clone.life-=dt;clone.wait-=dt;
      if(clone.life<=0||clone.wait>1e-8)continue;
      const f=elementalFairies[clone.kind],target=nearest(clone);
      if(target){fairyAttack(f,clone,target,swarm);clone.wait=f.period/fairySpeed()}
    }
    s.clones=s.clones.filter(c=>c.life>0);
    for(const q of s.grenades){
      if(q.wait>0){q.wait-=dt;continue}
      q.age+=dt;
      if(q.age<q.duration)continue;
      puff('ring',q.b.x,q.b.y,2*unit,'#ff9172',.21);
      for(const e of world.enemies)if(visible(e)&&dist(q.b,e)<=e.r+2*unit)hit(e,attack()*q.scale,bomber);
    }
    s.grenades=s.grenades.filter(q=>q.age<q.duration);
  }

  // 原作不同敵人有不同的 hpDropRate。橡果按角色類別取 Character_entity 的常見值。
  function onKill(e){
    if(has(pursuit)&&ready(pursuit)){meteor(e,pursuit);arm(pursuit,params(pursuit).cooldown)}
    if(!useHearts()||e.split||e.reinforcement||e.summoned||s.hearts.length>=params(hearts).limit)return;
    if(e.boss||random()<.0099945068359375)s.hearts.push({x:e.x,y:e.y,age:0});
  }
  function grow(origin,count,id){
    const {life,limit}=params(guard),double=has(twins),size=count*(double?2:1);
    for(let i=0;i<size&&s.plants.length<limit;i++){
      const point=shift(origin,unit*(id===guard?2:1),s.serial*2.4);
      const x=clamp(point.x,18,342),y=clamp(point.y,113,545);
      s.plants.push({x,y,serial:++s.serial,id,life,wait:0,double});
      puff('ring',x,y,unit,'#bcf776',.25);
    }
  }
  function growBombs(origin,count,id){
    // 17008/17013，Consts 179/181，Character_entity 120101。植物炸彈主動追敵。
    const size=count*(has(twins)?2:1);
    for(let i=0;i<size&&s.bombs.length<99;i++){
      const pt=shift(origin,unit,i*turn/size);
      s.bombs.push({...pt,life:10,id});
    }
  }
  function plantDeath(a,guardExpired){
    if(!has(rebirth))return;
    // 17012 PlantPro 10/21。只由守衛衍生炸彈，炸彈自身計死亡疊層。
    const {limit,rate}=params(rebirth);
    s.deaths=min(limit,(s.deaths??0)+1);
    if(guardExpired&&trigger(rate))growBombs(a,2,rebirth);
  }
  const plantPower=()=>has(rebirth)?1+(s.deaths??0)*params(rebirth).bonus:1;
  function chase(dt){
    for(const a of s.bombs){
      a.life-=dt;
      const e=nearest(a);
      if(e&&a.life>0){
        const d=dist(e,a),speed=min(d,12*unit*dt),angle=atan2(e.y-a.y,e.x-a.x);
        a.x+=cos(angle)*speed;a.y+=sin(angle)*speed;
        if(dist(e,a)<=2*unit)a.life=0;
      }
      if(a.life>0)continue;
      puff('ring',a.x,a.y,3*unit,'#ffe087',.28);
      for(const enemy of world.enemies)if(visible(enemy)&&dist(a,enemy)<=3*unit+enemy.r)
        hit(enemy,attack()*plantPower(),a.id);
      plantDeath(a,false);
    }
    s.bombs=s.bombs.filter(a=>a.life>0);
  }
  function pickup(){
    if(!s.hearts.length||hp()<=0||(env.room&&world.eventRoom))return;
    s.hearts=s.hearts.filter(h=>{
      // 碰到角色身形即可拾取，包含靠在掩體邊緣的紅心。遠處的仍可生命轉化。
      if(dist(p,h)>unit*2)return true;
      if(env.onHeart){
        if(!env.onHeart())return true;
      }else heal(maxHp()*.25,hearts);
      puff('ring',h.x,h.y,16,'#ff9991',.24);
      return false;
    });
  }
  function garden(dt,moving){
    pickup();
    if(s.hearts.length&&has(hearts)){
      const {age,count}=params(hearts);
      s.hearts=s.hearts.filter(h=>{
        // 原作只確認站立加速，本地以兩倍計。清場及走門僅呼叫 pickup，不推進轉化。
        h.age+=dt*(moving?1:2);
        if(h.age+1e-8<age)return true;
        grow(h,count,hearts);return false;
      });
    }
    s.plants=s.plants.filter(a=>{
      a.life-=dt;
      if(a.life>1e-8)return true;
      plantDeath(a,true);return false;
    });
    if(has(root)){
      s.still=moving?0:(s.still??0)+dt;
      if(s.still+1e-8>=params(root).interval){grow(p,1,root);s.still=0}
    }
    if(s.bombs.length)chase(dt);
    // 17009 的 TriggerNow=1，先召一次，此後每六秒召喚。
    if(has(guard)&&ready(guard)){grow(p,1,guard);arm(guard,params(guard).interval)}
    for(const a of s.plants){
      // 17003 → Buff 621，三秒一層，攻擊、攻速、大小各 +10%。
      if(has(rage)){
        a.rageTime=(a.rageTime??0)+dt;
        const {interval,limit,atkPct,hastePct,scalePct}=params(rage);
        const stacks=min(limit,Math.floor((a.rageTime+1e-8)/interval));
        a.boost=1+atkPct*stacks/100;a.haste=1+hastePct*stacks/100;a.scale=1+scalePct*stacks/100;
      }
      a.wait-=dt;
      if(a.wait>1e-8||(!(a.haste>1)&&s.shots.some(q=>q.plant===a.serial)))continue;
      const target=nearest(a);
      if(!target||dist(a,target)>unit*50)continue;
      a.wait=.2/(a.haste??1); // Character_entity 120100
      const scale=(a.double?.7:1)*(a.boost??1)*plantPower(); // Const 224
      fire(a,target,a.id,{scale,snake:true,color:'#9cde55',plant:a.serial});
      if(has(swarm)&&trigger(params(swarm).rate)){
        // 17005 PlantPro 6，30% 召喚一隻，Value3 暫解作存續秒數。
        const pos=shift(a,unit,random()*turn);
        s.clones.push({...pos,kind:Math.floor(random()*elementalFairies.length),life:params(swarm).life,wait:0});
      }
      if(has(vine)){
        const {count,rate}=params(vine);
        if(trigger(rate))for(let n=0;n<count;n++)fire(a,target,vine,
          {scale:2*scale,speed:6,follow:600,visited:[],size:.4,color:'#54db90'},(n-(count-1)/2)*PI/2);
      }
    }
  }
  function tick(dt,moving){
    if(hp()<=0||world.exitOpen||world.announcement>.36)return;
    s.time+=dt;
    if(has(guard)||has(root)||s.plants.length||s.hearts.length||s.bombs.length)garden(dt,moving);
    accompany(dt);spin();fall(dt);fly(dt);
  }
  function draw(c){
    if(world.eventRoom&&(env.room||!world.exitOpen))return;
    const ink='#42283a',white='#fff7d6';
    function finish(color,border){
      c.fillStyle=color;c.fill();
      if(border){c.strokeStyle=ink;c.lineWidth=border;c.stroke()}
    }
    function oval(x,y,rx,ry,color,border=0,a=0){
      c.beginPath();c.ellipse(x,y,rx,ry,a,0,turn);finish(color,border);
    }
    function cut(points,color,border=0){
      c.beginPath();c.moveTo(...points[0]);for(const pt of points.slice(1))c.lineTo(...pt);
      c.closePath();finish(color,border);
    }
    function line(a,b,color,width){
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    function beam(a,b,color){
      line(a,b,color+'40',7);line(a,b,color,3);line(a,b,white,1);
    }
    c.save();c.lineJoin='round';c.lineCap='round';
    for(const h of s.hearts){
      const {x,y}=h;
      oval(x,y+4,8,3,'#38232566');
      c.save();c.translate(x,y-1+sin(s.time*5)*1.5);
      c.beginPath();c.moveTo(0,5);c.bezierCurveTo(-15,-4,-5,-12,0,-6);
      c.bezierCurveTo(5,-12,15,-4,0,5);finish('#ff5a58',1.4);
      oval(-3,-5,1.8,1.1,white,0,-.5);
      c.beginPath();c.arc(0,-2,10,-PI/2,-PI/2+turn*h.age/params(hearts).age);
      c.lineWidth=1.8;c.strokeStyle='#bcff79';c.stroke();c.restore();
    }
    if(world.exitOpen){c.restore();return}
    for(const a of s.plants){
      c.save();c.translate(a.x,a.y);c.globalAlpha=clamp(a.life,0,1);
      if(a.scale>1)c.scale(a.scale,a.scale);
      oval(0,3,9,3,'#38232566');
      for(const side of [-1,1])oval(4*side,0,5.5,2.5,'#72bf41',1,side*-.56);
      const bloom=a.double?'#ff9865':'#ffd051';
      for(let i=0;i<5;i++){
        const angle=turn*i/5+sin(s.time*3)*.2;
        oval(cos(angle)*5,-7+sin(angle)*5,3.8,2.9,bloom,1,angle);
      }
      oval(0,-7,5,5,ink);oval(0,-7,2.2,2.2,'#cb6f34');oval(-1,-8,1,1,white);c.restore();
    }
    for(const a of s.bombs){
      c.save();c.translate(a.x,a.y+sin(18*s.time)*1.5);
      oval(0,4,7,2.8,'#38232566');
      for(const side of [-1,1])oval(3*side,-11,4.8,2,'#a7e845',1,side*-.58);
      oval(0,-4,6.5,7.5,'#dc4c21',1.6);
      oval(-2,-7,2.5,1.5,'#ffda55');oval(1,-1,1.5,1.5,white);
      c.restore();
    }
    for(const g of s.grenades)if(g.wait<=0){
      const t=g.age/g.duration,x=g.a.x+(g.b.x-g.a.x)*t,y=g.a.y+(g.b.y-g.a.y)*t;
      oval(x,y,5,2.2,'#311d3359');
      c.save();c.translate(x,y-5*unit*t*(1-t));c.rotate(t*turn);
      oval(0,0,5,5,'#663451',1.5);oval(-2,-2,1.5,1.2,white);
      oval(0,-6,2,2,'#ffce53');c.restore();
    }
    const balls=orbit();
    links(balls,(a,b)=>line(a,b,balls.length>4?'#6bffe94d':'#6bffeeaa',1.25));
    for(const b of balls){
      const color=tones[b.kind];
      if(b.id===laserOrb&&s.laserEnd>s.time)beam(b,shift(b,unit*50,b.angle),color);
      c.save();c.translate(b.x,b.y);c.rotate(b.angle);
      cut([[-4,0],[-2,-16],[4,0]],color+'bf');oval(0,0,9,9,color+'40');oval(0,0,6,6,color,1.3);
      if(has(orbPower)){c.beginPath();c.arc(0,0,8,0,turn);c.lineWidth=1.3;c.strokeStyle=white;c.stroke()}
      oval(-2,-2,2,1.4,white);oval(2,2,1,1,white);c.restore();
    }
    for(const r of s.rays){
      const ray=r.id===rayFairy;
      c.save();c.globalAlpha=min(1,ray?r.life*fairySpeed()/.31:r.life*10);
      beam(ray?companionSpot(fairies.findIndex(f=>f.id===r.id)):r.a,r.b,r.color);c.restore();
    }
    function iceSprite(flap){
      for(const d of [-1,1]){
        cut([[4*d,0],[11*d,-5+flap],[10*d,2+flap],[5*d,5]],'#3577cb',1.3);
        cut([[5*d,0],[10*d,-3+flap],[8*d,2+flap]],'#bffaff');
      }
      cut([[-4,3],[0,10],[4,3]],'#3577cb',1.2);
      cut([[-3,4],[0,8],[0,4]],white);
      cut([[-6,3],[-7,-7],[-3,-4],[0,-11],[3,-4],[7,-7],[6,3],[0,5]],'#a4f4ff',1.4);
      cut([[0,-9],[2,-4],[0,-2]],'#3577cb');
      cut([[-6,0],[-3,-2],[0,-1],[3,-2],[6,0],[4,3],[0,4],[-4,3]],'#142e56');
      for(const d of [-1,1])oval(d*2.3,1,1,1.6,white);
    }
    function raySprite(flap){
      const gold='#ffbf36';
      oval(-3,4,5.6,4.5,gold,1.3,-.55);oval(-5,3,3.6,2.6,ink);
      cut([[-3,1],[-9,-3],[-11,-9+flap],[-6,-6+flap],[-6,-11+flap],[0,-6],[2,0]],white,1.3);
      cut([[2,2],[11,1-flap],[8,4-flap],[11,6-flap],[5,7],[1,5]],white,1.3);
      oval(1,-1,6.8,6.8,gold,1.4);oval(1,-1,5,5,'#302659');
      oval(1,-1,3,3,'#50eaff');oval(2,-2,1.7,1.7,white);
      cut([[7,-11],[8,-8],[11,-7],[8,-6],[7,-3],[6,-6],[3,-7],[6,-8]],white,.7);
    }
    function sprite(a,f,clone=false){
      c.save();c.translate(a.x,a.y);
      if(clone){c.scale(.72,.72);c.globalAlpha=clamp(a.life,0,.8)}
      if(has(frenzy)||has(fairyPower))oval(0,0,10,10,has(frenzy)?'#ffd65470':'#ec9efa70');
      if(f.id===iceFairy||f.id===rayFairy){
        const flap=sin(s.time*21*fairySpeed())*1.7;
        if(f.id===iceFairy)iceSprite(flap);else raySprite(flap);
        c.restore();return;
      }
      for(const side of [-1,1]){
        oval(side*6,-3,5,2.4,'#ffffe5e8',1,side*(-.5+sin(s.time*21*fairySpeed())*.5));
        oval(side*2,6,2.4,3,f.color,1,side*.35);
      }
      oval(0,0,6.4,6,f.color,1.5);oval(0,1,5,3.5,ink);
      for(const side of [-1,1])oval(2*side,1,1,1.6,white);
      if(f.id==='field14006')cut([[-5,-5],[-6,-11],[-2,-8],[0,-13],[2,-8],[6,-11],[5,-5]],'#ffdc53',1);
      else if(f.id===bomber){oval(1,-7,3,3,ink);oval(2,-10,1.9,1.9,'#ffd950')}
      else oval(1,-6,4,1.7,'#a8dc4c',1,-.7);
      c.restore();
    }
    for(const [i,f] of fairies.entries())if(has(f.id))sprite(companionSpot(i),f);
    for(const clone of s.clones)sprite(clone,elementalFairies[clone.kind],true);
    for(const q of s.shots){
      c.save();c.translate(q.x,q.y);c.rotate(q.angle);
      if(q.blade){
        if(has(sharpen))c.scale(1.25,1.25);
        if(has(enchanted))line({x:-12,y:0},{x:0,y:0},q.color+'a0',5);
        cut([[-8,-1.4],[-5,-1.4],[-5,-4],[-3,-4],[-3,4],[-5,4],[-5,1.4],[-8,1.4]],'#ffbd49',1);
        cut([[-3,-2],[5,-2],[10,0],[5,2],[-3,2]],q.color,1);line({x:-2,y:0},{x:7,y:0},white,1);
      }else if(q.id===iceFairy||q.id===swarm&&q.element==='ice'){
        cut([[-7,0],[-3,-3],[8,0],[-3,3]],'#50baff',1);
        cut([[-6,0],[-3,-2],[7,0]],white);
      }else{
        const r=q.size*unit;
        cut([[0,-r],[-r*3,0],[0,r]],q.color+'a8');
        oval(0,0,r,r,q.color,1);oval(0,-1,r*.55,r*.5,white);
      }
      c.restore();
    }
    for(const m of s.stars){
      const y=m.y-(25-.3-7.5*m.age*m.age)*unit,color=colors[m.type];
      oval(m.x,m.y,unit,unit*.45,'#35203150');
      c.save();c.translate(m.x+(m.second?38*(1-m.age/fallTime):0),y);
      cut([[-10,1],[-6,-33],[-2,-22],[3,-49],[10,1]],color+'bd');
      oval(0,0,14,14,color+'55');oval(0,0,10,10,color,1.5);
      cut([[0,-8],[2,-2],[7,0],[2,2],[0,8],[-2,2],[-7,0],[-2,-2]],white);
      c.restore();
    }
    c.restore();
  }
  return {onWave,onHurt,onShot,onKill,tick,pickup,draw,poisonMeteor,bladePotion,launchBlade};
};
