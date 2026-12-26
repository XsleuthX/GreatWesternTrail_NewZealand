import * as T from 'three';
import {clamp,roadHeight,setback,sheep,releaseBatch} from './scenery.js';

const {PI,cos,sin,min,max,abs}=Math, tau=PI*2;
const unit=n=>clamp(n,0,1);
const ease=n=>{const t=unit(n);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const cream='#fff0c6',teal='#297673',ink='#55351e',gold='#fab431';

// All effects are short-lived scenery. They never mutate a player or delay
// input. The same small pool paints hoof dust, foam and pieces of a rockfall.
export function boardMotion(scene,kit,coords){
  const transient=new T.Group(),particles=[],dummy=new T.Object3D(),tint=new T.Color();
  const flecks=new T.InstancedMesh(new T.DodecahedronGeometry(.53),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.86}),96);
  flecks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flecks.frustumCulled=false;flecks.count=0;flecks.visible=false;
  const halo=new T.Mesh(new T.RingGeometry(.93,1,48),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}));
  halo.visible=false;scene.add(flecks,halo,transient);
  let action,sequence=0;
  function emit(time,life,color,x,y,z,w,h,d,vx,vy,vz,gravity=0,yaw=0){
    if(particles.length===flecks.instanceMatrix.count)particles.shift();
    particles.push({time,life,color,x,y,z,w,h,d,vx,vy,vz,gravity,yaw});
  }
  // Emission is by distance travelled instead of frames, including on slower
  // hardware. A change of course leaves the old foam behind the ship.
  function trail(time,x,y,z,angle,sea){
    const c=cos(angle),s=sin(angle),n=++sequence;
    if(sea){
      for(const side of [-1,1]){
        const wave=.205+.026*cos(2.3*n),speed=side*(.59+.09*sin(n));
        emit(time,660+75*sin(n),n%3?'#fff9d9':'#b9ede5',
          x-.15*c+side*wave*s,.029,z+.15*s+side*wave*c,
          .35,.035,.099+.077*abs(sin(n*43)),s*speed,.009,c*speed,0,angle+side*.32);
        if(n%2)emit(time,362,'#ecfffd',x+.25*c+side*.135*s,.045,z-.25*s+side*.135*c,
          .089,.11,.092,s*speed*.65,.97,c*speed*.65,2.9);
      }
    }else{
      const side=n%2?1:-1;
      emit(time,395+85*cos(n*5),n%3?'#edc785':'#ffedc4',
        x-.31*c+side*.17*s,y-.022,z+.31*s+side*.17*c,
        .152+.034*sin(n),.105,.157,s*side*.33,.32,c*side*.33,.19);
    }
  }
  function toll(time,fee){
    const [x,z]=coords[fee.site],y=roadHeight(x,z)+.31;
    const [dx,dz]=setback[fee.site]||[0,-.723],bank=fee.owner<0;
    const duration=.68,gravity=7.7;
    const destinationX=bank?-.261:dx+.27,destinationZ=bank?-.285:dz+.41;
    for(let i=0;i<fee.paid;i++){
      const vx=(destinationX-.39-.135*i)/duration,vz=(destinationZ-.18)/duration;
      const vy=.24/duration+duration*gravity;
      emit(time+96*i,duration*1000,'#ffc334',x+.39+.135*i,y,z+.18,
        .252,.253,.109,vx,vy,vz,gravity,.39);
      emit(time+96*i,duration*1000,'#fff1aa',x+.39+.135*i,y+.012,z+.225,
        .148,.148,.068,vx,vy,vz,gravity,.39);
    }
  }
  function spray(time,x,y,z,kind){
    const water=kind==='port'||kind==='flood',stone=kind==='rock';
    for(let i=0;i<18;i++){
      const angle=i*2.4,c=cos(angle),s=sin(angle),scale=.087+.13*abs(sin(i*331));
      const color=water?(i%3?'#a7ecfa':'#fff9d6'):stone?(i%3?'#98765d':'#b49b7c'):(i%3?'#ffda83':'#ffefcb');
      const speed=.52+abs(sin(i*94))*.83,reach=kind==='build'?.56:.17;
      emit(time+i*7,530+70*sin(i*8),color,x+c*reach,y+.055,z+s*reach,
        scale,scale*(water?1.6:.83),scale,c*speed,1+abs(c)*1.88,s*speed,5.25,angle);
    }
  }
  function paint(time){
    let count=0,live=0;
    for(const p of particles){
      const t=(time-p.time)/p.life;
      if(t>=1)continue;
      particles[live++]=p;
      if(t<0)continue;
      const secs=t*p.life*.001,scale=(1-t*t)*(.8+.32*sin(t*PI));
      dummy.position.set(p.x+p.vx*secs,p.y+secs*(p.vy-secs*p.gravity),p.z+p.vz*secs);
      dummy.rotation.set(0,p.yaw,p.gravity>1?t*4:0);
      dummy.scale.set(p.w*scale,p.h*scale,p.d*scale);dummy.updateMatrix();
      flecks.setMatrixAt(count,dummy.matrix);
      flecks.setColorAt(count++,tint.set(p.color));
    }
    particles.length=live;flecks.count=count;flecks.visible=count>0;
    if(count){flecks.instanceMatrix.needsUpdate=true;flecks.instanceColor.needsUpdate=true}
  }
  function model(build){
    const b=kit.batch(),g=new T.Group();build(b);b.finish(g);transient.add(g);return g;
  }
  // Place the foundation first, raise the walls, then settle the roof and
  // chimney. At a port, the storehouse or disc lands before the flag rises.
  function raise(fresh){
    const {group,kind}=fresh,parts=[];
    group.visible=true;
    for(const mesh of group.children){
      const items=[];
      for(let i=0;i<mesh.count;i++){
        const matrix=new T.Matrix4();mesh.getMatrixAt(i,matrix);
        const h=matrix.elements[13];
        items.push({matrix,start:clamp(h*.64,0,.53),roof:kind==='build'&&h>.60});
      }
      mesh.frustumCulled=false;parts.push({mesh,items});
    }
    const transform=new T.Matrix4();
    return t=>{
      for(const {mesh,items} of parts){
        items.forEach(({matrix,start,roof},i)=>{
          const f=unit((t-start)/.44),s=ease(f);
          const height=max(.001,s+.17*sin(PI*f)**2*s);
          transform.makeScale(roof?height:1,height,roof?height:1);
          if(roof)transform.elements[13]=(1-s)*1.32;
          transform.multiply(matrix);mesh.setMatrixAt(i,t>=1?matrix:transform);
        });
        mesh.instanceMatrix.needsUpdate=true;
        if(t>=1)mesh.frustumCulled=true;
      }
    };
  }
  function parcel(type,color){
    return model(({put:P,beam})=>{
      if(type==='lamb'){sheep({put:P});return}
      if(type==='worker'){
        const jacket=({sailor:'#395b8c',craftsman:'#ab562c',shearer:'#b79044',shepherd:'#4c7458'})[color]||teal;
        for(const i of [-1,1]){
          P('pole',ink,i*.058,.128,0,.076,.226,.074);
          P('pole',jacket,i*.126,.315,0,.065,.235,.07,0,0,i*.25);
        }
        P('round',jacket,0,.303,0,.228,.257,.196);
        P('ball','#d79965',0,.509,0,.193,.211,.181);
        P('round',cream,0,.585,0,.296,.035,.277);
        P('round',jacket,0,.617,0,.19,.07,.19);
        P('box',cream,0,.345,.096,.036,.14,.023);
      }else if(type==='wool'||type==='crate'){
        const wool=type==='wool';
        P(wool?'ball':'box',wool?cream:'#df9e53',0,0,0,.54,.41,.39);
        for(const i of [-1,1]){
          P(wool?'round':'box',wool?'#bb8144':ink,i*.11,0,0,wool?.381:.04,wool?.038:.424,wool?.357:.411,0,0,wool?PI/2:0);
        }
        if(!wool)beam(ink,[-.232,-.174,.21],[.232,.174,.21],.04,'box');
      }else if(type==='coin'){
        P('round','#c97720',0,0,0,.315,.074,.315,PI/2);
        P('round',gold,0,0,0,.308,.082,.308,PI/2);
        P('round',cream,0,0,0,.196,.091,.196,PI/2);
      }else if(type==='gold'){
        P('stone',gold,0,0,0,.329,.262,.28,0,0,.39);
        P('stone','#ffe58a',.097,.059,.052,.178,.164,.145);
      }else{
        P('box',cream,0,0,0,.53,.655,.051);
        for(const sign of [-1,1])P('round','#d8ac70',0,sign*.32,0,.086,.61,.082,0,0,PI/2);
        for(let i=0;i<3;i++)P('box',teal,-.022,.195-i*.073,.03,.325-.032*i,.024,.007);
        for(const sign of [-1,1])P('box','#ab4525',.099+.05*sign,-.239,.03,.055,.203,.017,0,0,.34*sign);
        P('round',gold,.099,-.142,.046,.167,.032,.167,PI/2);
      }
    });
  }
  function exchange(type,count,from,to,color){
    const pieces=Array.from({length:count},()=>parcel(type,color));
    const walk=type==='lamb'||type==='worker',currency=type==='coin'||type==='gold';
    return t=>pieces.forEach((p,i)=>{
      const u=unit((t-i*.115)/(1-(count-1)*.115)),v=ease(u);
      const x=mix(from.x,to.x,v),z=mix(from.z,to.z,v)+.19*i;
      const y=walk?roadHeight(x,z)+.036+abs(sin(PI*u*(type==='worker'?5:2)))*(type==='worker'?.061:.3):
        mix(from.y,to.y,v)+.39+sin(PI*u)*(currency?1.12:.72);
      p.position.set(x,y,z);
      p.rotation.set(type==='paper'?-.52:0,currency?u*tau*1.6:walk?(from.x>to.x?PI:0):.28*sin(u*tau),walk?.128*sin(u*PI*4):.18*sin(u*tau));
      p.scale.setScalar(ease(u/.15)*ease((1-u)/.22)*(type==='lamb'?1.38:1.1));
    });
  }
  // A kingfisher marks a real advance on the Pathfinder track.
  function flight(x,y,z){
    const bird=model(({put:P})=>{
      P('ball','#197191',0,0,0,.49,.26,.26);
      P('ball','#ed9241',.05,-.061,.014,.32,.18,.234);
      P('ball','#2b638b',.203,.115,0,.23,.221,.208);
      P('cone','#533b32',.392,.122,0,.081,.223,.073,0,0,-PI/2);
      P('box','#184f7e',-.27,.006,0,.245,.046,.149,0,0,-.18);
    });
    const wings=[-1,1].map(side=>{
      const wing=model(({put:P})=>{
        P('leaf','#388eac',0,0,side*.209,.34,.112,.473,0,side*-.15);
        P('leaf','#1d527c',-.092,0,side*.432,.211,.075,.345,0,side*-.45);
      });
      bird.add(wing);return wing;
    });
    return t=>{
      bird.position.set(x-1.7+3.7*t,y+.67+sin(PI*t)*.55+t*.85,z+.36+.59*sin(PI*t));
      bird.scale.setScalar(ease(t/.13)*ease((1-t)/.15)*1.46);
      bird.rotation.z=.14+.16*cos(t*PI*2);
      wings.forEach((w,i)=>w.rotation.x=(i?1:-1)*(.22+.89*sin(PI*9*t)));
    };
  }
  function finish(){
    if(!action)return;
    action.pose?.(1);action=null;halo.visible=false;releaseBatch(transient);
  }
  function play(option,before,after,fresh,time){
    finish();
    const i=option?.player??before.actor??before.active,p=after.players[i],old=before.players[i];
    if(!p||!old)return;
    const id=option?.id||'',cleared=Object.keys(before.hazards||{}).find(k=>!after.hazards[k]);
    const port=p.harbourIds?.find(k=>!old.harbourIds?.includes(k));
    const sailing=option?.sea||port||p.ship!==old.ship;
    const site=fresh?.id||cleared||port||(sailing?option?.target||p.ship:p.pos);
    if(!coords[site])return;
    const [u,v]=coords[site],water=!!sailing;
    let x=u,z=v,y=water?.054:roadHeight(x,z)+.082,pose,duration=880,highlight=false;
    const money=p.money-old.money,worker=Object.keys(p.workers||{}).find(k=>p.workers[k]>old.workers[k]);
    const [dx,dz]=setback[site]||[0,-.723];
    const rider={x:u+.28,y,z:v+.54},door={x:u+dx+.37,y:y+.29,z:v+dz+.61};
    if(fresh){
      ({x,y,z}=fresh.group.position);
      pose=raise(fresh);highlight=true;duration=1070;
      spray(time+275,x,y,z,fresh.kind);
    }else if(cleared){
      const kind=cleared.startsWith('rock')?'rock':'flood';
      spray(time+187,x,y,z,kind);duration=990;highlight=true;
      const sign=model(({put:P})=>{
        P('pole',ink,0,.28,0,.05,.61,.05);
        P('box','#685840',0,.549,0,.243,.243,.049,0,0,.785);
        P('box',cream,0,.574,.026,.047,.103,.031);
      });
      sign.position.set(x-.26,y,z-.285);
      pose=t=>{sign.rotation.z=ease(t*1.7)*1.54;sign.scale.setScalar(1-ease((t-.36)/.3))};
    }else if(p.pos!==old.pos||p.ship!==old.ship||id.startsWith('sail:')){
      duration=640;
    }else if(worker){
      pose=exchange('worker',1,door,{...rider,x:u+.91},worker);
    }else if(id.startsWith('buy:')||id==='take:Romney'||id==='local:romney'){
      pose=exchange('lamb',id.includes('+')?2:1,{...door,x:u+1.18},{...rider,x:u-.87});duration=1170;
    }else if(p.posts?.length>old.posts?.length||id==='reveal:wool'){
      pose=exchange(id==='reveal:wool'?'wool':'crate',2,{...rider,x:u-.9},door);
    }else if(p.pathfinder>old.pathfinder){
      pose=flight(x,y,z);duration=1240;
    }else if(id.startsWith('objective:')||p.objectives?.length>old.objectives?.length||p.cert>old.cert||p.permCert>old.permCert){
      pose=exchange('paper',1,{...door,x:u+.96},{...rider,x:u+.61});duration=1050;
    }else if(money||p.gold>old.gold){
      const nugget=p.gold>old.gold,spending=!nugget&&money<0;
      const station={...door,x:u+.98},purse={...rider,x:u-.33};
      pose=exchange(nugget?'gold':'coin',min(4,nugget?p.gold-old.gold:abs(money)),
        spending?purse:station,spending?station:purse);
    }else if(id.startsWith('local:')||id.startsWith('master:')){
      duration=580;
    }else return;
    halo.visible=true;halo.material.color.set(water?'#dcfffb':'#ffdf83');
    halo.position.set(x,y+.068,z);
    halo.rotation.set(-PI/2,0,0);
    action={time,duration,pose,radius:fresh?1.32:.99};
    pose?.(0);
    return highlight?{x,z,water,duration}:null;
  }
  function tick(time){
    if(particles.length||flecks.count)paint(time);
    if(!action)return;
    const t=unit((time-action.time)/action.duration);
    if(t===1){finish();return}
    action.pose?.(t);
    halo.material.opacity=.92*(1-ease(t));
    halo.scale.setScalar(action.radius*(.39+.79*(1-(1-t)**3)));
  }
  function dispose(){
    finish();flecks.dispose();flecks.geometry.dispose();flecks.material.dispose();flecks.removeFromParent();
  }
  return {trail,toll,play,tick,finish,dispose};
}
