// 海島探寶。海景與小島各自有獨立的畫布，圖示可重複放在任意格子。
(() => {
  'use strict';
  const ink='#281c19', cream='#fff0bf', white='#ffffee', gold='#ffbf31', yellow='#ffe778',
    orange='#eb7d28', red='#ed4937', ruby='#ae3031', mint='#77d765', pine='#175f4f',
    cyan='#61ecf8', blue='#198ed0', deep='#125c93', wood='#a74c27';
  const path=(d,c,w=2.5,s=ink)=>`<path d="${d}" fill="${c}" stroke="${w?s:'none'}" stroke-width="${w}"/>`;
  const paint=(d,c)=>path(d,c,0);
  const line=(d,c=ink,w=2)=>path(d,'none',w,c);
  const oval=(x,y,rx,ry,c,w=0,s=ink)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${w?s:'none'}" stroke-width="${w}"/>`;
  const dot=(x,y,r,c,w=0,s=ink)=>oval(x,y,r,r,c,w,s);
  const group=(transform,body,alpha=1)=>`<g transform="${transform}" opacity="${alpha}">${body}</g>`;
  const place=(x,y,k,body,alpha=1)=>group(`translate(${x} ${y}) scale(${k})`,body,alpha);
  const turn=(angle,body,x=32,y=32)=>group(`rotate(${angle} ${x} ${y})`,body);
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const svg=(name,w,h,art,mode='meet')=>`<svg xmlns="http://www.w3.org/2000/svg" class="${name}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid ${mode}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;
  const icon=body=>svg('icon',64,64,body);
  const glint=(x,y,k=1,c=white)=>place(x,y,k,paint('M0-8Q1-1 7 0Q1 1 0 8Q-1 1-7 0Q-1-1 0-8Z',c));
  const star=(c,w)=>path('M32 8Q34 7 35 11L40 23 54 24Q58 25 55 29L44 38 47 52Q47 56 43 54L32 47 20 54Q16 56 17 52L20 38 9 29Q6 25 10 24L24 23 29 11Q30 8 32 8Z',c,w);

  // 小圖只使用實色，避免同頁多個輪盤與骰子共用漸層 ID。
  const score=icon(turn(9,star(orange,3.6)+
    paint('M32 10L39 24 54 26 42 35 44 49 32 42 20 49 22 35 10 26 25 24Z',yellow)+
    place(9,9,.72,star(blue,3.2)+paint('M32 9L32 32 11 26 25 24ZM32 32L54 26 42 37 45 52ZM32 32L19 52 22 37Z',cyan))+
    dot(32,32,5.5,gold,2)+dot(30.5,30.5,2,white)+line('M27 21L31 12M13 26L20 25',white,2.2)));
  const token=icon(turn(-12,
    dot(32,34,27.8,orange,3.5)+dot(32,30,27,gold,3.4)+dot(32,30,23,yellow)+
    dot(32,30,19.7,orange,2.6,wood)+dot(32,32,17.2,gold)+
    repeat(8,i=>turn(i*45,line('M32 6V8',wood,2),32,30))+
    path('M32 12 37 24 49 30 37 35 32 47 26 35 15 30 26 24Z',cream,2.7)+
    paint('M32 15V30L27 25ZM17 30H32L27 34ZM32 30V44L36 34ZM32 30L36 25 46 30Z',orange)+
    dot(32,30,5.2,red,2.3)+dot(30.5,28.5,1.7,white)+glint(14,14,1.15)+glint(48,43,.68)));
  const wheel=icon(
    repeat(8,i=>turn(i*45,path('M29 15V8Q26 3 32 2Q38 3 35 8V15Z',orange,2.6)+line('M31 5V9',yellow,1.8)))+
    dot(32,32,23.6,gold,3.2)+dot(32,32,20.5,cream)+
    ['#fc6051','#fff5c6','#2cc4cc','#fff5c6','#faac2b','#fff5c6','#48a5e8','#fff5c6']
      .map((c,i)=>turn(i*45,path('M32 32 25 15A18.4 18.4 0 0 1 39 15Z',c,1.8))).join('')+
    dot(32,32,7.8,orange,2.5)+dot(32,31,5,yellow)+dot(30.5,29.5,2,white)+
    path('M25 6Q32 3 39 6L32 19Z',red,2.6));
  // 盤面三個轉盤分別以船舵、王冠、滾輪識別。
  const jackpot=icon(
    dot(32,37,23.5,orange,3.6)+dot(32,37,20,yellow,2.4)+dot(32,37,15,red,2.5)+
    place(15,20,.53,star(yellow,4))+
    path('M13 20 8 7 23 13 32 2 41 13 56 7 51 20Q32 14 13 20Z',gold,3)+
    dot(32,11,3.6,ruby,1.8)+glint(10,32,1));
  const scoreWheel=icon(
    dot(32,25,21,'#844cca',3)+dot(32,25,17.7,'#bb83ff',2)+
    path('M25 3H39L32 15Z',gold,2.5)+
    path('M11 22H53Q62 22 62 40T53 58H11Q2 58 2 40T11 22Z',red,3.6)+
    path('M14 26H50V54H14Z',cream,3)+place(17,25,.47,star(gold,4.5))+
    line('M7 40H12M52 40H57',yellow,4));
  const pips=[[],[[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],
    [[-1,-1],[1,-1],[-1,1],[1,1]],[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
    [[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]];
  function die(n) {
    const face=Math.max(1,Math.min(6,Number(n)|0));
    const radius=face===1?8.2:face===6?3.95:4.5;
    return icon(path('M5 18Q5 7 18 7H46Q59 7 59 18V46Q59 60 45 60H19Q5 60 5 46Z','#c27944',3.5)+
      paint('M7 29H57V44Q57 55 44 55H20Q7 55 7 44Z','#efb763')+
      path('M5 18Q5 4 18 4H46Q59 4 59 18V37Q59 51 46 51H18Q5 51 5 37Z',cream,3.5)+
      paint('M7 18Q7 6 19 6H44Q55 6 55 16V34Q55 44 45 44H17Q7 44 7 35Z','#fff9df')+
      line('M10 20Q9 9 20 9H39',white,4)+line('M23 54H36','#ffe191',2.5)+
      pips[face].map(([dx,dy])=>{
        const x=32+12.8*dx,y=27+11.4*dy;
        return dot(x,y+1,radius+.6,white)+dot(x,y,radius,face===1||face===4?ruby:ink)+
          dot(x,y+.8,radius-.9,face===1||face===4?red:'#453332')+dot(x-radius*.3,y-radius*.35,radius*.24,face===1||face===4?'#ffad89':'#947062');
      }).join(''));
  }

  const chest=path('M1 17V11Q2 1 12 1H38Q48 1 49 11V17L47 18V33Q47 36 44 36H6Q3 36 3 33V18Z',orange,3)+
    paint('M5 19H45V32H5Z',wood)+paint('M4 12Q5 3 13 3H37Q44 3 46 12Z',red)+
    line('M6 9Q7 5 12 5H32',cream,2.5)+line('M7 26H43',ink,1.8)+
    path('M6 34V11Q6 4 11 2H16Q12 5 12 11V34ZM44 34V11Q44 4 39 2H34Q38 5 38 11V34Z',yellow,2.1)+
    path('M1 13H49V19H1Z',gold,2.3)+path('M18 12H32V22Q32 28 25 28Q18 28 18 22Z',yellow,2.4)+
    dot(25,18,2.8,ink)+line('M25 19V23',ink,3)+glint(43,6,.9);
  const palm=path('M-7 58Q7 29-4 0L4-2Q23 24 8 58Z','#d67f39',3.4)+
    paint('M-3 56Q10 23-2 2Q15 17 4 56Z','#ffc660')+
    line('M2 41Q7 45 12 42M4 30Q10 33 14 29M3 17Q8 20 11 16','#843420',2.5)+
    path('M0 2Q-17-1-26 16L-26 7-34 15Q-35-6-10-8Q-19-14-29-12Q-11-27 1-9Q11-29 29-16L19-13 23-10Q12-11 7-6Q29-12 34 12L26 7 26 13Q13 2 0 2Z','#35b269',3.5)+
    paint('M1-2Q-17-10-31 6Q-28-6-7-6L-9-10-19-15Q-5-17 1-2M3-4Q9-21 22-16L13-13Q6-10 3-4M8-4Q25-9 30 6Q19-4 8-4',mint)+
    path('M0-5Q21-3 17 22L10 13 9 18 1 5Q-2 17-18 23L-16 15-21 16Q-14-3 0-5Z',mint,3)+
    line('M-12 14L0 0 11 11',pine,2.2)+dot(-3,6,5.3,'#98522e',2.7)+dot(5,7,4.6,'#b26831',2.7)+dot(-4,4,1.6,cream);
  const emblem=icon(
    place(20,14,.55,palm)+path('M2 50Q12 39 27 41Q54 39 62 51Q53 61 31 61Q10 60 2 50Z',cyan,3.1)+
    path('M6 49Q23 30 57 49Q54 55 31 55Q15 55 6 49Z',yellow,2.7)+
    turn(7,place(23,22,.69,chest),41,35)+glint(49,16,1.08,yellow)+glint(13,36,.64));

  // 沙洲、玄武岩和小燈塔，構圖從高地一路往下接到藏寶點。
  const rock=path('M-14 0 -11-8 -3-13 6-12 14-3 12 1 2 4-8 3Z','#796d79',1.8,'#463a3d')+
    paint('M-12-1 -10-7 -3-12 5-11 2-6-4-5-7 0Z','#caa791')+paint('M2-5 6-11 13-3 11 0 3 2Z','#514c5b');
  const hedge=path('M-25 0Q-31-11-17-11Q-18-22-8-20Q-1-34 10-18Q23-24 20-10Q32-8 24 1Z','#208860',2,'#194637')+
    paint('M-25-4Q-26-11-13-9Q-17-20-6-17Q2-30 9-14Q20-21 18-9Q10-14 5-8Q1-16-3-10Q-13-14-12-6Z',mint)+
    dot(13,-7,2.4,gold)+dot(18,-4,1.7,red)+dot(-17,-4,2,yellow);
  const beacon=path('M-15 0L-10-55H10L15 0Q0 6-15 0Z',cream,2.8)+
    paint('M-12-44L9-53 10-39-12-28ZM-12-16L11-27 13-12-14-1Z',red)+
    paint('M5-53L9-53 14-1 8 0Z','#6e262540')+line('M-8-48L-12-6',white,1.3)+
    path('M-5 1V-9A5 5 0 0 1 5-9V1Z',wood,2)+dot(2,-5,1,gold)+
    dot(0,-32,4.5,deep,2)+dot(-1,-33,1.6,cyan)+
    path('M-15-55H15L11-50H-11Z',ruby,2.2)+path('M-10-56V-71H10V-56Z',gold,2.3)+
    paint('M-8-57V-69H1L-3-57Z',white)+line('M-4-70V-56M4-70V-56',wood,1.5)+
    path('M-14-71Q-12-79 0-82Q12-79 14-71Z',red,2.2)+line('M-9-75L-5-78',cream,1.8)+
    line('M0-82V-97',ink,2.5)+path('M1-96Q7-99 15-95Q21-92 27-96L23-90 26-86Q20-82 13-86Q6-89 1-86Z',red,1.8)+
    paint('M9-93L13-92 11-89 8-90Z',yellow)+dot(0,-98,2.4,gold,1.3);
  const shore='M10 151Q5 137 24 130Q17 113 44 105Q56 88 93 92Q139 77 175 104Q210 108 209 135Q238 146 223 168Q225 191 193 195Q179 219 146 212Q116 228 88 214Q64 219 52 202Q25 201 27 178Q5 173 10 151Z';
  const island=svg('islandVista',240,240,
    oval(120,165,114,62,'#0356864d')+
    place(-6,-6,'1.05 1.07',path(shore,'#71faee8c',2.7,'#e0fff7'))+
    place(-3,-1,'1.025 1.03',path(shore,'#bbffff',3,'#fffce7'))+
    path(shore,'#d98c44',2,'#915233')+
    place(2,0,'.98 .956',paint(shore,'#ffc968'))+
    paint('M14 154Q10 139 29 135Q22 113 55 110Q113 70 180 111Q208 117 203 137Q237 155 209 169Q204 186 174 184Q161 207 132 195Q111 210 81 196Q62 195 54 185Q27 186 32 166Q12 165 14 154Z','#ffe49a')+
    line('M20 155Q14 143 35 139M213 166Q223 156 211 148M40 172Q42 178 54 178',cream,3.4)+
    paint('M75 190Q98 180 125 188T166 185Q133 205 75 190Z','#ffdb84')+
    line('M23 166L26 168M49 159L48 161M73 184L76 183M86 191L91 191M124 161L127 160M181 185L184 184M212 165L213 162M122 206L127 205','#e8ae5f',1.8)+
    oval(110,136,69,16,'#ecad5e')+place(154,109,1.18,hedge)+place(128,91,.85,hedge)+
    place(144,117,.59,hedge)+place(161,116,.64,hedge)+
    place(53,113,.8,hedge)+place(51,100,'-.65 .65',palm)+
    path('M40 131L48 101 72 88 86 79 115 81 135 93 144 124 138 135 118 141 90 140 68 146 43 139Z','#b86239',2.5,'#543332')+
    paint('M44 131L50 109 62 102 69 132 58 138ZM96 138L106 107 119 102 117 133ZM124 129L125 101 133 95 142 125Z','#de8a44')+
    paint('M55 136L57 108 60 118 63 118 63 137ZM99 136L105 107 106 128ZM116 136L121 104 122 115 128 134Z','#864131')+
    path('M45 108Q41 102 51 98Q54 89 71 87Q75 77 88 79Q101 71 115 79Q133 77 138 94Q148 101 135 108Q125 116 102 109Q94 118 70 110Q52 117 45 108Z','#39943f',2.1,'#344d2d')+
    paint('M46 103Q54 89 74 91Q82 78 91 82Q108 73 119 83Q134 81 138 99Q130 108 105 102Q98 109 76 103Q57 112 46 103Z','#a6df4c')+
    place(72,94,.7,hedge)+oval(111,96,18,3,'#6dbb4a')+place(110,96,.86,beacon)+
    line('M130 99L132 96M127 99L126 97M58 103L57 100M60 102L63 100','#428542',1.5)+
    paint('M70 105Q78 101 99 101Q92 110 94 120Q100 145 115 151L59 154Q71 136 70 105Z',blue)+
    paint('M70 105Q75 101 92 103Q88 128 100 145L62 149Q74 131 70 105Z',cyan)+
    line('M66 136Q71 125 71 105Q74 101 88 102M78 113L77 125M90 106Q89 130 99 144',white,2.5)+
    paint('M23 182Q42 178 52 165Q40 148 66 144Q82 139 112 144Q132 159 103 165Q75 169 63 187Q43 216 27 196Z','#3dcee6')+
    paint('M27 187Q53 183 66 162Q38 154 81 147L114 156Q68 165 55 192Q41 207 31 197Z','#76f1f1')+
    paint('M23 188Q24 181 31 188Q39 180 44 192Q54 187 54 196Q65 200 50 204Q16 204 23 188Z',white)+
    line('M33 197Q40 194 42 199M47 198L49 199',cyan,1.7)+dot(20,183,1.8,white)+
    paint('M49 151Q47 141 58 144Q62 134 70 142Q74 130 84 140Q94 133 99 141Q109 133 112 145Q126 143 118 153Q88 162 49 151Z',white)+
    line('M67 159L79 160M48 184Q56 182 63 174M111 161L115 159',white,2)+dot(60,136,2,white)+dot(101,133,2,white)+
    place(40,148,.93,rock)+place(37,143,.69,hedge)+place(53,153,.52,rock)+place(29,161,.46,rock)+
    place(132,138,.92,rock)+place(139,134,.67,hedge)+place(185,132,.88,rock)+
    place(174,70,'.98 .98',palm)+place(199,103,'-.58 .58',palm)+place(191,138,.77,hedge)+
    oval(163,148,25,6,'#c98740')+turn(6,place(142,116,.88,chest),164,135)+
    glint(181,117,1.2)+glint(139,130,.66)+dot(147,110,2,white)+
    line('M157 154L160 156M166 157L169 158M176 157L181 156M188 154L193 154M199 157L201 160M201 166L199 169M193 172L190 173','#b86d38',2.5)+
    line('M177 168L185 177M185 168L177 177',red,3.5)+
    place(205,180,.72,rock)+place(194,186,.46,rock)+place(66,198,.53,rock)+
    line('M13 178L20 179M204 197Q213 196 219 191M65 221L79 222M164 219L174 218',white,2)+
    glint(16,145,.63)+glint(209,193,.72)+glint(50,203,.84));

  // 遠景用淺色線。海面的波光使用固定序列，重繪棋盤時不會跳動或消耗遊戲亂數。
  const gradient=(name,colors)=>`<linearGradient id="aaVoyage${name}" x2="0" y2="1">`+
    colors.map(([at,c])=>`<stop offset="${at}%" stop-color="${c}"/>`).join('')+'</linearGradient>';
  const cloud=paint('M0 0Q4-9 16-8Q15-19 28-16Q41-45 58-21Q73-24 77-12Q83-14 87-8Q102-6 104 0Z','#fffae0')+
    paint('M0 0Q13-4 23-3Q27-13 39-8Q45-18 55-11Q67-10 68-5Q80-10 83-4Q97-4 104 0Z','#bee9ef')+
    paint('M20-9Q24-21 32-11Q43-38 56-19Q45-24 35-9Z',white);
  const cliff=paint('M0 0Q11-6 18-24L23-26 27-36 42-35 54-14 59-17 70-9 77-10 91 0Z','#5497a1')+
    paint('M2 0L20-20 23-24 28-33 35-34 28-18 22-14 16 0ZM43-22L53-8 60-12 66 0 47 0Z','#8ebeb3')+
    paint('M0 0Q1-11 9-8Q11-14 18-10Q24-15 34-11Q38-20 47-11Q54-15 57-7Q74-11 78-5Q88-6 91 0Z','#32877e')+
    line('M4 1L90 1M14 4H23M62 3H81','#d3ffed',1.5);
  const boat=path('M0 0Q18 4 39-3L32 5Q18 9 5 6Z','#b85e32',1.5,'#553136')+
    line('M18 1V-35','#5a3e31',2)+path('M19-34Q27-38 34-32L27-32 30-28 19-30Z',red,1.3,'#954134')+
    path('M16-29L16-3 1-2Q12-12 16-29ZM21-27Q32-20 35-7L21-4Q24-14 21-27Z',cream,1.2,'#af7247')+
    paint('M23-23Q29-19 31-14L24-12Z',red)+line('M4 1L26 1',gold,1.4)+line('M-4 6Q21 11 43 4M10 11L29 10',white,1.6);
  const shallows=path('M-42-36Q23-40 19-5Q62-1 55 33Q86 51 66 74Q84 117-24 115Z','#74efd6',2,'#c8ffff')+
    paint('M-42-29Q12-34 13 4Q59 8 47 39Q83 58 52 91H-32Z','#b5efb2')+
    paint('M-12-24Q6-21 5 12Q46 19 36 47Q63 62 42 94H-18Z','#ffe597')+
    line('M24 2Q45 6 49 22M56 36Q70 43 68 54M17-18Q21-9 18-4',white,3)+
    place(7,14,1.23,rock,.76)+place(28,28,.69,rock,.82)+place(15,34,.45,rock,.63);
  const coralBranch='M0 1Q-3-16 0-31M0-9Q-15-10-14-23M0-15Q11-14 12-22M-1-22L-6-27M12-22L17-24M-11-14L-18-16';
  const coral=line(coralBranch,'#973f44',7)+line(coralBranch,'#fb6b53',5)+
    line('M-15-23L-14-20M0-31L0-29M16-24L13-23','#ffdaad',2.4);
  const frond=path('M0 0Q28-54 103-43L81-38 89-35 69-30 77-28 58-22 64-18 42-14 46-10 21-4Z','#158062',2.6,'#154943')+
    paint('M3-3Q33-52 97-42Q43-39 3-3Z','#90d651')+line('M4-2Q45-36 81-39','#e3eb70',2.2)+
    line('M45-26L39-17M58-31L54-25M31-18L27-11','#36b068',2.4);
  const fringe=place(8,19,1.2,coral)+place(31,35,.84,coral)+place(42,50,.72,rock)+
    place(12,45,1.6,rock)+place(-9,89,1.1,turn(-36,frond,0,0)+frond+turn(22,frond,0,0));
  const r=i=>{
    const n=Math.imul(i+1,2654435761);
    return (Math.imul(n^(n>>>16),2246822519)>>>0)/4294967296;
  };
  const fish=paint('M0 0Q-10-6-19-2L-24-6-23 3-19 0Q-10 6 0 0Z','#066da3');
  const school=fish+place(-12,-9,.72,fish)+place(-9,10,.64,fish)+place(-28,6,.44,fish);
  const wave=paint('M0 0Q11 2 17-2Q21-4 23-1Q17-2 14 1Q10 3 0 0Z',white)+oval(27,-1.6,1.6,.9,white);
  const scene=svg('islandScene',360,640,
    '<defs>'+gradient('Air',[[0,'#1593e0'],[53,'#64d5f4'],[100,'#fff6c0']])+
    gradient('Sea',[[0,'#2aa9d2'],[4,'#38d3e8'],[17,'#23c4d9'],[46,'#1585c1'],[76,'#15a7c4'],[91,'#42decf'],[100,'#27b6b9']])+'</defs>'+
    paint('M0 0H360V111H0Z','url(#aaVoyageAir)')+
    dot(254,82,45,'#fffaac40')+dot(254,82,32,'#fff6aa75')+dot(254,82,24,'#fffbcf')+
    place(-58,74,1.66,cloud)+place(50,80,.71,cloud)+place(138,96,.82,cloud,.78)+
    place(285,57,1.35,cloud)+place(263,73,.72,cloud)+place(228,89,.44,cloud,.95)+
    line('M21 78H69M81 83H132M268 76H307M332 61H361','#fffddd',1.8)+
    line('M135 54Q142 51 145 57Q148 51 156 50M160 61Q164 59 167 63Q171 58 175 60M114 65Q119 63 121 67Q125 62 129 64','#4286a2',1.9)+
    place(68,101,.53,cliff,.54)+place(198,102,.36,cliff,.49)+place(257,103,.62,cliff,.51)+
    paint('M0 101H360V640H0Z','url(#aaVoyageSea)')+line('M0 101H360','#f2ffe9',1.5)+
    place(-30,106,1.1,cliff)+place(285,111,1.12,cliff)+
    place(334,77,'-.43 .43',palm,.83)+place(317,86,.36,palm,.92)+place(309,103,.87,hedge)+place(351,107,1.1,hedge)+
    place(55,100,.92,boat)+
    repeat(19,i=>oval(253+Math.round((r(i*4)-.5)*51),104+i*2.9,5+Math.round(r(i*7)*20),.86,'#ffffba91'))+
    paint('M0 140Q69 129 117 147T245 146T363 158V255Q336 186 255 198T85 177T0 243Z','#18aacc63')+
    paint('M0 232Q63 161 129 194T273 209T360 186Q347 242 246 240T112 219T0 281Z','#49e4de3a')+
    paint('M0 279Q61 242 132 275T265 273T360 274V421Q269 467 150 424T0 433Z','#1359a334')+
    paint('M0 447Q61 420 161 458T360 430V551Q281 519 194 547T0 517Z','#0888b85a')+
    place(39,210,.85,turn(-25,school,0,0),.35)+place(328,415,'-.94 .94',turn(-20,school,0,0),.4)+
    repeat(78,i=>{
      const x=Math.round(r(i*13)*385)-28,y=114+Math.round(r(i*37)*500);
      return place(x,y,(.33+r(i*19)*1.37).toFixed(2),wave,(.16+r(i*9)*.38).toFixed(2));
    })+
    place(-8,502,1.27,shallows)+place(362,541,'-1.24 1.24',shallows)+
    place(-1,572,.92,shallows)+place(1,514,1.1,fringe)+place(363,542,'-1.25 1.25',fringe)+
    place(5,634,1.27,frond)+place(350,646,'-1.33 1.33',frond)+
    place(-4,658,1.3,turn(10,frond,0,0))+place(366,662,'-1.1 1.1',frond)+
    repeat(24,i=>dot(i%2?294+Math.round(r(i*73)*42):22+Math.round(r(i*27)*49),472+Math.round(r(i*11)*65)+i%2*44,1+Math.round(r(i*7)*2),'#defff53f',1.1,'#e4fff9a3'))+
    repeat(28,i=>glint(Math.round(r(i*23)*360),108+Math.round(r(i*43)*466),(.22+r(i*12)*.55).toFixed(2),'#e9ffffc9'))+
    glint(34,129,.95)+glint(273,113,.65)+glint(336,192,.88)+glint(69,534,.95),'slice');
  window.IslandArt=Object.freeze({scene,island,emblem,token,score,die,wheel,jackpot,scoreWheel});
})();
