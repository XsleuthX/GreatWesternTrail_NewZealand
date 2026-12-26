import * as T from 'three';

// All scenery is built in board metres. A batch needs one draw call per primitive
// shape, independent of the number of cottages, sheep, trees or fence rails.
export function workshop() {
  const shapes = {
    box:new T.BoxGeometry(), stone:new T.DodecahedronGeometry(.54),
    leaf:new T.IcosahedronGeometry(.57), ball:new T.IcosahedronGeometry(.52,1),
    round:new T.CylinderGeometry(.5,.5,1,12), pole:new T.CylinderGeometry(.44,.5,1,6),
    cone:new T.ConeGeometry(.55,1,8), peak:new T.ConeGeometry(.58,1,5),
    blade:new T.ConeGeometry(.52,1,3)
  };
  const material=new T.MeshLambertMaterial();
  const tmp=new T.Object3D(), up=new T.Vector3(0,1,0);
  const colors=new Map();
  function batch() {
    const groups={}, basis=new T.Matrix4();
    function stamp(kind,color) {
      tmp.updateMatrix();
      const mat=tmp.matrix.clone().premultiply(basis);
      if(!colors.has(color)) colors.set(color,new T.Color(color));
      (groups[kind]??=[]).push(mat,colors.get(color));
    }
    function put(kind,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      tmp.position.set(x,y,z); tmp.scale.set(w,h,d); tmp.rotation.set(rx,ry,rz,'YXZ');
      stamp(kind,color);
    }
    function beam(color,A,B,r,kind='pole'){
      const a=new T.Vector3(...A), b=new T.Vector3(...B);
      tmp.position.lerpVectors(a,b,.5);
      tmp.scale.set(r,a.distanceTo(b),r);
      tmp.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
      stamp(kind,color);
    }
    function at(x,y,z,yaw=0,s=1){
      basis.makeRotationY(yaw).scale(new T.Vector3(s,s,s)).setPosition(x,y,z);
    }
    function finish(parent) {
      for(const [kind,items] of Object.entries(groups)){
        const mesh=new T.InstancedMesh(shapes[kind],material,items.length/2);
        for(let i=0;i<items.length;i+=2) {
          mesh.setMatrixAt(i/2,items[i]); mesh.setColorAt(i/2,items[i+1]);
        }
        mesh.computeBoundingSphere();
        parent.add(mesh);
      }
      return parent;
    }
    return {put,beam,at,finish};
  }
  return {batch,dispose(){Object.values(shapes).forEach(g=>g.dispose());material.dispose()}};
}

export function releaseBatch(group) {
  group.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
  group.clear();
}

