import {boardTrace as board} from './board.js';

// Original atlas artwork for the overhead renderer. Keep only the topology,
// trail bends and placement coordinates in common with the WebGL landscape.
export function mapSVG(){
  let seed=728142;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(random()*a.length)];
  const n=Math.round,{sin,cos,PI,hypot}=Math;
  const path=(d,fill,stroke='none',w=1,more='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" ${more}/>`;
  const line=(d,stroke,w,more='')=>path(d,'none',stroke,w,more);
  const oval=(x,y,w,h,color,a=1)=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(w)}" ry="${n(h)}" fill="${color}" opacity="${a}"/>`;
  const dot=(x,y,r,c)=>oval(x,y,r,r,c);
  const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const place=(x,y,k)=>`translate(${n(x)} ${n(y)}) scale(${k.toFixed(2)})`;
  const group=(x,y,k,content)=>`<g transform="${place(x,y,k)}">${content}</g>`;
  const use=(id,x,y,k=1,a=0)=>`<use xlink:href="#${id}" transform="${place(x,y,k)} rotate(${n(a)})"/>`;
  const layers=(d,rows)=>rows.map(([w,c,extra])=>line(d,c,w,extra)).join('');
  const gradient=(id,a,b)=>`<linearGradient id="${id}" x2="0%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const cream='#fff3cf',mint='#bbefdc',foam='#edfff0',pine='#234c44',sea='#246588',umber='#724933',terra='#ac482e';
  const {land,water}=board;
  const coast='M-80 1482Q80 1490 241 1429T479 1458Q604 1529 816 1478T1207 1406Q1478 1410 1584 1501T1873 1490Q1998 1476 2060 1628Q2104 1721 2022 1832T1967 2074Q2077 2203 1968 2282Q1854 2375 1860 2441T1978 2666Q2020 2784 1895 2916T1939 3174Q2024 3326 1863 3420T1715 3608Q1662 3737 1450 3732T1180 3980L-80 3980Z';
  const river='M-80 1834C224 1754 456 1905 625 1970S709 2180 780 2165Q876 2158 930 2337C1172 2640 1218 2040 1217 1901T1291 1371';
  const beacon='M-17 0L-8 -54H8L17 0Z';
  const blade='M0 -11L-21 -97L0 -182L21 -97Z';
  const hillside='M-121 0C-81 -9 -62 -98 -25 -96Q-6 -93 15 -54Q42 -87 68 -44T115 -8Q45 13 -121 0Z';
  const hull='M-53 -15Q-6 -5 54 -21L31 3H-27Z';
  const peak='M-150 -5L-99 -58L-75 -67L-44 -118L-30 -124L5 -177L31 -135L53 -130L110 -57L128 -50L158 -9Q49 17 -150 -5Z';
  const waterInk=`<g id="swells">
    ${line('M-51 2Q-28 -8 2 0T56 -1M-20 9Q4 13 21 9',foam,2)}
    ${line('M3 15Q20 15 31 12',sea,2)}
  </g>`;
  const definitions=`
    ${gradient('water','#24698a','#438f9f')}
    ${gradient('meadow','#aec969','#94b960')}
    ${gradient('hills','#bcd56e','#588a56')}
    ${gradient('granite','#90acac','#486869')}
    <clipPath id="mainland">${path(coast,'#fff')}</clipPath>
    ${waterInk}
    <g id="pine">
      ${oval(5,1,18,5,'#204c35',.32)+box(-2,-20,5,21,umber)}
      ${path('M0 -58L-13 -32L-7 -33L-19 -19L-10 -20L-23 -6Q-4 1 22 -7L12 -22L17 -20L8 -35L13 -32Z',pine)}
      ${path('M0 -58L-13 -32L-7 -33L-19 -19L-10 -20L-23 -6L0 -12L-3 -17L4 -26L-2 -33L3 -39Z','#417e54')}
      ${path('M0 -58L-13 -32L-5 -35L-13 -21L-1 -33L-4 -35L2 -45Z','#7fa856')}
    </g>
    <g id="oak">
      ${oval(8,2,23,7,'#28523b',.34)+line('M0 0L-3 -29M-1 -6L9 -20',umber,5)}
      ${path('M-23 -17Q-34 -29 -20 -40Q-16 -57 1 -53Q16 -57 20 -39Q38 -33 25 -18Q13 -5 3 -12Q-12 -7 -23 -17Z','#346640')}
      ${path('M-26 -22Q-34 -29 -20 -40Q-16 -57 1 -53Q12 -57 19 -41L14 -35Q7 -23 0 -27Q-11 -14 -26 -22Z','#6c9845')}
      ${path('M-22 -33Q-21 -53 -3 -53L7 -52L-3 -44L2 -41L-10 -37Z','#a9bf50')}
      ${oval(13,-22,5,3,'#8fb044')+oval(-14,-29,4,2,'#bbca5a')}
    </g>
    <g id="peak">
      ${path(peak,'url(#granite)')}
      ${path('M-149 -5L-99 -58L-75 -67L-44 -118L-30 -124L5 -177L-3 -115L-48 -68L-32 -63L-97 -15L-72 -55Z','#b4c4b4')}
      ${path('M-67 -7L-5 -89L-13 -107L6 -169L25 -97L95 -39L83 -15L59 -59L42 -35L10 -94L6 -55L-9 -65Z','#526f7d')}
      ${path('M-90 -58L-44 -118L-30 -124L5 -177L31 -135L53 -130L94 -73L51 -105L59 -84L25 -102L16 -119L11 -102L1 -126L-32 -84L-28 -107Z','#f8f1d9')}
      ${path('M5 -177L31 -135L53 -130L94 -73L51 -105L59 -84L25 -102L16 -119L11 -102L1 -126L18 -135Z','#d1e9eb')}
      ${path('M-48 -61L-18 -94L-38 -53L-73 -36Z','#e6f1de')}
    </g>
    <g id="sheep">
      ${oval(2,2,15,4,pine,.34)+line('M-7 -6V1M6 -6V1','#513b2f',3)}
      ${oval(-2,-9,12,8,cream)+dot(-6,-13,5,cream)+dot(2,-13,6,cream)}
      ${oval(9,-9,5,6,'#574634')+oval(13,-12,4,2,'#574634')+dot(7,-15,3,cream)}
    </g>
    <g id="light">
      ${path(beacon,cream,umber,1.5)+path('M-12 -32L-14 -19H14L12 -32Z',terra)}
      ${box(-10,-70,20,16,'#ffc75b')+box(-15,-56,30,5,pine)+box(-4,-12,8,12,pine)}
      ${line('M-10 -69V-54M0 -69V-54M10 -69V-54M0 -78V-86',pine,3)+path('M-14 -69H14L0 -83Z',terra)}
    </g>
    <g id="gull">${path('M-19 1Q-12 -9 0 -1Q12 -10 20 0Q11 -5 0 5Q-11 -4 -19 1Z',foam)}</g>
    <g id="sail">
      ${oval(5,4,55,7,sea,.55)+line('M-66 7H50M-87 13H-27M33 14H61',mint,2)}
      ${line('M-3 -12V-105',umber,4)+path(hull,'#693b29')+line('M-45 -13Q-10 -4 49 -18','#f7bb60',4)}
      ${path('M1 -88L48 -27L4 -23ZM-8 -78Q-43 -60 -47 -21L-6 -22Z',cream)}
      ${path('M-8 -78L-6 -22L-47 -21Q-18 -30 -8 -78ZM1 -88L48 -27L38 -26Z','#e9c593')}
      ${path('M-5 -104V-91L-41 -97Z','#dd5c32')}
    </g>
    <g id="hill">
      ${path(hillside,'url(#hills)')+path('M-25 -96Q-6 -93 15 -54L-42 -12L-17 -51Z','#416c45','none',1,'opacity=".32"')}
    </g>
    <g id="grass">${line('M-4 0L-8 -5M0 1L1 -7M5 0L10 -5','#e4e982',2)}</g>
  `;

  function cottage(x,y,k=1,roof=terra,tall=false,tower=false){
    const h=tall?72:45;
    const sash=(u,v)=>box(u,v,12,17,'#38585a')+line(`M${u+6} ${v}v17M${u} ${v+8}h12`,'#f4dda9',1.4);
    let house=oval(2,1,70,11,'#183c30',.32)+box(-48,-h,96,h,'#fae6b4')+box(28,-h,21,h,'#c29462');
    house+=box(-48,-h,96,7,'#b78f58')+box(-49,-7,99,7,'#875436')+box(-20,-25,17,22,umber)+box(-23,-6,24,6,'#d9a675');
    house+=box(-31,-h-42,11,31,'#9d664b')+box(-34,-h-44,17,6,'#77412f');
    const d=`M-58 ${-h}l20 -30h75l23 30Z`;
    house+=path(d,roof,umber,1.9)+path(`M37 ${-h-30}l23 30h-30Z`,'#79422e','none',0,'opacity=".56"');
    for(let i=-32;i<32;i+=12)house+=line(`M${i} ${-h-29}l-17 27`,cream,1.5,'opacity=".42"');
    for(let row=0;row<1+Number(tall);row++)for(const col of (row?[ -40,-18,5,33]:[-40,5,33]))house+=sash(col,-29-27*row);
    house+=line(`M-57 ${-h}h117M-48 ${-h+3}v-2`,cream,3.2)+line('M-48 -30H26M-48 -5H26M-46 -30V-6M23 -30V-6',pine,3);
    house+=path('M-48 -37H26L30 -29H-53Z',roof)+line('M-52 -29H30',cream,2);
    if(tower)house+=box(17,-h-40,26,46,'#f6db9a')+path(`M12 ${-h-40}h37l-18 -32Z`,roof)+dot(30,-h-23,10,pine)+dot(30,-h-23,8,cream)+line(`M30 ${-h-29}v7h5`,pine,1.8);
    return group(x,y,k,house);
  }
  function grove(x,y,w,h,count,k=.8){
    const trees=[];
    for(let j=0;j<count;j++){
      const r=Math.sqrt(random()),a=2*PI*random(),X=x+w*r*cos(a),Y=y+h*r*sin(a);
      trees.push([Y,use(random()>.43?'oak':'pine',X,Y,k*(.57+random()*.69))]);
    }
    return oval(x,y,w,h,'#426e46',.21)+trees.sort((a,b)=>a[0]-b[0]).map(t=>t[1]).join('');
  }
  function village(x,y,k,kind){
    let v=oval(4,9,108,40,pine,.27)+oval(0,1,99,36,'#abba60');
    v+=use('oak',-62,-9,.92)+use('pine',69,-16,1.24);
    if(kind==='light')v+=use('light',0,3,1.39);
    else {
      if(kind==='town')v+=cottage(-73,12,.58,'#bc5b31')+cottage(73,12,.61,'#c5592e');
      if(kind==='shed')v+=cottage(-42,11,.66,'#7f5234')+cottage(29,4,.84,'#a94730');
      else v+=cottage(0,9,1,kind==='town'?'#395261':kind==='hall'?'#397670':terra,kind==='town'||kind==='hall',kind==='town');
    }
    v+=use('oak',-60,22,.56)+use('oak',55,19,.43)+line('M-76 12L-50 18L-23 16M32 17H68M-73 16V8M-51 22V12M-26 20V12M34 21V13M65 21V13','#755036',2.7);
    return group(x,y,k,v);
  }
  const art=[`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 2592 3887" width="2592" height="3887" stroke-linejoin="round" stroke-linecap="round"><defs>${definitions}</defs>`];
  art.push(box(0,0,2592,3887,'url(#water)'));
  for(let i=0;i<320;i++)art.push(oval(random()*2600,random()*3890,80+random()*371,29+random()*111,pick(['#157375','#70c7b6','#13999a','#8bc9c2']),.13));
  art.push('<g opacity=".41">');
  for(let i=0;i<700;i++)art.push(use('swells',random()*2600,random()*3890,.27+random()*.81));
  art.push('</g>');
  // The compass sits in the clear water east of the farming district.
  let rose=dot(0,0,159,'#387e8c');
  for(const r of [125,136,155])rose+=`<circle r="${r}" stroke="${mint}" stroke-width="2" fill="none"/>`;
  for(let i=0;i<48;i++)rose+=line('M0 -136V-146',mint,i%3?1:3,`transform="rotate(${i*7.5})"`);
  for(let i=0;i<8;i++)rose+=`<g transform="rotate(${i*45}) scale(${i%2?.63:1})">${path(blade,mint)+path('M0 -11L-21 -97L0 -182Z',sea)}</g>`;
  art.push(`<g opacity=".62">${group(2252,2902,1,rose+dot(0,0,21,cream)+dot(0,0,13,sea))}</g>`);
  for(const [x,y,k] of [[2228,2357,1.13],[1850,3710,.87],[2303,3397,.74],[1136,745,.57],[153,385,.71],[2029,1154,.66]])art.push(use('sail',x,y,k));
  for(const [x,y] of [[2199,2193],[2442,3157],[1611,343],[329,1041],[758,648],[2113,1454],[884,1298],[2111,3372]]){
    for(let i=0;i<3;i++)art.push(use('gull',x+i*41,y+(i===1?-24:-4),.69+random()*.41,-18+random()*29));
  }
  // Dotted routes terminate on the exact nautical nodes used by the engine.
  const seaRoads=board.seaPaths.map(chain=>'M'+chain.map(key=>water[key].join(' ')).join('L')).join(' ');
  art.push(layers(seaRoads,[[14,'#226683','opacity=".43"'],[8,'#d2f4df','stroke-dasharray="12 20"']]));
  for(const [id,[x,y]] of Object.entries(water)){
    art.push(dot(x,y,21,'#286481'),dot(x,y,16,mint),dot(x,y,11,'#388e92'));
  }
  const islands=[
    [355,91,'aj'],[638,99,'u'],[915,98,'k'],[1250,78,'g'],[912,440,'t'],
    [1677,788,'v'],[505,1174,'ac'],[1445,405,'h m'],[994,793,'p aa'],[337,757,'r ag'],
    [1776,642,'b'],[1608,1154,'x'],[2323,603,'a'],[2376,343,'c'],[2370,120,'d'],
    [1664,227,'f'],[1282,1164,'y'],[757,1165,'ab'],[2394,1153,'dock']
  ];
  for(const [i,[x,y,links]] of islands.entries()){
    const dock=links==='dock',k=dock?1.37:i>=12?1.03:.87;
    const d='M-134 8Q-113 -10 -111 -38T-60 -61Q-1 -95 29 -72Q72 -57 89 -52T115 -19Q149 7 120 16Q113 40 88 43Q51 75 5 63T-57 52Q-96 62 -134 8Z';
    art.push(group(x,y,k,layers(d,[[63,'#67d8c3','opacity=".22"'],[31,'#7ddac6'],[16,foam],[9,'#b69662']])+path(d,'#e3ca8c')+oval(0,-5,110,52,'#779952')));
    for(const id of links.split(' ')){
      const [u,v]=water[id],l=hypot(x-u,y-v),dx=(x-u)/l,dy=(y-v)/l;
      const jetty=`M${n(u+dx*22)} ${n(v+dy*22)}L${x} ${y}`;
      art.push(layers(jetty,[[25,umber],[20,'#d5a05c','stroke-dasharray="6 5"']]));
      for(let j=28;j<l-42;j+=29)for(const side of [-1,1])art.push(dot(u+j*dx+side*dy*13,v+j*dy-side*dx*13,4,'#543c2d'));
    }
    art.push(village(x,y,k,dock?'town':i>=7&&i<12?'light':i>=12?'hall':'shed'));
  }

  art.push(layers(coast,[[137,'#76ddcb','opacity=".18"'],[75,'#78cbb4'],[38,foam],[27,'#d9ba76']]),path(coast,'url(#meadow)'));
  art.push('<g clip-path="url(#mainland)">');
  for(let j=0;j<365;j++)art.push(oval(random()*1970,1450+random()*2473,random()*262+20,random()*112+19,pick(['#fff08b','#c2ce63','#54804e','#698646','#3f8162']),.16));
  for(let j=0;j<1140;j++){
    const x=random()*1930,y=1476+random()*2422;
    art.push(use('grass',x,y,.6+random()*.7));
    if(j%5===1)art.push(dot(x-8,y,4,pick([cream,'#e58243','#e8c551'])),dot(x+5,y+5,3,cream));
  }
  for(const [x,y,k] of [[692,1641,1.29],[1490,1635,1.48],[143,2468,1.43],[782,2257,1],[232,2970,1.27],[1086,2711,1.83],[1059,2983,1.15],[1649,3404,1.38],[1001,3797,1.51],[257,3744,2.24]])art.push(use('hill',x,y,k));
  for(const [x,y,k] of [[52,1640,1.18],[206,1616,.89],[577,1581,.76],[817,1577,.7],[8,2310,.93],[82,2606,.75],[49,2867,1.41],[152,2784,.88],[64,3018,1.17],[55,3281,1.23],[255,3279,1.18],[414,3254,.76],[556,3286,.86],[710,3237,.59],[147,3862,1.46],[459,3920,1.31],[695,3893,.65]])art.push(use('peak',x,y,k));
  for(const row of [[108,1643,190,43,21],[824,1588,172,38,20],[1092,1562,166,45,28],[1558,1574,165,75,23],[1853,1618,109,29,18],[318,1933,74,27,14],[799,1907,107,66,16],[1521,1840,80,124,25],[1871,2025,94,87,17],[33,2261,74,127,17],[608,2262,60,57,13],[1010,2164,89,42,14],[1781,2323,88,139,31],[892,2551,100,86,25],[166,2677,62,71,17],[61,2894,98,73,25],[1830,2764,94,89,21],[1154,2917,122,62,21],[47,3231,67,61,18],[299,3295,190,32,26],[666,3304,108,21,14],[1826,3322,67,124,24],[886,3510,110,24,14],[90,3691,107,85,18],[575,3776,154,64,31],[1320,3816,297,96,35]])art.push(grove(...row));
  art.push(layers(river,[[77,'#758e46'],[67,'#eacf8c'],[57,'#def2d2'],[48,'#62b8ad'],[32,'#448e9c'],[4,'#9ce1cb','stroke-dasharray="25 9 70 43"']]));
  // Fields, wood rails and small groups of grazing sheep.
  for(const [x,y] of [[490,2140],[448,2455],[1154,2872],[1348,2507],[789,3159],[1507,3175],[556,3537],[1004,3727],[1512,1709],[1473,2046]]){
    let fence=line('M-60 -23Q0 -12 80 -28M-60 -30Q0 -19 80 -35','#9a713b',4);
    for(let j=-3;j<5;j++)fence+=line(`M${j*20} ${-11-j*j*.5}v-20`,umber,4);
    art.push(group(x,y,1,fence));
    for(let j=0;j<5;j++)art.push(use('sheep',x+(j%3-1)*39+random()*16,y+16+(j>2?29:0)+random()*18,.81+random()*.27));
  }
  art.push('</g>');
  const town='M2185 1770Q2190 1684 2250 1676Q2334 1588 2474 1656T2560 1823Q2528 1890 2410 1874Q2285 1889 2185 1770Z';
  art.push(layers(town,[[52,'#75d2b2'],[23,foam],[14,'#e9c37f']]),path(town,'url(#meadow)'));
  art.push(grove(2484,1741,59,38,10,.75),grove(2320,1719,58,38,9,.76));
  // Visible roads and legal turn geometry share every endpoint and Bézier.
  const roads=[];
  for(const chain of board.paths)for(let i=1;i<chain.length;i++){
    const from=chain[i-1],to=chain[i],key=from+'-'+to;
    roads.push([key,`M${land[from].join(' ')}${board.bend[key]||'L'} ${land[to].join(' ')}`]);
  }
  const road=roads.map(r=>r[1]).join(' ');
  art.push(layers(road,[[44,'#655639','opacity=".34"'],[37,'#a17841'],[31,'#d9a461'],[23,'#f1ce8b'],[3,'#bf9049','stroke-dasharray="17 23" opacity=".65"']]));
  art.push(layers(roads.find(([id])=>id==='H-Wellington')[1],[[49,'#774831'],[42,'#b67e41'],[36,'#e5b470','stroke-dasharray="9 4"'],[3,'#935e37','stroke-dasharray="8 8"']]));
  for(const [id,a] of [['flood1',-41],['flood2',39],['flood3',51],['flood4',37]]){
    const [x,y]=land[id];
    let bridge=box(-36,-22,72,44,'#80552f');
    for(let j=-4;j<=4;j++)bridge+=box(j*8-3,-20,6,40,'#d39b56');
    for(let j=-1;j<2;j++)for(const s of [-1,1])bridge+=dot(j*33,s*21,5,'#724526');
    art.push(`<g transform="translate(${x} ${y}) rotate(${a})">${bridge}</g>`);
  }
  for(const [id,[x,y]] of Object.entries(land)){
    if(/^p\d/.test(id)){
      art.push(dot(x,y,21,'#b38147'),dot(x,y,17,'#f6d395'),dot(x,y,12,'#e7b768'));
      if(board.pathfinderMinimum[id])art.push(line(`M${x+20} ${y-4}v-39`,umber,4),path(`M${x+20} ${y-44}l25 7l-25 9Z`,sea));
    }else if(id.startsWith('rock')){
      art.push(group(x,y-19,.82,path('M-27 0L-22 -14L-7 -26L5 -17L21 -20L35 -3Z','#716c50')+path('M-27 0L-22 -14L-7 -26L-13 -12L-2 -10L-7 0Z','#b8b18b')));
    }else if(!id.startsWith('flood')){
      const kind=id==='Wellington'?'town':['C','G','D'].includes(id)?'hall':['E','F'].includes(id)?'shed':'house';
      if(id!=='start')art.push(village(x,y-14,id==='Wellington'?1.25:1.02,kind));
      art.push(dot(x,y+8,23,umber),dot(x,y+8,18,'#f6d395'),dot(x,y+8,12,'#d9a763'));
    }
  }
  return art.join('')+'</svg>';
}
