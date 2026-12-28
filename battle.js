/* 橡果神射手 • 直式舞台。物理座標以角色腳下向上約一個半徑為基準。 */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const TICKS_PER_SECOND = 90;
  const {sin, cos, hypot, atan2, abs, max, min, random} = Math;
  const clamp = (v, a, b) => min(b, max(a, v));
  const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const angle = (a, b) => atan2(b.y - a.y, b.x - a.x);
  const PI = Math.PI;
  const INK = '#291a17', PAPER = '#fff2cc', WHITE = '#fffbea', RED = '#e33927',
    GOLD = '#ffbe2d', MINT = '#53c497', TEAL = '#217561', DARK = '#622c27';
  // 判定沿用原本的發射位置，動畫的握把、弓弦與搭箭位置使用同一套局部座標。
  function shotOrigin(p) {
    const a=atan2(sin(p.aim),p.face*cos(p.aim));
    return {x:18+8*abs(sin(a))-p.recoil*1.5,y:2+sin(a)*8};
  }
  const launchOffsets=new WeakMap();
  // 記錄用的敵人參照不存檔。需辨識聖物減傷時另外在飛彈保存射手的單位 ID。
  const shooters=new WeakMap(),shards=new WeakSet();
  // 記錄裡用來分辨同名敵人的序號。只在寫記錄時發號，不進檢查點；讀檔續玩後會重新發號。
  const tags=new WeakMap();
  let tagged=0;
  const tag=e=>tags.get(e)||(tags.set(e,++tagged),tagged);
  function grip(p){
    const a=atan2(sin(p.aim),p.face*cos(p.aim)),v=sin(a);
    return {x:22.4+6*abs(v)-7.5*v**6,y:-.5+v*9.2,a};
  }
  function ease(v){
    v=clamp(v,0,1);
    return v*v*(3-2*v);
  }
  function bowPose(p,t,engaged){
    const g=grip(p),walk=p.walk,r=p.recoil;
    const rest=engaged?ease(walk):1;
    const pull=(1-rest)*ease((.29-p.draw)/.24)*(1-ease(r*3));
    const bend=sin(p.step)*walk,settle=sin(PI*r);
    const a=g.a+(.53-g.a)*rest+.14*bend-.065*settle;
    const dx=cos(a),dy=sin(a);
    const x=g.x-1.6*(1-pull)+rest*(19-g.x)+1.35*r;
    const y=g.y+(3.1-g.y)*rest+1.35*bend+(1-pull)*(.38*sin(t*5)+.65);
    const limb=4.4+1.5*pull,span=15.3-1.25*pull;
    const tension=limb+pull*(12.8-5.4*abs(dy))+1.25*r*r*sin(18*r);
    const nx=x-dx*tension,ny=y-dy*tension;
    const length=27.8-5*abs(dy);
    return {x,y,a,nx,ny,tipX:nx+dx*length,tipY:ny+dy*length,limb,span,pull,
      showArrow:engaged&&walk<.35&&r<.22&&p.draw<.34};
  }

  const fx=window.ACORN_TABLES.skills.effects;
  const critical=window.ACORN_TABLES.equipment.critical;
  const pct=value=>value/100,boost=value=>(100+value)/100;
  const burnPeriod=fx.burn.duration/fx.burn.count;
  const paintings=new Map();
  const encounterCenter={x:180,y:320,radius:54};
  const encounters={
    gift:{trim:'#d74426',light:'#ffda64',glow:'#fff1a1'},
    blessing:{trim:'#239e7f',light:'#98ffde',glow:'#abffec'},
    wheel:{trim:'#a54db5',light:'#ffd35e',glow:'#ffcfed'}
  };
  function companion(id) {
    const {interval}=fx[id];
    const svg=window.ARTICONS?.[id];
    if(svg && !paintings.has(id) && typeof Image!=='undefined') {
      const img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      paintings.set(id,img);
    }
    return {id,picture:paintings.get(id),interval,cool:interval*.5,face:1,x:142,y:426,
      power:id==='luna'?0:pct(fx[id].damagePct),trail:null,color:id==='luna'?MINT:id==='ember'?'#ff772d':'#35bceb'};
  }
  const enemyArtwork=window.ACORN_ENEMY_ART||{};
  const enemySprites=new Map();
  function enemySprite(id){
    if(typeof Image==='undefined'||!Object.hasOwn(enemyArtwork,id))return;
    if(!enemySprites.has(id)){
      const image=new Image();
      image.decoding='async';
      const sprite={image,settled:false,loaded:false};
      sprite.ready=new Promise(resolve=>{
        const settled=loaded=>{
          image.onload=image.onerror=null;
          sprite.loaded=loaded;
          sprite.settled=true;
          resolve();
        };
        image.onload=()=>image.decode?image.decode().then(()=>settled(true),()=>settled(false)):settled(true);
        image.onerror=()=>settled(false);
        image.src=enemyArtwork[id];
      });
      enemySprites.set(id,sprite);
    }
    return enemySprites.get(id);
  }
  for(const id of Object.keys(enemyArtwork))enemySprite(id);
  /* 快取靜態輪廓，不快取姿勢。 */
  const lines = new Map();
  function painter(canvas,preview,gateArt) {
    canvas.width = 900;
    canvas.height = 1600;
    canvas.style.touchAction = 'none';
    const c = canvas.getContext('2d');
    c.setTransform(2.5,0,0,2.5,0,0);
    c.lineJoin = c.lineCap = 'round';
    function at(x, y, a=0, sx=1, sy=sx) {
      c.save(); c.translate(x,y);
      if (a) c.rotate(a);
      if (sx!==1 || sy!==1) c.scale(sx,sy);
    }
    const back = () => c.restore();
    function line(d, fill, stroke=INK, w=1.4) {
      if (!lines.has(d)) lines.set(d, new Path2D(d));
      const p = lines.get(d);
      if (fill) {c.fillStyle=fill; c.fill(p);}
      if (stroke) {c.lineWidth=w; c.strokeStyle=stroke; c.stroke(p);}
    }
    function dot(x,y,rx,ry,f,s=null,w=1.3) {
      c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU);
      if (f) {c.fillStyle=f; c.fill();}
      if (s) {c.strokeStyle=s; c.lineWidth=w; c.stroke();}
    }
    function stroke(x,y,a,b,color=INK,w=1.5) {
      c.beginPath(); c.moveTo(x,y); c.lineTo(a,b);
      c.lineWidth=w; c.strokeStyle=color; c.stroke();
    }
    function tube(x,y,ax,ay,bx,by,w=3.5) {
      c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(ax,ay,bx,by);
      c.lineWidth=w; c.strokeStyle=INK; c.stroke();
    }
    function star(x,y,r,rot,color=GOLD) {
      at(x,y,rot,r/10);
      line('M0 -10L3 -3L10 -3L4 2L6 9L0 5L-6 9L-4 2L-10 -3L-3 -3Z',color,INK,1.65);
      back();
    }
    function label(t,x,y,size,f=PAPER,outline=INK,w=3) {
      c.textAlign='center'; c.textBaseline='middle';
      c.font='1000 '+size+'px "Arial Black","Microsoft JhengHei",sans-serif';
      c.strokeStyle=outline; c.lineWidth=w; c.strokeText(t,x,y);
      c.fillStyle=f; c.fillText(t,x,y);
    }
    function glove(x,y,a=0,scale=1) {
      at(x,y,a,scale);
      line('M-3 -2Q-1 -6 1 -3Q5 -4 4 0Q5 4 0 4Q-4 4 -4 0Z',WHITE,INK,1.3);
      line('M-4 1Q-2 -1 0 0M1 -3L1 -1M-2 -3L-2 -2',null,INK,.8);
      back();
    }
    function boots(leg,offset,shoe=GOLD) {
      for (const side of [-1,1]) {
        const gait = leg*side;
        const x = 5*side+gait*7, y=15-abs(gait)*3+gait*2;
        tube(3*side,5+offset,3*side+gait*9+2,9,x,y);
        at(x,y,-gait*.5,side,.96);
        line('M-3 1L-3 -3Q0 -5 3 -3L4 0C10 -3 11 4 6 4H-1Q-4 4 -3 1Z',shoe);
        line('M-3 2Q2 3 8 2',null,INK,1.2);
        stroke(3,0,5,-.5,WHITE,1.15);
        back();
      }
    }
    function eye(x,y,a,scale=1,blink=false) {
      at(x,y,a,scale);
      if (blink) tube(-3,0,0,-2,3,0,1.4);
      else {
        dot(0,0,3.25,5.35,WHITE,INK,1);
        line('M2.6 -1.2C2 -5 -1 -4 -1 0C-1 5 3 5 2.8 .7L1 -.2Z',INK,null);
      }
      back();
    }
    function fox(p,t,scale,engaged) {
      const step=p.step,walk=p.walk,leg=sin(step)*walk,blink=t%3.4>3.31;
      const b=bowPose(p,t,engaged),recoil=p.recoil,face=p.face;
      const aim=sin(b.a),draw=b.pull,follow=sin(PI*recoil);
      const bob=sin(t*5)*(.6-.45*draw)-abs(leg)*2+.85*draw+.4*follow;
      const lean=walk*.095-.055*draw+.06*follow;
      at(p.x,p.y,0,scale*face,scale);
      // 蓬鬆尾巴與白尾尖
      at(-5,5+bob,.12*sin(t*7)+.14*walk-.14*draw+.11*follow);
      line('M1 2C-12 16 -23 8 -24 -8Q-24 -15 -28 -18C-8 -16 -14 -2 1 0Z','#e66a29');
      line('M-24 -5Q-24 -15 -28 -18Q-18 -17 -15 -11L-19 -11L-17 -6L-22 -9L-21 -3Z',PAPER,null);
      line('M-24 -5Q-24 -15 -28 -18Q-18 -17 -15 -11',null);
      back();
      boots(leg,bob);
      at(-follow*1.3-.55*draw,bob,lean);
      // 箭筒、背帶、綠短褲
      line('M-13 -5L-9 -7L-4 5L-10 7Z','#aa5b28');
      line('M-14 -4L-18 -8L-18 -12L-15 -10L-14 -8L-14 -13L-10 -9L-10 -6Z',RED,INK,1.1);
      line('M-6 -5Q-9 -1 -7 7Q0 10 8 7L6 -5Z',INK);
      stroke(-5,4,4,-4,'#bd762d',1.8);
      line('M-7 2Q0 4 7 2L9 8Q5 11 1 9L0 7L-2 9Q-4 10 -9 8Z','#537043');
      dot(1,4.7,1.4,1.5,GOLD,INK,.7);dot(6,4,1.3,1.5,GOLD,INK,.7);
      at(-6,-4,-.14+sin(t*12)*(.09+.17*walk));
      line('M0 -1Q-7 -6 -14 -3L-11 -1L-15 2Q-10 0 -1 3Z',RED);
      back();
      line('M-7 -7Q-1 -3 7 -7Q10 -2 0 0Q-7 0 -7 -7Z',RED);
      at(-.55*draw-.4*follow,-12,aim*(engaged?.35:.06)-follow*.085);
      line('M-11 0Q-16 -4 -14 -14Q-7 -13 -4 -8L5 -9Q7 -15 11 -16Q14 -6 10 -1L11 2L15 4Q6 13 -7 8L-14 8L-11 5L-16 4Z','#f68637',INK,1.65);
      line('M-12 -4L-13 -11L-7 -7Z M7 -9L10 -13L10 -7Z',PAPER,null);
      line('M-14 -4L-11 -7L-10 -4L-8 -6L-7 -2L-12 3Z','#dc5e29',null);
      stroke(-11,-8,-10,-7,'#ffa14a',1.5);
      line('M-13 4Q-10 4 -8 0Q-4 -2 -2 2Q4 4 13 1Q17 2 13 5Q10 11 -4 9L-11 7L-9 5Z',PAPER,null);
      line('M-9 8Q6 13 13 5Q17 2 13 1',null);
      eye(-1,-1,-.1,1,blink); eye(5,-1,-.08,.89,blink);
      if(!blink){
        dot(.3,-2.3,.64,.7,WHITE);dot(6.2,-2.25,.59,.65,WHITE);
        stroke(-4,-6.4,-1,-5.9+draw,INK,1.15);
      }
      dot(12,1,3.2,2.2,INK); dot(13,.25,.95,.65,WHITE);
      dot(-6,3,2,.9,'#f36c36');
      line('M-3 3Q2 6 8 4Q3 13 -3 3Z',WHITE,INK,1);
      stroke(1,4.8,.3,6.6,INK,.55);stroke(4.5,5,4.2,7,INK,.55);
      line('M-4 5Q-4 3 -2 3',null,INK,1);
      // 獵帽和彈性紅羽
      at(-3,-8,.14*sin(step)*walk);
      line('M-8 0Q-8 -7 2 -8Q1 -6 8 -1Q2 3 -8 0Z','#57724c');
      line('M-9 -3Q-4 -2 4 -4Q15 -6 15 -2Q1 3 -9 0Z','#638653');
      stroke(-6,-1.5,2,-1.9,'#96b656',.95);
      at(-5,-2,.1*sin(t*9));
      line('M0 0C-4 -15 -20 -12 -18 -4Q-17 -1 -14 -3C-18 -6 -7 -8 0 0Z',RED,INK,1.15);
      line('M-16 -8Q-10 -13 -2 -3Q-10 -10 -16 -8Z','#ff9a40',null);
      line('M-12 -8Q-6 -8 0 0',null,INK,.72);
      back(); dot(-5,-2,1.4,1.4,GOLD,INK,.8); back();
      back();
      back();
      // 前手推弓，後手捏弦。鬆弦後後手留在臉側，再降肘回到新的搭箭點。
      const {x,y,a,nx,ny,limb,span}=b,dx=cos(a),dy=sin(a);
      const followThrough=ease(recoil/.74);
      const releaseDistance=18.7-5.4*abs(dy)+2.1*follow;
      const relaxed=engaged?ease(walk):1;
      const hx=nx+(x-dx*releaseDistance-nx)*followThrough;
      const hy=ny+(y-dy*releaseDistance-ny)*followThrough+1.8*follow;
      const rx=hx+(-7+leg*4-hx)*relaxed,ry=hy+(5+leg*2-hy)*relaxed;
      const cuff=(sx,sy,ex,ey,wx,wy)=>{
        tube(sx,sy,ex,ey,wx,wy,4.9);
        c.lineWidth=2.05;c.strokeStyle='#b65b28';c.stroke();
        const px=.09*sx+.42*ex+.49*wx,py=.09*sy+.42*ey+.49*wy;
        stroke(px,py,wx,wy,INK,5.5);
        stroke(px,py,wx,wy,'#aa5429',3.4);
        dot(px,py,1.5,1.5,GOLD,INK,.75);
      };
      cuff(4,-1+bob,12,3+y*.55-draw*3,x-dy*2,y+dx*2);
      const elbow=rx-10-draw*4;
      cuff(-4,1+bob,elbow,11+ry*.6-draw*7+follow*2,rx-dy*2,ry+dx*2);
      // 反曲弓兩端向後收，箭尾就是弦的共同端點。動態曲線不進靜態 Path2D 快取。
      for(const h of [-1,1]){
        const u=x-limb*dx-h*span*dy,v=y-limb*dy+h*span*dx;
        stroke(u,v,nx,ny,INK,1.55);
        stroke(u,v,nx,ny,'#ffe4a8',.53);
      }
      at(x,y,a);
      for(const sign of [1,-1]){
        at(0,0,0,1,sign);
        c.beginPath();c.moveTo(.1,1);
        c.bezierCurveTo(2.3,8,-limb-2,span-3,-limb,span);
        for(const [w,color] of [[4.5,INK],[2.3,'#b95225'],[1.15,'#ffb44b']]){
          c.strokeStyle=color;c.lineWidth=w;c.stroke();
        }
        dot(-limb,span,1.9,1.95,GOLD,INK,.95);
        dot(-limb-.4,span-.35,.65,.69,WHITE);
        dot(-.25,4.7,1.9,1.4,GOLD,INK,.85);
        back();
      }
      stroke(0,-3,0,4,INK,4);
      stroke(0,-3,0,4,'#8b5128',2);
      back();
      if(b.showArrow){
        stroke(nx,ny,b.tipX,b.tipY,INK,2.85);
        stroke(nx,ny,b.tipX,b.tipY,GOLD,1.25);
        at(b.tipX,b.tipY,a);
        line('M-6 -3.1L1 0L-6 3.1L-5 0Z',PAPER,INK,1.15);back();
        at(nx,ny,a);
        line('M-3 -2.9L4 -1L5 0L4 1L-3 2.9L-1 0Z',RED,INK,.95);back();
      }
      glove(x-dy*2.75,y+dx*2.75,a-.3,.95);
      glove(rx-dy*2.5,ry+dx*2.5,a+.18+follow*.5,.87);
      back();
    }
    function grin(y,angry=false) {
      at(0,y);
      eye(-3.3,0,-.12); eye(3.2,.1,.1,.98);
      line('M-7 -6Q-4 -6 -1 -4M1 -4L6 -6',null,INK,1.65);
      line('M-5 5Q1 8 7 4Q2 13 -5 5Z',DARK,INK,1.2);
      if (!angry) stroke(-2,6,3,6.2,WHITE,1.25);
      else dot(1,7.1,1.8,.8,'#f86359');
      back();
    }
    function enemyShape(e,t,step,b) {
      if (e.kind===1) {
        for (const side of [-1,1]) {
          at(-7,-5,-.25+side*(.48+.33*sin(t*41)));
          dot(-7,-7,5.1,10,'#dff9e8',INK,1.35);
          stroke(-8,-10,-4,0,'#79a89e',.9); back();
        }
        line('M-11 -2L-21 2L-11 5Z',INK);
        tube(-5,6,-10,14,-13,11,2.7); tube(4,6,3,14,8,11,2.7);
        dot(-5,11,3,2,INK);
      } else boots(step*(e.z>0 ? .9 : .57),b,e.kind===0?'#745338':RED);
      at(0,b,step*.05);
      for (const side of [-1,1]) {
        const handY=3+side*step*4;
        tube(side*8,-1,side*18,-4,side*14,handY,2.9);
        glove(side*14,handY,side*.27,.84);
      }
      if (e.kind===0) {
        line('M-9 -8Q-8 -3 -11 4C-13 13 11 12 11 5L8 -8Z','#ffe8ae');
        dot(0,-6,16,4.4,'#ad553b',INK,1.3);
        line('M-17 -5Q-14 -21 -3 -21C8 -23 14 -17 17 -6Q15 -4 11 -5Q-1 -8 -14 -4Z',RED,INK,1.8);
        at(-9,-15,.75); dot(0,0,2.7,4,PAPER); back();
        dot(8,-12,3.3,3,PAPER); dot(1,-18,1.9,1.5,PAPER);
        stroke(-10,-7,-7,-8,'#fe8a45',1.3);
        grin(.6);
      } else if (e.kind===1) {
        dot(-1,0,14.1,10.8,GOLD,INK,1.55);
        line('M-7 -10Q-12 0 -6 10L-1 10Q-6 -1 -2 -11Z',INK,null);
        tube(4,-8,3,-15,0,-16,1.2); tube(9,-8,10,-15,14,-15,1.2);
        dot(0,-16,2,2,INK); dot(14,-15,2,2,INK);
        dot(6,-1,9.4,9.8,'#ffcb47',INK,1.35); at(6,-1); grin(-1,true); back();
      } else {
        line('M-12 -5Q-14 5 0 13Q13 5 12 -6Z','#cd7430',INK,1.6);
        line('M-12 -1Q-11 6 -3 9L-6 -2Z','#924027',null);
        line('M0 -13Q1 -21 9 -18Q1 -17 4 -12Z',TEAL);
        line('M-14 -5C-18 -19 10 -24 14 -8Q15 -5 12 -5L-12 -4Z','#83442b');
        line('M-11 -9L-6 -6L-3 -10L1 -6L5 -10L10 -7M-7 -13L-3 -10L1 -14L5 -11L8 -14',null,'#d8954d',1);
        grin(.8,true);
      }
      if(e.alt){
        if(e.kind===0){
          line('M4 3Q15 8 18 1L21 3Q18 12 5 5Z','#864226',INK,1.15);
          line('M15 -4H24L23 3L18 4Z','#df872b',INK,1.2);
          dot(19,-6-sin(t*8),3,2.5,PAPER,INK,.7);
        }else if(e.kind===1){
          line('M-11 -3Q-24 -2 -26 6L-18 3L-18 8L-8 1Z','#0992ad',INK,1.25);
          line('M-5 -13L16 -10L15 -6L-6 -9Z','#48d1ce',INK,1.1);
        }else{
          line('M-12 -12L-16 -22L-6 -16L-3 -26L2 -17L10 -24L10 -13Z','#85ad41',INK,1.35);
          line('M-10 -8L-4 -10L3 -9L11 -12',null,'#d9f378',1.8);
        }
      }
      if (e.boss) {
        at(-2,e.kind===0?-19:-14,-.15);
        line('M-7 0L-10 -10L-3 -6L0 -13L4 -6L11 -11L8 0Z',GOLD,INK,1.3);
        dot(.4,-4.2,2,2,RED,INK,.8);
        stroke(-5,-1.6,6,-1.6,PAPER,.9); back();
      }
      back();
      if (e.flash>0) dot(0,-2,14,13,'rgba(255,247,185,.65)');
    }
    function baddie(e,t) {
      const step=sin(e.phase+9*t),b=-abs(step)*1.7;
      const sprite=enemySprite(e.unitId);
      at(e.x,e.y-e.z,0,e.f*e.scale,e.scale);
      if(sprite?.loaded&&sprite.image.naturalWidth&&sprite.image.naturalHeight){
        const {image}=sprite;
        const fit=min(52/image.naturalWidth,52/image.naturalHeight);
        const width=image.naturalWidth*fit,height=image.naturalHeight*fit;
        const feet=e.kind===1?20:17;
        at(0,feet+b,step*.045);
        if(e.flash>0)c.filter='brightness(1.4)';
        c.drawImage(image,-width/2,-height*.95,width,height);
        back();
      }else enemyShape(e,t,step,b);
      back();
      if(e.reinforcement){
        at(e.x-16,e.y-e.z+11,.12);
        line('M-7 -6H7V1L0 8L-7 1Z',TEAL,INK,1.5);
        line('M-4 1L0 -3L4 1',null,PAPER,2);
        back();
      }
      if(e.frozen>0||e.ice>0){
        at(e.x,e.y+16,0,1,.39);
        dot(0,0,21,21,'#8ceaf464','#dfffff',2);
        for(let n=0;n<6;n++){c.rotate(PI/3);line('M0 -16L-4 -23L0 -31L4 -23Z','#bdeff8','#226480',1)}
        back();
      }
      if(e.burns>0||e.fireLeft>0){
        at(e.x+e.r,e.y-e.z-9,.2*sin(t*12),.8,1+.14*sin(t*24));
        line('M-6 0Q-10 -5 -4 -12L-3 -8Q1 -11 0 -18C11 -8 9 4 0 4Q-4 4 -6 0Z','#ff7539',INK,1.25);
        line('M-3 -1L0 -8L3 -1Q2 4 -3 -1Z','#ffef85',null);back();
      }
      if (!e.boss && e.hp<e.maxHp) {
        const y=clamp(e.y-e.z-29,87,543);
        stroke(e.x-12,y,e.x+12,y,INK,4.5);
        stroke(e.x-12,y,e.x-12+24*e.hp/e.maxHp,y,'#ff5940',2.3);
      }
    }
    function bossMeter(e){
      const fill=clamp(e.hp/e.maxHp,0,1),enraged=Forest.phaseTwo(e);
      at(180,88);
      line('M-127 0L-134 -9L-104 -7H104L134 -9L127 0L134 9L104 7H-104L-134 9Z',enraged?RED:'#ab412d',INK,1.6);
      stroke(-111,1,111,1,INK,17);
      stroke(-111,0,111,0,'#f3c26a',15);
      stroke(-111,0,111,0,'#542e27',12);
      stroke(-111,0,-111+222*fill,0,enraged?'#fb6e28':'#d9442e',10);
      stroke(-111,-2.5,-111+222*fill,-2.5,'#ffb06e',2);
      for(const x of [-55.5,55.5])stroke(x,-5,x,5,'#421f18ab',1);
      for(const d of [-1,1])dot(0,d*6,2.2,2.2,GOLD,INK,.9);
      label(e.name+'  '+Math.ceil(fill*100)+'%',0,.6,10,WHITE,INK,2.5);
      at(-122,-1,-.17,.86);
      line('M-8 6L-11 -6L-4 -2L0 -10L4 -2L11 -6L8 6Z',GOLD,INK,2);
      dot(0,1,2,2,RED,INK,1);back();
      label(enraged?'Ⅱ':'Ⅰ',122,0,11,GOLD,INK,2);back();
    }
    function arrow(q) {
      // 只在離弦的最初幾幀補間握把到碰撞座標的距離，命中和飛行計算不變。
      const start=launchOffsets.get(q),blend=start?ease(1-(start.life-q.life)/.095):0;
      at(q.x+(start?start.x*blend:0),q.y+(start?start.y*blend:0),q.a,q.scale??1);
      const trail=({ice:'#9ce8ffcc',fire:'#ff913bbf',poison:'#bbef53cf',lightning:'#8ceaffdf'})[q.element]||
        (q.crit?'#ffd132af':'#fff4b994');
      if(q.blade){
        stroke(-24,0,-8,0,'#a8e0ad9e',4);
        line('M-12 0L-3 -4L12 0L-3 4Z',PAPER,TEAL,1.4);
        stroke(-6,-5,-6,5,GOLD,2);back();return;
      }
      if(q.giant){
        stroke(-30,0,4,0,'#ec793d88',10);stroke(-30,0,4,0,'#ffe175',4);
        line('M-4 -7L9 0L-4 7',null,'#72361c',5);
        line('M-4 -7L9 0L-4 7',null,'#ffefd0',2.8);
        back();return;
      }
      stroke(-22,0,-5,0,trail,3);
      stroke(-10,0,5,0,INK,3); stroke(-10,0,5,0,GOLD,1.25);
      line('M1 -4L10 0L1 4L3 0Z',q.crit?GOLD:WHITE,INK,1.3);
      line('M-7 -1L-13 -3L-11 0L-13 3L-7 1Z',q.fire?GOLD:RED,INK,1);
      back();
    }
    function particle(m) {
      const k=clamp(m.life/m.maxLife,0,1);
      at(m.x,m.y); c.globalAlpha=min(1,k*2);
      if (m.kind==='star') star(0,0,m.r*(.55+.45*k),m.life*7,m.color);
      if (m.kind==='dust') dot(0,0,m.r*(1.2-k),m.r*(1-k*.8),m.color,'#42211480',.75);
      if (m.kind==='ring') dot(0,0,m.r*(1-k),m.r*(1-k),null,m.color,1+4*k);
      if (m.kind==='label') label(m.text,0,0,m.r*(1+.25*sin(k*PI)),m.color,INK,2.9);
      if(m.kind==='arc'){
        c.rotate(atan2(m.dy,m.dx));
        const d=hypot(m.dx,m.dy);
        for(const [color,w] of [[INK,5],['#f6ba25',3.5],[WHITE,1.6]]){
          stroke(0,0,d*.47,-6,color,w);stroke(d*.47,-6,d*.40,6,color,w);
          stroke(d*.40,6,d,0,color,w);
        }
      }
      if (m.kind==='spark') {
        c.rotate(atan2(m.vy,m.vx));
        stroke(0,0,m.r*k,0,INK,3.2); stroke(0,0,m.r*k,0,m.color,1.75);
      }
      back();
    }
    // 風先貼地捲起，再把秋葉拋出。軌跡以施放位置為原點，不隨角色平移。
    function gust(g,t) {
      const k=(t-g.start)/.85;
      if(k>=1) return;
      const fade=min(1,(1-k)*3), radius=18+365*k*k;
      at(g.x,g.y-80*k);
      for(let i=0;i<3;i++) {
        const a=i*TAU/3-9*k;
        at(0,0,a,radius/100);
        c.globalAlpha=fade*.85;
        line('M-10 -102Q71 -102 97 -26Q67 -92 -10 -102Z',PAPER,'#b95820',1);
        line('M37 -80Q88 -59 93 4Q81 -52 37 -80Z',GOLD,null);
        back();
      }
      for(let i=0;i<36;i++) {
        const a=i*2.4-k*6.2, r=10+(i%7+1)*k*68;
        const x=cos(a)*r, y=sin(a)*r*(.48+k*.6)-i%5*k*16;
        const size=.55+.14*(i%5);
        at(x,y,a+3.6*k,size*(.45+.55*abs(sin(13*k+i))),size);
        c.globalAlpha=fade;
        line('M0 8Q-8 3 -6 -4L-3 -2L0 -11L3 -3L6 -5Q7 4 0 8Z',
          [GOLD,'#da4621','#f88b20'][i%3],INK,1.2);
        line('M0 10L0 -5M0 4L4 0M0 1L-3 -2',null,DARK,.9);
        line('M1 -5L2 1L4 -1Z',PAPER,null);
        back();
      }
      back();
    }
    function friend(pet,t,scale) {
      const trail=pet.trail, elapsed=trail ? t-trail.time : Infinity;
      if(elapsed<.24) {
        // 技能當下的軌跡留在原處，移動時也能看出命中方向。
        const k=elapsed/.24;
        at(trail.x,trail.y,trail.a);
        c.globalAlpha=1-k;
        stroke(k*trail.len,0,trail.len,0,pet.color,5);
        stroke(k*trail.len,0,trail.len,0,PAPER,1.8);
        for(let i=1;i<=3;i++) star(trail.len*(k+i*(1-k)/4),5*sin(i*4+11*k),3,k*5,pet.color);
        back();
      }
      const lift=sin(7*t), kick=max(0,1-elapsed/.32);
      at(pet.x,pet.y-kick*6,pet.face*(lift*.09-.3*kick),pet.face*scale,scale);
      if(pet.picture?.naturalWidth) c.drawImage(pet.picture,-16,-16,32,32);
      else star(0,0,8,lift*.1,pet.color);
      if(kick) star(13,-6,8*kick,.3,WHITE);
      back();
    }
    // 場中的盤面轉動與開獎互相獨立。
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    function entryWheel(t){
      dot(0,1,27,27,'#a23934',INK,2.1);
      dot(0,0,25.5,25.5,GOLD,INK,1.4);
      at(0,0,t*.56);
      for(let i=0;i<6;i++){
        at(0,0,i*TAU/6);
        line('M0 0L-10.6 -18.36A21.2 21.2 0 0 1 10.6 -18.36Z',gateArt?.wheelColors?.[i]??(i%2?MINT:GOLD),INK,1.25);
        dot(0,-15,2.1,2.1,WHITE,'#6f3434',.95);
        back();
      }
      back();
      for(let i=0;i<12;i++){
        at(0,0,i*TAU/12);
        dot(0,-23.4,1.4,1.4,cos(t*5+i*PI)>0?WHITE:'#ff8026');
        back();
      }
      dot(0,0,7,7,'#b94f29',INK,1.4);
      star(0,0,6,0,'#ffed6c');
      line('M-6 -27Q0 -31 6 -27L1 -16Q0 -15 -1 -16Z',RED,INK,1.8);
      dot(0,-25,2.1,2.1,GOLD,INK,1);
    }
    function encounterStand(kind,t){
      const {trim,light,glow}=encounters[kind];
      if(still)t=0;
      const beat=sin(t*3),{x,y,radius}=encounterCenter;
      at(x,y);
      dot(0,0,radius,37,glow+'38',trim+'9c',2);
      dot(0,0,radius-6,31,null,light+'ba',1.4);
      dot(0,3,23,8,'#45241753');
      if(kind==='wheel'){
        line('M-6 -32H6L8 2H-8Z','#a35a3c',INK,2);
        line('M-13 0H13L18 7H-18Z',GOLD,INK,2);
        at(0,-35,0,1.15);
        entryWheel(t);
        back();
      }else{
        at(0,-24+beat*2.5);
        const portrait=gateArt?.[kind];
        if(portrait?.complete&&portrait.naturalWidth)c.drawImage(portrait,-44,-49,88,68);
        else{
          dot(0,-17,26,23,trim,INK,1.8);
          star(0,-19,15,0,light);
        }
        back();
      }
      for(const side of [-1,1])star(side*35,-20+5*beat,4,t*.3,light);
      back();
    }
    // 一般出口沿用原本的老樹門。
    function honeyGate(t){
      const beat=sin(t*4);
      at(180,126);
      dot(0,12,51,11,'#62321955');
      dot(0,0,62+beat*3,40+beat*3,'#fffec02e');
      line('M-36 11L-34 -9C-33 -49 30 -53 35 -9L37 10L28 14H-24Z','#ad512c',INK,2.4);
      line('M-32 6L-30 -9C-28 -43 26 -47 31 -9L33 6Z','#eba250','#6e361d',1.6);
      line('M-26 9V-8C-25 -36 24 -38 26 -8V9Z','#fce573',INK,2);
      line('M-22 8V-6Q-21 -24 0 -25Q21 -24 22 -6V8Z',WHITE,null);
      for(const s of [-1,1]){
        at(s*31,0,0,s,1);
        line('M-5 -10L-3 3M1 -8L2 -2M-9 -18L-3 -21',null,'#9c452b',1.5);
        line('M-5 -12Q-1 -27 15 -24Q13 -13 -5 -12Z',TEAL,INK,1.6);
        line('M-5 -12Q4 -20 13 -14Q7 -6 -5 -12Z',MINT,INK,1.4);
        line('M-6 11Q-4 -3 10 1Q9 12 -6 11Z',MINT,INK,1.7);
        dot(3,6,3,3,GOLD,INK,1.2);
        back();
      }
      line('M-30 7Q-2 5 29 7L34 13Q2 16 -34 13Z','#ddb05b',INK,1.9);
      stroke(-25,10,25,10,WHITE,1.7);
      at(0,-33,0,1+.03*beat);
      line('M0 -9L10 -1L7 7L0 11L-7 7L-10 -1Z',GOLD,INK,2);
      line('M-5 -1L0 -5L5 -1L0 5Z',WHITE,null);
      back();
      for(let i=0;i<7;i++){
        const k=(t*.65+i/7)%1;
        const x=(i%2?1:-1)*(38+9*sin(i*9+k*4));
        star(x,19-k*47,1+3*sin(k*PI),t+i,WHITE);
      }
      at(0,37+beat*4);
      line('M-5 12V2H-14L0 -13L14 2H5V12Z',GOLD,INK,2.6);
      line('M-7 -1L0 -8L7 -1',null,WHITE,2.2);
      back();back();
    }
    // 安全房共用橡果小使者的身形，各種事件有獨立的裝束和信物。
    function sanctuary(type,t){
      const tint={gift:'#497db9',blessing:TEAL,door:'#b3642e',bargain:'#a54450',wheel:'#ae5792'}[type];
      c.fillStyle=tint+'30';c.fillRect(0,0,360,640);
      dot(180,322,139,135,'#fff0b654','#ffebad95',3);
      dot(180,322,122,119,'#fff0b643','#ffebad89',1.6);
      for(const s of [-1,1]){
        at(180,322,0,s,1);
        line('M-8 -124Q-104 -128 -123 -21M-8 124Q-104 128 -123 21',null,'#fff9c5',2.6);
        for(const y of [-1,1]){
          at(-68,y*106,0,1,y);
          line('M-1 0Q-10 -15 -23 -10Q-18 2 -1 0Z',MINT,TEAL,1.3);
          line('M-1 0Q-11 3 -9 12Q-1 10 -1 0Z',TEAL,null);
          dot(0,0,4,4,GOLD,DARK);
          back();
        }
        back();
      }
      for(let i=0;i<12;i++){
        const a=i*TAU/12+.08*sin(t+i);
        dot(180+102*cos(a),322+97*sin(a),3,3,'#fff9cc');
      }
      // 站在走道旁，保留中央通道和玩家的視線。
      const bob=sin(t*3);
      dot(99,351,26-bob*2,6,'#492b2266');
      at(99,306+4*bob,0,1.37);
      if(type==='blessing'||type==='gift'){
        for(const s of [-1,1]){
          at(s*12,-1,s*.18*bob,s,1);
          line('M-3 3Q8 3 19 -16Q24 -2 15 1Q21 2 13 7Q10 11 -3 9Z',WHITE,INK,1.8);
          line('M4 4L13 1M6 7L11 6',null,'#bc956e',1);
          back();
        }
      }
      boots(bob*.38,3);
      line('M-8 1Q-14 9 -13 13Q0 19 13 13L8 1Z',tint,INK,1.8);
      line('M-11 11Q0 15 11 11',null,GOLD,1.8);
      for(const s of [-1,1]){
        const y=s>0?1+bob*3:10;
        tube(s*8,3,s*16,6,s*16,y,3.5);
        glove(s*16,y,0,1.05);
      }
      dot(0,-6,14,13,'#f9b859',INK,2);
      dot(2,-4,11,9,PAPER);
      for(const x of [-3,6]){
        dot(x,-6,2.4,4.6,INK);
        dot(x+.7,-8,1,1,WHITE);
      }
      line('M-1 0Q3 4 6 0',null,INK,1.3);
      dot(-8,-1,2.4,1.4,'#f98e69');
      line('M-16 -11Q-17 -25 0 -24Q13 -24 16 -13Q12 -16 5 -12Q-1 -10 -8 -13Z',tint,INK,2);
      line('M-9 -18L-6 -21M-1 -17L2 -21M6 -18L8 -19',null,PAPER,1.1);
      if(type==='blessing')dot(0,-30,12,3,null,'#ffdb48',3.4);
      if(type==='gift'){
        line('M-10 -20L-12 -29L-5 -24L0 -33L6 -24L12 -29L10 -20Z',GOLD,INK,1.6);
        dot(0,-24,2.3,2.3,RED,INK,1);
      }
      if(type==='bargain')for(const s of [-1,1]){
        at(s*9,-21,0,s,1);
        line('M-3 0Q9 -3 6 -11Q16 -5 5 4Z',PAPER,INK,1.6);
        back();
      }
      if(type==='door'){
        line('M0 -23Q0 -35 -13 -32Q-9 -24 0 -23Q5 -36 14 -33Q10 -25 0 -23Z',MINT,INK,1.7);
      }
      if(type==='wheel'){
        at(0,-26,t*.8);
        dot(0,0,9,9,GOLD,INK,1.5);
        for(let i=0;i<6;i++){at(0,0,i*TAU/6);dot(0,-5,1.8,1.8,i%2?TEAL:RED);back()}
        dot(0,0,2.2,2.2,WHITE,INK,1);back();
      }
      star(0,8,4,t*.3,GOLD);
      back();
    }
    function spawnMark(x,y,announcement){
      const pulse=still?0:sin((announcement-.37)*TAU);
      dot(x,y,13+2*pulse,5+pulse,'#ffe5a777','#fff4cb',1.4);
      dot(x,y,7,2.8,null,'#b27b4599',1);
      dot(x,y,3,1.4,PAPER);
    }
    function paint(world) {
      const {p,enemies,arrows,bullets,motes,drag,shake,announcement,leaves,shield}=world;
      const t=world.t+world.walkTime;
      c.clearRect(0,0,360,640);
      at(shake*sin(t*180),shake*cos(t*210));
      if(world.eventRoom)sanctuary(world.eventRoom,t);
      const encounter=world.exitOpen&&Object.hasOwn(encounters,world.exitKind);
      if(world.exitOpen&&!encounter)honeyGate(t);
      for(const [x,y] of world.cover||[]){
        dot(x+2,y+8,25,9,'#45241766');
        dot(x,y,19,13,'#984425',INK,2.5);
        dot(x,y-6,19,12,'#f5bb66',INK,2.5);
        dot(x,y-6,12,7,null,'#a75e39',1.8);
        dot(x-2,y-6,5,3,null,'#a75e39',1.5);
        dot(x-13,y+6,4,3,MINT,INK,1.3);
      }
      if(encounter)encounterStand(world.exitKind,t);
      if(world.hearts)for(const h of world.hearts){
        dot(h.x,h.y+5,8,3,'#38232566');
        at(h.x,h.y-1+(still?0:sin(t*5)*1.5));
        line('M0 6C-15 -4 -5 -12 0 -6C5 -12 15 -4 0 6Z','#ff5a58',INK,1.5);
        dot(-3,-5,1.8,1.1,WHITE);back();
      }
      // 沿用換波時的短暫等待，先描出出生點，再顯示敵人。受擊、受狀態和戰中生成的敵人照常繪製。
      const entering=world.waveHud&&world.wave>1&&!world.boss&&announcement>.37;
      const actors=[p];
      for(const e of enemies){
        if(world.hidden?.(e))continue;
        const feet=e.y+(e.kind===1?21:17)*e.scale;
        if(entering&&!e.boss&&!e.split&&!e.reinforcement&&e.hp===e.maxHp&&e.flash<=0&&
            !(e.frozen>0||e.ice>0||e.burns>0||e.fireLeft>0||e.moveTime>0||e.landing)){
          spawnMark(e.x,feet,announcement);
          continue;
        }
        actors.push(e);
        dot(e.x,feet,14*e.scale,4*e.scale,'#492b2280');
      }
      const size=world.actorScale/1.18;
      dot(p.x,p.y+21*size,17*size,4.8*size,'#47291d85');
      if(world.gust) gust(world.gust,t);
      for(const pet of world.friends) friend(pet,t,world.petScale);
      actors.sort((a,b)=>a.y-b.y);
      for (const a of actors) {
        if (a!==p) {
          baddie(a,t);
          if(world.farGuard?.(a)){
            const r=max(22*a.scale,a.r+5);
            dot(a.x,a.y-a.z-2,r,r,'#a1edff30','#8eefff',2);
          }
        }
        else {
          if (shield) dot(p.x,p.y-2,31*size,32*size,'#b9fff222','#fffae6',2);
          if (p.inv>0 && sin(t*33)>0) c.globalAlpha=.55;
          fox(p,t,world.actorScale,enemies.length>0); c.globalAlpha=1;
          if (shield) dot(p.x,p.y-2,30*size,31*size,null,'#31a883',1.5);
        }
      }
      world.drawSkills?.(c);
      if(world.slowRadius)dot(p.x,p.y,world.slowRadius,world.slowRadius,'#a6efb81c','#a6efb487',1.6);
      for (const l of leaves) {
        at(l.x,l.y,t*5+l.index*PI);
        line('M0 9Q-13 0 1 -10Q10 4 0 9Z',MINT,INK,1.4);
        stroke(0,9,1,-4,TEAL,1.5); back();
      }
      for (const q of arrows) arrow(q);
      for (const q of bullets) {
        stroke(q.x,q.y,q.x-q.vx*.095,q.y-q.vy*.095,'#ff9f3baf',7);
        if(q.fragment)dot(q.x,q.y,q.r+5,q.r+5,'#ffac4066',GOLD,1.5);
        dot(q.x,q.y,q.r+1,q.r+1,RED,INK,1.8);
        dot(q.x-1,q.y-1,q.r*.52,q.r*.52,WHITE);
      }
      for (const m of motes) particle(m);
      back();
      if (drag) {
        dot(drag.x,drag.y,29,29,'#27181450',PAPER,1.5);
        dot(drag.x+drag.dx,drag.y+drag.dy,12,12,'#ffcc4cdb',INK,1.9);
      }
      const boss=enemies.find(e=>e.boss&&e.hp>0);
      if(boss)bossMeter(boss);
      if (announcement>0&&(!world.waveHud||world.wave===1||world.boss)) {
        const a=announcement;
        at(180,world.centerStart?390:p.y>321?337:304,-.064,1+.1*sin(a*10)); c.globalAlpha=min(1,a*3);
        const boss=world.boss;
        const caption=boss?'首領登場':world.waveLabel;
        label(caption,0,2,22,INK,INK,5);
        label(caption,0,0,22,boss?GOLD:PAPER,INK,4);
        for(const sign of [-1,1]) star(sign*(boss?68:60),0,7,sign*a,GOLD);
        back();
      }
    }
    if(preview){
      const {units,selected}=preview;
      canvas.width=480;canvas.height=600;
      c.setTransform(4/3,0,0,4/3,0,-126);
      c.fillStyle='#f3d18a';c.fillRect(0,90,360,460);
      for(let i=0;i<10;i++)stroke(0,100+i*50,360,100+i*50,'#83501e29',2);
      for(let i=0;i<8;i++)stroke(30+50*i,95,30+50*i,550,'#83501e29',2);
      const crowded=units.length>7;
      const order=Array.from(units.keys());
      if(crowded&&units[selected])order.push(...order.splice(selected,1));
      for(const i of order){
        const u=units[i],{x,y}=u.spawn;
        const scale=u.boss?1.65:u.sprouts?.95:crowded?.72:1;
        dot(x,y+scale*13,scale*20,scale*7,'#88502766');
        if(selected===i)dot(x,y,36,36,'#fff2ba','#b94423',6);
        baddie({...u,x,y,f:x<180?1:-1,scale,phase:i*.5,z:0,hp:u.life,maxHp:u.life},0);
        label(String(i+1),crowded?x:x+(x>180?-25:25),y+(crowded?12:19),crowded?23:26,selected===i?GOLD:WHITE,INK,5);
      }
      return;
    }
    return Object.assign(paint,{fox});
  }
  window.createDuelActor=canvas=>painter(canvas).fox;
  const formationPaints=new WeakMap();
  window.drawFormation=(canvas,units,selected)=>{
    const paint=()=>painter(canvas,{units,selected});
    formationPaints.set(canvas,paint);
    paint();
    const sprites=new Set(units.map(u=>enemySprite(u.unitId)).filter(sprite=>sprite&&!sprite.settled));
    if(sprites.size)Promise.all([...sprites].map(s=>s.ready)).then(()=>{
      if(canvas.isConnected!==false&&formationPaints.get(canvas)===paint)paint();
    });
  };

  const wheelRows=window.ACORN_TABLES.skills.wheel||[];
  const roomKinds=['door','blessing','gift','bargain','wheel'];
  const wheelCard=index=>({...wheelRows[index],index});
  const wheelBonus=row=>({id:row.id,name:row.name,icon:row.icon,desc:'本局攻擊力增加 '+row.amount+'%'});
  const enemyRows=window.ACORN_TABLES.enemies.units;
  const kits=window.ACORN_TABLES.enemies.patterns;
  const validFragment=f=>f===undefined||(Number.isInteger(f?.count)&&f.count>=2&&f.count<=24&&
    [f.damage,f.scale].every(k=>k===undefined||Number.isFinite(k)&&k>0&&k<=1)&&
    (f.after===undefined||Number.isFinite(f.after)&&f.after>=.05&&f.after<=10)&&
    (f.bounce===undefined||Number.isInteger(f.bounce)&&f.bounce>=0&&f.bounce<=10));
  const validSnake=s=>s===undefined||(Number.isFinite(s?.amplitude)&&s.amplitude>=1&&s.amplitude<=96&&
    Number.isFinite(s.frequency)&&s.frequency>=.1&&s.frequency<=8&&Object.keys(s).length===2);
  const validDeathSpawn=s=>s&&Number.isInteger(s.count)&&s.count>=1&&s.count<=window.ACORN_TABLES.enemies.split.scatter.length&&
    enemyRows.some(row=>row.id===s.unit&&row.role!=='boss')&&Object.keys(s).length===2;
  const validMelee=e=>{
    const {locked,landing}=e;
    if(locked?.fixedWarn!==undefined&&(e.boss||locked.fixedWarn!==true||
      !['rush','jump','shoot'].includes(locked.action)||!Number.isFinite(locked.tell)||locked.tell<0||locked.tell>10))return false;
    if(locked?.track!==undefined&&(e.boss||locked.action!=='rush'||typeof locked.track!=='boolean'))return false;
    const duration=locked?.landingWindow;
    if(duration!==undefined&&(e.boss||locked.action!=='jump'||!Number.isFinite(duration)||duration<.05||duration>2))return false;
    return landing===undefined||!!landing&&duration!==undefined&&e.action==='jump'&&e.warn===0&&e.moveTime===0&&
      [landing.x,landing.y,landing.left,e.area].every(Number.isFinite)&&landing.left>0&&landing.left<=duration&&e.area>0&&
      typeof landing.spent==='boolean'&&Object.keys(landing).length===4;
  };
  const copy=value=>JSON.parse(JSON.stringify(value));
  // 存檔只保留選項的 ID 與已擲出的治療量。還原時從企劃表取回名稱、圖示及說明，不重新抽樣。
  function readCard(row,kind,choiceRules){
    const {id,healPct}=row;
    if(kind==='wheel'){
      const index=wheelRows.findIndex(row=>row.id===id);
      return index<0?null:wheelCard(index);
    }
    if(id==='pulse'){
      const row=wheelRows.find(row=>row.id===id);
      return row&&wheelBonus(row);
    }
    let card=(choiceRules===1?Forest.cards.researchById.get(id):null)||
      PERKS.find(row=>row.id===id)||Object.values(Forest.cards.events).flat().find(row=>row.id===id);
    if(!card)return null;
    if(id==='heal'&&healPct!=null){
      if(!Number.isFinite(healPct)||healPct<0||healPct>1)return null;
      const desc=window.ACORN_TABLES.skills.events.blessing[0].desc.replace('{healPct}',Math.round(healPct*100));
      card={...card,healPct,desc};
    }
    return choiceRules===1&&kind&&!['door','blessing'].includes(kind)?Forest.cards.restoreResearch(kind,card,row):card;
  }
  const researchAbility=id=>id!=='decline'&&Forest.cards.researchById.has(id);
  const ownedCard=(id,choiceRules)=>PERKS.some(row=>row.id===id)||(choiceRules===1&&researchAbility(id));
  const talentKeys=['speedPct','movePct','critPct','critDmgPct','dodgePct','heal','flatGuard'];
  const validTalent=(key,v)=>typeof v==='number'&&v>=0&&
    Number.isSafeInteger(key==='critPct'||key==='dodgePct'?v*2:v);
  const validSkillRate=v=>Number.isSafeInteger(v)&&v>=0&&v<=100;
  // 聖物特殊屬性。攻擊、生命與套裝已在出發面板計入，不再乘第二次。
  const relicStats=new Set([
    'MoveSpeed%','AttackSpeed%','CritRate%','CritValue%','Miss%','HurtDecrease%',
    'HurtReduceForBoss%','HurtReduceForMonster%','HurtReduceForFly%','HurtReduceForGround%',
    'BossHurtAdd','HurtAddForMonster%','HurtAddForFly%','HurtAddForGround%','MainWeaponHurt%',
    'SpriteAttack%','RotateBallAttack%','FlySwardAttack%','StallFallHurt%','PlantAttack%',
    'FireHurtAdd','IceHurtAdd','ThunderHurtAdd','PoisonHurtAdd'
  ]);
  const validRelicStat=(key,value)=>relicStats.has(key)&&Number.isFinite(value)&&value>=0&&
    Number.isSafeInteger(Math.trunc(value));
  // 屬性明細與戰鬥共用同一份有效聖物詞條。
  const activeRelics=values=>Object.fromEntries(Object.entries(values||{}).filter(([k,v])=>validRelicStat(k,v)&&v>0));
  const allyStats={107:'FlySwardAttack%',108:'RotateBallAttack%',130:'StallFallHurt%',131:'StallFallHurt%',
    140:'SpriteAttack%',170:'PlantAttack%'};
  function canRestore(s){
    if(!s||s.version!==1||!Number.isInteger(s.stage)||!Forest.maps[s.stage-1])return false;
    if(s.talents!==undefined&&(!s.talents||!talentKeys.every(k=>validTalent(k,s.talents[k]))))return false;
    if(s.relicSpecial!==undefined&&(!s.relicSpecial||typeof s.relicSpecial!=='object'||Array.isArray(s.relicSpecial)||
      !Object.entries(s.relicSpecial).every(([k,v])=>validRelicStat(k,v))))return false;
    if(s.talents?.levelUpSkillUpRatePct!==undefined&&!validSkillRate(s.talents.levelUpSkillUpRatePct))return false;
    const campaign=window.ACORN_TABLES.campaign;
    const current=campaign.stages[s.stage-1];
    if(current.art?![3,4].includes(s.routeVersion):s.routeVersion!==undefined&&s.routeVersion!==2)return false;
    if(s.choiceRules!==undefined&&(s.choiceRules!==1||!current.art||s.routeVersion!==4))return false;
    if(s.clearedStage!==undefined&&(!Number.isSafeInteger(s.clearedStage)||s.clearedStage<0))return false;
    if(s.fieldState!==undefined&&(!s.fieldState||!['weapons','allies','survival'].every(key=>{
      const value=s.fieldState[key];
      return value&&typeof value==='object'&&!Array.isArray(value)&&
        Object.values(value).every(v=>typeof v!=='number'||Number.isFinite(v));
    })))return false;
    const map=(s.routeVersion===undefined&&campaign.shortRoutes?.stages[s.stage-1])||Forest.stageData(s.stage,s.routeVersion),w=s.world;
    const kinds=['opening','level',...roomKinds];
    if(!['running','choosing','dead'].includes(s.phase)||!Number.isInteger(s.wave)||s.wave<0||s.wave>map.count||
      ((!s.wave)!==(s.kind==='opening'))||!Number.isInteger(s.completed)||s.completed<max(0,s.wave-1)||s.completed>s.wave||
      (s.routeVersion!==undefined?s.explore!==(map.mode!=='timed'):s.explore&&map.mode!=='room')||(!s.explore&&(s.exitOpen||s.eventRoom))||
      (s.eventRoom!==''&&!roomKinds.includes(s.eventRoom))||!w||!w.p||!s.damageBy)return false;
    if(!['seed','rng','drawRng','attack','hp','maxHp','fleet','haste','shotsFired','hits','sectorHits',
      'extra','level','points','rerolls','elapsed','segmentTicks','contracts','petHits','petHeals','taken',
      'damage','kills','bonusKills','coins','ringCooldown','hitCooldown','dustTimer','castTicks','nextTimer']
      .every(k=>Number.isFinite(s[k]))||s.hp<0||s.hp>s.maxHp||s.maxHp<1||s.level<1||s.points<0||
      ![s.points,s.level,s.coins,s.kills,s.bonusKills,s.damage,s.rerolls,s.elapsed,s.castTicks].every(n=>Number.isSafeInteger(n)&&n>=0)||
      (s.bossKills!==undefined&&(!Number.isSafeInteger(s.bossKills)||s.bossKills<0||s.bossKills>s.kills))||
      (s.phase==='dead')!==(s.hp===0)||![w.p.x,w.p.y,w.p.draw,w.p.aim,w.p.face,w.p.step,w.p.walk,w.p.inv,
        w.p.recoil,w.t,w.walkTime,w.announcement,w.shake].every(Number.isFinite))return false;
    if(!['hard','explore','exitOpen','reviveUsed','raid','first','kingActive','subgroup','clearing']
      .every(k=>typeof s[k]==='boolean')||!['queued','pendingRooms','learned','offered','owned','friends']
      .every(k=>Array.isArray(s[k]))||![w.enemies,w.arrows,w.bullets,w.leaves].every(Array.isArray))return false;
    if(s.exitOpen&&(s.phase!=='running'||s.clearing||s.completed!==s.wave||w.enemies.length||s.wave===map.count))return false;
    if(s.exitOpen&&s.routeVersion===4&&map.mode==='wave'&&!s.pendingRooms.length&&!map.parts[s.wave]?.visit)return false;
    if(s.eventRoom&&(w.enemies.length||s.completed!==s.wave||(!s.exitOpen&&s.phase!=='choosing')))return false;
    const visit=map.parts[s.wave-1]?.visit;
    if(visit&&(s.eventRoom!==visit||(!s.exitOpen&&s.kind!==visit)))return false;
    if(s.phase==='choosing'){
      if(!kinds.includes(s.kind)||!s.offered.length)return false;
      const cards=s.offered.map(row=>row&&readCard(row,s.kind,s.choiceRules));
      if(cards.some(card=>!card))return false;
      if(s.kind==='wheel'&&(s.eventRoom!=='wheel'||s.offered.length!==1))return false;
      if(s.kind==='bargain'&&s.choiceRules===1&&(cards.length>2||cards.at(-1).id!=='decline'||
        (cards.length===2&&(!(cards[0].contractPct>0)||
          s.learned.filter(id=>id===cards[0].id).length>=(cards[0].maxCount??1)))))return false;
      if(s.kind!=='bargain'&&cards.some(card=>card.id==='decline'))return false;
    }else if(s.kind!==''||s.offered.length)return false;
    return s.queued.every(k=>kinds.includes(k))&&s.pendingRooms.every(k=>roomKinds.includes(k))&&
      s.learned.every(id=>id!=='decline'&&readCard({id},undefined,s.choiceRules))&&s.owned.every(id=>ownedCard(id,s.choiceRules))&&
      s.friends.every(f=>f&&Forest.cards.ids.includes(f.id))&&w.enemies.every(e=>e&&enemyRows.some(u=>u.id===e.unitId)&&
        (e.pattern===undefined||(e.boss&&kits[e.pattern]?.owner===e.unitId&&
          map.parts[s.wave-1]?.pattern===e.pattern))&&
        (e.deathSpawn===undefined||!e.boss&&!e.split&&validDeathSpawn(e.deathSpawn))&&
        (e.deathChild===undefined||e.deathChild===true&&e.split)&&
        (e.salvo===undefined||(Number.isInteger(e.salvo?.remaining)&&e.salvo.remaining>0&&e.salvo.remaining<e.locked?.repeat&&
          e.locked.repeat<=12&&Number.isFinite(e.salvo.wait)&&e.salvo.wait>0&&Number.isFinite(e.locked.interval)&&e.locked.interval>0))&&
        (e.summonWait===undefined||Number.isFinite(e.summonWait))&&validFragment(e.locked?.fragment)&&validMelee(e)&&
        validSnake(e.locked?.snake)&&(!e.locked?.snake||e.locked.turn===undefined)&&
        (!e.locked?.summon||kits[e.pattern]?.summon)&&
        (e.calls===undefined||(Number.isInteger(e.calls)&&e.calls>=0&&e.calls<kits[e.pattern]?.summon?.units.length))&&
        [e.x,e.y,e.hp,e.maxHp,e.warn,e.moveTime,e.cool,e.cycle].every(Number.isFinite)&&
        (!(e.warn>0||e.moveTime>0||e.salvo)||Array.isArray(e.locked?.sequence)))&&
      w.arrows.every(q=>q&&Array.isArray(q.visited))&&w.bullets.every(q=>q&&validFragment(q.fragment)&&
        (q.relicSource===undefined||enemyRows.some(row=>row.id===q.relicSource))&&
        (!q.fragment||Number.isFinite(q.untilSplit)&&(q.fragment.after===undefined||q.untilSplit>=0&&q.untilSplit<=q.fragment.after))&&
        (q.turn===undefined||Number.isFinite(q.turn))&&validSnake(q.snake)&&
        (q.snake?q.turn===undefined&&Number.isFinite(q.snakePhase)&&q.snakePhase>=0&&q.snakePhase<TAU&&
          Number.isFinite(q.vx)&&Number.isFinite(q.vy)&&(q.vx!==0||q.vy!==0):q.snakePhase===undefined))&&w.leaves.every(Boolean);
  }
  window.Arena = function Arena(canvas, opts={}) {
    const saved=opts.restore;
    if(saved&&!canRestore(saved))throw new Error('無法辨識戰役檢查點');
    const floor=Math.trunc(opts.floor)||0,cave=!!opts.outing?.goldCave;
    const seed=saved?.seed??opts.seed??Math.floor(Math.random()*4294967295);
    const legacy=!!opts.outing&&!cave||!!saved&&saved.routeVersion===undefined;
    const rules=Forest.plan(clamp(Math.trunc(opts.stage||saved?.stage||1),1,Forest.maps.length),!!(opts.hard??saved?.hard),
      floor,legacy,saved?.routeVersion,{seed,caveLevel:cave?opts.outing.level:undefined});
    const cover=opts.outing?.cover||[];
    if(opts.outing&&!cave){
      const start=opts.outing.start-1;
      rules.chapters=rules.chapters.slice(start,start+6);
      rules.count=rules.chapters.length;
    }
    const {stage,hard,pace:difficulty,count:waves,chapters,timed}=rules;
    // 通天塔只處理 Chapter_BattleTerm 明列的動態效果。血量、攻擊、數量和首領編成由關卡表提供。
    const terms=floor?rules.terms||[]:[];
    const termRules=floor?window.ACORN_TABLES.challenges.tower.termRules:null;
    const term=id=>terms.includes(id)?termRules[id]:null;
    const deathShot=term(5),attackRate=boost(term(6)?.hastePct||0),noHeartDrops=term(8)?.flag===1;
    const farGuard=term(9),regen=term(119),towerTime=(term(10)||term(120))?.limitTime||0;
    // 每列 Chapter_Tower 對應一組，同組共用時限。只累計戰鬥的固定步長，不計暫停、選技與過場。
    let towerTicks=0,timedOut=false;
    const routeVersion=legacy?undefined:saved?.routeVersion??(rules.art?4:2);
    // 現有檢查點保留出發時的抽選與能力規則，包含還沒選擇的契約。
    const choiceRules=saved?saved.choiceRules:!floor&&!opts.outing&&routeVersion===4?1:undefined;
    const explore=!!(!opts.outing&&(legacy?saved?.explore:rules.walk));
    const consecutive=explore&&routeVersion===4&&rules.mode==='wave';
    // 主線走門版採用較寬的可走區與較小的角色。洞窟與通天塔各自使用原場地。
    const field=explore&&!legacy,centerStart=field&&!rules.room;
    const startY=centerStart?314:453,baseScale=field?.64:1.18,petScale=field?.68:1;
    const baseRadius=field?7:10;
    let actorScale=baseScale,playerRadius=baseRadius;
    const exploration=rules.exploration;
    if(saved&&(floor||opts.outing||saved.stage!==stage||saved.hard!==hard||saved.explore!==explore))
      throw new Error('戰役檢查點與關卡不符');
    const {motion,profile,phaseTwo,intent}=Forest;
    const random=Forest.rand(saved?.rng??seed), drawRng=Forest.rand(saved?.drawRng??(seed^0x5be2836));
    // 續玩保留出發時的天賦。舊檢查點尚未有額外天賦，依零加成續接。
    const modifiers=saved?saved.talents||{}:opts;
    const talents=Object.fromEntries(talentKeys
      .map(k=>[k,validTalent(k,modifiers[k])?modifiers[k]:0]));
    // 沿用出發時的符文效果。舊檢查點未記錄金穗時不回頭讀取目前的裝備。
    if(choiceRules===1&&modifiers.levelUpSkillUpRatePct&&validSkillRate(modifiers.levelUpSkillUpRatePct))
      talents.levelUpSkillUpRatePct=modifiers.levelUpSkillUpRatePct;
    // 續戰只讀局內快照。舊檔不追溯新取得的聖物，移速與攻速會由已存的 fleet、haste 還原。
    const relicSpecial=activeRelics((saved||opts).relicSpecial);
    const hasRelics=Object.keys(relicSpecial).length>0;
    const stat=key=>relicSpecial[key]||0;
    // kind 1 是持續滯空且可越過掩體的飛行單位。跳躍不改變地面分類，variant 不等於精英。
    // 同一擊內符合的聖物增傷或減傷先相加再結算，疊加順序尚無實機逐擊紀錄。
    const targetBonus=e=>(e.boss?stat('BossHurtAdd'):pct(stat('HurtAddForMonster%')))+
      pct(stat(e.kind===1?'HurtAddForFly%':'HurtAddForGround%'));
    const reduction=foe=>stat('HurtDecrease%')+(foe?
      stat(foe.boss||foe.role==='boss'?'HurtReduceForBoss%':'HurtReduceForMonster%')+
      stat(foe.kind===1?'HurtReduceForFly%':'HurtReduceForGround%'):0);
    let attack=max(1,Number(opts.atk)||100);
    let maxHp=max(1,Number(opts.hp)||600),hp=maxHp;
    let fleet=boost(talents.movePct+stat('MoveSpeed%')),haste=boost(talents.speedPct+stat('AttackSpeed%'));
    let shotsFired=0,hits=0,sectorHits=0,extra=0,raid=false;
    let level=1,points=0,queued=[],kind='',rerolls=Number(opts.rerolls)||0,first=true;
    let elapsed=0,segmentTicks=0,kingActive=false,subgroup=false,contracts=0;
    const bonuses=[],friends=[];
    const threshold=()=>Forest.steps[level-1]??260;
    const play=name=>opts.sound?.(name);
    const paint=painter(canvas,null,opts.gateArt);
    const p={x:180,y:startY,face:1,aim:-PI/2,step:0,walk:0,recoil:0,inv:0,draw:.52};
    const floorTimes=[];
    let floorStart=0,arrival=0;
    const world={p,cover,t:0,wave:0,waves,friends,enemies:[],bullets:[],arrows:[],leaves:[],motes:[],
      get slowRadius(){return slowRadius()},
      explore,centerStart,actorScale,petScale,exitOpen:false,eventRoom:'',walkTime:0,
      waveHud:!!rules.art&&!timed&&!floor&&!opts.outing,
      // 與 crossExit 的優先序一致。讀檔時從待進房和下一關即時計算，不存另一份門型。
      get exitKind(){
        if(!this.exitOpen)return '';
        const next=chapters[this.wave];
        return pendingRooms[0]||next?.visit||(next?.end?'boss':'battle');
      },
      drag:null,shake:0,shield:false,announcement:0};
    const pendingRooms=[];
    // 驗收記錄由外部注入。沒有接收者時不組資料，兩種情況的亂數序列相同。
    const note=opts.log?(type,data)=>opts.log(type,{t:Math.round(world.t*1000)/1000,wave:world.wave,...data}):null;
    // 首領帶換階門檻；增援與召喚的擊殺另外計數，標成 bonus。
    const lead=e=>({...(e.boss?{boss:true,phaseAt:profile(e).phaseAt}:{}),...(e.reinforcement?{bonus:true}:{})});
    // 驗收工具的開關，不進檢查點；沒有呼叫 qa() 時都是關的。
    const bench={god:false,calm:false};
    // 這一局用過驗收工具。用過才寫進檢查點，沒用過的檢查點內容不變。
    let tooled=saved?.tooled===true;
    const seconds=()=>Math.floor(elapsed/TICKS_PER_SECOND);
    const remaining=()=>Math.max(0,rules.time-seconds());
    let completed=0;
    let phase='running', paused=false, frameId=0, last=null, bank=0, speed=1;
    let petHits=0, petHeals=0, taken=0;
    const learnedCards=[],choiceEffects=[];
    const persistentEvents=new Set(['blood','breeze','might','cadence','oath']);
    const damageBy={arrow:0,echo:0,fusion:0,spark:0,storm:0,leaf:0,burn:0,skylark:0,ember:0,cast:0,
      ...(choiceRules===1?{fieldBurn:0,fieldFrost:0,fieldBlade:0}:{})};
    const sources=Object.keys(damageBy).map(id=>({
      id,name:id==='arrow'?'普通射擊':id==='cast'?'落葉狂風':
        (PERKS.find(skill=>skill.id===id)||Forest.cards.researchById.get(id)).name
    }));
    let damage=0, kills=0, bossKills=0, bonusKills=0, coins=0, win=false, reviveUsed=false;
    let ringCooldown=0, hitCooldown=0, dustTimer=0, offered=[], castTicks=0;
    let hudDelay=0, clearing=false, nextTimer=0;
    const owned=new Set(), keys=new Set();
    const clearedStage=saved?.clearedStage??opts.clearedStage??0;
    const counts=Object.create(null);
    for(const id of saved?.learned??[])counts[id]=(counts[id]||0)+1;
    const count=id=>counts[id]??Number(owned.has(id));
    const progress={clearedStage,counts,levelUpSkillUpRatePct:talents.levelUpSkillUpRatePct};
    const fieldState=copy(saved?.fieldState??{weapons:{},allies:{},survival:{}});
    // Lucky% 的疊法尚待實測。只對 Skill_Trigger 的機率效果套相對倍率，不改卡池、掉心和暴擊。
    const trigger=rate=>random()<min(1,rate*boost((hasFieldSkill('field10630')?.stats.luckPct||0)+(survival?.luckPct?.()||0)));
    function applyStats({hpPct=0,atkPct=0,hastePct=0,movePct=0}={}){
      if(hpPct)maxHp=Math.round(maxHp*boost(hpPct));
      if(atkPct)attack=Math.round(attack*boost(atkPct));
      haste+=pct(hastePct);fleet+=pct(movePct);
    }
    const env={world,p,owned,has:id=>owned.has(id),count,trigger,attack:combatAttack,hp:()=>hp,maxHp:()=>maxHp,
      hit,gain,puff,nearest,random,dist,unit:2*baseRadius,element:applyElement};
    if(farGuard)world.farGuard=e=>dist(e,p)>farGuard.radius*env.unit;
    // 隱匿來自個別敵人的 AI，非整組套用。攻擊期間與近身可見，隱匿只阻止自動鎖定，不免疫範圍傷害。
    if(floor)world.hidden=e=>!!e.stealth&&!e.warn&&!e.salvo&&!(e.visibleUntil>world.t)&&dist(e,p)>e.stealth.exitDistance*env.unit;
    if(floor&&!noHeartDrops)world.hearts=[];
    // 召喚物直擊與其附加的元素傷害可使用同一個統計 ID，分開處理來源，避免重複加成。
    function allyHit(e,power,id){
      const key=id==='fieldBlade'?'FlySwardAttack%':/^field1010[5-8]$/.test(id)?'StallFallHurt%':allyStats[id.slice(5,8)];
      hit(e,power*boost(stat(key)),id);
    }
    let chaining=false;
    function weaponHit(e,power,id){
      const key=chaining||id==='field10504'||id==='field12002'?'ThunderHurtAdd':
        id==='field12004'?'IceHurtAdd':e.venom?.source===id?'PoisonHurtAdd':null;
      hit(e,power*(1+stat(key)),id);
    }
    const weapons=choiceRules===1?Forest.makeFieldWeapons({...env,state:fieldState.weapons,hit:hasRelics?weaponHit:hit,
      shotRate,chargedShot:shoot,repeatShot:target=>shoot(target,true)}):null;
    const allies=choiceRules===1?Forest.makeFieldAllies({...env,state:fieldState.allies,room:rules.room,hit:hasRelics?allyHit:hit,
      onHeart:()=>survival.onHeart()}):null;
    const survival=choiceRules===1?Forest.makeFieldSurvival({...env,state:fieldState.survival,
      applyStats,poisonMeteor:(id,type)=>allies.poisonMeteor(id,type),bladePotion:()=>allies.bladePotion(),room:rules.room}):null;
    const modules=[weapons,allies,survival].filter(Boolean);
    if(modules.length)world.drawSkills=c=>{
      for(const mod of modules){c.save();mod.draw?.(c);c.restore()}
    };
    function scalePlayer(){
      const scale=1+[...owned].reduce((sum,id)=>sum+(Forest.cards.researchById.get(id)?.stats?.scalePct||0),0)/100;
      world.actorScale=actorScale=baseScale*scale;playerRadius=baseRadius*scale;
    }
    function trackDamageSource(id){
      if(Object.hasOwn(damageBy,id))return;
      const card=Forest.cards.researchById.get(id);
      if(!card)throw Error('無法辨識的技能傷害來源 '+id);
      damageBy[id]=0;sources.push({id,name:card.name});
    }
    const wakeAt=.22;
    function inspect(e){
      const second=phaseTwo(e),warning=e.warn>0?e.action:null,moving=e.moveTime>0;
      const next=intent(e,rules,e.cycle,second,!!opts.outing);
      const current=warning||moving||e.salvo||e.landing?e.locked:next;
      const time=e.landing?.left??(current.action==='contact'?0:warning?e.warn:moving?e.moveTime:e.salvo?e.salvo.wait:Math.max(0,e.cool));
      const slow=e.frozen>0?pct(fx.frost.slowPct):0;
      const delay=(slow?Math.min(e.frozen,time/(1-slow))*slow:0)+Math.max(0,e.ice||0);
      const remaining=(time+delay+Math.max(0,world.announcement-wakeAt))/speed;
      return {second,warning,moving,remaining,slowed:e.frozen>0||e.ice>0,action:current.action,
        next:e.salvo?.remaining>1?current.action:warning||moving||e.salvo||e.landing?next.action:current.sequence[(current.step+1)%current.sequence.length],
        salvo:e.salvo?.remaining,repeat:current.repeat,fragment:current.fragment?.count,turn:current.turn,
        ...(current.snake?{snake:current.snake}:{}),
        ...(current.fragment?.after!==undefined?{fragmentAfter:current.fragment.after}:{}),
        ...(current.arc?{arc:current.arc}:{}),
        ...(e.deathSpawn?{deathSpawn:e.deathSpawn}:{}),
        ...(current.track!==undefined?{track:current.track}:{}),
        ...(current.landingWindow!==undefined?{landingWindow:current.landingWindow}:{}),
        ...(e.landing?{landing:true}:{}),
        summon:current.summon?.limit,summoned:e.summoned,
        reach:current.reach,radius:current.radius,count:current.count,bounce:current.bounce,
        phaseAt:profile(e).phaseAt};
    }
    const snapshot=()=>{
      const leader=world.enemies.find(e=>e.boss&&e.hp>0);
      return {wave:world.wave,waves,hp,maxHp,kills,bossKills,bonusKills,coins,level,seed,atk:attack,hits,contracts,extra,
        ...(choiceRules===1?{choiceRules}:{}),
        exitOpen:world.exitOpen,eventRoom:world.eventRoom,player:{x:p.x,y:p.y},completed,
        nextEvent:pendingRooms[0]||'',exitKind:world.exitKind,reviveUsed,
        floor,...(floor?{floorTimes:[...floorTimes],currentFloor:floor+Math.max(world.wave-1,0),
          terms:[...terms],towerTime,towerRemaining:towerTime-towerTicks/TICKS_PER_SECOND,timedOut}:{}),
        petDamage:damageBy.skylark+damageBy.ember,petHits,petHeals,friends:friends.map(f=>f.id),bonuses:bonuses.slice(),
        taken,damageRows:sources.map(({id,name})=>({id,name,value:damageBy[id]})),
        learnedCards:learnedCards.map(card=>({...card})),
        mode:rules.mode,unit:rules.unit,timed,elapsed:seconds(),kingActive,
        ...(timed?{duration:rules.time,remaining:remaining(),bossIncoming:!kingActive&&!clearing&&!!chapters[world.wave-1]?.end&&
          segmentTicks>=(rules.timing.segmentSeconds-3)*TICKS_PER_SECOND}:{}),
        boss:leader?{second:phaseTwo(leader),name:leader.name,hp:leader.hp,maxHp:leader.maxHp,
          warning:leader.warn>0?leader.action:null}:null,
        enemies:world.enemies.filter(e=>e.hp>0).map(e=>({name:e.name,life:e.maxHp,hp:e.hp,atk:e.atk,
          ...(floor&&e.stealth?{hidden:world.hidden(e)}:{}),
          skill:e.skill,...inspect(e),reinforcement:!!e.reinforcement,sx:e.sx0,sy:e.sy0,x:Math.round(e.x),y:Math.round(e.y)})),
        xp:floor&&world.wave?clamp(1-(world.enemies.length+chapters[world.wave-1].reinforcements.length-arrival)/
          chapters[world.wave-1].total,0,1):clamp(points/threshold(),0,1),seconds:Math.floor(world.t),skills:[...owned],damage,win,
        cooldown:castTicks/TICKS_PER_SECOND,rerolls,kind,phase,points,target:threshold()};
    };
    function hud() {
      hudDelay=.1;
      opts.onHud?.(snapshot());
    }
    // 每個檢查點都是獨立資料。飛行中的箭以索引保存目標與已穿透的敵人，避免載入後重複命中。
    function checkpoint(){
      if(floor||opts.outing||phase==='won'||phase==='disposed')return null;
      const enemyIndex=e=>world.enemies.indexOf(e);
      const {wave,exitOpen,eventRoom,t,walkTime,shield,announcement,bullets,leaves,shake,gust}=world;
      return copy({version:1,...(routeVersion===undefined?{}:{routeVersion}),...(choiceRules===1?{choiceRules,clearedStage,fieldState}:{}),
        ...(tooled?{tooled}:{}),stage,hard,explore,seed,wave,completed,phase,kind,reviveUsed,exitOpen,eventRoom,
        ...(hasRelics?{relicSpecial}:{}),
        rng:random.state(),drawRng:drawRng.state(),talents,attack,maxHp,hp,fleet,haste,shotsFired,hits,sectorHits,extra,raid,
        level,points,queued,pendingRooms,rerolls,first,elapsed,segmentTicks,kingActive,subgroup,contracts,
        petHits,petHeals,taken,damage,kills,bossKills,bonusKills,coins,damageBy,ringCooldown,hitCooldown,dustTimer,castTicks,
        clearing,nextTimer,owned:[...owned],learned:learnedCards.map(c=>c.id),offered:offered.map(({id,healPct})=>({id,healPct})),
        friends:friends.map(({id,x,y,face,cool,trail})=>({id,x,y,face,cool,trail})),
        world:{p,t,walkTime,shield,announcement,bullets,leaves,shake,gust,
          enemies:world.enemies.map(({moves,unitId,...e})=>({...e,unitId:unitId??enemyRows.find(row=>row.moves===moves)?.id})),
          arrows:world.arrows.map(({target,visited,...q})=>({...q,target:enemyIndex(target),visited:visited.map(enemyIndex)}))}});
    }
    function savePoint(){
      if(opts.onCheckpoint&&!floor&&!opts.outing)opts.onCheckpoint(checkpoint());
    }
    function restore(){
      const s=copy(saved),w=s.world;
      ({completed,phase,kind,reviveUsed,attack,maxHp,hp,fleet,haste,shotsFired,hits,sectorHits,extra,raid,
        level,points,queued,rerolls,first,elapsed,segmentTicks,kingActive,subgroup,contracts,
        petHits,petHeals,taken,damage,kills,bossKills=0,bonusKills,coins,ringCooldown,hitCooldown,dustTimer,castTicks,clearing,nextTimer}=s);
      pendingRooms.push(...s.pendingRooms);
      for(const id of s.owned)owned.add(id);
      scalePlayer();
      for(const id of Object.keys(s.damageBy))if(researchAbility(id))trackDamageSource(id);
      for(const id of Object.keys(damageBy))damageBy[id]=s.damageBy[id]||0;
      for(const f of s.friends)friends.push({...companion(f.id),...f});
      for(const id of s.learned){
        const {name,desc,icon,quality}=readCard({id},undefined,choiceRules);
        learnedCards.push({id,name,desc,icon,...(quality===undefined?{}:{quality})});
        const bonus={blood:name,breeze:name,might:name,cadence:name,oath:'誓約',pulse:name}[id];
        if(bonus)bonuses.push(bonus);
      }
      offered=s.offered.map(row=>readCard(row,kind,choiceRules));
      Object.assign(p,w.p);
      const {t,walkTime,shield,announcement,bullets,leaves,shake,gust}=w;
      Object.assign(world,{t,walkTime,shield,announcement,bullets,leaves,shake,gust,
        wave:s.wave,exitOpen:s.exitOpen,eventRoom:s.eventRoom,
        boss:kingActive||(!timed&&!s.exitOpen&&!s.eventRoom&&!!chapters[s.wave-1]?.end),
        waveLabel:timed?'還有 '+remaining()+' 秒':('第 '+s.wave+' '+rules.unit)});
      placeCover();
      // 敵方行為表以原始 moves 陣列為索引，JSON 反序列化後必須重新接回該陣列。
      world.enemies=w.enemies.map(({unitId,...e})=>{
        const u=enemyRows.find(row=>row.id===unitId);
        const name=e.deathChild?u.name:e.spawn?.parent?'小孢子':e.split?window.ACORN_TABLES.enemies.split.name:e.sprouts?'大蘑菇':u.name;
        return {...e,unitId,moves:u.moves,name,skill:e.pattern?kits[e.pattern].name:u.skill};
      });
      world.arrows=w.arrows.map(({target,visited,...q})=>({...q,target:world.enemies[target],
        visited:visited.map(index=>world.enemies[index]).filter(Boolean)}));
      // 舊檢查點可能在清場與走門期間保留已經停止更新的蓄力彈。
      if(s.wave>0&&s.completed===s.wave)weapons?.onClear();
      // 前版會保存「奇遇已領，正在空房等出口」。沿用已結算的狀態接戰，不再抽獎或套用能力。
      if(world.exitOpen&&!consecutive&&rewardRoomDone())crossExit();
      paint(world);hud();
      note?.('restore',{phase,kind,exitOpen:world.exitOpen,room:world.eventRoom,hp,maxHp,atk:attack,shield:!!world.shield,owned:[...owned],level,shots:shotsFired,tooled:tooled||undefined,
        units:world.enemies.map(e=>({id:tag(e),name:e.name,hp:e.hp,maxHp:e.maxHp,atk:e.atk,cycle:e.cycle,...lead(e)}))});
      if(phase==='choosing')opts.onChoice?.(offered.slice(),kind,snapshot());
      else if(phase==='dead')Promise.resolve().then(()=>{if(phase==='dead')opts.onDeath?.()});
      else start();
    }
    // 只有按下畫布才接手指標，HUD 及覆蓋視窗仍可正常點按。
    const controls=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
    const enabled=()=>phase==='running'&&!paused;
    function release() {
      const drag=world.drag;
      world.drag=null;
      if (drag && canvas.hasPointerCapture?.(drag.id)) canvas.releasePointerCapture(drag.id);
    }
    function resetInput() {keys.clear();release();}
    function local(event) {
      const b=canvas.getBoundingClientRect();
      return {x:(event.clientX-b.left)*360/b.width,y:(event.clientY-b.top)*640/b.height};
    }
    function press(event) {
      if (!enabled() || event.button!==0 || world.drag) return;
      event.preventDefault();
      world.drag={...local(event),id:event.pointerId,dx:0,dy:0};
      canvas.setPointerCapture?.(event.pointerId);
    }
    function move(event) {
      const d=world.drag;
      if (!d || event.pointerId!==d.id) return;
      const point=local(event);
      const k=min(1,27/max(.01,dist(d,point)));
      d.dx=(point.x-d.x)*k; d.dy=(point.y-d.y)*k;
    }
    function lift(event) {if (world.drag?.id===event.pointerId) release();}
    function keydown(event) {
      if (!enabled() || !controls.includes(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
      if(explore&&event.repeat&&!keys.has(event.code)) return;
      keys.add(event.code); event.preventDefault();
    }
    function keyup(event) {keys.delete(event.code);}
    const handlers=[
      [canvas,'pointerdown',press],[canvas,'pointermove',move],[canvas,'pointerup',lift],
      [canvas,'lostpointercapture',lift],[canvas,'pointercancel',lift],
      [window,'keydown',keydown],[window,'keyup',keyup],[window,'blur',resetInput],
      [document,'visibilitychange',resetInput]
    ];
    for(const [target,key,fn] of handlers) target.addEventListener(key,fn);

    function puff(kind,x,y,r,color,life,vx=0,vy=0,text='') {
      world.motes.push({kind,x,y,r,color,life,maxLife:life,vx,vy,text});
    }
    function burst(x,y,n,kill=false) {
      for (let i=0;i<n;i++) {
        const a=TAU*(i+random()*.7)/n, v=40+random()*85;
        const star=kill&&i%3===0;
        puff(star?'star':'spark',x,y,star?5.3:10,i%2?PAPER:GOLD,star ? .42 : .17,cos(a)*v,sin(a)*v);
        if (kill&&i%2) puff('dust',x,y,11,PAPER,.36,cos(a)*v*.52,sin(a)*v*.5);
      }
    }
    function hit(e,power,source,crit=false,added=0) {
      if(e.hp<=0||e.emerging>0) return;
      if(weapons)power*=weapons.vulnerability(e);
      if(e.boss&&survival)power*=survival.bossScale();
      if(hasRelics){
        const factor=1+targetBonus(e);
        power*=factor;added*=factor;
      }
      if(world.farGuard?.(e)){
        const factor=1-pct(farGuard.reductionPct);
        power*=factor;added*=factor;
      }
      trackDamageSource(source);
      // 合併取整、一次命中。普通射擊或回音符先分配實扣血量，剩下的有效加傷才歸焦糖爆。
      const amount=max(1,Math.round(power+added)),effective=min(amount,e.hp);
      const principal=added?min(effective,max(1,Math.round(power))):effective;
      const hpBefore=e.hp;
      damageBy[source]+=principal;
      damageBy.fusion+=effective-principal;
      damage+=effective; e.hp-=amount; e.flash=.075;
      // hp 是扣完後讀回的值，可以是負的。
      note?.('hit',{src:source,to:e.name,id:tag(e),atk:attack,power,added,crit:!!crit,amount,effective,hpBefore,hp:e.hp});
      // 換階是即時算出來的，沒有轉換的瞬間；這裡在跨過門檻的那一次命中後補記一筆。
      if(note&&e.hp>0&&phaseTwo(e)&&hpBefore>=e.maxHp*profile(e).phaseAt)note('phase',{id:tag(e),name:e.name,hp:e.hp,maxHp:e.maxHp,at:profile(e).phaseAt});
      puff('label',e.x,e.y-e.z-21,crit?17:12,crit?GOLD:WHITE,.46,(random()-.5)*38,-47,String(amount));
      if (e.hp<=0) {
        if(e.reinforcement)bonusKills++;
        else {kills++;if(e.boss)bossKills++}
        coins+=e.coins;
        if(!floor)points+=e.xp;
        if(deathShot)fireDeathShot(e);
        if(world.hearts&&e.hpDropRate>0&&(e.hpDropRate>=1||random()<e.hpDropRate)){
          world.hearts.push({x:e.x,y:e.y});
          note?.('heartDrop',{id:tag(e),name:e.name,rate:e.hpDropRate});
        }
        launchBlade();
        for(const mod of modules)mod.onKill?.(e,source);
        const killHeal=owned.has('fieldKillHeal')?Forest.cards.researchById.get('fieldKillHeal').killHeal:null;
        // 致命一擊引發反擊擊殺時，不能讓屠魔回復取代復活。
        if(killHeal&&hp>0&&hp<maxHp&&random()<pct(killHeal.chancePct)){
          const hpBefore=hp;
          gain(maxHp*pct(killHeal.hpPct),'fieldKillHeal');
          if(hp>hpBefore)choiceVfx({kind:'level',id:'fieldKillHeal',cost:0,healed:hp-hpBefore});
        }
        if(e.deathSpawn||e.sprouts||e.boss&&e.bonus){
          // 舊檢查點可能仍在已改派其他首領的波次，讓當場的菇王完成分裂。
          const part=chapters[world.wave-1];
          const brood=e.deathSpawn?part.deathGroup(e.deathSpawn,e.name,e.reinforcement):e.sprouts?part.scatterGroup(e.name):
            part.king?.bonus?part.children.slice(0,e.bonus):part.splitGroup();
          for(const [i,u] of brood.entries()){
            const child=makeEnemy(u,i,e.x+u.spawn.x,e.y+u.spawn.y);
            // 避免同一次範圍攻擊在同一幀擊殺剛出現的下一代。
            if(field||e.deathSpawn){
              child.emerging=.14;
              puff('ring',child.x,child.y,15,PAPER,.2);
            }
            world.enemies.push(child);
            born(child,'split',e);
          }
          if(e.boss)puff('label',e.x,e.y-32,15,GOLD,.7,0,-31,'孢子分裂！');
        }
        play('pop');
        burst(e.x,e.y-e.z,e.boss?22:10,true);
        world.shake=max(world.shake,e.boss?4.8:1);
        hudDelay=0;
      } else {
        if (hitCooldown<=0) {play('hit');hitCooldown=.065;}
        burst(e.x,e.y-e.z,4);
      }
    }
    function cast() {
      if(!enabled() || castTicks || clearing || !hp || !world.enemies.some(e=>e.hp>0)) return false;
      castTicks=12*TICKS_PER_SECOND;
      world.gust={x:p.x,y:p.y+18,start:world.t};
      world.shake=3.7;
      play('dash');
      for(const q of world.bullets) {
        puff('ring',q.x,q.y,18,PAPER,.22);
        burst(q.x,q.y,4);
      }
      world.bullets=[];
      for(const e of world.enemies) {
        puff('ring',e.x,e.y-e.z,e.r*2.2,GOLD,.28);
        hit(e,combatAttack(),'cast');
      }
      world.enemies=world.enemies.filter(e=>e.hp>0);
      if(!timed&&!world.enemies.length)completed=world.wave;
      hud();
      return true;
    }
    // 出手者用於聖物減傷。飛行中的子彈讀檔後只保留單位 ID，不再有敵人的即時參照。
    function hurt(amount,by,foe,sourceId) {
      if (p.inv>0 || hp<=0 || clearing || bench.god) return;
      const who=note&&foe?{from:foe.name,id:tag(foe)}:null;
      // 護盾擋下與扣血的那一筆等無敵時間設好再記，才帶得到實際給的秒數。
      let row,tookHit=0;
      if(world.shield) {
        world.shield=false;ringCooldown=fx.guard.interval;
        puff('ring',p.x,p.y,44,MINT,.4);play('hit');
        row=note&&{by,...who,amount,result:'shield'};
      } else {
        const chance=pct(talents.dodgePct+stat('Miss%')+(hasFieldSkill('field10601')?.stats.dodgePct||0)+(survival?.dodgePct?.()||0)),roll=chance?random():undefined;
        if(roll<chance){
          p.inv=.65;
          note?.('hurt',{by,...who,amount,result:'dodge',roll,chance,inv:p.inv});
          puff('label',p.x,p.y-32,16,MINT,.5,0,-32,'閃避');return;
        }
        const guard=hasRelics?reduction(foe||(sourceId&&enemyRows.find(row=>row.id===sourceId))):0;
        const reduced=guard?Math.round(amount*pct(max(0,100-guard))):amount;
        const loss=Math.min(hp,max(1,reduced-talents.flatGuard));
        row=note&&{by,...who,amount,result:'hit',guard:talents.flatGuard,loss,hpBefore:hp,hp:hp-loss,roll,chance:roll===undefined?undefined:chance};
        tookHit=loss;hp-=loss;taken+=loss;hits++;sectorHits++;play('hurt');hudDelay=0;
        puff('label',p.x,p.y-34,17,'#ff6946',.56,0,-39,'−'+loss);
      }
      p.inv=world.wave>=3 ? 1.2 : 1.45;
      if(tookHit)for(const mod of modules)mod.onHurt?.(tookHit);
      if(row)note('hurt',{...row,inv:p.inv});
      world.shake=3.6;
      burst(p.x,p.y,8);
    }
    function nearest(point) {
      let target=null, best=Infinity;
      for (const e of world.enemies) {
        if (e.hp<=0||world.hidden?.(e)) continue;
        const d=dist(point,e);
        if (d<best) {best=d;target=e;}
      }
      return target;
    }
    function follow(pet,dt,i) {
      const side=i===1?1:-1;
      const high=p.y>158;
      const x=clamp(p.x+(i===2?0:side*39*petScale),20,340);
      const y=p.y+(high?-1:1)*(i===2?57:26)*petScale+sin(7*world.t+i*2)*3;
      pet.x+=(x-pet.x)*dt*12;
      pet.y+=(y-pet.y)*dt*12;
      if(abs(pet.x-p.x)>6) pet.face=pet.x<p.x?1:-1;
      if(world.exitOpen)return;
      pet.cool=max(0,pet.cool-dt);
      if(pet.cool>1e-7 || clearing || world.announcement>.36 || !world.enemies.length) return;
      let target;
      if(pet.id==='luna') {
        if(hp>=maxHp) return;
        const gain=min(maxHp-hp,Math.round(maxHp*pct(fx.luna.healPct)*(owned.has('chorus')?boost(fx.chorus.bonusPct):1)));
        note?.('hp',{src:'luna',amount:gain,hpBefore:hp,hp:hp+gain,maxHp});
        hp+=gain;petHeals+=gain;hudDelay=0;target=p;
        puff('ring',p.x,p.y,41,MINT,.42);
        puff('label',p.x,p.y-39,15,'#88ffad',.62,0,-30,'+'+gain);
        play('coin');
      } else {
        target=nearest(pet);
        if(!target) return;
        const fire=pet.id==='ember', radius=fx.ember.radius;
        puff('ring',target.x,target.y-(fire?0:target.z),fire?radius:20,pet.color,.29);
        for(const e of world.enemies) {
          if(e.hp<=0 || (e!==target && (!fire || dist(e,target)>radius))) continue;
          petHits++;
          const power=Math.round(attack*pet.power*(owned.has('chorus')?boost(fx.chorus.bonusPct):1));
          hit(e,power,pet.id);
        }
      }
      const end={x:target.x,y:target.y-(target.z||0)};
      pet.trail={x:pet.x,y:pet.y,time:world.t,a:angle(pet,end),len:dist(pet,end)};
      pet.face=pet.x<end.x?1:-1;
      pet.cool=pet.interval;
    }
    const hasFieldSkill=id=>owned.has(id)?Forest.cards.researchById.get(id):null;
    const ringRadius=fieldSkill=>2*baseRadius*fieldSkill.slowField.radiusUnits;
    const slowRadius=()=>{
      const ring=hasFieldSkill('fieldHush');
      return ring?ringRadius(ring):0;
    };
    function paceWithinField(point){
      const ring=hasFieldSkill('fieldHush');
      return ring&&dist(point,p)<ringRadius(ring)?pct(100-ring.slowField.slowPct):1;
    }
    function launchBlade(){
      const blade=hasFieldSkill('fieldBlade')?.killBlade;
      if(!blade)return;
      if(allies?.launchBlade?.())return;
      const target=nearest(p);
      if(!target)return;
      const origin={x:p.x,y:p.y-2*env.unit}; // 與其他飛劍相同，從主角身邊出發
      for(let n=0;n<blade.count;n++)world.arrows.push({...origin,a:angle(origin,target),target,visited:[],
        power:combatAttack()*pct(blade.damagePct),pierce:0,life:1.7,blade:true,turn:blade.turnDeg*PI/180});
      puff('ring',origin.x,origin.y,18,'#b3e2ad',.22);
    }
    function lowHealthBonus(){
      const bonus=hasFieldSkill('fieldResolve')?.lowHealth;
      return bonus&&hp<maxHp*pct(bonus.thresholdPct)?bonus:null;
    }
    function combatAttack(){
      return attack*boost(lowHealthBonus()?.atkPct||0)*(weapons?.attackScale()??1)*(survival?.attackScale()??1);
    }
    // 凍結間隔從凍結開始算，所有冰凍來源共用。間隔內不凍結，也不延長進行中的凍結。
    function startFreeze(e){
      const {freezeGap,freezeGapBoss}=Forest.cards.researchById.get('fieldFrost');
      if(world.t+1e-9<(e.freezeReadyAt??0))return false;
      e.freezeReadyAt=world.t+(e.boss?freezeGapBoss:freezeGap);
      return true;
    }
    function applyElement(e,type,id){
      if(e.hp<=0||e.emerging>0)return;
      if(type==='ice'){
        const start=startFreeze(e);
        if(weapons?.enhancedFreeze?.(e,start))return;
        const frost=Forest.cards.researchById.get('fieldFrost');
        if(start){
          puff('ring',e.x,e.y-e.z,e.r*1.55,'#9ce8ff',.25);
          e.ice=frost.freezeDuration;
        }
        hit(e,combatAttack()*pct(frost.freezeDamagePct)*(1+stat('IceHurtAdd')),id);
      }else if(type==='fire'){
        if(world.t<(e.fireRefreshAt??0))return;
        const burn=Forest.cards.researchById.get('fieldBurn');
        if(!(e.fireLeft>0)){e.fireWait=0;puff('ring',e.x,e.y-e.z,e.r*1.35,'#ff9b44',.24)}
        e.fireSource=id;e.fireLeft=burn.burnDuration;e.fireRefreshAt=world.t+burn.burnTriggerCd;
      }else if(type==='lightning'&&hasRelics){
        // 飛劍可以同時附毒和雷電。雷電立刻結算，毒傷留待後續 tick。
        chaining=true;
        try{weapons?.element(e,type,id)}finally{chaining=false}
      }else weapons?.element(e,type,id);
    }
    function shotRate(){
      const quick=boost(lowHealthBonus()?.hastePct||0)*(weapons?.hasteScale()??1)*(survival?.hasteScale()??1);
      return haste*quick*(owned.has('tempo')?boost(fx.tempo.bonusPct):1);
    }
    function shoot(target,repeat=false) {
      const giant=weapons?.giant();
      const duet=owned.has('duet'),n=duet?fx.duet.count:1;
      const fire=owned.has('spark'), pierce=owned.has('pierce');
      const front=hasFieldSkill('fieldFront'),homing=hasFieldSkill('fieldHoming');
      const diagonal=hasFieldSkill('fieldDiagonal'),rear=hasFieldSkill('fieldRear');
      const bounceCount=(hasFieldSkill('fieldBounce')?.bounceCount||0)*count('fieldBounce');
      const pierceCount=giant?giant.ThroughCount-1:hasFieldSkill('fieldPierce')?.pierceCount??(pierce?fx.pierce.count:0);
      const element=hasFieldSkill('fieldFrost')?'ice':hasFieldSkill('fieldBurn')?'fire':undefined;
      const power=combatAttack()*(giant?.ratio??1)*boost(front?.arrowDamagePct||0)*boost(homing?.projectileDamagePct||0)*
        (owned.has('power')?boost(fx.power.bonusPct):1)*
        (duet?pct(fx.duet.damagePct):1)*(pierce?boost(fx.pierce.bonusPct):1);
      shotsFired++;
      const first=world.arrows.length,origin=shotOrigin(p),near=dist(target,p)<(field?25:43);
      const spirit=weapons?.origin(target);
      const x=spirit?.x??p.x+(near?0:p.face*origin.x*actorScale), y=spirit?.y??p.y+(near?0:origin.y*actorScale);
      const aim=atan2(target.y-target.z-y,target.x-x),rolls=[];
      const specs=front?[{angle:aim,offset:-4},{angle:aim,offset:4}]:
        Array.from({length:n},(_,i)=>({angle:aim+(i-(n-1)/2)*.15,offset:0}));
      if(diagonal){
        const angleOffset=diagonal.diagonalAngle*PI/180;
        specs.push({angle:aim-angleOffset,offset:0},{angle:aim+angleOffset,offset:0});
      }
      if(rear)specs.push({angle:aim+PI,offset:0});
      for(const {angle:a,offset} of specs) {
        const roll=random(),crit=roll<pct(critical.ratePct+talents.critPct+stat('CritRate%')+(survival?.critPct()||0)+(owned.has('lucky')?fx.lucky.chancePct:0));
        rolls.push(roll);
        world.arrows.push({x:x-sin(aim)*offset,y:y+cos(aim)*offset,a,
          ...(giant?{giant:true,radius:giant.radius*env.unit,weaponSource:'field10205'}:{}),
          ...(repeat?{weaponSource:'field10401'}:{}),
          power:power*(crit?(owned.has('lucky')?fx.lucky.critical:pct(critical.damagePct))+pct(talents.critDmgPct+stat('CritValue%')):1),
          crit,fire,target:choiceRules===1?(homing?target:null):target,visited:[],pierce:pierceCount,life:giant?.life??1.7,
          ...(choiceRules===1?{bounceCount,element,speed:(giant?giant.speed*env.unit:408)*boost(homing?.projectileSpeedPct||0)}:{})});
        weapons?.tuneArrow(world.arrows.at(-1));
      }
      if(shotsFired%fx.echo.every===0&&owned.has('echo'))world.arrows.push({x,y,a:p.aim+.3,power:attack*pct(fx.echo.damagePct),
        target,visited:[],pierce:0,life:1.7,echo:true});
      note?.('shot',{n:shotsFired,to:target.name,id:tag(target),attack,mods:['power','duet','pierce','lucky','spark','echo','fusion'].filter(id=>owned.has(id)),rolls,
        arrows:world.arrows.slice(first).map(q=>({power:q.power,...(q.crit?{crit:true}:{}),...(q.echo?{echo:true}:{}),
          ...(choiceRules===1?{heading:q.a}:{})}))});
      const hand=grip(p),offset={x:p.x+p.face*hand.x*actorScale-x,y:p.y+hand.y*actorScale-y};
      for(let i=first;i<world.arrows.length;i++){
        const q=world.arrows[i];
        if(!spirit)launchOffsets.set(q,{x:offset.x+x-q.x,y:offset.y+y-q.y,life:q.life});
      }
      // 追加射擊仍觸發攻擊型技能，但不再排另一輪連射，也不覆蓋主武器的冷卻。
      for(const mod of modules)if(!repeat||mod!==weapons)mod.onShot?.(target);
      play('shoot');p.recoil=1;
      if(repeat)return;
      p.draw=(giant?.HoldTime??.445)/shotRate();
    }
    function updatePlayer(dt) {
      const held=(a,b)=>+(keys.has(a)||keys.has(b));
      const drag=world.drag, dx=drag?drag.dx:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),
        dy=drag?drag.dy:held('KeyS','ArrowDown')-held('KeyW','ArrowUp'), size=hypot(dx,dy);
      const moving=drag?size>4:size>0;
      if(moving)survival?.resetStanding();
      if(!world.exitOpen){p.inv-=dt;p.draw-=dt}
      p.recoil=max(0,p.recoil-7*dt);
      p.walk=clamp(p.walk+(moving?1:-1)*10*dt,0,1);
      // 清掉最後一隻便能起步，不必等開門動畫。分裂子體存活時仍為戰鬥速度。
      const travel=explore&&!world.enemies.length?motion.clearMoveFactor:1;
      p.step+=dt*p.walk*17*Math.sqrt(travel);
      const ready=!world.exitOpen&&!weapons?.giant()&&p.draw<=0&&world.announcement<.36;
      if (moving) {
        const v=dt*154*fleet*travel/(drag?max(size,16):size);
        const edge=field?20:38;
        p.x=clamp(p.x+dx*v,edge,360-edge); p.y=clamp(p.y+dy*v,field?109:123,field?550:542);
        if(abs(dx)>.03) p.face=Math.sign(dx);
        p.aim=p.face===1 ? .48 : PI-.48;
        if ((dustTimer-=dt)<=0) {
          puff('dust',p.x-p.face*5,p.y+playerRadius*1.6,field?4:7,'#fbe8bdc0',.27,-p.face*40,-17);
          dustTimer=.077/travel;
        }
        if(ready&&weapons?.autonomous()){
          const target=nearest(p);
          if(target)shoot(target);
        }
      } else {
        const target=nearest(p);
        if (target) {
          p.aim=atan2(target.y-target.z-p.y,target.x-p.x);
          if(abs(p.x-target.x)>1) p.face=target.x>=p.x?1:-1;
          if(ready)shoot(target);
        }
      }
      if (!world.exitOpen && owned.has('guard') && (ringCooldown-=dt)<=0 && !world.shield) {world.shield=true;note?.('shield',{why:'regrow'})}
      for(const l of world.leaves) {
        const a=(world.t+world.walkTime)*5+l.index*(TAU/fx.leaf.count);
        l.x=p.x+cos(a)*43; l.y=p.y+sin(a)*43;
        for (const e of world.enemies) {
          if(e.hp>0 && e.leafCD<=0 && dist(l,e)<e.r+10) {
            hit(e,attack*pct(fx.leaf.damagePct),'leaf');e.leafCD=fx.leaf.interval;
          }
        }
      }
      return moving;
    }
    function shots(dt) {
      for(const q of world.arrows) {
        q.life-=dt;
        if(q.target?.hp>0) {
          const desired=atan2(q.target.y-q.target.z-q.y,q.target.x-q.x);
          const delta=desired-q.a;
          const turn=(q.turn??7)*dt;
          q.a+=clamp(atan2(sin(delta),cos(delta)),-turn,turn);
        }
        const travel=(q.speed||408)*dt;
        q.x+=cos(q.a)*travel; q.y+=sin(q.a)*travel;
        if(!q.blade&&weapons?.expired(q,travel)){q.life=0;continue}
        if(q.bounceCount>0){
          const wallX=q.x<7?7:q.x>353?353:null,wallY=q.y<93?93:q.y>554?554:null;
          if(wallX!==null){q.x=2*wallX-q.x;q.a=PI-q.a}
          if(wallY!==null){q.y=2*wallY-q.y;q.a=-q.a}
          if(wallX!==null||wallY!==null){q.bounceCount--;q.target=null;puff('ring',wallX??q.x,wallY??q.y,10,PAPER,.18)}
        }
        for(const e of world.enemies) {
          if (e.hp<=0 || q.visited.includes(e) ||
            (hypot(q.x-e.x,q.y-e.y+e.z)>e.r+(q.radius??5)*(q.scale??1)&&!(q.wing&&weapons?.wingHit(q,e)))) continue;
          if(q.blade){q.life=0;hit(e,q.power*boost(stat('FlySwardAttack%')),'fieldBlade');break}
          const impact=(weapons?.arrowPower(e,q)??q.power)*(q.echo?1:boost(stat('MainWeaponHurt%')));
          hit(e,impact,q.echo?'echo':q.weaponSource||'arrow',q.crit,owned.has('fusion')?attack*pct(fx.fusion.damagePct):0);
          if(weapons&&e.hp>0&&!e.boss&&!e.moveTime&&!e.landing&&!(e.emerging>0)){
            // 預設主箭 Bullet 1 的擊退力作基準 1，Const 1 的標定距離 0.5。抗性算法未驗。
            const back=.5*env.unit*boost(hasFieldSkill('field10404')?.params['ExHitBackPower%']||0);
            e.x+=cos(q.a)*back;e.y+=sin(q.a)*back;inside(e);
          }
          if(owned.has('fieldFrost'))applyElement(e,'ice','fieldFrost');
          if(owned.has('fieldBurn'))applyElement(e,'fire','fieldBurn');
          allies?.onArrow?.(e,q);
          if(weapons?.onArrow(e,q))break;
          if(owned.has('frost')&&!e.boss)e.frozen=fx.frost.duration;
          if(owned.has('burn')){e.burns=fx.burn.count;if(!e.ignite)e.ignite=burnPeriod}
          if(owned.has('storm')){
            let count=0;
            for(const other of world.enemies)if(other!==e&&other.hp>0&&dist(other,e)<fx.storm.radius&&++count<=fx.storm.count){
              world.motes.push({kind:'arc',x:e.x,y:e.y-e.z,dx:other.x-e.x,dy:other.y-other.z-e.y+e.z,vx:0,vy:0,life:.18,maxLife:.18});
              hit(other,attack*pct(fx.storm.damagePct),'storm');puff('ring',other.x,other.y,22,GOLD,.17);
            }
          }
          if (q.fire) {
            puff('ring',e.x,e.y-e.z,fx.spark.radius,'#ff8a25',.24);
            for(const other of world.enemies) if(other!==e && dist(other,e)<fx.spark.radius) hit(other,q.power*pct(fx.spark.damagePct),'spark');
          }
          if(q.pierce--<=0) {q.life=0;break;}
          q.visited.push(e); q.target=null;
        }
      }
      world.arrows=world.arrows.filter(q=>q.life>0&&q.x>-18&&q.x<378&&q.y>54&&q.y<596);
      const fragments=[];
      const inFlight=world.bullets;
      for (const q of inFlight) {
        if(q.life!==undefined&&(q.life-=dt)<=0){q.gone=true;continue}
        const travelDt=dt*paceWithinField(q);
        if(q.turn){
          const a=atan2(q.vy,q.vx),delta=angle(q,p)-a,limit=q.turn*PI/180*travelDt;
          const dir=a+clamp(atan2(sin(delta),cos(delta)),-limit,limit),speed=hypot(q.vx,q.vy);
          q.vx=speed*cos(dir);q.vy=speed*sin(dir);
          // 追蹤至首領的最大瞄準距離，之後直飛離場，避免近身繞圈不消失。
          if((q.steerLeft-=speed*travelDt)<=0)q.turn=0;
        }
        q.x+=q.vx*travelDt; q.y+=q.vy*travelDt;
        if(q.snake){
          const {amplitude,frequency}=q.snake,from=q.snakePhase;
          q.snakePhase=(from+TAU*frequency*travelDt)%TAU;
          const offset=amplitude*(sin(q.snakePhase)-sin(from)),speed=hypot(q.vx,q.vy);
          q.x-=q.vy/speed*offset;
          q.y+=q.vx/speed*offset;
        }
        const outsideX=q.x<7||q.x>353,outsideY=q.y<93||q.y>554,timedSplit=q.fragment?.after!==undefined;
        let outside=outsideX||outsideY;
        if(outside&&timedSplit){q.gone=true;continue}
        if(q.bounce>0&&outside){
          if(outsideX)q.vx*=-1;
          if(outsideY)q.vy*=-1;
          // 反射一個座標軸時，飛行方向法線的正負也要反轉。
          if(q.snake&&outsideX!==outsideY)q.snakePhase=(q.snakePhase+PI)%TAU;
          q.x=clamp(q.x,7,353);q.y=clamp(q.y,93,554);q.bounce--;
          outside=false;
        }
        if(cover.some(([x,y])=>hypot(q.x-x,q.y-y)<18+q.r)){q.gone=true;continue}
        if(dist(p,q)<q.r+playerRadius-1) {hurt(q.atk,shards.has(q)?'shard':'bullet',shooters.get(q),q.relicSource);q.gone=true;}
        if(world.bullets!==inFlight){fragments.length=0;break}
        const split=q.fragment&&(timedSplit?!q.gone&&(q.untilSplit-=dt)<=1e-9:q.gone||(q.untilSplit-=dt)<=0||outside);
        if(split){
          const {count,damage=1,scale=1,bounce=0}=q.fragment,v=hypot(q.vx,q.vy),heading=atan2(q.vy,q.vx);
          q.gone=true;
          puff('ring',q.x,q.y,24,GOLD,.25);
          for(let i=0;i<count;i++){
            const dir=heading+i*TAU/count;
            fragments.push({x:q.x,y:q.y,r:q.r*scale,vx:cos(dir)*v,vy:sin(dir)*v,
              atk:Math.round(q.atk*damage),bounce});
            if(q.relicSource)fragments.at(-1).relicSource=q.relicSource;
            shards.add(fragments.at(-1));
            if(shooters.has(q))shooters.set(fragments.at(-1),shooters.get(q));
          }
        }
      }
      world.bullets=world.bullets.filter(q=>!q.gone&&q.x>-10&&q.x<370&&q.y>74&&q.y<578);
      world.bullets.push(...fragments);
    }

    function deflect(a,r){
      for(const [x,y] of cover){
        const d=hypot(a.x-x,a.y-y);
        if(d>=r+18)continue;
        const phi=atan2(a.y-y,a.x-x);
        a.x=x+(r+18)*cos(phi);a.y=y+(r+18)*sin(phi);
      }
    }
    function inside(e) {
      const side=e.boss?39:20;
      e.x=clamp(e.x,side,360-side);e.y=clamp(e.y,e.boss?158:113,e.boss?522:544);
    }
    // why 有值時是開戰之後才出現的敵人，另記一筆生成；開戰那一批列在 wave 的 units 裡。
    const born=(e,why,from)=>note?.('spawn',{why,id:tag(e),name:e.name,from:from&&tag(from),x:e.sx0,y:e.sy0,hp:e.maxHp,atk:e.atk,...lead(e)});
    function makeEnemy(unit,i,x,y){
      const {kind,boss:big}=unit;
      const life=Math.round(unit.life*(raid?boost(fx.raid.hpBonusPct):1));
      const e={...unit,x,y,hp:life,maxHp:life,phase:random()*TAU,
        z:0,scale:big?2.06:unit.split?.78:1.075,r:big?26:unit.split?10:13,flash:0,leafCD:0,
        f:x>p.x?-1:1,warn:0,moveTime:0,cycle:0,cool:unit.split?motion.splitOpening:big?motion.bossOpening:motion.opening+i*motion.stagger,area:0};
      if(field){
        e.scale=big?1.54:unit.sprouts?.84:unit.split?.46:.66;
        e.r=big?21:unit.sprouts?10:unit.split?6:8;
      }
      if(!unit.split){
        const valid=v=>dist(v,p)>=(field&&!big?60:122)&&world.enemies.every(t=>t.hp<=0||dist(v,t)>=e.r+t.r+(field?6:11))&&
          (!explore||cover.every(([x,y])=>hypot(v.x-x,v.y-y)>=e.r+20));
        if(!valid(e)){
          const points=[];
          for(let row=0;row<6;row++)for(let col=0;col<5;col++)points.push({x:54+col*63,y:163+row*67});
          const free=points.filter(valid).sort((a,b)=>dist(a,e)-dist(b,e))[0];
          Object.assign(e,free||points.sort((a,b)=>dist(b,p)-dist(a,p))[0]);
        }
      }
      inside(e);e.sx0=Math.round(e.x);e.sy0=Math.round(e.y);return e;
    }
    function spawnGroup(units,why,from){
      units.forEach((unit,i)=>{
        const {x,y}=unit.spawn;
        const e=makeEnemy(unit,i,x,y);
        world.enemies.push(e);
        if(why)born(e,why,from);
        puff('ring',e.x,e.y,32,e.reinforcement?MINT:e.boss?GOLD:PAPER,.38);
        if(e.reinforcement)puff('label',e.x,e.y-28,12,'#acffe2',.64,0,-26,e.summoned?'召喚':'增援');
      });
    }
    function placeCover(){
      if(!explore)return;
      cover.length=0;
      if(rules.room&&!world.eventRoom)cover.push(...(exploration?.cover?.[world.wave]||[]));
    }
    function spawnWave() {
      world.wave++;
      placeCover();
      clearing=false;world.announcement=.93;
      p.draw=.23;
      if(floor){floorStart=world.t;arrival=0}
      const part=chapters[world.wave-1];
      if(part.n%rules.span===1)sectorHits=0;
      world.boss=!timed&&part.end;
      world.waveLabel=timed?'還有 '+remaining()+' 秒':('第 '+(floor?floor+world.wave-1:world.wave)+' '+rules.unit);
      segmentTicks=0;kingActive=false;subgroup=false;
      // 編號奇遇保留該關進度。入門時只抽一次，選完由 proceed 接續下一戰。
      if(part.visit){
        completed=world.wave;
        world.eventRoom=part.visit;world.enemies=[];world.announcement=0;
        note?.('room',{n:part.n,visit:part.visit});
        placeCover();offer(part.visit);return;
      }
      if(choiceRules===1&&!world.shield&&[...owned].some(id=>Forest.cards.researchById.get(id)?.guardEachWave)){
        world.shield=true;note?.('shield',{why:'fieldGuard'});
      }
      for(const mod of modules)mod.onWave?.(world.boss);
      if(!timed){
        world.enemies=[];
        spawnGroup(part.units);
      }else spawnGroup(part.units.filter(u=>u.spawn.at===0));
      note?.('wave',{n:part.n,boss:!!world.boss,elapsed:seconds(),formation:part.units[0]?.spawn.pattern,cover:cover.length,
        // 限時關開新的一段時不清場，還活著的敵人會再列一次，所以記當下的血量。
        units:world.enemies.map(e=>({id:tag(e),name:e.name,x:e.sx0,y:e.sy0,hp:e.hp,maxHp:e.maxHp,atk:e.atk,...lead(e)}))});
      if(world.boss)play('boss');
      hudDelay=0;
      savePoint();
    }
    function aimAtPlayer(e,move){
      const rush=e.action==='rush';
      const aim=angle(e,p);
      const reach=min(dist(e,p)+(rush?motion.overshoot:0),move.reach);
      e.tx=clamp(e.x+cos(aim)*reach,22,338);
      e.ty=clamp(e.y+sin(aim)*reach,117,540);
      e.f=e.tx>=e.x?1:-1;
    }
    function warn(e) {
      const second=phaseTwo(e),move=intent(e,rules,e.cycle,second,!!opts.outing);
      if(move.action==='contact')return;
      e.locked=move;
      e.action=move.action;
      aimAtPlayer(e,move);
      e.area=move.radius||e.r;
      e.warn=e.telegraph=move.tell;
      e.count=move.count;
      e.spread=move.spread;
      e.cycle++;
      note?.('warn',{id:tag(e),name:e.name,act:e.action,cycle:e.cycle-1,step:move.step,moves:move.sequence,second:!!second,tell:move.tell,count:move.count,radius:move.radius});
      if(!e.warn)attackNow(e);
    }
    function fireDeathShot(e){
      const {weapon,bullet,count,angle,start,speed,life,radius,damagePct}=deathShot;
      const v=speed*env.unit,atk=max(1,Math.round(e.atk*pct(damagePct)));
      for(let i=0;i<count;i++){
        const dir=(start+i*angle/count)*PI/180;
        const q={x:e.x,y:e.y,r:radius*env.unit,vx:cos(dir)*v,vy:sin(dir)*v,atk,bounce:0,life};
        shooters.set(q,e);
        world.bullets.push(q);
      }
      note?.('deathShot',{id:tag(e),name:e.name,weapon,bullet,count,atk});
    }
    function fireVolley(e){
      const {speed:v,bounce,fragment,turn,snake}=e.locked,a=atan2(e.ty-e.y,e.tx-e.x);
      if(floor&&e.stealth)e.visibleUntil=world.t+e.stealth.attackFinish+e.stealth.interval;
      for(let i=0;i<e.count;i++){
        const dir=a+(i-(e.count-1)/2)*e.spread;
        const q={x:e.x,y:e.y,r:e.boss?6:5,vx:cos(dir)*v,vy:sin(dir)*v,atk:e.atk,bounce};
        if(fragment){q.fragment=fragment;q.untilSplit=fragment.after??hypot(e.tx-e.x,e.ty-e.y)/v}
        if(snake){q.snake=snake;q.snakePhase=0}
        if(turn){q.turn=turn;q.steerLeft=e.locked.reach}
        if(hasRelics&&reduction(e)>0)q.relicSource=e.unitId;
        shooters.set(q,e);
        world.bullets.push(q);
      }
      // left 是連射還剩幾波，含這一波；單發或連射的第一波沒有。
      note?.('volley',{id:tag(e),name:e.name,count:e.count,left:e.salvo?.remaining});
    }
    function attackNow(e) {
      const ai=profile(e),move=e.locked;
      // 短連招也沿用同一次亂數取樣，維持固定種子下其他事件的順序。
      const roll=ai.jitter?random():0;
      e.cool=move.jitter?(ai.cooldown+roll*ai.jitter)/difficulty:move.cooldown;
      if (e.action==='shoot'||e.action==='nova') {
        note?.('act',{id:tag(e),name:e.name,act:e.action,cool:e.cool,roll:ai.jitter?roll:undefined,repeat:move.repeat});
        fireVolley(e);
        if(move.repeat)e.salvo={remaining:move.repeat-1,wait:move.interval};
        if(move.summon&&!(e.summonWait>0)&&world.enemies.filter(u=>u.summoned&&u.hp>0).length<move.summon.limit){
          const group=chapters[world.wave-1].summons;
          spawnGroup([group[e.calls||0]],'summon',e);
          e.calls=((e.calls||0)+1)%group.length;
          e.summonWait=move.summon.cooldown;
        }
      } else {
        e.sx=e.x;e.sy=e.y;
        e.moveTime=e.duration=e.action==='jump' ? motion.jumpTime : max(motion.rushMin,hypot(e.tx-e.x,e.ty-e.y)/motion.rushSpeed);
        note?.('act',{id:tag(e),name:e.name,act:e.action,cool:e.cool,roll:ai.jitter?roll:undefined,duration:e.duration});
        if(e.boss) play('dash');
      }
    }
    function hitLanding(e){
      const landing=e.landing;
      if(landing.spent||dist(landing,p)>=e.area+6)return;
      landing.spent=true;
      hurt(e.atk,'jump',e);
    }
    function updateEnemy(e,dt) {
      e.flash-=dt;e.leafCD-=dt;
      if(e.emerging>0){e.emerging-=dt;return}
      if(regen&&e.hp>0){
        e.regenTime=(e.regenTime||0)+dt;
        if(e.regenTime+1e-9>=regen.interval){
          e.regenTime-=regen.interval;
          const before=e.hp;
          e.hp=min(e.maxHp,e.hp+Math.round(e.maxHp*pct(regen.healPct)));
          if(e.hp>before)note?.('enemyHeal',{id:tag(e),name:e.name,amount:e.hp-before,hp:e.hp});
        }
      }
      if(e.burns>0&&(e.ignite-=dt)<=0){e.burns--;e.ignite=burnPeriod;hit(e,attack*pct(fx.burn.damagePct)*(1+stat('FireHurtAdd')),'burn')}
      if(e.fireLeft>0){
        const fire=Forest.cards.researchById.get('fieldBurn'),enhanced=hasFieldSkill('field12001')?.params;
        e.fireLeft-=dt;
        if(fire&&(e.fireWait-=dt)<=0){
          e.fireWait+=enhanced?.interval??fire.burnInterval;
          hit(e,combatAttack()*pct(fire.burnDamagePct)*(1+(enhanced?.FireHurtAdd||0)+stat('FireHurtAdd')),e.fireSource||'fieldBurn');
        }
      }
      if (world.announcement>wakeAt || e.hp<=0) return;
      if(e.ice>0){e.ice-=dt;return}
      dt*=paceWithinField(e);
      if(e.landing){
        e.landing.left-=dt;
        if(e.landing.left>1e-9){hitLanding(e);return}
        delete e.landing;
      }
      if(e.frozen>0){e.frozen-=dt;dt*=pct(100-fx.frost.slowPct)}
      if(e.summonWait>0)e.summonWait=max(0,e.summonWait-dt);
      if (e.warn>0) {
        if(e.locked.track)aimAtPlayer(e,e.locked);
        e.warn=max(0,e.warn-dt);
        if(e.locked.fixedWarn&&e.warn<=1e-9)e.warn=0;
        if(!e.warn) attackNow(e);
      } else if(e.salvo){
        if((e.salvo.wait-=dt)<=1e-9){
          fireVolley(e);
          if(--e.salvo.remaining)e.salvo.wait+=e.locked.interval;
          else delete e.salvo;
        }
      } else if (e.moveTime>0) {
        e.moveTime=max(0,e.moveTime-dt);
        const k=1-e.moveTime/e.duration;
        e.x=e.sx+(e.tx-e.sx)*k; e.y=e.sy+(e.ty-e.sy)*k;
        if (e.action==='jump') {
          e.z=4*k*(1-k)*43;
          if(!e.moveTime) {
            puff('ring',e.x,e.y,e.area,RED,.29);
            if(e.locked.landingWindow){
              e.landing={x:e.x,y:e.y,left:e.locked.landingWindow,spent:false};
              hitLanding(e);
            }else if (dist(e,p)<e.area+6) hurt(e.atk,'jump',e);
          }
        } else if(random()<.22) puff('dust',e.x,e.y+14,9,PAPER,.34,0,-25);
      } else {
        const a=angle(e,p), d=dist(e,p);
        e.f=e.x<p.x?1:-1;
        if(e.kind===1) {
          const v=d>motion.far?profile(e).walk:d<motion.near?-motion.retreat:0;
          e.x+=(cos(a)*v+motion.sway*sin(world.t*motion.swayRate+e.phase))*dt*difficulty;
          e.y+=sin(a)*v*dt*difficulty;
          e.z=5+sin(world.t*6+e.phase)*3;
        } else {
          const v=profile(e).walk*difficulty;
          e.x+=cos(a)*v*dt; e.y+=sin(a)*v*dt;
        }
        if(e.moves[0]!=='contact'&&(e.cool-=dt*attackRate)<=0&&!bench.calm) warn(e);
      }
      inside(e);
      const d=dist(e,p);
      if (!e.landing && d<e.r+playerRadius && e.z<13) {
        hurt(e.atk,'touch',e);
        if(!e.moveTime) {
          const a=angle(p,e);
          e.x+=cos(a)*dt*110;e.y+=sin(a)*dt*110;
          inside(e);
        }
      }
    }
    function separate() {
      for(let i=0;i<world.enemies.length;i++) {
        const a=world.enemies[i];
        for(let j=i+1;j<world.enemies.length;j++) {
          const b=world.enemies[j], d=dist(a,b), gap=a.r+b.r+(field?6:11)-d;
          if(gap<=0) continue;
          const dir=angle(a,b), dx=cos(dir)*gap*.5,dy=sin(dir)*gap*.5;
          if(!a.warn&&!a.moveTime&&!a.salvo&&!a.landing) {a.x-=dx;a.y-=dy;inside(a);}
          if(!b.warn&&!b.moveTime&&!b.salvo&&!b.landing) {b.x+=dx;b.y+=dy;inside(b);}
        }
      }
    }
    function spin(rng){
      let roll=rng()*wheelRows.reduce((sum,row)=>sum+row.weight,0);
      const index=wheelRows.findIndex(row=>(roll-=row.weight)<0);
      return wheelCard(index<0?wheelRows.length-1:index);
    }
    function offer(type,replacing=false){
      phase='choosing';kind=type;resetInput();
      // 記錄時只旁聽擲出的值，抽選仍用同一個生成器、同樣的次數。
      const rolls=[],rng=note?()=>{const v=drawRng();rolls.push(v);return v}:drawRng;
      const research=choiceRules===1&&kind!=='wheel'&&kind!=='door';
      const revise=replacing?offered.map(o=>o.id):[],guard=!research&&first&&kind==='level';
      offered=kind==='wheel'?[spin(rng)]:research?Forest.cards.drawResearch(kind,owned,rng,revise,progress):Forest.cards.draw(kind,owned,rng,guard,revise);
      if(!offered.length){
        proceed();
        if(phase==='running'){hud();start()}
        return;
      }
      note?.('offer',{kind,level,rerolls,guard,revise,owned:[...owned],rolls,offered:offered.map(o=>o.id),healPct:offered.find(o=>o.healPct!=null)?.healPct,
        ...(research?{choiceRules}:{}),pool:kind==='wheel'?wheelRows.map(row=>[row.id,row.weight]):!research&&['opening','level','gift'].includes(kind)?
          PERKS.filter(card=>Forest.cards.eligible(card,owned)).map(card=>[card.id,Forest.cards.weight(card,kind)]):undefined});
      play('level');savePoint();hud();opts.onChoice?.(offered.slice(),type,snapshot());
    }
    function atExit(moving){
      // 中央奇遇從各方向皆可接觸。出現時即使人在圈內，站定也不會觸發。
      if(Object.hasOwn(encounters,world.exitKind))return moving&&dist(p,encounterCenter)<=encounterCenter.radius;
      return p.y<=125&&abs(p.x-180)<=30;
    }
    function openExit(){
      clearing=false;world.exitOpen=true;world.announcement=0;world.boss=false;
      world.gust=null;
      note?.('open',{kind:world.exitKind});
      // 只有原本靠位置觸發的門需要把玩家移回門外。其餘保留清場途中開始的拖曳。
      if(atExit(false)){resetInput();p.y=166}
      savePoint();hud();
    }
    function crossExit(){
      note?.('cross',{kind:world.exitKind,x:Math.round(p.x),y:Math.round(p.y),walk:Math.round(world.walkTime*100)/100});
      resetInput();
      if(!consecutive){
        Object.assign(p,{x:180,y:startY,aim:-PI/2,walk:0,step:0,face:1,recoil:0});
        friends.forEach((f,i)=>Object.assign(f,{x:p.x+(i===0?-39:i===1?39:0)*petScale,y:p.y-(i===2?57:26)*petScale,trail:null}));
        for(const leaf of world.leaves){leaf.x=p.x;leaf.y=p.y}
      }
      Object.assign(world,{exitOpen:false,eventRoom:pendingRooms.shift()||'',walkTime:0,motes:[],shake:0});
      if(world.eventRoom){
        placeCover();
        offer(world.eventRoom);
      }else{
        spawnWave();hud();
      }
    }
    function rewardRoomDone(){
      // 以目前房間判定，輪盤抽到女武神或升級時要等後續選擇全部結束。
      return field&&world.wave<waves&&Object.hasOwn(encounters,world.eventRoom)&&!queued.length&&!pendingRooms.length;
    }
    function proceed(){
      if(queued.length){offer(queued.shift());return}
      phase='running';kind='';
      if(consecutive&&completed>0){
        if(pendingRooms.length||chapters[world.wave]?.visit)openExit();
        else{world.eventRoom='';spawnWave()}
      }
      else if(rewardRoomDone())crossExit();
      else if(explore&&completed>0)openExit();
      else spawnWave();
    }
    function queueLevels(){
      while(points>=threshold()){points-=threshold();level++;gain(talents.heal,'level');queued.push('level')}
    }
    function finishWave() {
      const part=chapters[world.wave-1];
      if(raid){coins+=fx.raid.coins;extra+=fx.raid.coins;raid=false}
      if(world.wave===waves) {
        phase='won';win=true;resetInput();play('win');hud();note?.('won',{kills,hits,level});opts.onEnd?.(snapshot());return;
      }
      if(floor)queued.push('level');
      else queueLevels();
      const forced=choiceRules===1&&part.end&&!!hasFieldSkill('fieldInferno')?.forceContract;
      const events=forced&&!part.events.includes('bargain')?['bargain',...part.events]:part.events;
      for(const event of events){
        if(event==='bargain'){
          const roll=forced?null:drawRng(),chance=forced?1:Math.max(.2,1-.2*sectorHits);
          const shown=forced||roll<chance;
          note?.('bargain',{n:part.n,sectorHits,chance,roll,shown,...(forced?{forced}:{})});
          if(!shown)continue;
        }
        (explore?pendingRooms:queued).push(event);
      }
      if(explore&&wheelRows.length&&exploration?.wheelAfter?.includes(part.n))pendingRooms.push('wheel');
      proceed();
    }
    // 玩家回血都走這裡，夥伴露娜除外。src 是來源，只給記錄用。
    function gain(amount,src){
      const hpBefore=hp;
      hp=min(maxHp,hp+Math.round(amount));
      if(amount)note?.('hp',{src,amount,hpBefore,hp,maxHp});
      if(hp>hpBefore)for(const mod of modules)mod.onHeal?.(hp-hpBefore,src);
      return hp-hpBefore;
    }
    function givePrize(row){
      if(row.id==='pulse'){
        attack=Math.round(attack*boost(row.amount));
        bonuses.push(row.name);learnedCards.push(wheelBonus(row));
      }else if(row.id==='heal')gain(maxHp*pct(row.amount),'wheel');
      else if(row.id==='gift')queued.push('gift');
      else if(row.id.startsWith('xp')){points+=row.amount;queueLevels()}
    }
    function choose(id){
      if(phase!=='choosing')return false;
      const skip=id==='decline'&&kind==='level'&&opts.canSkipSkill?.();
      const picked=skip?{id}:offered.find(skill=>skill.id===id);
      if(!picked)return false;
      const research=choiceRules===1&&kind!=='wheel'&&kind!=='door';
      const contract=research&&kind==='bargain'&&id!=='decline';
      if(contract&&!(picked.contractPct>0))return false;
      const cost=contract?Forest.cards.contractCost(picked,maxHp):0;
      note?.('pick',{kind,id,from:offered.map(o=>o.id),hp,maxHp,atk:attack,...(research?{choiceRules,cost}:{})});
      offered=[];
      if(contract){
        const hpBefore=hp;
        maxHp-=cost;hp=min(maxHp,hp);contracts++;
        note?.('hp',{src:id,amount:0,hpBefore,hp,maxHp,capLoss:cost});
      }
      const hpBefore=hp;
      // 月卡只放棄本次能力，爬塔的等級及回血仍須結算。
      if(skip&&floor){first=false;level++;gain(talents.heal,'level')}
      if(kind==='wheel')givePrize(picked);
      else if(id!=='decline')applyCard(picked);
      if(research&&id!=='decline')choiceEffects.push({kind,id,cost,healed:hp-hpBefore});
      proceed();
      if(phase==='running'){
        for(const effect of choiceEffects)choiceVfx(effect);
        choiceEffects.length=0;hud();start();
      }
      return true;
    }
    function choiceVfx({kind,id,cost,healed}){
      if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||id==='heal'&&!healed)return;
      const color=kind==='bargain'?'#eda080':kind==='blessing'||healed>0?MINT:GOLD;
      puff('ring',p.x,p.y,42,color,.44);
      puff('star',p.x,p.y-32,9,color,.43,0,-24);
      if(cost>0)puff('label',p.x,p.y-40,12,color,.56,0,-25,'上限 −'+cost);
      if(healed>0)puff('label',p.x,p.y-(cost>0?58:40),14,MINT,.58,0,-30,'+'+healed);
    }
    function applyCard(picked){
      const {id}=picked;
      if(kind==='level'){first=false;if(floor){level++;gain(talents.heal,'level')}}
      if(ownedCard(id,choiceRules))owned.add(id);
      if(owned.has(id)||persistentEvents.has(id)){
        const {name,desc,icon,quality}=picked;
        learnedCards.push({id,name,desc,icon,...(quality===undefined?{}:{quality})});
      }
      if(Forest.cards.ids.includes(id))friends.push(companion(id));
      if(choiceRules===1&&researchAbility(id)){
        counts[id]=(counts[id]||0)+1;
        applyStats(picked.stats);
        if(picked.stats?.scalePct)scalePlayer();
        for(const mod of modules)mod.onGain?.(id);
        if(picked.fullHeal)gain(maxHp-hp,id);
        return;
      }
      switch(id){
        case 'cream':maxHp+=fx.cream.maxHp;gain(fx.cream.heal,id);break;
        case 'guard':world.shield=true;note?.('shield',{why:'guard'});break;
        case 'leaf':world.leaves=Array.from({length:fx.leaf.count},(_,index)=>({index,x:p.x,y:p.y}));break;
        case 'heal':gain(maxHp*(picked.healPct??pct(fx.heal.healPct)),id);break;
        case 'blood':{const plus=Math.round(maxHp*pct(fx.blood.bonusPct));maxHp+=plus;if(choiceRules!==1)gain(plus,id);bonuses.push(picked.name);break}
        case 'breeze':fleet+=pct(fx.breeze.bonusPct);bonuses.push(picked.name);break;
        case 'might':attack=Math.round(attack*boost(fx.might.bonusPct));bonuses.push(picked.name);break;
        case 'cadence':haste+=pct(fx.cadence.bonusPct);bonuses.push(picked.name);break;
        case 'path':gain(maxHp*pct(fx.path.healPct),id);break;
        case 'raid':raid=true;break;
        case 'oath':{const hpBefore=hp;maxHp=Math.max(1,Math.round(maxHp*pct(100-fx.oath.hpLossPct)));hp=min(maxHp,hp);
          note?.('hp',{src:id,amount:0,hpBefore,hp,maxHp});
          attack=Math.round(attack*boost(fx.oath.bonusPct));contracts++;bonuses.push('誓約');break}
        case 'rest':gain(maxHp*pct(fx.rest.healPct),id);break;
      }
    }
    function timedEnd(){
      if(kingActive)return world.enemies.length===0;
      const part=chapters[world.wave-1];
      const {segmentSeconds,subgroupAt}=rules.timing;
      elapsed++;segmentTicks++;
      // 固定兩個檢查點。只在當下清空時觸發，首領倒數暫停時不補怪。
      if(!world.enemies.length){
        const extra=part.reinforcements.find(group=>group.at*TICKS_PER_SECOND===segmentTicks);
        if(extra){spawnGroup(extra.units,'reinforce');hudDelay=0;note?.('reinforce',{at:extra.at,count:extra.units.length,elapsed:seconds(),kills,bonusKills})}
      }
      if(!subgroup&&segmentTicks===subgroupAt*TICKS_PER_SECOND){
        subgroup=true;spawnGroup(part.units.filter(u=>u.spawn.at===subgroupAt),'subgroup');
        note?.('subgroup',{elapsed:seconds(),alive:world.enemies.length,kills});
      }
      if(segmentTicks<segmentSeconds*TICKS_PER_SECOND)return false;
      if(!part.end)return true;
      kingActive=true;world.boss=true;world.announcement=1.4;world.bullets=[];
      survival?.onBoss();
      spawnGroup([part.king],'boss');play('boss');hudDelay=0;
      note?.('boss',{name:part.king.name,hp:part.king.life,elapsed:seconds(),alive:world.enemies.length,kills});
      savePoint();
      return false;
    }
    function tick(dt) {
      hudDelay-=dt;
      if(world.exitOpen)world.walkTime+=dt;
      else{
        world.t+=dt;hitCooldown-=dt;
        if(castTicks>0 && --castTicks===0) hudDelay=0;
      }
      world.shake=max(0,world.shake-dt*16);
      world.announcement-=dt;
      for(const m of world.motes) {
        m.life-=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;
        if(m.kind==='star') m.vy+=dt*260;
      }
      world.motes=world.motes.filter(m=>m.life>0);
      if(world.exitOpen){
        const moving=updatePlayer(dt);
        if(cover.length)deflect(p,playerRadius);
        for(const mod of modules)mod.pickup?.();
        friends.forEach((pet,i)=>follow(pet,dt,i));
        if(atExit(moving))crossExit();
        else if(hudDelay<=0)hud();
        return;
      }
      if(clearing) {
        if(field&&world.wave!==waves&&!world.enemies.length){
          updatePlayer(dt);
          if(cover.length)deflect(p,playerRadius);
          for(const mod of modules)mod.pickup?.();
        }
        friends.forEach((pet,i)=>follow(pet,dt,i));
        if((nextTimer-=dt)<=0) finishWave();
        return;
      }
      const moving=updatePlayer(dt);
      if(cover.length)deflect(p,playerRadius);
      if(world.announcement<=.36)for(const mod of modules)mod.tick?.(dt,moving);
      else allies?.pickup();
      shots(dt);
      // 沿用戰役紅心拾取半徑與 Item_battle 1 萬分比解讀。戰力檢查欄位未確認，保留敵人原掉率。
      if(hp>0&&world.hearts?.length)world.hearts=world.hearts.filter(h=>{
        if(dist(p,h)>env.unit*2)return true;
        const healed=gain(maxHp*termRules[8].heartHeal/10000,'heart');
        if(healed)puff('label',p.x,p.y-28,12,'#9effbe',.55,0,-30,'+'+healed);
        puff('ring',h.x,h.y,16,'#ff9991',.24);return false;
      });
      if(hp>0)friends.forEach((pet,i)=>follow(pet,dt,i));
      for (const e of world.enemies) updateEnemy(e,dt);
      world.enemies=world.enemies.filter(e=>e.hp>0);
      if(floor&&hp>0){
        const pending=chapters[world.wave-1].reinforcements;
        // 清空時提早接下一批，不能略過尚未生成的增援或空等下一個刻度。
        while(arrival<pending.length&&(!world.enemies.length||world.t-floorStart>=pending[arrival].at)){
          spawnGroup(pending[arrival++].units,'tower');
          hudDelay=0;
        }
      }
      separate();
      if(cover.length)for(const e of world.enemies)if(!e.boss&&e.kind!==1&&!e.moveTime&&!e.landing)deflect(e,field?e.r:10);
      // 最後一個步長內擊倒最後一隻仍可通關。超時直接結束，不能透過復活重置時限。
      if(towerTime&&++towerTicks>=towerTime*TICKS_PER_SECOND&&(hp<=0||world.enemies.length||world.wave<waves)){
        timedOut=true;phase='timeout';resetInput();hud();
        note?.('timeout',{towerTime,completed,kills});
        opts.onEnd?.(snapshot());return;
      }
      if(hp<=0&&survival?.revive()){
        world.bullets=[];p.inv=2.8;world.shake=0;hudDelay=0;
        note?.('revive',{paid:false,src:'field10637',hp,inv:p.inv});play('revive');
      }
      if(hp<=0) {
        phase='dead'; resetInput();note?.('dead',{hits,taken,kills,alive:world.enemies.length});savePoint();hud();opts.onDeath?.();return;
      }
      if(timed?timedEnd():!world.enemies.length){
        completed=world.wave;
        note?.('clear',{kills,bonusKills,hits,hp,level,elapsed:seconds(),alive:world.enemies.length});
        world.bullets=[];world.arrows=[];weapons?.onClear();
        if(floor)floorTimes.push(Math.ceil(world.t-floorStart));
        clearing=true; nextTimer=world.wave===waves ? .85 : .56;
        play('coin');hudDelay=0;savePoint();
      }
      if (hudDelay<=0) hud();
    }
    // 固定物理步長，切回分頁或高速時不讓投射物跳過碰撞範圍。
    const fixed=1/TICKS_PER_SECOND;
    function animate(now) {
      frameId=0;
      if(!enabled()) return;
      bank+=min(.1,max(0,(now-(last??now))/1000))*speed;last=now;
      if(hudDelay<=0) hud();
      while(bank>=fixed && enabled()) {bank-=fixed;tick(fixed);}
      if(phase!=='disposed') paint(world);
      if(enabled()&&!frameId) frameId=requestAnimationFrame(animate);
    }
    function start() {
      bank=0;last=null;hudDelay=0;
      if(enabled()&&!frameId) frameId=requestAnimationFrame(animate);
    }
    function stop() {
      resetInput();cancelAnimationFrame(frameId);frameId=0;
    }
    if(saved)restore();
    else {
      if(opts.opening)offer('opening');
      else {spawnWave();paint(world);start()}
    }
    return {
      snapshot,checkpoint,cast,
      pause() {if(!enabled()) return false;paused=true;stop();paint(world);note?.('pause',{});savePoint();return true;},
      resume() {if(!paused||phase!=='running') return false;paused=false;note?.('resume',{});start();return true;},
      speed(n) {if(Number.isFinite(n)) speed=clamp(n,.5,3);return speed;},
      pick:choose,
      reroll(){
        if(!rerolls||phase!=='choosing'||!['level','opening','gift'].includes(kind))return false;
        rerolls--;offer(kind,true);return true;
      },
      revive(commit) {
        if(phase!=='dead'||reviveUsed) return false;
        // 付費復活先提交完整續戰狀態。儲存失敗時維持陣亡畫面，允許重試。
        const inv=2.8;
        if(commit){
          const next=checkpoint();
          if(next){
            next.reviveUsed=true;next.hp=maxHp;next.phase='running';
            next.world.p.inv=inv;next.world.bullets=[];next.world.shake=0;
          }
          if(!commit(next))return false;
        }
        reviveUsed=true;hp=maxHp;p.inv=inv;world.bullets=[];world.shake=0;
        note?.('revive',{paid:!!commit,hp,inv});
        puff('ring',p.x,p.y,102,GOLD,.5);
        phase='running';play('revive');if(!commit)savePoint();start();return true;
      },
      // 驗收工具，每次呼叫記一筆。god（無敵）與 calm（敵人不再起新招）是開關；clear 把場上敵人直接移除，不算擊殺；
      // spawn 再生一隻這一關編成裡的敵人；level 補滿這一級的經驗；learn 直接學會一張升級卡。
      // 回傳 false 表示這時候不能用。info 只回報狀態與清單，不記錄。
      qa(cmd,arg){
        const fighting=phase==='running'&&!world.exitOpen&&!clearing;
        const units=[...new Map((chapters[world.wave-1]?.units||[]).filter(u=>!u.boss).map(u=>[u.name,u])).values()];
        const cards=choiceRules===1?ACORN_TABLES.skills.research.perks.filter(card=>Forest.cards.available(card,owned,progress)):
          PERKS.filter(card=>Forest.cards.eligible(card,owned));
        if(cmd==='info')return {...bench,fighting,levels:!floor,units:units.map(u=>u.name),cards:cards.map(c=>[c.id,c.name])};
        if(phase!=='running')return false;
        if(cmd==='god'||cmd==='calm')bench[cmd]=!bench[cmd];
        else if(cmd==='clear'&&fighting&&world.enemies.length){for(const e of world.enemies)e.hp=0;world.enemies=[]}
        else if(cmd==='spawn'&&fighting&&units.some(u=>u.name===arg))spawnGroup([units.find(u=>u.name===arg)],'qa');
        else if(cmd==='level'&&!floor){points=threshold();queueLevels()}
        else if(cmd==='learn'&&cards.some(c=>c.id===arg)){const was=kind;kind='';applyCard(cards.find(c=>c.id===arg));kind=was}
        else return false;
        tooled=true;note?.('qa',{cmd,arg,on:bench[cmd]});hudDelay=0;
        return true;
      },
      dispose() {
        if(phase==='disposed') return;
        phase='disposed';stop();
        for(const [target,key,fn] of handlers) target.removeEventListener(key,fn);
      }
    };
  };
  window.Arena.canRestore=canRestore;
  window.Arena.activeRelics=activeRelics;
})();