const cream='#ffe8ba', ivory='#fff4d5', pine='#32635b', timber='#66412d', black='#28212a', iron='#394456';
// Neutral C and G have classical facades and a flat parapet. The banking hall
// is distinguished from the exchange by its sandstone pediment and columns.
function civicHall({put:P},tile) {
  const large=tile==='C',w=large?1.67:1.056,h=large?1.078:1.158;
  const stone=large?'#caa16f':'#ecdcb6',line=large?'#fae5b8':ivory;
  P('box',stone,0,h*.5,0,w,h,.91);
  P('box','#88735c',0,.032,0,w+.136,.131,1.02);
  P('box','#747670',0,h,0,w+.026,.111,.903);
  for(const y of [.128,h*.556,h-.082,h+.056])P('box',line,0,y,0,w+.081,.057,.982);
  P('box',iron,0,h+.089,0,w-.067,.018,.854);
  for(const s of [-1,1]) {
    P('box',stone,s*(w*.5-.031),h+.117,0,.088,.112,.96);
    P('box',line,0,h+.117,s*.435,w,.109,.088);
    P('box',line,s*(w*.5-.036),h/2,.48,.099,h,.122);
    for(let i=0;i<(large?2:1);i++)for(const y of [.354,.808]){
      const u=s*(.31+i*.284);
      P('box','#704634',u,y,.468,.163,.292,.035);
      P('box','#38535e',u,y,.489,.117,.252,.027);
      P('box',line,u,y+.15,.496,.183,.034,.085);
      P('box',line,u,y,.514,.123,.016,.022);
    }
    for(const z of [-.24,0,.24])for(const y of [.354,.808]){
      P('box',iron,s*(w*.5),y,z,.058,.226,.104);
    }
    P('round',line,s*.191,.604,.583,.098,1.095,.098);
    P('box',stone,s*.191,.193,.583,.131,.191,.131);
    P('box',line,s*.191,1.087,.583,.153,.07,.145);
    if(!large) P('box',line,s*.24,1.248,.557,.551,.077,.241,0,0,-s*.44);
    P('box',stone,s*.315,1.26,-.18,.146,.294,.167);
    P('box',ivory,s*.315,1.42,-.18,.162,.053,.199);
  }
  P('box',timber,0,.293,.476,.218,.481,.079);
  P('box',ivory,0,.601,.592,.547,.072,.214);
  P('box',line,0,1.133,.579,large ? .58 : 1.05,.095,.244);
  P('box','#a88e6b',0,.111,.623,.607,.17,.427);
  P('box',stone,0,.06,.828,.701,.083,.184);
}
export function cottage({put:P,beam},tile,owner,roofOverride) {
  if(!owner&&(tile==='C'||tile==='G'))return civicHall({put:P},tile);
  const roofs={A:'#c44f30',B:'#b83f29',D:'#a82f2c',E:'#737770',F:'#9a9386',H:'#3d5158',Wellington:'#49586b'};
  const roof=roofOverride||owner||roofs[tile]||'#ad5131', barn=tile==='F', town=tile==='Wellington';
  const upper=town||(!roofOverride&&(tile==='B'||tile==='D'));
  const walls=barn?'#ab683c':town?'#e6ceb1':tile==='B'?'#efbc63':tile==='D'?ivory:'#f5dfa9';
  const trim=barn?cream:tile==='B'||tile==='E'?'#883e2c':pine, h=upper?1.103:.74;
  P('box','#756755',0,.025,0,1.55,.18,.96);
  P('box',walls,0,h/2+.05,0,1.49,h,.9);
  // Pitched metal roof, bargeboards and ridge cap.
  for (const side of [-1,1]){
    P('box',roof,0,h+.205,side*.277,1.72,.078,.688,.59*side);
    P('box',cream,0,h-.01,side*.555,1.73,.063,.06);
    for(const x of [-.84,.84]) P('box',cream,x,h+.18,side*.277,.055,.08,.68,.59*side);
    for(let i=-4;i<=4;i++) P('box',roof,i*.174,h+.25,side*.28,.016,.022,.644,.59*side);
    P('box',walls,side*.733,h+.104,0,.025,.49,.49,Math.PI/4);
    P('box',trim,side*.75,h-.297,0,.035,.30,.23);
    P('box','#a0c6bf',side*.775,h-.30,0,.02,.236,.167);
  }
  P('pole',cream,0,h+.418,0,.05,1.75,.05,0,0,Math.PI/2);
  P('box','#9d5139',-.49,h+.38,-.145,.145,.55,.145);
  P('box','#dda274',-.49,h+.65,-.145,.179,.07,.179);
  P('box','#9c6643',0,.085,.606,1.6,.09,.395);
  P('box','#b99365',0,.044,.862,.67,.083,.165);
  P('box',trim,0,.361,.461,.285,.524,.036);
  P('box',timber,0,.356,.487,.21,.484,.027);
  P('box',cream,0,.471,.508,.16,.142,.018);
  P('ball','#efbf49',.075,.315,.51,.04,.04,.04);
  for(const side of [-1,1]){
    const x=side*.451;
    for(const y of upper?[.399,.871]:[.399]){
      P('box',trim,x,y,.469,.32,.319,.042);
      P('box','#698995',x,y,.494,.244,.258,.014);
      P('box',ivory,x,y,.51,.015,.252,.013);
      P('box',ivory,x,y,.51,.244,.02,.013);
      P('box',ivory,x,y-.154,.515,.34,.034,.073);
    }
    P('box',ivory,side*.727,.374,.755,.044,.582,.044);
    P('box',trim,side*.727,.176,.755,.068,.151,.068);
    beam(cream,[side*.727,.472,.756],[side*.584,.635,.756],.031);
  }
  P('box',roof,0,.679,.627,1.63,.049,.476,.232);
  P('box',ivory,0,.623,.855,1.634,.055,.034);
  if(tile==='A'||tile==='H'||owner){
    P('pole',timber,.665,h+.51,0,.035,.72,.035);
    P('box',owner||roof, .81,h+.788,0,.303,.163,.029);
    P('box',cream,.806,h+.729,.016,.30,.027,.015);
  }
  if(town){
    P('box',cream,.41,h+.475,0,.44,.546,.41);
    P('cone',roof,.41,h+.914,0,.674,.425,.674);
    P('round',iron,.41,h+.571,.216,.197,.04,.197,Math.PI/2);
    P('round',ivory,.41,h+.571,.237,.15,.014,.15,Math.PI/2);
    P('box',iron,.41,h+.599,.249,.017,.075,.01);
  }
  if(barn){
    P('box',timber,0,.365,.532,.642,.526,.052);
    for(const s of [-1,1]){
      beam(cream,[-.281*s,.161,.563],[.281*s,.567,.563],.046,'box');
      for(let j=0;j<3;j++)P('box',timber,.76*s,.273,j*.239-.207,.049,.541,.046);
    }
  }
  if((tile==='B'||tile==='D')&&!roofOverride){
    P('box',walls,0,.922,.52,.526,.531,.234);
    P('box',walls,0,1.174,.568,.372,.372,.094,0,0,PI/4);
    for(const s of [-1,1]){
      P('box',roof,s*.16,1.286,.324,.439,.061,.976,0,0,-s*.666);
      P('box',cream,s*.16,1.269,.817,.448,.052,.037,0,0,-s*.666);
      P('box',trim,s*.095,.919,.644,.128,.226,.031);
      if(tile==='D'){
        P('box',walls,s*.829,.327,0,.37,.654,.784);
        P('box',roof,s*.871,.756,0,.588,.052,.923,0,0,-s*.391);
        P('box',trim,s*.906,.417,.429,.112,.223,.051);
      }else{
        P('box',cream,s*.647,.907,.662,.037,.466,.037);
        P('box',roof,s*.486,.773,.63,.578,.055,.434,.181);
      }
    }
  }else if(tile==='H'&&!roofOverride){
    P('box','#be7a48',-.789,.336,.125,.56,.652,.824);
    P('box',iron,-.789,.68,.125,.677,.079,.885,.15);
    P('box',cream,-.821,.586,.576,.577,.121,.038);
    P('box',pine,-.821,.305,.576,.311,.302,.04);
  }else if(tile==='E'){
    for(let i=0;i<6;i++)P('stone','#558547',i*.366-.934,.11,.764,.283,.287,.256);
  }
  for(const x of [-.855,.891]){
    P('round','#995c36',x,.149,.51,.219,.303,.219);
    P('round',timber,x,.235,.51,.234,.028,.234);
    P('round',timber,x,.059,.51,.234,.028,.234);
  }
}

