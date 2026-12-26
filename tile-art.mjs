// Square miniature illustrations. All coordinates and decoration are drawn here.
// The shared 160-unit viewBox also fits the small action list thumbnails.
const ink='#443c32',paper='#fff3d2',sea='#388a93',gold='#f7c456'
const path=(d,f,stroke='none',w=0)=>`<path d="${d}" fill="${f}" stroke="${stroke}" stroke-width="${w}"/>`
const line=(d,c=ink,w=2)=>path(d,'none',c,w)
const oval=(x,y,rx,ry,f)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`
const box=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const at=(x,y,k,body,flip=false)=>`<g transform="translate(${x} ${y}) scale(${flip?-k:k} ${k})">${body}</g>`
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const tree=(x,y,k=1)=>at(x,y,k,
  oval(2,0,18,4,'#647537')+box(-2,-40,5,40,'#655032')+
  path('M-18 -13Q-13 -19 -12 -38Q-10 -57 1 -65Q16 -60 15 -33L20 -19Q15 -9 -2 -8Z','#275239')+
  path('M-17 -16Q-22 -28 -13 -39Q-13 -69 2 -67Q13 -61 11 -48L5 -35Q4 -18 -17 -16','#608836')+
  path('M-10 -44Q-6 -71 4 -62L-2 -44L-13 -32Z','#a7bd51'))
const sheep=(x,y,k=1)=>at(x,y,k,
  oval(0,0,18,3,'#798543')+line('M-9 -12V0M7 -12V0',ink,4)+
  oval(0,-14,15,10,'#ded5ae')+oval(-1,-17,14,9,paper)+oval(15,-14,6,8,ink)+
  path('M13 -19L4 -24L7 -17H21L25 -23Z',ink)+oval(17,-15,1,1,paper))
const palettes={
  day:['#69bfd4','#ffe7aa','#699fa4','#598559','#b5c94e'],
  dawn:['#548da3','#fdd184','#837c88','#648159','#bcc157'],
  coast:['#429bb8','#c8eddb','#6b9a94','#558165','#bac65e'],
  mist:['#96b9b3','#fff2cc','#729398','#456f61','#a4bb6a']
}
function backdrop(weather,water){
  const [blue,glow,hill,dark,grass]=palettes[weather]
  return `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${blue}"/><stop offset="1" stop-color="${glow}"/></linearGradient></defs>`+
    box(0,0,160,94,'url(#sky)')+
    oval(119,34,18,18,'#fff2b7')+
    path('M-6 41Q-1 34 16 35Q20 24 34 28Q40 20 49 34Q57 32 67 41Z M82 24Q93 23 99 17Q111 17 114 23L134 26Z','#ffefcb')+
    path('M-1 79L21 57L32 59L63 26L79 51L96 49L121 74L162 43V114H-1Z',hill)+
    path('M37 54L63 26L79 51L66 45L62 49L56 42L51 49L48 46Z M136 62L161 43V58L156 54Z','#fff6dc')+
    path('M-4 68Q17 57 45 74Q88 104 164 62V112H-4Z',dark)+
    path('M-4 82Q39 65 68 87Q105 70 164 73V114H-4Z','#88a647')+
    box(0,94,160,70,grass)+
    (water?box(0,91,160,69,sea)+path('M-3 122Q42 111 88 121L165 111V166H-3Z','#66b7b6')+
      line('M1 98L29 97M6 109H53M90 142H109M116 136H135M42 145H69M143 110H164M24 133H44M8 140H19','#c4e9d5',2):
      path('M-6 154Q20 121 86 127L173 116V164H-6Z','#8ba638')+
      path('M51 114Q109 130 50 163H117Q139 132 68 114Z','#efd092'))+
    line('M6 97L36 91M124 85L145 82','#dfe9a1',2)
}
const roofs={
  red:['#c84e33','#923926','#813529'],jade:['#378374','#1b5453','#185451'],
  blue:['#446075','#283f56','#3a4a57'],gold:['#d99635','#9a4c2e','#7c472b'],
  pine:['#547140','#344e35','#2c4539'],plum:['#974a4a','#713839','#693133']
}
function windowPane(x,y){
  return at(x,y,1,box(-6,-8,12,17,'#795441')+box(-4,-6,8,12,'#395559')+
    line('M0 -6V6M-4 -1H4','#f1ce85',1.5)+line('M-7 8H7',paper,2))
}
function tower(){
  return box(13,-88,30,48,'#693e30')+box(15,-87,26,44,'#ffe2a0')+
    path('M9 -84L28 -111L47 -84Z','#2f5652',ink,2)+line('M28 -110V-123')+
    path('M29 -123L49 -119L29 -113Z','#c8482e')+
    oval(28,-69,11,11,ink)+oval(28,-69,9,9,paper)+line('M28 -75V-69L34 -68')
}
// The coordinate origin is the sill at the left of the front elevation.
function house(x,y,k,colour,style='',flip=false){
  const [top,edge,trim]=roofs[colour]
  const high=style==='barn',shop=style==='shop',hall=style==='hall',work=style==='mill'
  const gable=high?'M0 -42L10 -69L28 -81L46 -69L56 -42':'M0 -42L28 -68L56 -42'
  const roof=high?'M28 -81L88 -94L106 -81L121 -56L56 -42L46 -69Z':'M28 -68L90 -82L121 -56L56 -42Z'
  const signals=style==='flag'?line('M80 -76V-101',ink,2)+path('M81 -101L108 -96L81 -89Z','#d1492c'):''
  const stack=work?box(80,-108,13,47,'#844635')+box(78,-109,17,6,'#4d392f')+
    path('M87 -112Q71 -119 82 -125Q75 -132 59 -125Q63 -145 83 -137Q104 -127 87 -112','#fff6d9'):
    !hall&&!shop?box(76,-91,10,25,'#8d4633')+box(74,-92,14,5,ink):''
  return at(x,y,k,
    oval(55,-6,68,10,'#536539')+stack+signals+
    path('M54 0L116 -13V-57L54 -45Z','#c88f55',ink,2)+
    path('M54 -30L116 -45V-57L54 -45Z','#95623d')+
    repeat(3,i=>at(70+16*i,-22-i*3.6,.91,windowPane(0,0)))+
    path(gable+'V0H0Z',high?'#b6462d':paper,ink,2)+
    line('M3 -42H53M4 -40V-2M52 -40V-2',high?paper:trim,3)+
    path(roof,top,ink,2)+
    path(high?'M46 -69L106 -81L121 -56L56 -42Z':'M43 -55L104 -69L121 -56L56 -42Z',edge)+
    repeat(5,i=>line(high?`M${36+11*i} ${-82-i*2.3}l18 13l11 25`:`M${35+11*i} ${-69-i*2.5}l28 24`,top,1.6))+
    line('M56 -42L121 -56',ink,4)+line(gable,trim,6)+line(gable,'#ffe0a0',2)+
    (hall?tower():oval(28,high?-57:-52,6,6,trim)+oval(28,high?-57:-52,3,3,gold))+
    (high?box(9,-39,38,39,'#6c362d')+line('M10 -36L45 -2M45 -36L10 -2M28 -38V0',paper,3):
      box(18,-31,20,31,trim,2)+box(21,-28,14,28,'#393a31')+oval(32,-12,1.4,1.4,gold)+
      windowPane(10,-21)+windowPane(46,-21))+
    (shop||hall||work?path('M-1 -36H57L63 -23H-7Z',shop?top:edge,ink,2)+
      (shop?repeat(4,i=>path(`M${2+i*15} -35h7l2 13h-9Z`,paper)):'')+
      line('M-3 -22V2M59 -22V2','#75402a',3)+line('M-7 -22H63',paper,3):'')+
    line('M-2 1L57 1L118 -12','#5a4731',3),flip)
}
function ship(x,y,k){
  return at(x,y,k,
    line('M1 -4V-91','#74462b',3)+
    path('M-1 -85Q-32 -60 -34 -28L-1 -26Z',paper,'#765334',2)+
    path('M5 -70L33 -21L5 -23Z','#f3d287','#765334',2)+
    path('M0 -89L24 -83L1 -77Z','#c63a2b')+
    path('M-39 -19Q0 -14 39 -19L24 -2H-20Z','#81402b',ink,3)+
    line('M-31 -14Q-5 -9 32 -14',gold,3)+line('M-27 0H31',paper,2))
}
function beacon(x,y,k){
  return at(x,y,k,
    path('M-15 0L-8 -76H9L18 0Z',paper,ink,2)+
    path('M-12 -47H12L15 -30H-13ZM-8 -73H8L11 -62H-10Z','#bf482d')+
    box(-11,-92,22,19,ink,2)+box(-8,-90,16,13,gold)+
    path('M-15 -92L0 -106L15 -92Z','#c6482b',ink,2)+
    box(-5,-16,10,16,'#32483e',3)+line('M-18 -74H18',ink,3))
}
const pier=()=>path('M5 127L5 87L121 89L153 116L116 135Z','#c28a54',ink,3)+
  line('M5 127L116 135L153 116M15 124V138M110 130V144M139 119V130','#70462e',6)
