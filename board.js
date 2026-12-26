/* Design reference, measured by eye on the supplied board. The coordinate system
   is a scaled preview. Multiply x by 3606/2592 and y by 5408/3887 for source pixels.
   Lines are connections. Curved road geometry and tile placement are independent.
   Letters identify fixed printed spaces, even when the neutral tiles are shuffled. */
export const boardTrace = {
  size:[2592,3887],
  sourceSize:[3606,5408],
  land:{
    start:[60,3466], A:[385,3495], B:[1470,3390], C:[1610,2784], D:[625,2760],
    E:[430,2320], F:[375,1720], G:[1394,2170], H:[1775,1735], Wellington:[2390,1750],
    rock1:[610,3360], rock2:[796,3325], rock3:[1040,3028], rock4:[858,3039], rock5:[685,3045],
    flood1:[150,1808], flood2:[625,1970], flood3:[780,2165], flood4:[930,2337],
    p01:[1052,3385], p02:[770,3616], p03:[1180,3640], p04:[1664,3062], p05:[1300,3135],
    p06:[1298,2744], p07:[980,2736], p08:[456,3002], p09:[201,2865], p10:[275,2600],
    p11:[690,2490], p12:[165,2110], p13:[412,2025], p14:[674,1726], p15:[950,1815],
    p16:[1122,2060], p17:[1212,2459], p18:[1570,2464], p19:[1380,1800], p20:[1646,1982]
  },
  pathfinderMinimum:{p03:2,p04:7,p12:4,p14:2},
  // Adjacent entries within each chain define forward edges. Follow shared IDs at junctions.
  paths:[
    ['start','A'],
    ['A','rock1','rock2','p01','B'],['A','p02','p03','B'],
    ['B','p04','C'],['B','p05','rock3'],['C','rock3'],
    ['rock3','rock4','rock5','p08','p09','D'],['C','p06','p07','D'],
    ['D','p10','E'],['D','p11','E'],['E','p12','flood1','F'],['E','p13','F'],
    ['F','p14','p15','p16','G'],['F','flood2','flood3','flood4','p17','p18','G'],
    ['G','p19','H'],['G','p20','H'],['H','Wellington']
  ],
  // Source drawing controls for a more legible overlay. No step costs belong here.
  bend:{
    'A-rock1':'Q500 3405','rock1-rock2':'Q708 3314','p01-B':'Q1264 3502',
    'A-p02':'Q560 3610','p03-B':'Q1366 3540','B-p04':'Q1670 3244',
    'B-p05':'Q1417 3218','p05-rock3':'Q1200 3060','C-rock3':'Q1360 2930',
    'C-p06':'Q1518 2730','p08-p09':'Q241 2975','p09-D':'Q256 2740',
    'D-p10':'Q425 2695','p10-E':'Q254 2480','D-p11':'Q714 2614',
    'p11-E':'Q658 2370','E-p12':'Q236 2280','p12-flood1':'Q79 1965',
    'flood1-F':'Q216 1734','E-p13':'Q383 2170','F-p14':'Q536 1662',
    'p14-p15':'Q853 1735','p15-p16':'Q1055 1977','p16-G':'Q1246 2112',
    'flood4-p17':'Q1075 2475','p17-p18':'Q1484 2591','p18-G':'Q1513 2252',
    'G-p19':'Q1358 1990','p19-H':'Q1600 1716','G-p20':'Q1525 2132',
    'p20-H':'Q1779 1864','H-Wellington':'C2002 1676 2037 1842'
  },
  // A common logical departure point with four visual berths. Check any return
  // to the dock against the edition's rulings before treating it as a normal move.
  berths:[[2343,968],[2410,968],[2477,968],[2543,968]],
  water:{
    dock:[2394,951],a:[2143,726],b:[1958,647],c:[2166,344],d:[2164,97],
    e:[1911,78],f:[1665,69],g:[1454,70],h:[1445,227],i:[1234,261],j:[1070,202],
    k:[915,277],l:[1863,428],m:[1445,585],n:[1269,671],o:[1164,545],p:[996,615],
    q:[705,698],r:[505,757],s:[552,540],t:[733,440],u:[638,275],v:[1835,808],
    w:[1830,1007],x:[1607,991],y:[1282,988],z:[1097,1143],aa:[998,980],
    ab:[755,989],ac:[505,1008],ad:[650,855],ae:[209,1115],af:[168,932],
    ag:[146,757],ah:[164,569],ai:[373,421],aj:[355,272]
  },
  seaPaths:[
    ['dock','a','b','c','d','e','f','g','h','i','j','k'],
    ['d','l','m','n','o','p','q','r','s','t','u'],
    ['b','v','w','x','y','z','aa','ab','ac','ad','q'],
    ['ac','ae','af','ag','ah','ai','aj']
  ],
  // A harbour can have two approaches. They share one upgrade, never a shortcut.
  harbours:{
    small:[['g'],['k'],['t'],['u'],['v'],['ac'],['aj']],
    medium:[['b'],['x'],['h','m'],['p','aa'],['r','ag']],
    largeSheep:{a:5,c:7,y:13,ab:23},
    largeWool:{d:11,f:16}
  },
  resetAfterUpgrade:['k','u','aj'],
  localSheepPosts:[0,1,3,6,9,12,15,18,21],
  localWoolPosts:[5,9,13]
};