export function sheep({put:P},dog=false){
  const fleece=dog?iron:'#fff2d1',face=dog?black:'#574036';
  P('stone',fleece,0,.169,0,.346,.213,.196);
  P('stone',dog?ivory:fleece,.094,.191,0,.196,.21,.19);
  P('stone',fleece,-.085,.177,0,.226,.211,.208);
  P('stone',face,.172,.222,0,.153,.144,.127,0,0,-.39);
  P('stone',fleece,.142,.27,0,.112,.065,.125);
  P('stone',dog?ivory:fleece,-.173,.175,0,.079,.086,.072);
  for (const s of [-1,1]){
    P('leaf',face,.136,.237,s*.066,.05,.05,.107,-.42*s);
    if(dog) P('peak',black,.134,.31,s*.04,.06,.104,.07);
    for(const x of [-.093,.096])P('pole',face,x,.066,s*.048,.035,.13,.034);
  }
}

export function rider(make,color) {
  const actor=new T.Group(), rider=new T.Group(), legs=[];
  actor.add(rider);
  const b=make(), {put:P,beam}=b;
  const coat='#9f4d24',mane='#45291f', boots='#39282c',pants='#e2b57d',skin='#e5a269';
  P('ball',coat,0,.393,0,.607,.29,.251);
  P('ball',coat,-.186,.401,0,.301,.30,.294);
  P('ball',coat,.164,.413,0,.269,.276,.235);
  P('stone',coat,.24,.526,0,.18,.398,.184,0,0,-.502);
  P('stone',mane,.168,.562,0,.108,.335,.166,0,0,-.485);
  P('ball',coat,.357,.665,0,.289,.153,.15,0,0,-.449);
  P('ball','#d98953',.459,.607,0,.113,.097,.13,0,0,-.421);
  P('stone',cream,.412,.673,0,.14,.072,.031,0,0,-.44);
  P('stone',mane,-.347,.324,0,.104,.366,.109,0,0,-.431);
  P('stone',mane,-.414,.186,0,.097,.175,.125,0,0,-.207);
  P('box',color,-.057,.50,0,.307,.053,.276);
  P('ball',boots,-.061,.528,0,.272,.105,.238);
  P('round',pants,-.199,.563,0,.102,.267,.102,Math.PI/2);
  P('ball',color,-.041,.688,0,.176,.323,.219,0,0,-.111);
  P('round','#be512b',-.021,.808,0,.179,.057,.171);
  P('ball',skin,-.004,.884,0,.154,.171,.158);
  P('ball',mane,-.039,.897,0,.147,.146,.166);
  P('round',color,-.016,.966,0,.348,.03,.304,0,0,-.109);
  P('round',color,-.019,1.009,0,.192,.108,.19,0,0,-.109);
  P('round','#f9bc52',-.018,.993,0,.195,.025,.195,0,0,-.109);
  for(const side of [-1,1]){
    P('cone',coat,.303,.769,side*.045,.061,.108,.055,side*.167,0,.184);
    P('ball',black,.38,.688,side*.066,.035,.034,.02);
    P('ball',black,.054,.896,side*.052,.019,.021,.015);
    P('box',color,-.077,.458,.134*side,.257,.147,.027);
    P('box',cream,-.077,.40,.15*side,.257,.021,.012);
    beam(pants,[-.075,.589,.067*side],[.062,.456,.154*side],.093);
    beam(boots,[.062,.46,.154*side],[.016,.308,.165*side],.065);
    P('stone',boots,.053,.304,.165*side,.123,.051,.085);
    beam(color,[-.056,.747,.083*side],[.047,.618,.126*side],.077);
    beam(color,[.047,.618,.126*side],[.135,.64,.087*side],.057);
    P('ball',skin,.13,.639,.085*side,.066,.063,.051);
    beam(mane,[.136,.642,.082*side],[.443,.617,.072*side],.013);
    beam(mane,[.352,.725,.06*side],[.338,.601,.073*side],.018);
    for (const fore of [-1,1]){
      const l=new T.Group(), tools=make();
      l.position.set(fore*.203,.354,side*.075);
      tools.beam(coat,[0,0,0],[fore*.02,-.153,0],.083);
      tools.beam(fore===1?cream:mane,[fore*.02,-.153,0],[0,-.317,0],.045);
      tools.put('stone',boots,.013,-.331,0,.084,.05,.065);
      tools.finish(l); actor.add(l); legs.push([l,fore*side]);
    }
  }
  b.finish(rider);
  const base=make();
  base.put('round',color,0,-.044,0,.937,.106,.836);
  base.put('round','#f6c25e',0,-.02,0,.945,.017,.844);
  base.finish(actor);
  return {actor,animate(t,walk){
    rider.position.y=.004*Math.sin(t*2.4)+walk*.028*Math.abs(Math.sin(t*11));
    legs.forEach(([l,s])=>l.rotation.z=s*walk*.556*Math.sin(t*11));
  }};
}

export function boat(make,color) {
  const b=make(), {put:P,beam}=b;
  P('stone',timber,0,.068,0,1.10,.309,.394);
  P('stone',color,0,.128,0,1.155,.168,.425);
  P('stone','#ce975e',0,.179,0,1.082,.119,.394);
  P('box',cream,-.249,.242,0,.24,.16,.25);
  P('box',color,-.249,.334,0,.275,.047,.26);
  P('pole',timber,0,.538,0,.043,1.083,.043);
  for (const z of [-.017,.017]){
    for(let i=0;i<11;i++) {
      const f=i/11,w=.432*(1-f);
      P('box',i===1?color:ivory,w*.5+.028,.303+i*.061,z,w,.064,.031);
    }
  }
  beam(timber,[0,.951,0],[.541,.224,0],.013);
  beam(timber,[0,.894,0],[-.435,.225,0],.016);
  P('box',color,-.122,1.038,0,.244,.107,.023);
  return b.finish(new T.Group());
}

const {sin,cos,hypot,min,max,abs,PI}=Math;
export const clamp=(v,a,b)=>max(a,min(v,b));
// Leave the through road clear even when the trail turns directly north.
export const setback={A:[0,-1.08],B:[-.065,-1.446],C:[.088,-1.18],D:[.081,-1.278],
  E:[1.014,-1.074],F:[-.16,-1.056],G:[.92,-1.18],H:[.135,-1.076],Wellington:[.08,-.884]};
