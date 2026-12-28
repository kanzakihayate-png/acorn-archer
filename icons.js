// 原創賽璐珞圖示。每個 SVG 都可獨立匯出，複用時不靠 DOM id 或外部樣式。
(() => {
  'use strict';
  const ink='#281c19', paper='#fff0c7', hi='#fffdf0', gold='#ffbf31', sun='#ffe579', orange='#e87728',
    red='#e64634', ruby='#a4262a', mint='#66c49d', pine='#2a7564', sky='#60d9ed', blue='#2489c1',
    wood='#b5572c', brown='#783727', tan='#ed9750', sand='#ddb075';
  const path=(d,fill,w=3,color=ink)=>`<path d="${d}" fill="${fill}" stroke="${w?color:'none'}" stroke-width="${w}"/>`;
  const paint=(d,c)=>path(d,c,0);
  const line=(d,c=ink,w=2.5)=>path(d,'none',w,c);
  const oval=(x,y,a,b,c,w=3,color=ink)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke="${w?color:'none'}" stroke-width="${w}"/>`;
  const dot=(x,y,r,c=ink)=>oval(x,y,r,r,c,0);
  const rot=(angle,art,x=32,y=32)=>`<g transform="rotate(${angle} ${x} ${y})">${art}</g>`;
  const mini=(x,y,r,c=gold,w=2)=>`<g transform="translate(${x} ${y}) scale(${r/10})">`+
    path('M0-10 3-4 10-3 5 2 6.5 9 0 6-6.5 9-5 2-10-3-3-4Z',c,w*10/r)+'</g>';
  const gleam=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(${r/8})">`+
    path('M0-8Q1-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8Z',hi,1.8)+'</g>';
  const art={};

  // 大廳、導覽與獎勵。
  // 冬青的小斗篷、白色耳毛與紅果，不依賴圖片載入或 SVG id。
  art.holly=
    path('M9 61Q11 46 28 42L48 42Q56 48 59 61Z',pine,2.6)+
    path('M22 48L28 61L37 55L45 61L49 47Z',mint,2)+
    path('M14 30Q5 21 6 5Q17 4 27 17L39 16Q49 4 58 4Q60 19 52 29Z',pine,2.6)+
    path('M12 12Q12 19 18 26L24 20ZM52 11Q53 17 47 26L42 19Z','#ffa796',1.6)+
    path('M11 32Q13 20 25 17L21 12L32 15L30 10Q41 12 45 19Q52 22 54 31L60 30L56 36L61 38Q54 50 34 51Q13 50 4 39L10 36L5 31Z','#b8e6d8',2.6)+
    paint('M11 37Q18 27 28 34L34 38L42 33Q51 28 56 39Q49 48 34 49Q18 48 11 37Z',hi)+
    paint('M26 20Q35 16 43 21L37 21L39 25L31 22L28 25Z',hi)+
    oval(24,32,3.3,5.6,ink,0)+oval(44,31,3.3,5.6,ink,0)+
    dot(23,30,1.3,hi)+dot(43,29,1.3,hi)+oval(18,39,3.7,1.8,'#ffaf89',0)+oval(49,38,3.7,1.8,'#ffaf89',0)+
    path('M31 37Q34 35 37 37Q34 41 31 37Z',ink,1.4)+line('M29 40Q31 44 34 40Q37 44 40 40',ink,1.7)+
    path('M16 47Q34 54 51 46L49 52Q33 60 17 53Z',red,2)+
    path('M33 49L39 54L34 61L28 55Z',gold,1.9)+dot(33,53.5,1.4,hi)+
    path('M15 24L6 24L8 21L2 17L9 16L8 13Q17 14 17 20Q16 13 24 9L23 14L28 15L23 19L25 21Z','#4ab679',1.9)+
    oval(13,23,3.7,3.6,red,1.7)+oval(19,21,3.6,3.6,red,1.7)+dot(12,22,1,hi)+dot(18,20,1,hi);
  art.store=rot(-4,
    path('M8 25H55V55Q54 58 50 58H11Q8 58 8 55Z',tan,3.3)+
    paint('M10 27H53V37L49 35Q43 39 38 35Q32 40 26 35Q20 39 15 35L10 36Z',wood)+
    path('M13 37H29V49H13Z',sky,2.4)+paint('M14 46L23 38H27L18 47H14Z',hi)+
    line('M20 38V48M11 50H31')+
    path('M35 56V43C35 33 50 33 50 43V56Z',pine,2.6)+line('M39 45V42Q39 39 43 39',mint,2.3)+dot(46,47,1.7,gold)+
    path('M7 55H56Q59 56 58 60H5Q4 56 7 55Z',gold,2.5)+
    path('M4 24L12 11Q13 9 17 9H47Q51 9 52 12L60 24Q60 33 53 33Q48 33 48 28Q46 33 42 33Q36 33 37.5 28Q37 34 32 34Q26 34 26.5 28Q25 33 21 33Q15 33 16 28Q15 33 10 33Q4 33 4 24Z',red,3.5)+
    paint('M16 24L22 11H28L26 24V28Q24 32 21 32Q17 32 16 28ZM38 24L36 11H42L48 24V28Q46 32 42 32Q38 32 38 28Z',paper)+
    line('M6 24H58M16 28V24L22 11M26 28V24L28 11M38 28V24L36 11M48 28V24L42 11',ink,1.8)+
    line('M11 20L15 14',paper,2.2)+mini(32,11,9));
  art.gear=rot(7,
    path('M21 16C16 1 45-2 44 15L37 15Q35 6 28 12V16Z',tan)+
    path('M16 29Q4 29 4 37V49Q4 54 15 53L53 53Q61 54 60 49V36Q59 29 48 29Z',mint)+
    line('M5 39H14M51 39H59')+
    path('M12 21C12 10 48 9 51 20Q56 38 52 53Q49 60 31 60Q14 60 11 54Q9 40 12 21Z',wood,3.4)+
    paint('M14 25H48Q52 46 46 52Q35 56 16 53Q11 39 14 25Z',tan)+
    path('M20 36Q31 33 44 36L45 49Q44 54 31 54Q18 54 18 49Z',pine,2.5)+
    path('M18 36Q31 32 45 36V41Q32 45 18 41Z',mint,2.3)+
    dot(31,43.5,2.6,ink)+dot(31,43,1.4,gold)+
    path('M10 20Q11 9 31 10Q51 9 53 20L52 25Q50 31 32 31Q13 31 10 26Z',red)+
    paint('M12 23Q18 27 32 27Q48 27 51 21L50 25Q47 30 31 29Q16 30 12 25Z',ruby)+
    line('M16 19Q17 15 25 15',paper,2.5)+
    path('M27 12H36L37 33Q32 40 26 33Z',tan,2.3)+path('M25 23H38V31H25Z',gold,2.3)+line('M31 24V27',ink,2));
  art.map=rot(-8,
    path('M6 13L23 7L41 14L57 8L60 51L41 57L23 51L4 57Z',paper,3.6)+
    paint('M23 9L41 16V55L23 49Z',sand)+
    paint('M7 35Q18 27 23 31L41 43Q51 47 58 37V44Q49 53 41 50L23 38Q16 34 6 42Z',sky)+
    paint('M8 20L15 14L22 25L17 24L12 27Z M28 45L34 42L39 51Z M44 34L52 25L56 32Z',mint)+
    line('M23 9V50M41 16V55',brown,2)+
    line('M13 44Q11 42 13 39M18 35L21 34M27 33L31 32M35 29L36 26M36 21Q36 18 40 18',ink,2.8)+
    line('M7 40L19 51M8 51L19 39',ink,6)+line('M7 40L19 51M8 51L19 39',red,3)+
    path('M48 29Q37 18 38 12A10 10 0 1 1 58 12Q58 19 48 29Z',red,2.6)+oval(48,12,4,4,paper,2));
  art.cards=rot(-19,
    path('M12 4H39Q43 4 43 8V49Q43 53 39 53H11Q7 53 7 49V9Q7 4 12 4Z',paper,3.3)+
    path('M12 9H38V48H12Z',pine,2)+mini(22,24,10),25,29)+
    rot(15,path('M25 8H51Q56 8 56 13V54Q56 59 51 59H25Q20 59 20 54V13Q20 8 25 8Z',paper,3.4)+
      path('M25 13H51V54H25Z',red,2.2)+paint('M26 49L50 24V53H26Z',ruby)+
      path('M38 17L28 36H36L33 50L48 27H40L45 17Z',gold,2.2)+line('M38 21L33 30',hi,2)+
      dot(30,18,2,paper)+dot(46,49,2,paper),38,34);
  art.calendar=rot(-6,
    path('M6 19Q6 14 11 14H52Q58 14 58 20V52Q58 59 52 59H12Q6 59 6 53Z',sand,3.3)+
    path('M6 19H58V42L43 54H11Q6 54 6 49Z',paper)+
    path('M43 54Q46 51 44 45Q44 41 48 42Q54 43 58 41Z',gold,2.3)+
    path('M5 23V15Q5 10 11 10H52Q58 10 58 15V24Z',red,3.4)+
    line('M10 15H13M28 15H35',paper,2)+
    [19,44].map(x=>path(`M${x-3} 7q3-6 6 0v9q-3 5-6 0Z`,mint,2.5)).join('')+
    mini(28,38.5,11,gold,2.4)+line('M43 30H51M43 35H47M12 30H15M12 47H15',wood,2.1));
  art.scroll=rot(9,
    path('M13 6H51Q59 6 59 16H44V48Q44 58 35 58H10Z',sand,3.1)+
    path('M9 48L10 14Q10 6 17 6H52Q45 7 46 15V47Q47 58 39 58H12Z',paper,3.2)+
    line('M16 15H34M16 22H29M16 31H22',brown,2.5)+
    line('M27 29L32 34L42 20',pine,4)+
    path('M40 58H12Q4 58 4 47Q4 44 8 44H32Q30 57 40 58Z',sand,2.8)+
    line('M9 48H25',paper,2.5)+
    path('M42 44L38 59L45 56L49 60L52 46Z',red,2.2)+
    oval(47,43,10,10,red,2.6)+mini(47,43,6.5,sun,1.6));
  // 三種池各自持有獨立的鑰匙。鑰匙柄的輪廓和徽記也能區分。
  const keyArt=(metal,rim,seal)=>rot(41,
    path('M27 26H37V44H44V51H37V54H41V59H27Z',metal,3.4)+
    line('M30 32V55',hi,2.2)+path('M24 30H40V36H24Z',rim,2.6)+
    oval(32,18,16,15,rim,3.4)+oval(32,18,12,11,metal,2)+seal+
    line('M19 16Q20 9 28 7',hi,2.3)+gleam(44,11,5));
  art.crateKey=keyArt(gold,orange,path('M32 11L40 18L32 26L24 18Z',mint,2.2));
  art.dewKey=keyArt(sky,pine,path('M32 9Q45 24 32 26Q19 24 32 9Z',hi,2.1));
  art.duskKey=keyArt('#b190ff','#66347c',mini(32,18,9,sun,2.2));
  art.chest=rot(-4,
    path('M5 30V21Q6 10 17 10H47Q58 11 59 22V50Q59 55 54 55H10Q5 55 5 51Z',wood,3.6)+
    paint('M7 26Q5 13 17 12H44Q51 15 50 26Z',red)+
    paint('M7 35H48L46 50H7Z',tan)+
    line('M7 44H56M8 21H56',brown,2.3)+
    path('M11 28Q10 14 19 10H26Q17 16 19 29V54H11ZM43 28Q45 16 37 10H45Q52 14 51 28V54H43Z',gold,2.6)+
    path('M4 27H60V35H4Z',gold,2.7)+line('M7 30H19M43 30H52',sun,2.1)+
    path('M23 27Q23 24 26 24H37Q40 24 40 27V37Q40 42 32 43Q23 43 23 37Z',sun,2.7)+
    dot(31.5,31,3.1)+paint('M30 32H33L34.5 38H28Z',ink)+
    line('M24 15L33 15',paper,2.4)+dot(15,48,1.5)+dot(47,48,1.5)+gleam(53,12,9));
  // 工坊揭曉，掀蓋後的橡木箱與葉形鎖扣。
  art.openChest=oval(32,58,30,4,'#10192a66',0)+
    path('M9 31L6 14Q5 8 12 7L51 5Q57 5 57 11L55 31Z',gold,2.6)+
    path('M12 29L10 14Q10 11 14 11L50 9Q53 9 53 12L52 29Z',brown,1.8)+
    paint('M13 25L14 15L49 13L50 25Z',orange)+
    path('M3 32L9 24H55L61 32L57 55Q57 58 53 58H11Q7 58 7 54Z',wood,2.8)+
    path('M4 32L10 24H54L60 32Z',sun,1.7)+
    paint('M10 30Q13 24 19 26Q20 20 26 21Q32 17 38 20Q44 19 47 25Q54 25 56 30Z',paper)+
    paint('M11 31L5 14L23 25L21 4L32 22L42 2L41 23L58 13L53 31Z','#fffbb0cb')+
    line('M8 46H57M9 54H56',brown,1.6)+
    path('M9 36H16L18 57H11ZM48 36H55L53 57H46Z',gold,1.8)+
    path('M3 32H61V39H3Z',gold,2.2)+line('M6 34H58',hi,1.5)+
    path('M32 29L42 33L41 45L32 51L23 45L22 33Z',sun,2.1)+
    path('M32 33L38 38L32 46L26 38Z',mint,1.6)+line('M29 38L32 35',hi,1.5)+
    gleam(17,17,8)+gleam(46,10,6)+gleam(54,28,5);
  art.trophy=rot(6,
    path('M18 13H5Q3 34 25 36V29Q13 29 12 19H17ZM46 13H59Q61 34 39 36V29Q51 29 52 19H47Z',gold,3)+
    path('M28 36Q31 47 20 49L20 53H44V49Q34 46 36 36Z',gold)+
    path('M14 10H50Q50 36 33 41Q15 40 14 10Z',gold,3.2)+
    paint('M46 13Q46 30 33 35Q26 36 21 31Q33 48 44 29Q48 21 48 12Z',orange)+
    line('M19 15Q19 20 21 25',paper,3.2)+
    path('M13 6H51Q55 6 53 12Q52 14 49 14H15Q10 14 11 9Q11 6 13 6Z',sun,2.6)+
    mini(32,24,8,red,2.2)+
    path('M18 50H46L50 59H14Z',wood)+path('M24 51H40V58H24Z',sun,1.9)+gleam(48,10,8));

  // 戰鬥能力與資源。
  art.bow=
    line('M7 15L10 54L49 57',ink,3.5)+line('M7 15L10 54L49 57',paper,1.2)+
    path('M4 11Q7 22 12 19Q23 15 29 23L41 35Q48 42 44 52Q42 57 53 60C45 53 58 43 46 31L33 18C21 6 11 19 4 11Z',tan,3.2)+
    line('M16 15Q23 13 29 18M47 37Q50 41 48 49',sun,2.3)+
    path('M27 23L33 16L48 31L41 37Z',red,2.6)+
    line('M35 20L31 25M40 25L36 30M44 29L40 34',brown,2.2)+
    line('M9 55L51 13',ink,6)+line('M9 55L51 13',gold,2.4)+
    path('M42 10L60 4L54 22L50 14Z',mint,3.4)+paint('M59 6L53 19L51 14Z',pine)+
    path('M6 48L19 35L18 46L29 45L16 58H5Z',red,2.7)+
    line('M18 46L6 58',ink,2.4)+line('M9 48L15 42',paper,2);
  art.heart=rot(-7,
    path('M32 57C25 54 5 40 4 24C3 7 22 1 32 16C42 1 61 7 60 24C59 40 39 54 32 57Z',red,3.8)+
    paint('M57 18C58 31 41 45 30 47Q19 43 12 36Q18 46 32 55Q60 36 57 18Z',ruby)+
    line('M11 24Q11 14 20 14',hi,4.3)+dot(12,30,2,paper)+line('M40 16Q44 12 48 14',paper,2.6));
  art.bolt=path('M28 5L55 3L39 25L55 23L14 61L23 36L7 39Z',gold,3.7)+
    paint('M51 5L35 28L51 26L19 55L34 32L25 34Z',orange)+
    line('M15 32L31 10L41 9',hi,3)+line('M8 12L14 18M56 42L50 43',ink,3);
  // 競技場積分。縮到 16px 仍可認出紫色琺瑯面與向上的金箭鏃。
  art.arenaPoint=path('M32 3L56 14L60 36L49 53L32 61L15 53L4 36L8 14Z',gold,4)+
    paint('M6 35L32 45L58 35L48 52L32 59L16 52Z',orange)+
    line('M11 25L13 17L32 8L44 13',hi,3.5)+
    path('M32 12L49 20L52 35L44 47L32 52L20 47L12 35L15 20Z','#8a35bd',2.5,'#572336')+
    paint('M13 34L31 27L51 34L43 46L32 51L21 46Z','#50228f')+
    path('M32 16L47 41L32 35L17 41Z',sun,2,'#602040')+
    paint('M32 17L46 39L32 34Z',gold)+line('M24 32L31 21',hi,3);
  art.star=rot(-7,
    path('M29 6Q32 1 35 6L42 21L58 23Q63 24 59 28L47 39L50 55Q51 60 45 57L32 50L17 58Q12 60 13 55L16 39L4 27Q1 23 7 23L23 21Z',gold,3.6)+
    paint('M33 8L40 23L57 25L44 29L43 38L48 56L32 47L16 56L25 39L30 37Z',orange)+
    paint('M32 10L38 26L53 25L41 34L42 46L31 41L20 49L22 34L10 26L26 25Z',gold)+
    line('M15 27L25 26L31 14',hi,3.4)+dot(35,23,1.6,hi));
  art.wing=path('M6 43Q5 33 20 28Q39 23 55 6Q60 1 60 10Q59 23 49 29Q58 28 53 36Q50 42 40 45Q48 48 39 53Q30 59 16 55Z',paper,3.3)+
    paint('M24 44Q36 44 51 36Q42 45 34 44Q46 50 30 54L17 53Z',sand)+
    line('M26 37Q38 34 49 29M27 46Q34 46 40 45',ink,2.4)+
    line('M26 30Q40 26 53 15',hi,3.3)+
    path('M4 46Q12 35 19 35Q27 40 27 51L14 59Q7 58 4 46Z',red)+
    line('M11 41Q17 43 19 53',gold,3)+dot(11,50,2,paper);
  art.gem=rot(-7,
    path('M4 24L16 9H47L60 24L32 56Z',sky,3.8)+
    paint('M6 25H58L32 53Z',blue)+paint('M20 25L32 53L44 25Z',sky)+
    paint('M17 11L22 24L32 11ZM34 11L43 24L47 11Z','#cafffc')+
    paint('M44 25L58 25L33 53Z','#205996')+
    line('M5 24H59M16 10L21 24L32 54L44 24L47 10M21 24L32 10L44 24',ink,2)+
    line('M11 20L15 15M26 28L30 39',hi,2.8)+gleam(48,13,8));
  art.enchantStone=rot(-11,
    path('M9 44 13 19 26 6 46 10 56 28 49 51 28 58Z','#6b447d',3.8)+
    path('M13 19 26 6 46 10 51 28 44 45 25 50 9 44Z','#ba83de',2.5)+
    paint('M14 19 26 8 43 11 33 16 19 37 12 41Z','#f5cefa')+
    path('M31 14 43 27 31 43 20 28Z','#46305e',2.4)+
    path('M31 19 38 28 31 37 25 28Z','#79ffe4',1.8)+
    line('M31 20V35',hi,2.6)+gleam(47,12,10)+gleam(12,40,6));
  art.aurora=rot(10,
    path('M32 3L51 18L54 39L32 60L10 39L13 18Z','#af87fb',3.6)+
    paint('M14 19L32 6L24 23L12 38Z','#a5fdf3')+paint('M32 6L49 19L39 23Z','#ffefff')+
    paint('M12 39L23 36L32 57Z','#694ad5')+paint('M52 39L40 37L32 57Z','#9a42bc')+
    path('M23 22L32 5L41 22L40 37L32 57L23 37Z','#f694df',2)+
    paint('M25 22L32 10L32 52L25 36Z','#fff5fc')+paint('M32 51L39 36L39 22L32 29Z','#71e8fb')+
    line('M13 18L23 22M41 22L51 18M10 39L23 37M40 37L54 39',ink,2)+
    mini(47,17,10,gold,2.3)+gleam(15,34,7));
  art.shield=rot(8,
    path('M6 14Q23 12 32 4Q42 12 58 14Q57 47 32 60Q6 48 6 14Z',gold,3.6)+
    path('M13 19Q25 17 32 12Q39 17 51 19Q50 42 32 52Q13 42 13 19Z',pine,2.7)+
    paint('M14 20Q23 20 32 14V50Q14 40 14 20Z',mint)+
    mini(32,30,11,paper,2.4)+dot(10,17,1.5)+dot(54,17,1.5)+dot(32,56,1.3)+
    line('M17 14L27 11',hi,2.4));
  art.coin=rot(18,
    oval(35,32,25,27,orange,3.5)+line('M51 16L55 16M54 24H59M54 33H60M54 41H58M51 48H55',wood,2)+
    oval(29,32,24,27,gold,3.4)+oval(29,32,17.5,20,orange,2.2,brown)+
    oval(29.7,33.5,16,18,gold,0)+mini(29,32,12,sun,2)+
    line('M10 26Q12 13 25 10',hi,3.6)+dot(10,32,1.9,hi)+line('M33 54Q39 53 43 48',sun,2.8));
  art.fire=path('M33 60C11 60 3 40 12 23Q13 32 19 32C17 20 31 15 26 4Q43 8 42 25Q49 22 50 14C62 33 59 60 33 60Z',red,3.5)+
    paint('M33 58Q14 56 15 36Q19 41 24 40Q20 34 31 18Q39 24 38 35Q45 34 50 26Q55 49 33 58Z',gold)+
    paint('M33 56Q22 54 24 43L29 46Q28 40 34 35Q45 50 33 56Z',paper)+
    path('M11 19Q5 14 13 7Q18 14 11 19Z',orange,2.4);
  art.boot=rot(-8,
    path('M14 13H40Q34 29 38 36C48 27 62 37 60 50L54 56H8V42Q17 33 14 13Z',tan,3.2)+
    paint('M14 39Q21 26 16 18H24Q24 36 31 43Q42 51 58 45L57 51L10 52V43Z',wood)+
    path('M8 47Q24 52 32 50Q50 50 60 46Q62 54 55 57Q42 60 24 56V59H8Z',brown,2.8)+
    path('M13 25Q23 29 36 29L38 36Q25 36 11 32Z',red,2.5)+path('M24 27H33V36H24Z',gold,2.3)+
    path('M9 10Q26 12 44 5L42 17Q30 23 10 21Z',gold)+
    line('M15 15Q27 16 35 12M46 38Q51 37 54 40',paper,2.7));
  art.leaf=path('M15 49Q5 36 16 22Q21 16 33 15Q47 14 57 5Q58 17 55 25L48 30L55 28Q51 49 33 51Q27 53 20 50L9 60Q3 59 5 55Z',mint,3.4)+
    paint('M17 48Q41 34 56 11L53 23L42 33L53 31Q42 55 17 48Z',pine)+
    line('M14 52Q25 40 44 26M24 41L26 30M31 36L40 37',ink,2.6)+
    line('M18 31Q21 22 33 20',paper,3.4);
  art.target=oval(29,35,26,26,red,3.4)+oval(29,35,19,19,paper,2.3)+
    oval(29,35,11,11,red,2.3)+dot(29,35,4,gold)+
    line('M29 35L51 13',ink,6.4)+line('M29 35L51 13',gold,2.4)+
    path('M41 21L43 12L53 3L52 12L61 11L52 21Z',mint,2.7)+
    line('M41 22L52 12',ink,2.4)+line('M9 28Q13 19 20 17',paper,2.7);

  // 裝備、收藏與消耗品。
  art.bag=rot(7,
    path('M23 20Q11 4 20 6Q28 9 30 5Q35 1 39 7L49 6L42 20Q62 34 58 49Q56 61 29 59Q4 60 6 45Q5 35 23 20Z',tan,3.5)+
    paint('M9 40Q16 55 33 54Q50 53 53 35Q65 58 30 57Q2 58 9 40Z',wood)+
    line('M28 18L24 11M37 18L41 12',wood,2.3)+
    path('M20 16Q31 13 44 16L44 21Q31 19 20 22Z',red,2.6)+
    line('M41 19Q53 12 53 27Q46 26 41 19M42 21L47 31',ink,2.5)+
    oval(31,39,12,13,gold,2.4)+mini(31,39,8,sun,1.8)+
    line('M14 36Q15 31 20 29',paper,2.7));
  art.hat=rot(-4,
    path('M11 38Q17 23 30 15Q36 12 40 21Q47 34 56 39L30 51L9 46Z',pine,3.1)+
    paint('M17 32Q33 11 37 19L31 28L29 22Z',mint)+
    path('M12 34Q30 28 45 32L50 39L11 43Z',brown,2.4)+
    path('M31 38Q33 25 39 17L42 20L42 13Q51 5 60 6Q58 20 53 21L47 22L51 25Q42 32 31 38Z',red,2.9)+
    line('M29 41Q40 25 52 14',ink,2.4)+line('M46 14L52 11',paper,2)+
    path('M5 31Q20 40 55 35Q63 35 59 45Q49 57 20 56Q2 53 5 31Z',mint,3.4)+
    paint('M13 48Q48 49 58 39Q59 52 25 54Q18 54 13 48Z',pine)+
    line('M11 38Q16 42 23 41',paper,2.5)+
    oval(29,41,6,6,gold,2.4)+dot(27,39,1.7,hi));
  art.ring=rot(14,
    path('M10 38A22 22 0 1 1 54 38A22 22 0 1 1 10 38ZM19 38A13 13 0 1 0 45 38A13 13 0 1 0 19 38Z',gold,3.1)+
    line('M15 35Q13 51 31 55',paper,3)+line('M39 55Q48 50 49 44',orange,3.6)+
    path('M14 13L21 5H43L50 13L40 28H24Z',red,3)+
    paint('M16 14H48L39 27H25Z',ruby)+paint('M24 14H39L35 27H30Z',red)+
    line('M15 13H49M21 6L25 13L29 26M43 6L39 13L35 26M25 13L32 6L39 13',ink,1.7)+
    path('M22 24H42L39 31H25Z',gold,2.4)+gleam(48,14,9));
  art.acorn=rot(18,
    path('M12 23Q11 49 26 55Q30 56 32 60Q34 56 39 55Q53 48 52 23Z',tan,3.3)+
    paint('M14 23Q28 36 46 31Q46 50 29 54L32 58Q53 47 50 23Z',wood)+
    line('M19 34Q19 41 24 45',paper,3.7)+dot(28,48,1.7,paper)+
    path('M28 15Q34 8 28 4Q38 1 39 9Q40 14 35 17Z',wood,2.8)+
    path('M8 26C8 5 56 5 56 26Q55 32 49 30Q34 25 15 30Q8 32 8 26Z',brown,3.4)+
    line('M14 23L19 18L24 22L29 17L34 21L39 17L44 22L48 20',tan,2.4));
  art.potion=rot(14,
    path('M23 8Q23 3 28 3H37Q43 3 42 8L39 17H25Z',wood,3)+line('M28 7H34',tan,2.3)+
    path('M24 17H40V24C64 31 59 60 32 60C6 60 0 32 24 24Z','#c4efdd',3.4)+
    path('M13 38Q18 34 29 37Q41 41 51 35C60 61 9 63 13 38Z',red,2.3)+
    paint('M16 45Q37 57 50 39Q47 58 23 52Z',ruby)+
    path('M21 12Q32 10 43 12V19Q32 21 21 19Z',mint,2.7)+
    line('M18 32L24 28M18 40L19 44',hi,3)+dot(34,32,2.4,red)+dot(40,28,1.4,red)+dot(43,41,2,paper));

  // 夥伴統一朝右。眼中的扇形留白在縮小後仍能看出視線方向。
  const eyes=(x,y,s=1)=>`<g transform="translate(${x} ${y}) rotate(-5) scale(${s})">`+
    path('M-7 2C-8-8-1-13 4-7C8-13 15-10 15 1C15 12-6 14-7 2Z',hi,1.9)+
    line('M4-7Q6-4 5 3',ink,1.6)+
    [0,10].map((x,i)=>`<g transform="translate(${x} 0) scale(${i ? .82 : 1} 1)">`+
      paint('M4-1L1 0L4 1C4 8-3 8-3 0C-3-7 3-7 4-1Z',ink)+'</g>').join('')+'</g>';
  const azure='#328dd7',navy='#214680',purple='#6d56a4',pink='#ff9b99';
  art.skylark=
    path('M42 37Q54 34 60 31Q60 42 46 46Z',azure,2.6)+
    path('M27 43L6 42Q0 45 10 50Q7 55 16 54L28 50Z',navy,2.6)+
    path('M36 46Q36 55 44 55Q50 60 53 54L50 48Z',gold,2.5)+
    path('M18 40C21 27 35 25 45 34C56 43 40 60 25 53Q16 49 18 40Z',azure,2.8)+
    paint('M26 46Q31 38 46 39Q46 52 32 53Q25 53 26 46Z',paper)+
    path('M32 51Q23 47 18 54C12 64 27 62 32 54Z',gold,2.5)+
    line('M23 54Q20 55 20 58',ink,1.7)+
    path('M30 37Q20 33 18 41L6 37L11 33L4 29Q17 23 30 37Z',red,2.6)+
    path('M25 33Q34 37 47 33L47 40Q39 46 26 41Z',red,2.6)+
    path('M26 36C18 30 17 19 29 14Q22 13 21 7Q30 5 35 11Q33 7 37 3Q43 6 43 11Q54 12 56 24C58 41 35 44 26 36Z',azure,2.9)+
    paint('M24 24Q26 15 37 14L30 18Z',sky)+
    paint('M26 30C26 24 34 24 37 27L52 28C52 41 31 42 26 30Z',hi)+
    eyes(38,24)+
    path('M38 30Q43 45 55 33L56 29Z',orange,2.2)+
    paint('M42 32Q47 39 53 32Z',ruby)+
    path('M37 29Q46 22 57 26Q62 27 62 30Q48 34 37 29Z',gold,2.4)+
    line('M46 27Q50 26 53 27',hi,1.5)+
    oval(31,30,3,1.6,pink,0)+
    path('M25 43C20 48 9 44 11 38Q4 36 6 31Q0 26 4 18Q12 25 21 27Q35 34 25 43Z',azure,2.8)+
    paint('M5 21Q11 26 21 29Q28 32 27 37Q24 32 16 31Q7 28 5 21Z',sky)+
    line('M6 31Q10 34 15 34M11 38L17 39',ink,1.9);
  art.ember=
    path('M44 35Q54 39 60 34L57 40L60 44Q53 43 50 48Z',ruby,2.5)+
    path('M33 43C18 61 8 57 8 43C0 62 27 67 40 52Z',red,2.6)+
    path('M8 49C-2 43 8 39 3 34Q9 33 11 40L14 38Q16 45 8 49Z',gold,2.3)+
    paint('M8 47Q6 45 9 41Q12 44 8 47Z',orange)+
    path('M26 32Q18 35 21 48C25 61 52 57 48 43Q46 30 26 32Z',red,2.8)+
    paint('M33 49Q34 37 45 39Q52 54 37 54Q33 54 33 49Z',sun)+
    line('M35 47Q39 49 47 46M36 51L42 52',wood,1.4)+
    path('M29 45Q27 31 23 24Q13 12 4 18L8 22Q3 25 4 30Q13 28 15 36Q21 32 29 45Z',red,2.7)+
    path('M27 43Q18 24 8 22Q12 28 15 36Q21 32 27 43Z',orange,1.6)+
    line('M10 18Q15 17 19 22',paper,1.8)+
    path('M41 17Q49 14 52 6Q57 12 51 22Z',sun,2.4)+
    path('M26 34L19 31L24 26L17 21L25 19C34 4 54 12 54 27L56 33Q51 48 35 40Q28 39 26 34Z',red,2.9)+
    path('M28 22Q17 17 19 5Q25 12 34 14Z',gold,2.5)+
    line('M23 12L29 16',paper,2.1)+
    eyes(37,24,.98)+
    path('M32 29Q36 34 45 29Q53 22 59 28C68 41 38 51 32 29Z',tan,2.5)+
    paint('M36 34Q47 39 59 33Q53 42 44 41Q39 40 36 34Z',sun)+
    line('M32 29Q40 36 54 34',ink,2.1)+dot(50,30,1.3)+dot(55,29,1.2)+
    path('M39 33L41 38L44 34Z',hi,1.4)+
    oval(28,27,2.2,1.6,orange,0)+
    path('M29 48Q31 46 33 47Q39 57 31 60Q23 60 25 52Z',red,2.4)+
    path('M43 48Q43 44 47 47Q58 54 50 57Q44 59 43 48Z',red,2.4)+
    line('M28 59L29 56M32 59L32 56M49 57L48 54M52 55L51 53',ink,1.4);
  art.luna=
    path('M42 41Q55 34 60 29Q65 38 58 41Q60 46 46 48Z',hi,2.6)+
    oval(13,49,7,6,hi,2.5)+
    path('M16 44Q23 29 40 37Q52 42 43 54Q31 64 20 55Q15 51 16 44Z',hi,2.7)+
    paint('M19 46Q22 54 35 55L42 53Q26 63 19 46Z','#c2b7de')+
    path('M20 48Q6 48 10 42Q3 42 5 35Q0 32 4 24Q9 29 18 31Q32 38 20 48Z','#cebff1',2.6)+
    line('M5 35L12 38M10 42L15 43',purple,2)+
    path('M29 25C26 16 12-2 7 6Q3 16 29 25Z',hi,2.6)+
    path('M32 19C31 1 15-2 18 10Q20 17 32 19Z',hi,2.6)+
    paint('M24 21Q9 15 10 8Q15 9 24 21ZM29 17Q19 10 21 6Q25 6 29 17Z',pink)+
    path('M25 36C12 20 40 9 51 24Q53 26 53 30C65 42 32 52 25 36Z',hi,2.8)+
    eyes(36,29,.93)+
    path('M34 34Q36 31 40 33Q48 34 50 32Q57 32 56 38Q50 47 33 42Q26 40 27 35',hi,0)+
    oval(31,34,3.4,1.8,pink,0)+
    path('M41 33Q43 31 47 33Q44 38 41 33Z',pink,1.6)+
    line('M39 36Q41 40 44 36Q46 39 49 36',ink,1.65)+
    line('M31 36L23 35M31 38L25 40',ink,1.65)+
    path('M22 23Q18 12 35 7Q42 4 48 5Q44 8 45 14L47 19Z',purple,2.5)+
    path('M19 24Q30 14 47 15Q53 16 49 20Q35 18 24 28Q19 29 19 24Z','#b69ce3',2.4)+
    path('M37 4Q32 14 44 11C41 21 28 18 29 10Q30 5 37 4Z',gold,1.8)+
    dot(47,5.5,2.4,gold)+
    path('M25 41L22 49Q28 51 33 47L40 51L42 44Q38 43 34 44Z',purple,2.2)+
    mini(33,46,5,gold,1.4)+
    path('M24 54Q28 46 33 53Q37 60 29 61Q21 61 24 54ZM40 49Q43 44 48 48Q54 55 47 56Q41 56 40 49Z',hi,2.5)+
    oval(29.5,56,2.6,2.7,pink,0)+oval(46,51.5,2.8,2.4,pink,0);

  // 通天塔、計時目標與夥伴點心。
  // 大廳商品以紅緞帶、翠綠通行卡、雙層金票分辨。
  art.starterPack=rot(-7,
    path('M8 27H56V57H8Z',red,3.5)+paint('M10 36H54V40H10Z',brown)+
    path('M4 21H60V33H4Z',ruby,3.3)+
    path('M31 21Q9 21 14 9Q22 0 31 21ZM33 21Q55 21 50 9Q42 0 33 21Z',gold,3)+
    path('M26 20H38V57H26Z',gold,3)+mini(32,31,10,sun,2.6)+gleam(10,15,6));
  art.privilegeCard=rot(9,
    path('M8 14Q8 9 14 9H50Q56 9 56 14V51Q56 56 50 56H14Q8 56 8 51Z',gold,3.4)+
    path('M13 15H51V50H13Z',pine,2.5)+
    path('M17 23L25 29L32 18L39 29L47 23L43 39H21Z',gold,2.7)+line('M24 43H40',sun,2.6)+
    gleam(47,14,7)+gleam(15,45,5));
  art.valuePass=rot(-15,
    path('M6 16H55V48H6V37Q14 33 6 27Z',orange,3)+
    path('M9 12H58V25Q49 30 58 36V44H9V36Q17 30 9 25Z',sun,3)+
    line('M45 15V19M45 25V29M45 35V40',brown,2.7)+
    mini(28,28,13,red,2.6)+'<g transform="translate(31 33) scale(.48)">'+art.gem+'</g>'+gleam(11,13,6));
  // 券面左側以金幣及城塔區分，即使縮小或無法辨色也能認出用途。
  const entryPass=(face,edge,shine,mark)=>rot(-15,
    path('M8 14H56Q60 14 60 18V26Q51 32 60 38V46Q60 50 56 50H8Q4 50 4 46V38Q13 32 4 26V18Q4 14 8 14Z',edge,3.5)+
    paint('M8 16H56Q58 16 58 19V25Q49 32 58 39V43Q58 46 55 46H9Q6 46 6 43V39Q15 32 6 25V19Q6 16 8 16Z',face)+
    line('M10 19H38M46 19H54',shine,3)+line('M42 17V21M42 27V31M42 37V41M42 46V48',ink,2.6)+
    line('M48 25H51M48 39H51',edge,2.5)+mark);
  art.caveTicket=entryPass(gold,'#cd5b15','#fff5b5',
    oval(26,32,11,11,'#fff193',2.7,brown)+mini(26,32,7,orange,1.4)+line('M18 28L22 24',hi,2));
  art.towerTicket=entryPass('#5da4ff','#3d36ab','#c7f6ff',
    path('M16 22H21V26H24V22H29V26H32V22H37V30L34 32L36 42H17L19 32L16 30Z','#e2fbff',2.5,'#25265c')+
    paint('M24 42V37A3 3 0 0 1 30 37V42Z','#27275e'));
  art.skyTower=
    path('M14 57L22 15H42L50 57Z','#ffe2a3',3.2)+
    paint('M34 17H41L48 55H32Z','#da8852')+
    path('M15 20L32 5L49 20Q32 25 15 20Z',pine,3)+
    paint('M21 18L31 10L28 19Z',mint)+
    path('M10 33L20 28L43 28L54 33L51 37H13Z',pine,3)+
    line('M16 33H48',gold,2.5)+
    line('M26 42V45M38 42V45',ink,3.5)+
    path('M6 48L16 44V48H48V44L58 48L54 54H10Z',pine,3)+
    line('M12 50H52',gold,2.8)+
    path('M9 54H55L58 60H6Z',wood,3)+
    mini(32,11,10,gold,2.5)+gleam(9,24,6)+gleam(55,16,5);
  art.clocktower=path('M16 25H49V57H16Z',tan,3.1)+
    paint('M18 29L47 26V55H41V42Q29 50 18 39Z',wood)+
    path('M11 25L31 6L54 25Z',pine,3.3)+
    paint('M17 23L31 11L28 22Z',mint)+
    path('M32 11V3L47 6L32 10Z',red,2.4)+
    path('M11 23H54L53 28H12Z',gold,2.7)+
    path('M13 54H51L54 60H10Z',wood,3)+
    line('M22 53V46M32 53V48M42 53V46',ink,3.6)+
    oval(32,30,15.5,15.5,gold,3.1)+oval(32,30,12,12,paper,1.9)+
    line('M32 21V23M23 30H24M40 30H41M32 38V39',ink,1.9)+
    line('M28 24L32 30L39 25',ink,2.8)+dot(32,30,2.3,red)+
    gleam(49,17,6);
  art.bell=rot(14,
    oval(32,11,7,7,gold,3)+dot(32,11,3.2,ink)+
    path('M12 43Q17 38 17 28C17 5 47 5 47 28Q47 38 52 43Z',gold,3.3)+
    paint('M41 17Q43 32 33 41H49Q45 36 45 26Q44 20 41 17Z',orange)+
    line('M22 29Q22 20 29 18',hi,3.5)+dot(21.5,35,1.8,paper)+
    path('M12 39H52Q59 44 55 49Q34 60 9 49Q5 44 12 39Z',gold,3.2)+
    line('M14 42H46',sun,2.5)+
    oval(32,49,22.5,5.6,brown,2.3)+oval(32,53,7.3,7.4,orange,2.6)+
    line('M29 50Q29 48 33 49',paper,2.3)+
    line('M9 18L12 21M4 28H10M53 20L56 17M54 27H59',ink,2.9));
  const cookie='M26 9Q32-1 38 10L43 20L55 22Q65 24 58 32L49 40L51 51Q53 62 42 57L32 51L21 57Q10 62 13 51L15 40L6 31Q0 24 9 22L21 20Z';
  art.biscuit='<g transform="translate(0 -2)">'+rot(-7,
    '<g transform="translate(0 3)">'+path(cookie,wood,3.1)+'</g>'+
    path(cookie,tan,2.9)+
    '<g transform="translate(6.4 6.4) scale(.8)">'+path(cookie,'#ffcd78',2.6,paper)+'</g>'+
    line('M10 25L24 23L30 11',hi,2.2)+
    [[32,19,2.6],[20,29,3.1],[36,32,3.7],[46,27,2.1],[25,42,3],[42,45,2.7]].map(([x,y,r])=>oval(x,y,r,r,brown,1.1)).join('')+
    dot(24,36,1.1,wood)+dot(28,28,1.1,wood)+dot(34,40,1,wood)+dot(41,37,1.1,wood))+'</g>';

  // 操作圖案保留墨線輪廓，深淺底都可辨讀。
  art.music=rot(-5,
    path('M18 42V14L55 6V43C55 57 32 60 32 49Q32 40 46 39V21L27 25V48Q27 60 12 59C-2 58 3 40 18 42Z',gold,3.7)+
    line('M23 18L49 12M9 51Q10 48 15 47M38 48Q39 45 43 45',paper,3));
  art.speaker=path('M5 24H16L31 10Q36 6 36 14V51Q36 58 30 53L16 41H5Z',gold,3.7)+
    paint('M7 35H18L34 45V53L17 39H7Z',orange)+line('M16 25V40',ink,2.5)+
    line('M22 26L30 19',paper,3.2)+
    line('M44 22Q53 32 44 42M52 13Q67 32 52 51',ink,7.8)+line('M44 22Q53 32 44 42M52 13Q67 32 52 51',paper,2.7);
  art.settings=rot(9,
    path('M26 4H38L40 11L45 13L52 10L59 21L53 26V36L60 41L53 52L46 50L39 54L38 61H26L24 54L17 50L10 52L4 41L10 36V26L4 21L11 10L18 13L24 11Z',paper,3.6)+
    paint('M8 42L13 38Q31 55 52 36L57 41L52 49L46 47L37 52L36 59H28L26 52L17 47L11 49Z',sand)+
    oval(32,31,12.5,12.5,ink,3)+oval(32,32,8.5,8.5,pine,0)+
    line('M15 23Q18 18 22 17M29 8H35',hi,3.2));
  const bar='M10 10Q4 10 4 16Q4 22 10 22H54Q60 22 60 16Q60 10 54 10Z';
  art.menu=[-2,16,34].map(y=>`<g transform="translate(0 ${y})">`+
    path(bar,paper,3.3)+line('M10 14H44',hi,2.6)+'</g>').join('');
  art.pause=[10,38].map(x=>path(`M${x} 13q0-5 5-5h6q5 0 5 5v38q0 5-5 5h-6q-5 0-5-5Z`,paper,3.8)+
    line(`M${x+5} 15V41`,hi,3.3)).join('');
  art.play=path('M12 10Q12 4 19 8L56 28Q62 32 56 36L19 57Q12 60 12 54Z',paper,3.8)+
    paint('M14 47L54 30L57 32L15 56Z',sand)+line('M18 29V15L29 21',hi,3.7);
  art.lock=path('M13 32V21C13-2 51-2 51 21V32H41V21C41 9 23 9 23 21V32Z',paper,3.5)+
    line('M18 21Q19 12 26 10',hi,3)+
    path('M8 30Q8 25 14 25H50Q56 25 56 30V54Q56 59 50 59H14Q8 59 8 54Z',gold,3.6)+
    paint('M10 49Q39 57 54 42V55Q54 57 49 57H13Q10 57 10 54Z',orange)+
    dot(32,39,6)+paint('M29 40H35L37 51H27Z',ink)+line('M14 36V31H22',paper,3.4);
  const strokeIcon=(d,w,fill=paper)=>line(d,ink,w+7)+line(d,fill,w);
  art.close=strokeIcon('M13 13L51 51M13 51L51 13',11);
  art.check=strokeIcon('M10 32L25 48L54 14',11,mint);
  art.arrow=path('M6 24H31V9Q31 5 36 8L59 30Q62 32 59 35L36 56Q31 60 31 55V41H6Z',paper,4)+
    paint('M8 34H38V45L55 30L58 32L33 55V39H8Z',sand)+line('M12 29H30',hi,3);
  art.plus=strokeIcon('M11 32H53M32 11V53',12);

  // 符文與遺跡。
  const runeSteel='#acd7e4', runeSlate='#52739a', runeStone='#88716b';
  art.sawBlade=path('M32 5Q40 6 47 17L51 13Q57 20 53 32H59Q58 41 47 47L51 51Q43 57 32 53V59Q23 58 17 47L13 51Q7 43 11 32H5Q6 23 17 17L13 13Q21 7 32 11Z',runeSteel,3.5)+
    paint('M11 34Q34 53 51 23L51 34H56L43 47L48 51L30 50V56L18 43L13 47Z',runeSlate)+
    line('M16 24L22 18M27 15L31 16M36 11L41 16',hi,3)+
    oval(32,32,13,13,orange,3)+oval(32,32,9,9,gold,0)+oval(32,32,5,5,ink,1)+line('M23 29Q24 25 29 23',paper,2.5);
  art.redFeather=path('M13 45Q8 35 15 24L19 30L20 18Q31 6 57 5Q56 24 47 32L37 33L42 37Q34 47 17 48Z',red,3.5)+
    paint('M16 46Q37 28 54 9Q54 19 46 30L32 32L39 37Q33 44 16 46Z',ruby)+
    line('M25 21Q31 14 44 11M16 36L16 33',sun,3)+line('M8 57L42 21',ink,6)+line('M8 57L41 22',gold,2.5);
  art.windGust=path('M5 24Q40 28 36 15Q34 12 30 18Q24 21 23 15C25 3 46 2 46 16Q45 38 5 24Z',sky,3.2)+
    path('M8 33Q45 37 49 23C52 14 62 19 58 28Q51 45 8 33Z',mint,3.2)+
    path('M12 43Q51 36 49 51C47 62 30 60 31 51Q32 47 38 51Q44 51 39 47Z',sky,3.2)+
    line('M30 11Q35 7 40 12M54 23Q54 27 48 30M42 45L45 48',hi,2.5)+gleam(14,14,7);
  art.iceShard=path('M9 44L6 23L22 30L33 55L19 54Z',blue)+path('M31 53L44 29L58 21L55 43L43 55Z',sky)+
    paint('M37 52L55 27L52 42Z',blue)+path('M17 25L30 5L43 19L39 49L29 58L20 49Z',sky,3.5)+
    paint('M30 8L30 28L19 25Z',hi)+paint('M30 28L41 20L37 48L30 55Z',blue)+
    line('M18 25L30 29L42 19M30 29V55',ink,2)+line('M22 32L24 44M11 30L13 37',hi,2.5)+gleam(49,11,6);
  art.stoneCrack=path('M6 38L14 19L29 13L24 29L32 30L19 52L9 48Z',sand,3.4)+
    path('M37 11L51 18L58 37L51 50L28 55L42 27L34 25Z',runeStone,3.4)+
    paint('M8 38L20 32L25 36L18 50L11 46Z M31 53L44 37L56 35L50 48Z',brown)+
    paint('M39 14L50 20L44 28L36 23Z',sand)+line('M13 37L18 24L23 22',paper,3)+
    path('M8 15L7 7L17 10Z M52 11L57 6L59 14Z M42 56L49 54L48 59Z',orange,2.4);
  art.sunrise=[-72,-36,0,36,72].map(a=>rot(a,path('M28 18L32 7L36 18Z',gold,2.5),32,36)).join('')+
    path('M14 40C14 12 50 12 50 40Z',gold,3.3)+paint('M16 38Q39 39 45 28L48 38Z',orange)+
    line('M21 32Q23 26 29 25',hi,3.4)+line('M6 40H58M14 48H44M28 55H49',ink,7)+line('M6 40H58M14 48H44M28 55H49',sun,2.5);
  art.crescent=path('M33 6C-3 4-4 56 31 58Q50 59 57 39C32 53 13 23 33 6Z',gold,3.6)+
    paint('M10 36Q26 59 53 43C42 63 14 57 10 36Z',orange)+line('M13 29Q14 18 22 14',hi,3.6)+
    mini(45,19,11,sun,2.7)+gleam(34,32,5);
  art.dewDrop=path('M32 5C28 13 11 26 11 39A21 20 0 0 0 53 39C53 26 36 13 32 5Z',sky,3.5)+
    paint('M14 44Q41 55 45 24Q56 41 45 52Q27 65 14 44Z',blue)+
    line('M19 37Q20 31 26 25',hi,5)+dot(21,45,2.5,hi)+line('M33 54Q39 53 42 49',sky,2.6)+gleam(48,15,7);
  art.pineTree=path('M26 41H38L40 58H24Z',wood)+
    path('M32 5L49 26L42 25L55 40L46 38L59 52Q36 54 32 47Q25 54 5 52L18 38L9 40L22 25L15 26Z',pine,3.5)+
    paint('M32 13V43L13 50L23 38L32 33L17 37Z',mint)+
    path('M32 5L49 26L38 23L33 27L26 22L15 26Z',hi,2.7)+
    line('M20 38L31 33L44 38',ink,2.6)+line('M14 47L20 41M31 30L25 33',paper,2.6);
  art.watchShield=path('M32 5Q43 12 56 13Q59 45 32 59Q5 45 8 13Q21 12 32 5Z',gold,3.6)+
    path('M32 12L50 18Q49 40 32 51Q15 39 14 18Z',pine,2.5)+paint('M32 14V49Q18 39 16 19Z',mint)+
    path('M14 30Q32 11 50 30Q32 48 14 30Z',hi,2.7)+oval(32,30,8,8,gold,2.2)+dot(32,30,4)+dot(30,28,2,hi)+line('M12 16L23 13',hi,2.3);
  art.rockGuard=path('M20 8L32 14L44 8L56 24L49 34L51 49L32 58L13 49L15 34L8 24Z',runeStone,3.5)+
    path('M6 29L10 15L22 8L26 22L17 32Z M58 29L54 15L42 8L38 22L47 32Z',sand,3)+
    path('M15 34L22 21L32 25L42 21L49 34L32 43Z',tan,3)+paint('M32 27L41 23L47 33L32 41Z',wood)+
    line('M15 42L32 50L49 42M32 43V56',ink,2.7)+line('M13 22L15 17L19 15M21 31L24 26L29 28',paper,2.8);
  const runeEar=path('M32 33Q18 34 19 18Q32 19 32 33Z M32 33Q32 19 45 18Q46 34 32 33Z',gold,2.7)+
    line('M23 23L27 27M41 23L37 27',hi,2.3);
  art.grain=rot(26,line('M32 20V59',ink,7)+line('M32 20V59',orange,2.5)+
    path('M32 4Q45 16 32 24Q19 16 32 4Z',sun,2.8)+runeEar+
    '<g transform="translate(0 11)">'+runeEar+'</g>'+
    path('M32 54Q15 54 10 36Q25 38 32 54Z M32 54Q39 38 54 36Q49 54 32 54Z',mint,3));
  art.honey=path('M9 19L32 6L55 19V43L32 56L9 43Z',orange,3.4)+
    path('M9 19L32 6L55 19L32 32Z',sun,2.6)+path('M19 19L32 12L45 19L32 26Z',orange,2.4)+
    path('M9 19L32 32L55 19V35Q55 42 49 41C42 40 48 56 41 58C31 60 38 38 31 42Q23 47 22 37Q22 32 17 35Q9 38 9 31Z',gold,2.8)+
    line('M14 26L19 29M39 38L48 33M40 49V52',hi,2.7);
  art.swiftArrow=path('M7 35L26 28L35 37L17 55L14 48L5 48L17 38Z',red,3)+
    path('M17 26L58 6L44 48L36 34L24 39L29 28Z',runeSteel,3.5)+
    paint('M55 10L43 43L35 31Z',runeSlate)+paint('M24 25L51 12L32 28Z',hi)+
    line('M26 37L55 9',ink,2.4)+line('M7 22L24 14M34 55L39 49',ink,5)+line('M7 22L24 14M34 55L39 49',gold,2);
  art.mist=path('M10 34Q3 19 20 20C23 3 47 6 45 24Q57 20 58 34Z',runeSteel,3.4)+
    paint('M12 32Q38 36 42 17L44 27Q53 23 56 32Z',runeSlate)+line('M26 18Q29 13 35 15M13 26L16 25',hi,3)+
    line('M6 34H39M49 34H58M14 43H54M8 52H20M30 52H45',ink,8)+
    line('M6 34H39M49 34H58M14 43H54M8 52H20M30 52H45',paper,3.2);
  art.flower=[0,72,144,216,288].map(a=>rot(a,
    path('M32 34C12 22 19 1 28 7L32 11L36 7C47 3 50 24 32 34Z','#ff9481',2.8)+
    paint('M32 32L26 17L32 22L38 17Z',red)+line('M24 16L25 12',hi,2.6))).join('')+
    oval(32,32,8,8,gold,2.7)+dot(30,30,2.6,sun);
  art.ruinKey=keyArt(gold,orange,path('M32 9L40 18L32 27L24 18Z',ruby,2.3)+paint('M32 12L37 18H27Z',red)+dot(31,16,1.6,hi));

  // 天賦的主輪廓表示效果，小圖案區分同效果的不同卡。
  const insetArt=(body,x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+') translate(-32 -32)">'+body+'</g>';
  const digTool=promised=>rot(38,
    path('M27 14H37V46H27Z',promised?'#268cff':'#673489')+line('M30 22V35',promised?'#82f6ff':'#dfaaff',2.6)+
    (promised?path('M32 13L13 4L16 16L26 22H38L48 16L51 4Z','#39cfff')+line('M17 9L26 14M47 9L38 14',hi,2.5)+
      path('M32 2L41 12L32 23L23 12Z',gold,2.5)+paint('M32 7L37 12L32 18L27 12Z','#0b66d9'):
      path('M21 5Q32 2 43 5L41 14L35 20H29L23 14Z',gold)+path('M27 9H37L34 14H30Z','#502869',2))+
    path('M15 36H49V45Q47 54 32 61Q17 54 15 45Z',gold)+
    paint('M32 58Q45 51 46 43V39H36Z',orange)+line('M20 41Q20 47 26 50',hi,3)+
    path('M26 32H38L37 41L32 46L27 41Z',promised?'#6be6ff':'#a571dd',2.5));
  art.shovel=digTool(false);
  art.promiseShovel=digTool(true);
  art.goldCart=oval(32,56,30,5,'#20131aa6',0)+
    path('M5 23L13 15L20 16L32 8L40 12L47 10L58 24Z',gold)+
    insetArt(art.coin,17,18,.34)+insetArt(art.coin,33,14,.4)+insetArt(art.coin,49,19,.33)+
    path('M6 24H58L51 48H13Z',wood,3.6)+paint('M9 25H54L52 32H11Z',tan)+
    line('M12 35H52M18 27L21 45M46 27L43 45',brown,2.4)+
    path('M4 22H60V28H4Z',runeSteel,2.6)+path('M12 44H52V49H12Z',runeSlate,2.6)+
    [19,45].map(x=>oval(x,51,8,8,runeSlate,3)+oval(x,51,3,3,runeSteel,2)).join('')+
    mini(32,36,8,gold,2.7)+gleam(11,11,7)+gleam(44,6,5);
  const badgeArt=(main,corner)=>insetArt(main,28,29,.87)+insetArt(corner,47,46,.54);
  const reticle=(iris,core)=>oval(32,32,23,23,iris,3.4)+oval(32,32,16,16,paper,2.8)+
    line('M32 4V17M32 47V60M4 32H17M47 32H60',ink,6)+
    line('M32 4V16M32 48V60M4 32H16M48 32H60',gold,2.4)+core;
  art.critEye=reticle(mint,path('M16 32Q32 13 48 32Q32 51 16 32Z',hi,2.7)+
    oval(32,32,8,9,orange,2.6)+dot(32,32,4)+dot(29,29,2,hi));
  art.critHunt=reticle('#9882cd',oval(32,32,10,10,'#50365d',2)+
    path('M35 21Q25 35 43 36Q37 45 28 41Q17 34 24 24Q28 20 35 21Z',sun,2));
  art.critStar=reticle(orange,mini(32,32,14,gold,2.4)+gleam(28,29,5));
  const impact=(c,core)=>path('M6 9L24 17L29 4L37 18L56 6L49 24L61 30L48 38L55 55L36 48L27 60L23 45L4 51L14 35L3 28L16 25Z',c,3.5)+
    path('M16 18L29 24L33 15L36 25L48 16L42 29L53 32L41 37L46 47L32 41L27 50L25 39L13 43L23 31Z',sun,1.9,brown)+core;
  art.critBurst=impact(red,line('M34 20L29 33',ink,6)+dot(27,40,3.3)+gleam(48,13,7));
  art.critFlare=impact(orange,insetArt(art.fire,32,31,.64));
  art.critSun=impact(red,oval(32,31,11,11,gold,3)+dot(32,31,7,sun)+gleam(28,26,7)+gleam(49,16,8));
  art.redraw=insetArt(art.cards,32,32,.63)+[0,180].map(angle=>rot(angle,
    path('M5 30C6 7 31 0 47 10L51 4L57 22L38 23L42 17Q22 9 12 30Z',mint,3.2)+line('M12 18Q18 10 28 10',hi,2.6))).join('');
  const fletch=(y,c)=>'<g transform="translate(0 '+y+')">'+path('M7 0L14 1L22 7H41L39 0L59 11L39 22L41 15H22L14 21H7L14 11Z',c,3.6)+
    line('M18 10H45',hi,2.3)+'</g>';
  art.rapid=rot(-22,fletch(8,sky)+fletch(34,gold));
  art.tempoShot=badgeArt(art.rapid,art.bell);
  art.rapidBolt=badgeArt(art.rapid,art.bolt);
  const heartLeaf=insetArt(art.leaf,33,30,.75);
  art.rootHeart=art.heart+path('M31 19L17 34H25L18 42H45L38 34H45Z',mint,2.8)+line('M31 42V48',ink,4);
  art.treeHeart=art.heart+oval(32,32,14,14,sand,2.8)+line('M35 38Q22 43 23 30C24 20 43 20 40 33Q37 39 30 34Q27 30 33 29',wood,3);
  art.homeHeart=art.heart+path('M21 30H43V43H21Z',paper,2.6)+path('M16 30L32 16L48 30Z',gold,2.8)+line('M32 43V36',brown,6);
  art.leafHeart=art.heart+insetArt(heartLeaf,33,32,.79);
  const healMark=path('M23 6H41V22H58V41H41V58H23V41H6V22H23Z',mint,4.3)+line('M29 12V28H13',paper,3.8);
  art.springWater=path('M5 37Q11 26 20 28Q25 29 32 34Q45 24 58 34L55 48Q40 58 27 51Q17 45 8 51Z',sky,3.4)+
    line('M11 39Q19 33 29 41Q38 48 51 38',hi,4)+insetArt(art.dewDrop,34,18,.55)+gleam(12,20,8);
  art.herbHeal=badgeArt(art.leaf,healMark);
  art.dewHeal=badgeArt(art.dewDrop,healMark);
  art.fruitHeal=badgeArt(art.grain,healMark);
  art.moonBow=badgeArt(art.bow,art.crescent);
  art.thornBow=badgeArt(art.bow,art.leaf);
  art.crownBow=badgeArt(art.bow,path('M6 12L22 26L33 4L44 26L58 12L51 51H14Z',gold,4)+line('M13 40H51',brown,4));
  art.wingBoot=badgeArt(art.boot,art.wing);
  art.dashBoot=line('M4 24H24M9 35H19M4 46H23',ink,5)+line('M4 24H24M9 35H19M4 46H23',sun,2)+insetArt(art.boot,38,32,.82);
  const dodge=body=>'<g opacity=".42">'+insetArt(body,20,32,.72)+'</g>'+insetArt(body,39,31,.78)+
    line('M4 23H17M7 33H20M4 43H14',ink,4.5)+line('M4 23H17M7 33H20M4 43H14',hi,2);
  art.leafDodge=dodge(art.leaf);
  art.mistDodge=dodge(art.wing);
  art.fortGuard=art.shield+path('M18 21H25V28H29V21H36V28H40V21H47V34L43 36V43H21V36L18 34Z',tan,2.8)+line('M32 42V37',brown,6);

  // 戰役技能。輪廓表示發射方式或召喚物，顏色與角標表示元素及觸發條件。
  {
    const S=insetArt,B=badgeArt,lime='#b2e742',moss='#458641',rose='#fa7194';
    const crown=path('M6 14L22 27L32 6L43 27L58 14L52 51H12Z',gold,4)+
      line('M14 41H50',wood,4)+mini(32,32,8,hi);
    const up=path('M6 33L32 5L58 33H43V57H21V33Z',gold,4)+line('M21 27L32 15',hi,4);
    const skull=path('M20 48C-5 37 6 6 32 6S69 37 44 48V56H20Z',paper,4)+
      dot(22,30,6)+dot(42,30,6)+line('M28 48V55M36 48V55',ink,4);
    const poison=art.dewDrop.replaceAll(sky,lime).replaceAll(blue,moss)+S(skull,32,39,.59);
    const sword=path('M24 41V17L32 4L40 17V41Z',sky,3.1)+paint('M26 39V18L32 9V39Z',hi)+
      path('M28 40H36V58H28Z',red)+path('M16 36H48V44H16Z',gold)+dot(32,40,3,ruby);
    const swordFan=[-51,51,0].map(a=>rot(a,S(sword,32,30,.84),32,47)).join('');
    const blade=rot(40,sword);
    const ray=path('M9 39L55 5L59 9L25 55Z',sky,3.5)+line('M18 46L53 11',hi,4)+
      path('M7 30L19 39L33 36L25 48L29 59L16 53L4 57L10 44Z',gold)+dot(17,45,5,hi);
    const comet=color=>path('M6 42Q7 27 27 15L24 23L59 5L44 31L55 27L33 55Z',color,3.5)+
      paint('M16 40L45 17L26 46Z',sun)+oval(21,43,15,15,orange,3)+mini(21,43,11,paper);
    const potion=(body,shade,mark)=>B(art.potion.replaceAll(red,body).replaceAll(ruby,shade),mark);
    const orb=(x,y,c)=>oval(x,y,8,8,c,3)+dot(x-2,y-3,2.6,hi);
    const orbit=(color,mark,extra='')=>extra+rot(-29,oval(32,32,23,16,'none',6)+
      oval(32,32,23,16,'none',2.4,sun)+orb(9,32,color)+orb(55,32,color))+S(mark,32,32,.59);
    const fairy=(c,mark)=>path('M21 25Q-6 7 8 32Q3 45 20 39M43 25Q70 7 56 32Q61 45 44 39',paper)+
      path('M19 32Q11 60 30 50Q45 59 45 34Z',c)+oval(32,27,18,16,c,3.3)+
      oval(32,29,13,9,ink,1)+oval(26,28,2.6,4.5,hi,0)+oval(37,28,2.6,4.5,hi,0)+S(mark,46,46,.57);
    // 暫停格只有 35px。以整隻精靈的輪廓表現冰錐、射線，縮小時不靠角標。
    const glacier='#a4f4ff',frostBlue='#3577cb';
    const iceFairy=
      path('M20 28L3 17L6 37L15 44L10 49L27 48H37L54 49L49 44L58 37L61 17L44 28Z',frostBlue,3.4)+
      paint('M6 22L18 30L18 40L9 34ZM58 22L46 30L46 40L55 34Z',glacier)+
      path('M22 40L32 33L42 40L38 52L32 61L26 52Z',sky,3.2)+
      paint('M32 42L39 43L32 57Z',blue)+line('M26 43L30 51',hi,2.7)+
      path('M12 32L16 24L13 8L26 15L32 3L38 15L51 8L48 24L52 32L46 42L32 47L18 42Z',sky,3.6)+
      paint('M16 13L26 19L21 25ZM48 13L38 19L43 25ZM32 7L38 19L32 25L26 19Z',hi)+
      paint('M32 7V25L38 19Z',frostBlue)+
      path('M17 31L23 26L32 29L41 26L47 31L43 39L32 42L21 39Z','#142e56',2.5)+
      oval(25.5,33.5,2.8,4.5,hi,0)+oval(38.5,33.5,2.8,4.5,hi,0);
    const rayFairy=
      path('M22 32Q5 33 5 13Q14 22 19 19L17 7Q36 13 34 30Z',paper,3.4)+
      path('M36 39Q43 32 60 36L51 43L59 47Q50 55 35 48Z',paper,3.4)+
      path('M36 42C37 56 18 65 5 50L4 41L14 47Q21 49 18 37Z',gold,3.5)+
      paint('M12 50Q22 52 26 45L29 52Q21 59 12 50Z',hi)+
      oval(28,33,19,17,paper,3.6)+path('M12 26L16 16L28 20L24 27Z',gold,2.8)+
      oval(31,33,14,14,gold,3)+oval(31,33,10,10,'#263451',2)+
      dot(31,33,6,sky)+dot(30,32,3.4,hi)+
      line('M34 30L54 11',ink,10)+line('M34 30L54 11',sky,6)+line('M34 30L54 11',hi,2.5)+
      path('M53 3L56 10L62 12L56 15L53 23L50 15L42 12L50 10Z',sun,2.5)+dot(53,12,2,hi);
    const bloom=path('M33 56Q10 57 8 41Q28 39 33 56Q40 35 56 41Q49 58 33 56Z',mint)+
      Array.from({length:6},(_,i)=>rot(i*60,oval(32,12,9,9,gold,2.6),32,25)).join('')+
      oval(32,25,13,13,brown,3)+dot(27,24,3,hi)+dot(37,24,3,hi);
    const halo=(c,mark)=>oval(32,44,28,12,c,3)+oval(32,44,20,6,hi,2.5)+S(mark,32,26,.78);
    const angel=rot(-10,S(art.wing,19,22,.57))+S(art.wing,45,21,.59);
    const speed=line('M6 25L21 10M6 40L31 15M24 56L52 28',ink,6)+line('M6 25L21 10M6 40L31 15M24 56L52 28',gold,2.5);
    const bounce=path('M4 47L23 10L46 33L53 26L59 53L32 48L39 41L25 27L14 53Z',sky,3.4)+line('M18 8H40',ink,5);
    const needle=rot(-90,fletch(21,gold));
    const cross=path('M6 22H22V6H42V22H58V42H42V58H22V42H6Z',hi,4);
    const hourglass=path('M13 7H51Q51 23 37 32Q51 41 51 57H13Q13 41 27 32Q13 23 13 7Z',sky,4)+
      path('M20 18H44L32 31ZM17 53L32 39L47 53Z',gold,2)+line('M10 6H54M10 58H54',ink,6);
    const bomb=path('M30 16L37 6L50 12L44 22',sand,3)+line('M43 9Q52 2 54 14',ink,4)+
      oval(28,36,22,21,'#53446d',4)+line('M14 33Q16 24 24 24',paper,4)+mini(53,13,9,sun);
    const luck=rot(-12,[[20,20],[44,20],[20,44],[44,44]].map(([x,y])=>oval(x,y,13,13,lime,3)).join('')+
      oval(32,32,9,9,gold,3)+mini(32,32,6,hi));
    const cookie=path('M52 44Q40 63 20 54Q2 46 6 26Q14 3 37 8Q31 20 45 22Q44 35 57 36Z',tan,4)+
      dot(19,26,4,brown)+dot(32,37,5,brown)+dot(20,43,3,brown)+dot(29,17,3,brown);
    const sprout=path('M32 52V33Q10 37 6 11Q29 10 32 28Q37 8 59 10Q58 35 35 34V52Z',lime,3)+
      path('M4 56Q12 43 32 44Q52 42 60 56Z',tan,4)+line('M16 20L32 31L48 18',moss,3);
    const twins=(icon,x=18,y=22)=>S(icon,x,y,.66)+S(icon,64-x,64-y,.66);
    const field={
      10105:potion(gold,orange,comet(gold)),10106:potion(red,ruby,comet(red)),10107:potion(sky,blue,comet(sky)),
      10401:rot(-30,S(fletch(21,orange),27,44,.82)+S(fletch(21,gold),37,21,.82))+gleam(45,11,7),
      10408:S(needle,32,43,.62)+[-48,0,48].map(a=>rot(a,S(needle,32,19,.53),32,34)).join(''),
      10509:'<g transform="translate(64 0) scale(-1 1)">'+S(art.wing,47,28,.56)+'</g>'+S(art.wing,47,28,.56)+needle,
      10603:B(art.heart,blade),10614:fairy(mint,art.dashBoot),10619:B(skull,blade),
      10622:art.heart+line('M36 12L24 30L39 32L27 54',ink,5)+S(blade,48,43,.6),
      10634:B(crown,blade),10635:rot(-23,oval(32,32,29,12,'none',7)+oval(32,32,29,12,'none',3,sky))+S(art.boot,32,30,.78),
      10636:B(cookie,luck),10638:B(art.heart,luck),10649:B(art.heart,up),
      10701:speed+S(blade,34,31,.94),10703:B(blade,ray),10704:potion(sky,blue,swordFan),10706:B(sword,hourglass),
      10802:orbit(lime,poison),10803:orbit(sky,art.iceShard),10804:orbit(gold,art.bolt),
      12002:B(art.bolt,up),12004:B(art.iceShard,up),13001:B(comet(orange),skull),13102:twins(comet(gold),20,21),
      14001:fairy(red,art.fire),14002:iceFairy,14004:fairy(purple,bomb),
      14007:fairy(rose,art.rapidBolt),14100:fairy(mint,up),
      17003:B(bloom,art.fire),17005:B(bloom,fairy(gold,art.wing)),17012:B(bloom,art.heart),
      17013:B(bomb,art.leaf),17014:sprout,101003:twins(art.potion)+gleam(49,13,10),
      107001:S(blade,22,23,.74)+S(blade,42,41,.74),107003:B(blade,art.fire),107004:B(sword,up),
      108002:orbit(gold,up),
      Blood:art.heart,Breeze:art.dashBoot,Might:art.bow,Cadence:art.rapidBolt,
      Power:B(art.target,up),Gale:B(art.wingBoot,art.bolt),Spring:B(art.springWater,art.heart),
      Inferno:B(art.fire,blade),KillHeal:B(skull,healMark),Resolve:B(art.heart,art.bolt),
      Trine:S(art.heart,32,17,.53)+S(art.bow,19,44,.59)+S(art.bolt,46,44,.57),
      Crown:art.crownBow,Vitality:B(art.heart,crown),Guard:art.shield+gleam(49,15,10),
      Front:S(needle,21,32,.95)+S(needle,43,32,.95),
      Pierce:oval(32,35,23,9,red)+oval(32,35,15,4,paper,2)+needle,
      Rear:S(needle,20,30,.86)+S(rot(180,needle),44,34,.86),Blade:B(blade,art.target),
      Bounce:bounce,Diagonal:rot(-40,S(needle,32,30,.82),32,47)+rot(40,S(needle,32,30,.82),32,47),
      Homing:art.critEye+S(art.swiftArrow,47,46,.48),Hush:halo(sky,hourglass),
      Burn:art.fire,Frost:art.iceShard,
      10101:potion(red,ruby,art.bolt),10102:potion(sky,blue,art.shield),10108:potion(lime,moss,comet(lime)),
      10201:B(art.bow,art.wing),10202:impact(red,S(fletch(21,gold),31,31,.76)),
      10203:rot(-31,oval(32,32,26,15,'none',13)+oval(32,32,26,15,'none',7,gold)+
        oval(32,32,26,15,'none',2.2,hi))+gleam(50,14,10),
      10204:ray,10205:speed+rot(-45,S(fletch(21,gold),33,33,1.06))+gleam(47,12,8),
      10210:speed+S(art.target,39,24,.77),10302:halo(lime,poison),
      10404:rot(-28,S(fletch(21,sky),32,14,.59)+S(fletch(21,gold),32,32,.84)+S(fletch(21,sky),32,50,.59)),
      10409:rot(-13,S(bounce,31,34,.81))+orb(18,14,red)+orb(54,45,red),
      10501:poison,10504:art.bolt,10601:art.mistDodge,10613:B(art.treeHeart,up),
      10618:B(art.boot,up),10621:angel+S(art.shield,32,39,.78),
      10624:B(art.heart,healMark),10630:rot(-38,path('M6 22Q6 17 13 17H51Q58 17 58 24V40Q58 47 51 47H13Q6 47 6 40Z',sand,3.5)+
        dot(12,28,2)+dot(12,36,2)+dot(52,28,2)+dot(52,36,2)+S(cross.replaceAll(hi,red),32,32,.51))+gleam(47,42,11),
      10637:angel+S(art.heart,32,39,.78)+S(cross,32,39,.38),10702:B(blade,art.shield),10707:swordFan,
      10801:orbit(red,art.fire),10805:orbit(rose,art.heart),10806:orbit(gold,art.star,orb(18,12,gold)+orb(46,52,gold)),
      10808:orbit(sky,ray),108004:line('M12 15H52V49H12ZM12 15L52 49M52 15L12 49',ink,6)+
        line('M12 15H52V49H12ZM12 15L52 49M52 15L12 49',mint,3)+orb(12,15,sky)+orb(52,15,sky)+orb(12,49,sky)+orb(52,49,sky),
      10901:B(art.boot,art.fire),12001:B(art.fire,up),12003:B(poison,up),13000:comet(red),
      13101:halo(orange,comet(red))+gleam(12,15,9),
      14000:fairy(gold,art.bolt),14003:fairy(lime,poison),14005:rayFairy,14006:fairy(orange,crown),
      17000:line('M9 57Q2 15 33 26T52 6M15 57Q27 33 55 43',ink,10)+line('M9 57Q2 15 33 26T52 6M15 57Q27 33 55 43',mint,5)+
        S(art.leaf,20,16,.45)+S(art.leaf,39,43,.49),
      17008:S(bloom,19,24,.61)+S(bloom,43,39,.65),17009:bloom,17016:B(art.heart,bloom)
    };
    for(const [key,body] of Object.entries(field))art['field'+key]=S(body,32,32,.94);
  }
  // 旋轉後留一圈透明像素，避免縮圖時圖邊的筆觸遭裁切。
  for(const [name,scale] of Object.entries({map:.932,cards:.94,gear:.975,scroll:.973,chest:.975,star:.976,boot:.932,speaker:.975,settings:.975,skylark:.98,luna:.972,biscuit:.952})){
    art[name]=`<g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${art[name]}</g>`;
  }
  const svg=body=>`<svg xmlns="http://www.w3.org/2000/svg" class="icon" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  window.ARTICONS=Object.freeze(Object.fromEntries(Object.entries(art).map(([k,body])=>[k,svg(body)])));
})();