const rail=(x,y)=>at(x,y,1,line('M-5 -12H40M-5 -5H40M4 -17V0M31 -17V0','#764e32',4)+
  line('M-5 -14H40M-5 -6H40','#efbb73',1.6))
const flowers=(x,y)=>at(x,y,1,repeat(5,i=>oval(7*i,[-3,-8,-2,-9,-5][i],2.5,2.5,i%2?paper:'#eb5a38')))
const crate=(x,y,k=1)=>at(x,y,k,box(0,-22,23,22,'#75472f')+box(2,-20,19,18,'#d78d43')+
  line('M3 -19L20 -3M3 -3L20 -19','#ffe5a8',2))
const stone=(x,y,k=1)=>at(x,y,k,
  path('M-25 -3L-32 -22L-20 -43L7 -51L25 -38L32 -13L20 0Z','#64544f',ink,2)+
  path('M-31 -22L-19 -42L7 -50L18 -37L-9 -24Z','#bda583')+
  path('M-31 -22L-9 -24L6 -3L-24 -5Z','#8b7771')+
  path('M-9 -24L18 -37L12 -20L6 -4Z','#998675'))
const cliff=()=>path('M-5 100V3L55 1L65 18L50 41L55 58L33 74L22 98Z','#60544a')+
  path('M-4 0H48L15 46L0 108ZM11 94L29 48L53 22L44 57Z','#907553')+
  path('M0 0H68L54 19L26 16L0 40Z','#89a545')