const bell=(v)=>Math.exp(-v*v);
// A small analytic height field keeps paths, buildings and the animated party
// attached to the same ground. The northern edge opens into Cook Strait.
export function ground(x,z) {
  const inlet=1.38*bell((z-17.6)/1.09);
  const edge=min(z-14.68+.36*sin(x*1.9)+.37*cos(x*.94)-1.21*bell((x-14)/3.36),
    18.916+inlet-x+1.139*sin(z*1.28)+.394*cos(3*z)+.586*cos(z*.577),
    x+9.719+.71*sin(z*1.64),40.324-z+.72*cos(x*.9)+.537*sin(x*2.357));
  const town=2.055-hypot((x-23.97)*.912,(z-17.61)*1.247);
  const shore=max(town,edge)+.068*cos(7*z)*sin(5*x);
  const rolls=.57+.168*sin(x*1.1)*cos(z*.67)+.13*sin(z*1.66+x*.27)+.067*cos(2.35*x-z*1.1)+.017*sin(5*x)*cos(z*5);
  const hills=1.44*bell((z-32)/.88)*bell((x-1.65)/3.15)+.77*bell((z-24)/1.31)*bell((x-10.85)/2.38)
    +bell((x+5.1)/3.3)*(1.31+.417*cos(z*1.129)+.281*sin(x*1.316));
  return min(shore*.74,rolls+hills);
}
export function roadHeight(x,z) {
  return max(ground(x,z),.37);
}

function tide(scene) {
  // Bake one shallow-water field for the mainland, island shoals and dock.
  // The foam can then follow every coastline using a single texture lookup.
  const n=704,span=48,mask=new Uint8Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)*span/n-12,z=(j+.5)*span/n-5;
    if(z>=12)mask[j*n+i]=255*clamp(1+ground(x,z)/1.2,0,1);
  }
  function lagoon(x,z,r,depth){
    const u=(x+12)*n/span,v=(z+5)*n/span,rx=r*n/span,rz=depth*n/span;
    for(let j=max(0,Math.floor(v-rz*2.6));j<min(n,v+rz*2.6);j++)
      for(let i=max(0,Math.floor(u-rx*2.6));i<min(n,u+rx*2.6);i++){
        const index=j*n+i,d=hypot((i+.5-u)/rx,(j+.5-v)/rz);
        mask[index]=max(mask[index],255*clamp(1.61-d*.69,0,1));
      }
  }
  for(const [x,z,s] of islands)lagoon(x,z,s,.86*s);
  lagoon(24.19,11.409,2.59,1.627);
  const field=new T.DataTexture(mask,n,n,T.RedFormat);
  field.minFilter=field.magFilter=T.LinearFilter;
  field.needsUpdate=true;
  const clock={value:0}, water=new T.ShaderMaterial({
    uniforms:{time:clock,depthMap:{value:field}},
    vertexShader:`
      varying vec2 uvWorld;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        uvWorld=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 uvWorld;
      uniform float time;
      uniform sampler2D depthMap;
      float hash(vec2 p){return fract(sin(dot(p,vec2(23.67,76.341)))*4575.137);}
      float noise(vec2 p){
        vec2 t=fract(p);p=floor(p);
        t=t*t*(3.-2.*t);
        return mix(mix(hash(p),hash(p+vec2(1.,0.)),t.x),mix(hash(p+vec2(0.,1.)),hash(p+vec2(1.,1.)),t.x),t.y);
      }
      void main(){
        vec2 p=uvWorld;
        float depth=texture2D(depthMap,(p+vec2(12.,5.))/48.).r;
        float shoal=noise(p*.32)+.18*noise(p*1.32);
        vec3 c=mix(vec3(.087,.391,.577),vec3(.193,.681,.745),shoal);
        c=mix(c,vec3(.381,.859,.771),depth*.82);
        c=mix(c,vec3(.73,.89,.89),smoothstep(4.,49.,-p.y));
        float r=noise(p*vec2(1.62,11.)+time*vec2(.16,.31));
        float s=noise(p*vec2(3.05,36.)+vec2(.52,-.22)*time);
        float foam=depth+.041*r+.05*s+.022*sin(time*1.15+7.*shoal);
        c=mix(c,vec3(.873,.971,.898),smoothstep(.919,.994,foam)*.76);
        c+=.078*(r-.44)+.055*(s-.4)+.46*smoothstep(1.57,1.81,s+r);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(450,450),water);
  mesh.rotation.x=-PI/2;scene.add(mesh);
  water.addEventListener('dispose',()=>field.dispose());
  return clock;
}

const islands=[
    [3.55,.71,1,'aj'],[6.38,.81,1,'u'],[9.2,.7,1,'k'],[12.6,.67,1,'g'],
    [9.15,4.37,1,'t'],[16.9,8.1,.77,'v'],[5.05,11.52,.8,'ac'],
    [14.44,4.1,1,'h m'],[9.96,8.02,1,'p aa'],[3.24,7.57,1,'r ag'],
    [17.84,6.5,.82,'b'],[16.07,11.44,.91,'x'],
    [22.82,5.79,1.02,'a'],[23.97,3.44,1.06,'c'],[23.54,.99,1.1,'d'],
    [16.65,2.4,.92,'f'],[12.82,11.53,.94,'y'],[7.55,11.57,.95,'ab']
];
// Tiny white gulls bank along the shore. Their broad turns stay away from the
// sea-route junctions and the principal camera positions.
function gulls(scene,clock){
  const wings=[],orbits=[],times=[],colors=[];
  for(const [x,z,w,h] of [[20.9,14.1,2.6,1.1],[7,14.1,2.4,.94],[12.9,8,1.45,1],[24.3,7.8,1.06,.68]]){
    for(let i=0;i<3;i++){
      function triangle(color,...points){
        for(const p of points){
          wings.push(...p);
          orbits.push(x,z,w+.24*i,h+.16*i);
          times.push(x+z-i*.582,1.342+.226*i,.29+.035*cos(z));
          colors.push(...color);
        }
      }
      const pale=[1,.979,.91],shadow=[.47,.554,.602];
      triangle(pale,[-.132,0,0],[.093,0,.038],[.093,0,-.038]);
      for(const side of [-1,1]){
        const bend=[.025,.076,side*.196];
        triangle(pale,[.077,0,0],[-.072,0,0],bend);
        triangle(pale,[-.05,0,0],bend,[-.098,.04,side*.311]);
        triangle(shadow,bend,[-.098,.04,side*.311],[-.138,.015,.367*side]);
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',wings,3],['orbit',orbits,4],['motion',times,3],['shade',colors,3]])
    geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  const birds=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{time:clock},
    vertexShader:`
      uniform float time;
      attribute vec4 orbit;
      attribute vec3 motion,shade;
      varying vec3 ink;
      void main(){
        float t=motion.x+time*motion.z;
        vec2 norm=vec2(cos(t),sin(t));
        vec2 heading=normalize(vec2(-norm.y,norm.x)*orbit.zw);
        vec3 p=position*.715;
        float flap=sin(time*6.6+3.*motion.x)*smoothstep(.49,.91,sin(t*3.));
        p.y+=abs(p.z)*flap*.476+p.z*.23;
        p.xz=p.x*heading+p.z*vec2(-heading.y,heading.x);
        p.xz+=orbit.xy+orbit.zw*norm;
        p.y+=motion.y+.17*sin(4.*t);
        ink=shade;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ink;
      void main(){gl_FragColor=vec4(ink,1.);}`
  }));
  birds.frustumCulled=false;
  scene.add(birds);
}

// Render all of the occupied chimneys in one call. Rebuild only if a cottage
// changed. A fixed time uniform freezes both these puffs and the coastal birds.
export function chimneys(scene,clock){
  const mat=new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      attribute vec3 root;
      attribute float phase;
      varying vec2 local;
      varying float opacity;
      void main(){
        float t=fract(phase+time*.218);
        vec3 p=root;
        p.x+=.629*t*t+.074*t*sin(time*1.5+t*6.82);
        p.y+=1.02*t;
        p.z-=.156*t;
        vec4 centre=viewMatrix*vec4(p,1.);
        centre.xy+=position.xy*(.078+t*.249);
        opacity=.54*(1.-t)*smoothstep(.0,.116,t);
        local=position.xy;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float opacity;
      void main(){
        float a=1.-smoothstep(.23,1.,dot(local,local));
        gl_FragColor=vec4(1.,.957,.844,a*opacity);
      }`
  });
  const wisps=new T.Mesh(new T.BufferGeometry(),mat);
  wisps.frustumCulled=false;
  scene.add(wisps);
  return positions=>{
    const vertices=[],roots=[],phases=[];
    for(const [x,y,z] of positions)for(let i=0;i<7;i++)for(const [a,b] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]]){
      vertices.push(a,b,0);roots.push(x,y,z);phases.push(x+i/7);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('root',new T.Float32BufferAttribute(roots,3));
    geo.setAttribute('phase',new T.Float32BufferAttribute(phases,1));
    wisps.geometry.dispose();wisps.geometry=geo;
  };
}