const pennant=()=>line('M22 125V52',ink,3)+path('M24 52H60L51 64L60 76H24Z','#c44632',paper,2)+
  line('M34 58V70M43 58V70',paper,4)
const barn=(x,y,k,colour='red',flip=false)=>house(x,y,k,colour,'barn',flip)
const scenes={
  A:()=>tree(136,113,1.2)+house(29,132,.94,'red','hall')+rail(4,139)+flowers(103,150),
  B:()=>ship(133,96,.67)+pier()+beacon(31,116,.98)+house(50,123,.72,'jade','flag'),
  B2:()=>ship(135,95,.55)+pier()+beacon(107,119,1.05)+house(35,121,.64,'red','shop')+pennant(),
  C:()=>tree(27,112,1.3)+house(140,128,.98,'jade','shop',true)+crate(12,139)+crate(31,145,.83),
  C2:()=>tree(144,109,1.4)+house(37,127,.88,'plum','shop')+crate(93,138)+crate(113,137)+crate(100,119,.8)+pennant(),
  D:()=>house(128,128,.88,'gold','mill',true)+tree(16,113,.63)+crate(16,131)+crate(35,137)+rail(106,141),
  E:()=>tree(29,106,1.18)+barn(40,118,.89)+sheep(106,131,1.02)+sheep(57,146,1.12)+flowers(8,147),
  F:()=>house(127,118,.77,'red','shop',true)+sheep(115,134,1.2)+sheep(64,134,.86)+rail(8,138)+rail(106,150),
  G:()=>pier()+house(16,114,.65,'blue')+ship(105,139,1.24)+crate(22,137,.91),
  G2:()=>pier()+ship(67,126,1.16)+ship(125,142,.75)+pennant(),
  H:()=>tree(125,103,1.23)+house(16,117,.86,'red','flag')+stone(133,138,.63)+sheep(75,143,1.18)+rail(3,140),
  H2:()=>house(142,119,.83,'blue','hall',true)+stone(65,134,.55)+stone(39,143,.43)+pennant(),
  '1a':()=>tree(40,113,1.45)+house(58,125,.7,'red')+rail(4,139)+sheep(107,147,.94),
  '1b':()=>tree(121,113,1.53)+house(14,121,.75,'pine','flag')+flowers(28,146)+rail(103,136),
  '2a':()=>house(23,127,.96,'gold','shop')+rail(112,139)+tree(8,139,.8),
  '2b':()=>tree(107,103,1.37)+house(125,124,.84,'red','flag',true)+rail(24,133)+flowers(109,147),
  '3a':()=>barn(145,121,.94,'jade',true)+sheep(81,148,1.19)+sheep(36,130,.9)+rail(116,147),
  '3b':()=>barn(15,122,.86,'gold')+crate(117,130)+sheep(102,149,1.2)+sheep(49,137,1.02),
  '4a':()=>tree(12,110,1.25)+house(143,126,.91,'blue','hall',true)+rail(5,133)+rail(116,145),
  '4b':()=>tree(131,107,1.18)+house(14,116,.84,'plum','shop')+repeat(3,i=>sheep(34+i*42,132+i*4,1)),
  '5a':()=>pier()+house(135,118,.8,'gold','flag',true)+ship(43,137,.84),
  '5b':()=>pier()+barn(28,123,.93,'blue')+crate(103,134)+crate(123,136)+crate(115,115),
  '6a':()=>cliff()+house(48,118,.8,'red','flag')+stone(38,141,.81)+stone(80,148,.48),
  '6b':()=>tree(143,106,1.14)+house(16,119,.9,'gold','mill')+sheep(54,145,1.21)+crate(103,139),
  '7a':()=>ship(130,106,.85)+pier()+barn(10,123,.69,'pine')+sheep(77,135,1.06),
  '7b':()=>tree(141,104,1.14)+barn(129,109,.78,'red',true)+sheep(66,148,1.96)+flowers(112,149),
  '8a':()=>tree(25,112,1.2)+house(38,124,.9,'jade','hall')+crate(90,142,.86)+crate(112,138,1.06),
  '8b':()=>house(135,115,.85,'red','shop',true)+rail(5,131)+house(14,140,.58,'blue','flag')+flowers(111,144),
  '9a':()=>cliff()+house(49,120,.8,'gold','hall')+stone(40,139,.65)+crate(87,141)+crate(110,138),
  '9b':()=>house(138,117,.75,'pine','flag',true)+house(15,139,.88,'red','hall')+tree(140,146,1),
  '10a':()=>pier()+barn(16,111,.72,'blue')+barn(62,130,.76,'red')+sheep(46,137,1.18),
  '10b':()=>beacon(134,100,.81)+pier()+house(20,111,.74,'plum')+ship(84,144,1.13)+crate(13,139),
  rock:()=>cliff()+stone(28,132,.8)+stone(77,117,1.18)+stone(117,145,.8)+stone(56,147,.59)+
    stone(89,48,.42)+line('M78 38L69 27M83 24L77 17M111 59L99 45','#fff2c5',3),
  flood:()=>tree(27,91,1)+tree(136,101,.91)+
    line('M0 78L61 86L77 116M12 82V141M46 89V121M164 71L114 79L95 97M143 78V122M117 84V134','#634534',9)+
    line('M0 75L60 82L76 107M104 87L115 76L161 68','#cb8d53',5)+
    path('M0 99Q17 86 38 104T77 99T120 100T170 97V164H0Z','#327c98')+
    repeat(3,i=>at(i*9-14,102+i*21,1,line('M0 0Q12 -14 28 0T56 0T84 0T112 0T140 0T168 0',i===1?'#89d5cc':paper,5)))
}