function drawHarbours(scene,b,coords,edges) {
  const {put:P,at}=b;
  const dots=edges.filter(a=>a.sea);
  for(const {points} of dots){
    for(let i=3;i<points.length-2;i+=2) {
      const {x,y:z}=points[i];
      P('round','#bdecd8',x,.008,z,.077,.01,.077);
    }
  }
  for (const [i,[x,z,s,list]] of islands.entries()){
    for(const id of list.split(' ')){
      const [u,v]=coords[id];
      const dx=x-u,dz=z-v, l=hypot(dx,dz), dxn=dx/l,dzn=dz/l;
      at(u,.017,v);
      for(let j=0;j<15;j++){
        const a=j*.38,r=.187+.01*j;
        P('round',ivory,sin(a)*r,0,cos(a)*r,.059,.012,.059);
      }
      at(x,0,z,Math.atan2(-dx,-dz));
      for(let j=.33;j<l-.41;j+=.113) {
        P('box',j%.31<.18?'#ab7244':'#c58953',0,.136,j,.324,.048,.107);
        if(j%.437<.11) for(const side of [-1,1]) P('pole',timber,side*.167,.102,j,.048,.29,.048);
      }
    }
    at(x,0,z,i%2 ? .22 : -.21,s);
    P('stone','#b3ecdc',0,-.075,0,2.32,.23,1.978);
    P('stone','#eac790',0,-.056,0,2.117,.39,1.829);
    P('stone','#789341',0,.054,0,1.868,.355,1.599);
    P('leaf','#556d39',-.48,.339,-.21,.64,.615,.634);
    P('cone','#3e7354',-.571,.665,-.21,.425,.845,.396);
    P('leaf','#acc054',.621,.331,.086,.438,.365,.411);
    for(let j=0;j<7;j++){
      const a=i+j*.262;
      P('leaf','#847863',cos(a)*.989,.051,sin(a)*.814,.158,.127+cos(j)*.086,.174);
    }
    for(const side of [-1,1]){
      P('stone','#608744',.443*side,.261,-.336,.499,.331,.434);
      P('cone','#32725c',.469*side,.512,-.36,.29,.539,.296);
    }
    if(i>=7&&i<12){
      P('pole',ivory,0,.694,0,.421,.936,.421);
      P('round','#cd4937',0,.784,0,.395,.215,.395);
      P('round',iron,0,1.12,0,.474,.072,.474);
      P('round','#ffe384',0,1.26,0,.266,.234,.266);
      P('cone','#b6432d',0,1.463,0,.435,.216,.435);
    }else{
      at(x,.199*s,z,-.247,(i<7 ? .52 : .657)*s);
      cottage(b,i<7?'D':'H',null,i%2?'#ae5435':'#435e70');
    }
  }
  at(24.19,0,10.92);
  P('stone','#e8c78f',0,-.053,.489,5.287,.54,3.422);
  P('stone','#789b4a',0,.036,.489,4.873,.618,2.993);
  for(let i=-2;i<=2;i++){
    P('box','#9b6434',i*.67,.13,-.93,.129,.135,1.266);
    P('pole',timber,i*.67,.127,-1.59,.097,.38,.097);
  }
  P('box','#b57944',0,.146,-.452,3.047,.13,.408);
  for(let i=-1;i<=1;i++){
    at(24.15+i*1.021,.297,11.428,-.07,.6);
    cottage(b,'D',null,i?'#8d4140':'#405567');
  }
  at(0,0,0);
}