const jobs={
  shepherd:['#a1bbc1','#f2c18d','#b45531','#426342','#9e3f2a'],
  shearer:['#dfb658','#b7744d','#472e24','#40687a','#8f3228'],
  sailor:['#669eae','#d99666','#522e22','#275166','#bc4130'],
  craftsman:['#bb8544','#dd9f6d','#512f25','#98452c','#334e50']
}
function portrait(key){
  const [sky,skin,hair,shirt,scarf]=jobs[key]
  const cap={
    shepherd:path('M49 64L55 28Q64 16 77 23Q95 18 99 29L110 60Z','#d6a349',ink,3)+
      path('M49 56L53 42Q73 50 105 42L109 57Z','#704035')+
      path('M19 61Q21 44 52 53Q88 60 116 51Q143 47 132 63Q87 74 19 61','#f0cc81',ink,3),
    shearer:path('M39 61Q32 36 52 28Q75 18 101 40L111 63Z','#ba4231',ink,3)+
      path('M43 44L29 27Q26 40 32 50L16 57L41 59Z','#a33328',ink,2)+
      line('M46 46Q67 28 99 49','#f8c685',3),
    sailor:path('M41 52Q13 38 47 23Q78 3 111 29Q128 40 107 54Z',paper,ink,3)+
      box(39,44,71,15,'#253e53',5)+path('M43 53H113Q92 70 47 63Z','#192f3a')+
      oval(77,43,8,8,'#b57732')+oval(77,43,5,5,gold),
    craftsman:path('M34 57Q28 37 47 30Q81 17 111 50L109 61Z','#594836',ink,3)+
      path('M41 43Q65 20 101 43L76 38Z','#9d7750')+
      path('M52 54Q131 41 119 57L110 64L63 61Z','#90653e',ink,3)
  }[key]
  const feature={
    shepherd:oval(46,89,8,10,hair)+oval(44,99,8,8,hair)+oval(47,109,7,8,hair)+line('M40 113L53 111','#dc6035',4),
    shearer:repeat(6,i=>oval(43+i*11,54-(i%2)*3,10,10,hair))+oval(48,83,4,4,gold),
    sailor:path('M48 79Q52 95 78 86Q97 95 106 77Q103 111 78 115Q55 110 48 79Z',hair)+
      line('M71 96Q78 100 86 96','#edb285',2),
    craftsman:path('M54 95Q66 81 79 87Q95 82 101 95Q84 91 78 89Q66 96 54 95Z',hair)
  }[key]
  const tool={
    shepherd:line('M129 153V82Q128 61 140 65Q154 69 142 85','#673d25',9)+
      line('M127 150V82Q126 65 140 66Q148 69 143 78','#e2ad54',3),
    craftsman:line('M131 158L126 86','#542e22',13)+line('M131 158L126 86','#dea153',7)+
      path('M106 81L112 70L134 68L148 77L147 93L118 96L111 91Z','#244854',ink,3)+
      path('M106 81L112 70L134 68L147 76L116 81Z','#b7cdd2')+box(138,76,10,15,'#849ba5'),
    sailor:line('M133 163V79','#18384a',7)+oval(133,75,10,10,'#18384a')+oval(133,75,5,5,gold)+
      line('M116 95H150M111 110Q134 147 153 106','#18384a',6)+
      path('M106 102L108 119L120 107ZM157 98L145 105L156 116Z','#18384a')+
      line('M133 84V121','#b5dbd7',2),
    shearer:path('M125 113L111 67Q132 76 133 108L148 72Q156 96 134 115Z','#ecedda',ink,3)+
      line('M131 109L115 137Q114 151 133 151Q151 149 145 132L131 109','#364249',6)+oval(131,109,4,4,gold)
  }[key]
  return box(0,0,160,160,sky)+oval(73,82,63,65,'#ffdf90')+
    path('M11 164L18 135Q24 116 60 111L95 109Q126 112 135 136L150 164Z',shirt,ink,3)+
    path('M45 117L60 109L57 96H94L93 111L112 117L81 144Z',skin,ink,2)+
    path('M46 111Q77 133 104 108L110 119L81 145L38 119Z',scarf,ink,2)+
    (key==='craftsman'?line('M35 119L56 167M100 161L119 119','#daa65e',10):'')+
    (key==='sailor'?line('M35 119L74 157M80 157L116 118',paper,6):'')+
    path('M42 94Q23 28 73 31Q124 28 106 94L95 73L54 77Z',hair,ink,3)+
    oval(45,76,9,11,skin)+oval(105,76,9,11,skin)+
    path('M44 63Q75 24 106 60L104 84Q100 109 77 111Q48 109 46 80Z',skin,ink,2)+
    oval(58,82,8,4,'#d37b59')+oval(95,81,7,4,'#d37b59')+
    line('M55 66L65 64M87 64L96 66',hair,3)+oval(62,73,2.7,3.8,ink)+oval(90,72,2.7,3.8,ink)+
    line('M78 73L81 82L76 83','#925138',2)+line('M68 91Q76 99 86 91','#693c2a',2.6)+
    feature+cap+tool
}
export function tileSVG(key){
  const worker=Object.hasOwn(jobs,key)
  if(!worker&&!Object.hasOwn(scenes,key))throw new RangeError('Unknown illustrated tile '+key)
  const water=['B','B2','G','G2','5a','5b','7a','10a','10b','flood'].includes(key)
  const weather=key==='flood'||key==='rock'?'mist':water?'coast':/b$|2$|^D$|^H$/.test(key)?'dawn':'day'
  const art=worker?portrait(key):backdrop(weather,water)+scenes[key]()
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="320" height="320" stroke-linecap="round" stroke-linejoin="round">
    <defs><clipPath id="tile"><rect x="3" y="3" width="154" height="154" rx="14"/></clipPath></defs>
    <g clip-path="url(#tile)">${art}</g>
    <rect x="3" y="3" width="154" height="154" rx="14" fill="none" stroke="#5e492e" stroke-width="5"/>
    <rect x="6" y="6" width="148" height="148" rx="11" fill="none" stroke="#ffe4aa" stroke-width="4"/>
  </svg>`
}