function southernAlps(scene,rnd) {
  // Triangulated ridges give each peak its own snow line and profile.
  const positions=[],colors=[];
  function face(a,b,c,tint){
    const color=new T.Color(tint).multiplyScalar(.913+rnd()*.138);
    positions.push(...a,...b,...c);
    for(let k=0;k<3;k++)colors.push(color.r,color.g,color.b);
  }
  const palette=['#5d726e','#667978','#556f72','#778882','#778487','#78868a','#71858c'];
  for(let i=0;i<28;i++){
    const x=-3.921-rnd()*3.349,z=14.211+i*.927,
      h=3.242+rnd()*3.056+.69*sin(i*.478),w=1.98+rnd()*1.066;
    let last;
    const opening=rnd(),step=PI/7,ring=[];
    for(let j=0;j<14;j++) {
      const a=opening+j*step,r=w*(.713+rnd()*.473);
      ring.push([cos(a)*r,sin(a)*r]);
    }
    for(let layer=0;layer<6;layer++){
      const row=ring.map(([u,v])=>{
        const t=(layer+(rnd()-.5)*.67)/5;
        return layer===5?[x+.366,h,z]:[x+u*(1-t)+.366*t,t*h+1.148*(1-t),z+v*(1-t)];
      });
      if(last)for(let j=0;j<14;j++){
        const k=(j+1)%14;
        face(last[j],row[j],last[k],layer>4||layer===4&&rnd()>.62?'#dbe8ed':palette[Math.floor(rnd()*7)]);
        if(layer<5)face(last[k],row[j],row[k],layer>=4?'#e8f3f5':palette[Math.floor(rnd()*7)]);
      }
      last=row;
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
}

export function landscape(scene,kit,coords,edges,sites) {
  const clock=tide(scene);
  gulls(scene,clock);
  const b=kit.batch(),{put:P,at,beam}=b;
  drawHarbours(scene,b,coords,edges);
  let seed=11941;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const canvas=document.createElement('canvas');
  const N=2048, spanX=38,spanZ=31, left=-10,top=12;
  canvas.width=canvas.height=N;
  const ctx=canvas.getContext('2d');
  ctx.scale(N/spanX,N/spanZ);ctx.translate(-left,-top);
  ctx.fillStyle='#97af54';ctx.fillRect(left,top,spanX,spanZ);
  function dab(x,z,w,h,c,a=0){
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,z,w,h,a,0,2*PI);ctx.fill();
  }
  function shade(x,z,r) {
    dab(x+r*.113,z-r*.037,r*.534,r*.342,'#162d2753',-.421);
    dab(x+r*.31,z-r*.188,r*.751,r*.422,'#213e3843',-.49);
    dab(x+r*.451,z-r*.268,r*.781,r*.478,'#163a3822',-.54);
  }
  // Broad patches of warm paddock and cooler forest shade are visible even
  // when the camera pulls out. Use a separate seed to preserve tree locations.
  let washSeed=11384;
  const brush=()=>((washSeed=Math.imul(1664525,washSeed)+1013904223>>>0)/4294967296);
  for(let i=0;i<57;i++) {
    const x=brush()*25-4,z=brush()*24+15.3;
    const w=1.33+brush()*3.99,h=.61+brush()*2.837;
    ctx.save();
    ctx.translate(x,z);ctx.rotate((brush()-.5)*1.62);ctx.scale(w,h);
    const shade=ctx.createRadialGradient(0,0,.12,0,0,1);
    const tint=i%3===0?'#27655f':i%3===1?'#f9d666':'#347a50';
    shade.addColorStop(0,tint+'9c');shade.addColorStop(1,tint+'00');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  // Small strokes sharing a direction read as wind through grass up close.
  for(let i=0;i<5300;i++){
    const x=brush()*24-3,z=brush()*24+15,dir=sin(x*1.1-z*.878)*.651;
    const tone=i%5===0?'#fff5a25b':i%2?'#fff1af38':'#265e432c';
    for(let j=-2;j<=2;j++)dab(x+j*.036,z+brush()*.109,.013+.032*brush(),.009,tone,dir);
  }
  // Layered dry-brush colours break up the pasture. Ground marks are baked
  // once, allowing the trail to wrap the hills without z-fighting.
  const paints=['#48844024','#bbb43047','#45844724','#c3cf6339','#36735527','#f8cc4441'];
  for(let i=0;i<4900;i++){
    const x=rnd()*spanX+left,z=rnd()*spanZ+top,w=.086+rnd()*.631;
    dab(x,z,w,w*(.138+rnd()*.613),pick(paints),sin(x+z)*.73);
  }
  for(let i=0;i<22000;i++) {
    const x=rnd()*spanX+left,z=rnd()*spanZ+top;
    dab(x,z,.039+rnd()*.07,.009+rnd()*.029,pick(paints),sin(z*2.6)*.57);
  }
  const blocked=new Set(),sightline=new Set(), tile=(x,z)=>Math.round(x*8)+Math.round(z*8)*1000;
  function reserve(x,z,r) {
    const ix=Math.round(x*8),iz=Math.round(z*8),w=Math.ceil(r*8);
    for(let p=-w;p<=w;p++)for(let q=-w;q<=w;q++)
      if(p*p+q*q<=w*w)blocked.add(ix+p+(iz+q)*1000);
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  const roads=edges.filter(a=>!a.sea);
  // A ribbon of glacial water along the flood pass.
  for(const [width,color] of [[1.23,'#748e42'],[1.053,'#e5d59e'],[.896,'#b6efe1'],[.78,'#66c6bd'],[.57,'#4fa9ad']]){
    ctx.beginPath();ctx.moveTo(-1,15);
    ctx.bezierCurveTo(-.3,17.84,2.15,18.35,4.36,18.78);
    ctx.bezierCurveTo(7.187,19.06,7.68,21.52,8.86,22.147);
    ctx.bezierCurveTo(10.851,23.34,12.942,21.93,11.969,18.273);
    ctx.bezierCurveTo(11.39,16.12,10.742,16.36,11.56,14.051);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  const river=ctx.getImageData(0,0,N,N).data;
  function riverbed(x,z){
    if(z>24||x>13)return false;
    const k=4*(Math.floor((x-left)*N/spanX)+N*Math.floor((z-top)*N/spanZ));
    return river[k+2]>river[k+1]-23;
  }
  // Irregular, broken lines of reflected daylight along the glacial stream.
  for(let i=0;i<6300;i++){
    const x=brush()*14.1-1,z=brush()*9+14;
    if(riverbed(x,z)){
      dab(x,z,.026+.071*brush(),.009+brush()*.008,i%4?'#b7eddb69':'#effbdec6',.16*sin(x*2.627+z));
    }
  }
  for(const [width,color] of [[.536,'#62783d66'],[.468,'#c59152'],[.411,'#deb16b'],[.327,'#efc989'],[.057,'#deb16e88']]){
    ctx.strokeStyle=color;ctx.lineWidth=width;
    for(const {points} of roads){
      ctx.beginPath();
      points.forEach(({x,y:z},i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));
      ctx.stroke();
    }
  }
  for(const {points} of roads) {
    let prev=null,side=rnd()>.5?1:-1;
    points.forEach(({x,y:z},i)=>{
      reserve(x,z,.388);
      if(!(i%3))for(let k=-7;k<=7;k++)for(let j=-3;j<12;j++)sightline.add(tile(x+k/8,z+j/8));
      const next=points[i+1];if(!next)return;
      const a=Math.atan2(next.y-z,next.x-x);
      for(let j=0;j<4;j++){
        const offset=(rnd()-.5)*.51,w=.013+rnd()*.032;
        dab(x+sin(a)*offset,z-cos(a)*offset,w,w*.5,pick(['#99633442','#fae9b98e','#79663533']),a);
      }
      const h=ground(x,z);
      if(h<.392&&x>18||riverbed(x,z)){
        const level=max(.373,h+.047);
        P('box',i%5===0?'#ad7a4b':i%2?'#95613e':'#ac7648',x,level-.049,z,.108,.093,.589,0,-a);
        for(const k of [-1,1]){
          P('box','#d4a66b',x+sin(a)*.272*k,level+.093,z-cos(a)*.272*k,.126,.026,.03,0,-a);
          if(i%3===0)P('pole',timber,x+sin(a)*.273*k,level-.112,z-cos(a)*.273*k,.052,.574,.052);
        }
      }
      if(i<6||i>points.length-7||i%4||h<.36||i%43>34||riverbed(x,z))return;
      const X=x+side*sin(a)*.486,Z=z-side*cos(a)*.486,Y=ground(X,Z);
      if(Y<.19||riverbed(X,Z))return;
      P('box','#a97947',X,Y+.122,Z,.052,.293,.052,0,-a);
      P('box','#eed298',X,Y+.279,Z,.055,.025,.055,0,-a);
      if(prev&&i-prev.i===4){
        for(const h of [.095,.211])beam('#af8050',[X,Y+h,Z],[prev.x,prev.y+h,prev.z],.039,'box');
        ctx.beginPath();ctx.moveTo(prev.x+.096,prev.z-.064);ctx.lineTo(X+.096,Z-.064);
        ctx.lineWidth=.057;ctx.strokeStyle='#30442e45';ctx.stroke();
        dab(X+.092,Z-.064,.142,.032,'#26373164',-.58);
      }
      prev={x:X,y:Y,z:Z,i};
    });
  }
  for(const [x,z] of sites){
    reserve(x,z,.562);
    dab(x,z,.364,.34,'#dba760');
    dab(x,z,.319,.292,'#ecc382');
  }
  for(const id of [...'ABCDEFGH','Wellington']){
    const x=coords[id][0]+setback[id][0],z=coords[id][1]+setback[id][1]+.855;
    shade(x,z-.79,1.44);reserve(x,z-.877,1.054);
    for(const side of [-1,1]){
      for(let j=0;j<5;j++) {
        const X=x+side*(.99+.096*sin(j)),Z=z-.278-j*.146,Y=ground(X,Z);
        if(Y<.276||riverbed(X,Z))continue;
        P('stone','#427345',X,Y+.09,Z,.291,.261,.251);
        P('leaf',pick(['#f9a484','#f7e596','#fff3db']),X,Y+.212,Z,.139,.112,.136);
      }
    }
  }
  function tree(x,z,scale){
    const y=ground(x,z);
    if(y<.11||blocked.has(tile(x,z))||riverbed(x,z))return;
    if(sightline.has(tile(x,z)))scale*=.384;
    // Keep foreground canopies below the active rider in the closer follow view.
    for(const [u,v] of sites)if(abs(x-u)<1.853&&z>v+.58&&z<v+2.358)
      scale=min(scale,.337+(z-v-.58)*.198);
    shade(x,z,scale*.86);
    const c=pick(['#46733d','#597936','#306853','#30694b','#728d39']);
    at(x,y-.058,z,rnd()*6.28,scale);
    P('pole','#6b4c32',0,.325,0,.097,.681,.098,0,0,.071);
    if(rnd()<.356){
      P('cone','#1e5550',0,.596,0,.726,.91,.674);
      P('cone','#367561',0,.885,0,.619,.814,.56);
      P('cone','#61965e',0,1.172,0,.402,.644,.382);
      P('cone','#a1b94e',0,1.396,0,.146,.227,.152);
    }else{
      P('stone','#245642',0,.635,0,.793,.591,.705);
      P('leaf',c,.254,.792,.072,.657,.62,.514);
      P('stone',c,-.238,.748,-.075,.603,.55,.61);
      P('stone',pick(['#729334','#538738','#7b9933','#508545']),-.022,.962,.043,.804,.616,.678);
      P('leaf',pick(['#bdc555','#8eae43','#abb244']),-.14,1.123,.036,.501,.313,.452);
      for(let j=0;j<4;j++){
        const a=j*1.549+z;
        P('leaf',pick(['#7e9e32','#527d37','#88a336']),.332*sin(a),.931+sin(x*2+j)*.087,.34*cos(a),.317,.231,.299);
      }
      for(let j=0;j<6;j++){
        const a=j*2.331+x;
        P('leaf',j%3?'#99b64d':'#d2cc63',.258*sin(a)-.033,1.109+.073*cos(a),.298*cos(a),.18,.071,.151,-.097,a,.299*sin(a));
      }
    }
    at(0,0,0);
  }
  for(let i=0;i<144;i++){
    const x=rnd()*25-4,z=rnd()*24+15.3;
    for(let j=0;j<6;j++)tree(x+(rnd()-.5)*2.845,z+(rnd()-.5)*2.301,.366+rnd()*.721);
  }
  // Tiny clumps of broom, poppies, tussock and rock.
  for(let i=0;i<4200;i++) {
    const x=rnd()*22-2,z=rnd()*22+16,y=ground(x,z);
    if(y<.08||blocked.has(tile(x,z))||riverbed(x,z))continue;
    const r=.047+rnd()*.147;
    if(rnd()<.158){
      shade(x,z,r*1.241);
      P('leaf',pick(['#b3a684','#9e927b','#706f65','#83846c']),x,y+r*.27,z,r*1.975,r*1.263,r*1.293,.12,rnd()*4,.23);
    } else if(rnd()<.421){
      const c=pick(['#f8cd51','#fef4ce','#fd8c41','#eb5531']);
      dab(x+.047,z-.039,r*1.296,r*.698,'#2a3d2449',-.43);
      P('leaf','#59833a',x,y+.034,z,r*1.683,r*.845,r*1.166);
      for(let j=0;j<3;j++)P('leaf',c,x+(j-1)*r*.39,y+.047+r*(.35+rnd()*.26),z+rnd()*.091,.065,.053,.064);
    }else {
      for(let j=-1;j<2;j++)P('blade',pick(['#6d9439','#aaba42','#e4c34e','#618239']),x+j*.044,y+r*.355,z,.083,r*1.24,.068,rnd()*.393,0,-j*.451);
    }
  }
  for(const [x,z,n] of [[9.2,35.49,5],[12.74,32.36,6],[11.3,28.8,9],[10,25.77,5],[5.91,22.1,4],[14.1,16.7,5]]){
    for(let i=0;i<n;i++){
      const X=x+(rnd()-.5)*2.05,Z=z+(rnd()-.5)*1.247;
      if(blocked.has(tile(X,Z)))continue;
      at(X,ground(X,Z),Z,rnd()*5.7,.83+rnd()*.326); sheep(b);shade(X,Z,.279);
    }
  }
  at(0,0,0);
  southernAlps(scene,rnd);
  for(let i=0;i<39;i++){
    const x=-1.12+rnd()*6.46,z=31.99+(rnd()-.5)*1.22,h=ground(x,z),r=rnd()*.59+.149;
    if(blocked.has(tile(x,z)))continue;
    P('stone','#837868',x,h+r*.154,z,r*1.39,r*1.094,r*1.26,.21,rnd()*5,.342);
  }
  // Tussock, beach rocks and a little green space along the town quay.
  for(let j=0;j<82;j++){
    const x=21.82+rnd()*4.562,z=16.108+rnd()*3.095,y=ground(x,z);
    if(y<.021||blocked.has(tile(x,z)))continue;
    if(y<.179){
      P('stone','#937a60',x,y-.029,z,.381,.193,.281);
    }else{
      P('leaf','#5d8438',x,y+.101,z,.39,.315,.376);
      P('leaf',pick(['#e7c443','#cf6140','#fce99a']),x,y+.235,z,.119,.086,.143);
    }
  }
  b.finish(scene);
  const geom=new T.PlaneGeometry(spanX,spanZ,242,208);
  geom.rotateX(-PI/2);geom.translate(left+spanX/2,0,top+spanZ/2);
  const pos=geom.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const y=ground(pos.getX(i),pos.getZ(i));
    pos.setY(i,max(-1,y));
    const light=.96+.036*sin(pos.getX(i)*2.3+pos.getZ(i)*.91)+.047*rnd();
    colors.push(y<.182 ? 1 : light,y<.182 ? .74 : light,y<.182 ? .59 : light);
  }
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.computeVertexNormals();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  scene.add(new T.Mesh(geom,new T.MeshLambertMaterial({map,vertexColors:true})));
  return clock;
}
