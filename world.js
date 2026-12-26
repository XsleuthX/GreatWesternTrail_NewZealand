import * as THREE from 'three';
import {boardTrace as board} from './board.js';
import {workshop,clamp,ground,roadHeight,landscape,cottage,boat,rider,sheep,releaseBatch,setback,chimneys} from './scenery.js';
import {boardMotion} from './board-motion.js';

const {max,min,sin,cos,PI,atan2,hypot}=Math;
const {Vector2,Vector3,Group}=THREE;
const smooth=n=>{const f=clamp(n,0,1);return f*f*(3-2*f)};
const turnTowards=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t;
const coords=Object.fromEntries(Object.entries({...board.land,...board.water}).map(([id,[x,z]])=>[id,[x/100,z/100]]));
const vec=id=>new Vector2(...coords[id]);
const edges=[], lookup=new Map();
for(const sea of [false,true])for(const chain of sea?board.seaPaths:board.paths){
  for(let j=1;j<chain.length;j++){
    const a=chain[j-1],b=chain[j],key=a+'-'+b;
    const control=(board.bend[key]||(a==='dock'?'Q2260 820':'')).slice(1).trim();
    const [x,z,u,v]=control.split(' ').map(n=>Number(n)/100);
    const curve=!control?new THREE.LineCurve(vec(a),vec(b)):u===undefined?
      new THREE.QuadraticBezierCurve(vec(a),new Vector2(x,z),vec(b)):
      new THREE.CubicBezierCurve(vec(a),new Vector2(x,z),new Vector2(u,v),vec(b));
    const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/.099));
    edges.push({sea,points});
    lookup.set(key,points);
    if(sea)lookup.set(b+'-'+a,points.slice().reverse());
  }
}
// Both cameras follow the same measured curves, including reverse trips at sea.
export function travel(path){
  const route=new THREE.CurvePath();
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];
    if(!coords[a]||!coords[b]||a===b)continue;
    const points=lookup.get(a+'-'+b)||[vec(a),vec(b)];
    for(let i=1;i<points.length;i++)route.add(new THREE.LineCurve(points[i-1],points[i]));
  }
  return route;
}

// Turn to face the route, cruise at a steady speed and ease into the berth.
// Time and route position are separate so hoof beats stay tied to distance.
export function journey(route,sea,now){
  const length=route.getLength(),run=clamp(495+length*(sea?141:113),745,2620);
  const launch=210,settle=215;
  return {route,length,sea,time:now,at(time){
    const age=max(0,time-now),t=clamp((age-launch)/run,0,1);
    const ramp=.21,easing=n=>n*n/(2*ramp*(1-ramp));
    const u=t<ramp?easing(t):t>1-ramp?1-easing(1-t):(t-ramp*.5)/(1-ramp);
    const d=min(.46/length,.08);
    const point=route.getPoint(u),ahead=route.getPoint(min(1,u+d)),behind=route.getPoint(max(0,u-d));
    const wake=smooth(age/(launch+run*.09)),brake=smooth((age-launch-run*.86)/(settle+run*.14));
    return {point,ahead,behind,u,leave:1-wake,arrive:brake,moving:smooth(t/.12)*smooth((1-t)/.16),
      end:age>=launch+run+settle};
  }};
}

// The HTML labels are already bound to the new state. Reveal the arriving
// player's badge only once the moving piece has reached that position.
export function travelling(host,seat){
  const view=host.closest('.view');
  if(!view)return;
  if(seat==null)delete view.dataset.travelling;
  else view.dataset.travelling=String(seat);
}

// A move is a visual replay of an accepted route. No rule, card draw, fee,
// or other game state is computed by this renderer.
export function createWorld(container,{onProject=()=>{},onBusy=()=>{}}={}) {
  const gl=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  const canvas=gl.domElement;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab';
  canvas.setAttribute('aria-hidden','true');
  container.prepend(canvas);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(37,1,.065,220);
  scene.background=new THREE.Color('#abcfdc');
  scene.fog=new THREE.Fog('#c8dfdf',21,64);
  scene.add(new THREE.HemisphereLight(0xfff5df,0xb7b0a8,1.83));
  const sun=new THREE.DirectionalLight(0xffebc8,2.14);
  sun.position.set(-6,10,4);scene.add(sun);
  const kit=workshop();
  const clock=landscape(scene,kit,coords,edges,Object.keys(board.land).map(id=>coords[id]));
  const smoke=chimneys(scene,clock);
  const furniture=new Group(),actors=new Group();
  scene.add(furniture,actors);
  const motion=boardMotion(scene,kit,coords);
  const rings=new Group();
  scene.add(rings);
  const ringGeom=new THREE.RingGeometry(.48,.534,36);
  const ringMat=new THREE.MeshBasicMaterial({color:0xffdf83,side:THREE.DoubleSide});
  const beacon=new THREE.Mesh(new THREE.RingGeometry(.90,1,56),
    new THREE.MeshBasicMaterial({color:0xffdd74,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  beacon.rotation.x=-PI/2;beacon.visible=false;scene.add(beacon);
  const trail=new THREE.InstancedMesh(new THREE.SphereGeometry(.078,8,6),
    new THREE.MeshBasicMaterial({color:0xfff4b8,depthTest:false,transparent:true,opacity:.94}),320);
  trail.count=0;trail.renderOrder=10;trail.frustumCulled=false;scene.add(trail);
  const dot=new THREE.Matrix4();
  function routeDots(route,sea,reversed){
    trail.count=0;
    const length=route.getLength();
    if(!length)return;
    const spacing=max(.27,length/319);
    for(let d=.12;d<length&&trail.count<320;d+=spacing){
      const p=route.getPoint(reversed?1-d/length:d/length),h=sea?.15:roadHeight(p.x,p.y)+.11;
      trail.setMatrixAt(trail.count++,dot.makeTranslation(p.x,h,p.y));
    }
    trail.instanceMatrix.needsUpdate=true;
  }
  function preview(path){
    if(track)return;
    trail.count=0;
    if(!path?.length||track||!view)return;
    routeDots(travel(path),view.sea,false);
  }
  const circle=new THREE.CircleGeometry(1,16),shadeMat=new THREE.MeshBasicMaterial({color:0x382916,transparent:true,opacity:.26,depthWrite:false});
  function shadow(parent,w,d,y=.014){
    const disc=new THREE.Mesh(circle,shadeMat);
    disc.rotation.x=-PI/2;disc.scale.set(w,d,1);disc.position.set(.05,y,.018);
    parent.add(disc);
  }
  let artists=[],lastPlayers='',lastBuildings='',lastMove=null,view,track=null,disposed=false;
  let fresh=null,closeUpUntil=0,landing=null;
  let W=0,H=0,aspect=1,manual=false,wide=false,userZoom=1,dirty=true;
  const contacts=new Map();
  let lastTime=0,frame,previousFocus='',movingSea=false;
  const quiet=window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce=quiet.matches;
  const cameraState=new THREE.Vector4(8,34,14,.72),goal=cameraState.clone();
  const nowPos=new Vector3(),projection=new Vector3(),look=new Vector3();
  const controller=new AbortController(),signal=controller.signal;
  const sizeObserver=new ResizeObserver(resize);
  sizeObserver.observe(container);resize();
  function resize(){
    W=max(1,container.clientWidth);H=max(1,container.clientHeight);aspect=W/H;
    gl.setPixelRatio(min(window.devicePixelRatio||1,1.65,Math.sqrt(2600000/(W*H))));
    gl.setSize(W,H,false);camera.aspect=aspect;camera.updateProjectionMatrix();
    if(view&&!manual&&!track)frameView();
    dirty=true;
  }
  function structures(previous){
    const key=JSON.stringify([view.buildings,view.hazards,view.players.map(p=>[p.color,p.harbourIds])]);
    if(key===lastBuildings)return;
    lastBuildings=key;releaseBatch(furniture);
    const b=kit.batch(),stacks=[];
    // Keep only the newly placed piece in its own group so it can assemble
    // independently. All existing pieces stay in one static scenery batch.
    function site(kind,id,changed,x,y,z,yaw=0,scale=1){
      if(!changed||!previous||reduce||fresh){b.at(x,y,z,yaw,scale);return b}
      const group=new Group(),batch=kit.batch();
      group.position.set(x,y,z);furniture.add(group);batch.at(0,0,0,yaw,scale);
      fresh={group,batch,kind,id};return batch;
    }
    for(const [id] of Object.entries(board.land)){
      const [x,z]=coords[id],building=view.buildings?.[id];
      if(building||id==='Wellington'){
        const owner=view.players[building?.owner]?.color;
        const tile=building?.tile?.[0]||'Wellington';
        const [dx,dz]=setback[id]||[0,-.723];
        const scale=id==='Wellington'?1.043:owner ? .688 : 1;
        const y=max(.16,ground(x+dx,z+dz)),yaw=sin(x*2.67)*.183;
        const changed=owner&&previous?.buildings[id]?.tile!==building.tile;
        const piece=site('build',id,changed,x+dx,y,z+dz,yaw,scale),{put:P}=piece;
        P('box','#84765a',0,-.228,0,tile==='G'?1.16:1.545,.48,.956);
        cottage(piece,tile,owner);
        if(['A','B','D','F','H','Wellington'].includes(tile)){
          const h=['B','D','Wellington'].includes(tile)?1.103:.74;
          stacks.push([x+dx+(-.49*cos(yaw)-.145*sin(yaw))*scale,y+(h+.675)*scale,z+dz+(.49*sin(yaw)-.145*cos(yaw))*scale]);
        }
        if(id==='Wellington'){
          for(const side of [-1,1]){
            const u=x+side*1.276,v=z-.838;
            b.at(u,max(.491,ground(u,v)+.074),v,side*-.128,.505);
            P('box','#837361',0,-.506,0,1.557,1.04,1.196);
            cottage(b,'H',null,side===1?'#bc582e':'#528094');
          }
        }
      }else if(view.hazards?.[id]){
        const {put:P}=site(id.startsWith('rock')?'rock':'flood',id,!previous?.hazards[id],x,roadHeight(x,z),z);
        if(id.startsWith('rock')){
          for(let j=-2;j<=2;j++){
            const s=j===0 ? .456 : .301;
            P('stone',j%2?'#796854':'#977f63',j*.155,s*.317,-.379+sin(j)*.061,s*1.119,s,s,.331,j*.38);
          }
        }else{
          P('stone','#4ca9bb',0,.027,0,.858,.081,.696);
          for(let j=-2;j<=2;j++)P('stone','#b2e9df',sin(j)*.103,.093,j*.114,.335,.029,.052);
        }
        P('pole','#77442a',-.261,.28,-.285,.043,.613,.043);
        P('box',view.hazards[id].fee===2?'#348358':'#494135',-.261,.549,-.285,.23,.23,.047,0,0,.785);
        P('box','#ffe4a4',-.261,.574,-.247,.035,.103,.027);
      }else if(id[0]==='p'){
        const {put:P}=b;b.at(x,roadHeight(x,z),z);
        for(let i=0;i<8;i++)P('box','#f7e4a2',sin(i*PI/4)*.251,.028,cos(i*PI/4)*.251,.11,.044,.039,0,i*PI/4);
        P('box','#79522c',-.209,.137,-.26,.039,.295,.039);
        P('box',board.pathfinderMinimum[id]?'#42767d':'#d39752',-.208,.274,-.26,.258,.127,.047);
        if(board.pathfinderMinimum[id]){
          P('stone','#116b92',-.21,.405,-.246,.098,.133,.079);
          P('leaf','#ed9e42',-.182,.396,-.213,.055,.071,.048);
          P('pole','#372b20',-.138,.441,-.245,.018,.105,.021,0,0,PI/2);
        }
      }
    }
    for(const [i,p] of view.players.entries()){
      for(const id of p.harbourIds||[]){
        const medium=board.harbours.medium.find(pair=>pair[0]===id);
        const opposite=coords[medium?.[1]];
        // The two approaches to a shared lighthouse have one flag between
        // them. Keep it visible whichever route the ship arrived from.
        const [x,z]=coords[id].map((n,k)=>opposite?(n+opposite[k])*.5:n);
        const {put:P}=site('port',id,!previous?.players[i]?.harbourIds?.includes(id),
          x-.53+i*.365,opposite?.204:.035,z+(opposite?.46:.36));
        if(medium){
          P('round',p.color,0,.083,0,.326,.15,.326);
          P('round','#ffefbd',0,.139,0,.332,.024,.332);
        }else{
          P('box','#714123',0,.046,0,.356,.099,.36);
          P('box','#fff0c7',0,.206,0,.289,.244,.266);
          P('box','#825438',0,.191,.139,.124,.186,.024);
          for(const side of [-1,1])P('box',p.color,.087*side,.356,0,.214,.042,.31,0,0,-side*.536);
        }
        P('pole','#633d26',0,.54,0,.035,.76,.035);
        P('box',p.color,.154,.827,0,.309,.186,.038);
      }
    }
    b.finish(furniture);
    if(fresh)fresh.batch.finish(fresh.group);
    smoke(stacks);
  }
  function party(){
    const key=view.players.map(p=>p.color).join();
    if(key===lastPlayers)return;
    lastPlayers=key;releaseBatch(actors);
    artists=view.players.map(p=>{
      const hero=rider(kit.batch,p.color),ship=boat(kit.batch,p.color);
      const flock=new Group();
      shadow(hero.actor,.51,.419,-.077);
      shadow(ship,.682,.266,-.016);
      for(let i=0;i<4;i++){
        const b=kit.batch(),unit=new Group();
        sheep(b,i===1);b.finish(unit);shadow(unit,.203,.087);
        unit.scale.setScalar(1.1);flock.add(unit);
      }
      actors.add(hero.actor,ship,flock);
      return {...hero,ship,flock};
    });
  }
  function herd(a,x,z,angle,t=0,path){
    a.flock.children.forEach((unit,i)=>{
      const dx=-.748-.191*i, dz=i%2?-.223:.201;
      let X=x+dx*cos(angle)+dz*sin(angle),Z=z-dx*sin(angle)+dz*cos(angle),heading=angle;
      // Each sheep goes around a bend in turn instead of swinging sideways
      // when the horse changes direction. Blend back to formation at rest.
      if(path){
        const {route,distance,length,blend}=path;
        const d=distance+dx,w=blend*smooth(d/.42);
        if(w>0){
          const point=route.getPoint(d/length),ahead=route.getPoint((d+.16)/length);
          const yaw=atan2(point.y-ahead.y,ahead.x-point.x);
          X+=(point.x+dz*sin(yaw)-X)*w;Z+=(point.y+dz*cos(yaw)-Z)*w;
          heading=turnTowards(angle,yaw,w);
        }
      }
      unit.position.set(X,roadHeight(X,Z)+.026+.018*Math.abs(sin(t*11+i*.79))*(t?1:0),Z);
      unit.rotation.y=heading+(i%2 ? .077 : -.132);
    });
  }
  function stand(){
    view.players.forEach((p,i)=>{
      const a=artists[i],id=p.pos||'start',port=p.ship||'dock';
      const [x,z]=coords[id]||coords.start;
      const [sx,sz]=port==='dock'&&board.berths[i]?board.berths[i].map(k=>k/100):coords[port]||coords.dock;
      const riders=view.players.filter(u=>u.pos===p.pos);
      const d=riders.indexOf(p)-(riders.length-1)/2;
      const ships=view.players.filter(u=>u.ship===p.ship);
      const v=port==='dock'?0:ships.indexOf(p)-(ships.length-1)/2;
      const active=i===view.active;
      const X=x+d*.714,Z=z+(active ? .283 : .068);
      a.actor.position.set(X,roadHeight(X,Z)+.104,Z);
      a.actor.rotation.z=0;
      a.actor.rotation.y=id==='D' ? 2.865 : id==='F' ? .095 : ['C','E'].includes(id) ? 2.605 : .332;
      a.actor.scale.setScalar(active?1.106:.799);a.animate(0,0);
      a.flock.visible=active;
      herd(a,X,Z,a.actor.rotation.y);
      a.ship.scale.setScalar(port==='dock' ? .657 : active ? 1.049 : .832);
      a.ship.position.set(sx+v*.669,.045,sz);
      a.ship.rotation.y=port==='dock'?PI*.365:PI*.936;
      a.ship.rotation.z=0;
    });
  }
  function signalAt(x,z,atSea,radius,opacity){
    beacon.visible=opacity>.01;
    beacon.position.set(x,atSea?.049:roadHeight(x,z)+.11,z);
    beacon.scale.setScalar(radius);beacon.material.opacity=opacity;
    beacon.material.color.set(atSea?0xd6ffff:0xffda83);
  }
  // Opening placements and returns to the trailhead do not have a legal
  // travel path. Drop the piece into its slot instead of inventing a route.
  function place(time){
    const {piece,base,sea,start}=landing;
    const t=clamp((time-start)/640,0,1),down=smooth((t-.08)/.54);
    const rebound=sin(PI*smooth((t-.62)/.38));
    piece.position.y=base+(1-down)*.87+rebound*.067;
    piece.rotation.z=(sea?-.097:.112)*(1-down)-.031*rebound;
    signalAt(piece.position.x,piece.position.z,sea,.45+t*.53,sin(PI*t));
    if(t>=1)landing=null;
  }
  function mark(){
    rings.clear();
    for(const id of view.targets||[]){
      if(!coords[id])continue;
      const [x,z]=coords[id],r=new THREE.Mesh(ringGeom,ringMat);
      r.rotation.x=-PI/2;
      r.position.set(x,view.sea ? .051 : roadHeight(x,z)+.11,z);
      rings.add(r);
    }
  }
  function frameView(){
    const sea=view.sea, here=coords[view.focus]||coords[sea?'dock':'start'];
    if(wide) {
      goal.set(sea?13.45:11.45,sea?6.42:27.83,max(sea?29:30,(sea?15.6:26)*aspect),1.352);
      return;
    }
    const ids=(view.targets||[]).filter(id=>coords[id]);
    const points=[here,...ids.map(id=>coords[id])];
    if(!sea&&view.focus==='A'&&!ids.length)points.push(coords.p02,coords.rock2);
    if(!sea&&view.focus==='start')points.push(coords.A,coords.rock2);
    if(sea&&view.focus==='dock')points.push(coords.b);
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const dx=max(...xs)-min(...xs),dz=max(...zs)-min(...zs);
    const x=.5*(min(...xs)+max(...xs)),z=.5*(min(...zs)+max(...zs));
    const width=max(8.95,dx*1.21+3.35,(dz*.991+4.98)*aspect);
    const pitch=sea?clamp(.794+(width-10)*.045,.794,1.137):clamp(.651+(width-10)*.027,.623,1.198);
    goal.set(x,z+(dz>12 ? .425 : -.335),width,pitch);
  }
  function renderCamera(){
    const [x,z,span,pitch]=cameraState.toArray();
    const width=span/userZoom;
    const dist=width/(2*aspect*Math.tan(camera.fov*PI/360));
    const yaw=-.135*clamp((1.16-pitch)/.53,0,1);
    look.set(x,movingSea ? .089 : .712,z);
    camera.position.set(x+sin(yaw)*cos(pitch)*dist,look.y+sin(pitch)*dist,z+cos(yaw)*cos(pitch)*dist);
    camera.lookAt(look);camera.updateMatrixWorld();
    scene.fog.near=dist+3.5;scene.fog.far=dist+30;
    const visible={};
    for(const id of Object.keys(view.sea?board.water:board.land)) {
      const [u,v]=coords[id],building=view.buildings?.[id]||id==='Wellington';
      const h=view.sea ? .13 : roadHeight(u,v)+(building ? .994 : .373);
      const [dx,dz]=building?(setback[id]||[0,-.723]):[0,0];
      projection.set(u+dx,h,v+dz*(building ? .66 : 0)).project(camera);
      const x=(projection.x+1)*W/2,y=(1-projection.y)*H/2;
      const target=view.targets?.includes(id);
      const pad=target?0:15;
      visible[id]={x,y,visible:(!track||view.sea===track.sea)&&x>pad&&x<W-pad&&y>(target?0:26)&&y<H&&projection.z>0&&projection.z<1};
    }
    onProject(visible);dirty=false;
  }
  function update(next) {
    const initial=!view,previous=view;
    reduce=next.fast??quiet.matches;
    const interrupted=!!track&&(reduce||next.move&&next.move!==lastMove);
    if(interrupted){track=null;travelling(container,null);trail.count=0;rings.visible=true}
    if(!track){landing=null;beacon.visible=false}
    const getPiece=()=>next.move?.sea?artists[next.move.player]?.ship:artists[next.move?.player]?.actor;
    const pose=()=>{const piece=getPiece();return piece&&{position:piece.position.clone(),size:piece.scale.x,yaw:piece.rotation.y}};
    const from=next.move&&pose();
    preview(null);
    if(!track){motion.finish();closeUpUntil=0}
    view=next;
    fresh=null;structures(previous);party();mark();
    if(!track)stand();
    const key=[view.sea,view.focus,view.active,(view.targets||[]).join()].join('/');
    if(!reduce&&view.move&&view.move!==lastMove&&view.move.path?.length>1&&artists[view.move.player]){
      const route=travel(view.move.path);
      if(route.curves.length){
        const time=performance.now();
        lastMove=view.move;
        const to=pose(),end=route.getPoint(1);
        // Some ports send a ship back to the dock. Finish the outward leg
        // at the harbour rather than dragging it across every island.
        const anchored=hypot(to.position.x-end.x,to.position.z-end.y)<1.8;
        const sea=!!view.move.sea;
        routeDots(route,sea,true);
        track={...journey(route,sea,time),from,to:anchored?to:null,lastDust:0,player:view.move.player,end,dots:trail.count};
        manual=false;wide=false;userZoom=1;movingSea=track.sea;
        rings.visible=false;travelling(container,track.player);
        if(!interrupted)onBusy(true);
      }
    }
    if(interrupted&&!track)onBusy(false);
    if(!track&&previous&&!reduce){
      const i=view.active,player=view.players[i],prev=previous.players[i];
      const sea=view.sea,here=sea?'ship':'pos';
      if(prev&&prev[here]!==player[here]){
        const piece=sea?artists[i].ship:artists[i].actor;
        landing={piece,sea,start:performance.now(),base:piece.position.y};
      }
    }
    if(!view.move)lastMove=null;
    if(!track&&(key!==previousFocus||initial||!manual)){
      if(initial||view.sea!==movingSea||previousFocus.split('/')[1]!==String(view.focus)){
        manual=false;wide=false;userZoom=1;
      }
      movingSea=view.sea;
      if(!manual)frameView();
    }
    previousFocus=key;
    if(initial||reduce)cameraState.copy(goal);
    dirty=true;
    renderCamera();
  }
  function celebrate(option,before,after){
    if(disposed||reduce||!view||!before||!after)return;
    const piece=fresh;
    const play=time=>{
      const detail=motion.play(option,before,after,piece,time);
      if(!manual&&detail){
        const {x,z,water,duration}=detail;
        // A new building, cleared hazard or harbour can be far from
        // the rider. Hold the result briefly, without locking the controls.
        const distance=hypot(x-cameraState.x,z-cameraState.y);
        if(distance<cameraState.z*1.14||piece?.kind==='port'){
          closeUpUntil=time+duration;
          movingSea=water;
          goal.set(x,z,max(6.9,aspect*4.67),water?.86:.73);
        }
      }
    };
    if(track){
      if(piece)piece.group.visible=false;
      // Use the actual geometry so a bend or an empty space does not
      // move the payment cue to a different stop.
      if(option?.path&&option.fees?.length){
        track.tolls=option.fees.filter(f=>f.paid>0&&option.path.includes(f.site))
          .map(f=>({...f,distance:travel(option.path.slice(0,option.path.indexOf(f.site)+1)).getLength()}));
      }
      track.arrived=play;
    }else play(performance.now());
  }
  function progress(time){
    const {route,player,sea,from,to,length}=track;
    const {point:v,ahead:next,behind:prev,u,leave,arrive,moving:blend,end}=track.at(time);
    const a=artists[player],piece=sea?a.ship:a.actor;
    let angle=atan2(prev.y-next.y,next.x-prev.x),scale=sea?1.043:1.1;
    const distance=u*length;
    const aheadX=next.x-v.x,aheadZ=next.y-v.y;
    const front=atan2(-aheadZ,aheadX),back=atan2(prev.y-v.y,v.x-prev.x);
    const lean=clamp(atan2(sin(front-back),cos(front-back)),-.52,.52)*blend;
    for(const [pose,weight] of [[from,leave],[to,arrive]]){
      if(!pose||!weight)continue;
      v.x+=(pose.position.x-v.x)*weight;v.y+=(pose.position.z-v.y)*weight;
      angle=turnTowards(angle,pose.yaw,weight);
      scale+=(pose.size-scale)*weight;
    }
    piece.position.set(v.x,sea ? .045 : roadHeight(v.x,v.y)+.106,v.y);
    piece.rotation.y=angle;
    piece.rotation.z=sea?sin(distance*3.12)*.031*blend:
      clamp((roadHeight(next.x,next.y)-roadHeight(prev.x,prev.y))*.33,-.085,.085)*blend;
    piece.rotation.x=(sea?-.26:-.115)*lean;
    piece.scale.setScalar(scale);
    trail.count=max(0,Math.floor(track.dots*(length-distance-.63)/length));
    signalAt(track.end.x,track.end.y,sea,.56+.069*sin((time-track.time)*.009)+arrive*.145,.86*(1-arrive));
    if(!reduce&&blend>.16&&distance-track.lastDust>(sea?.129:.177)){
      track.lastDust=distance;
      motion.trail(time,v.x,piece.position.y,v.y,angle,sea);
    }
    if(!sea){
      while(track.tolls?.length&&distance>=track.tolls[0].distance-.09)motion.toll(time,track.tolls.shift());
      a.animate(distance*.296,blend);
      for(const [i,b] of artists.entries())b.flock.visible=i===player;
      herd(a,v.x,v.y,angle,distance*.15,{route,distance,length,blend});
    }
    if(!manual&&!wide){
      const lead=1.45*blend;
      const span=max(6.37,aspect*4.38)+min(3.6,length*.085)*blend;
      goal.set(v.x+aheadX*lead,v.y+aheadZ*lead-(sea?.15:.44),span,sea ? .859 : .575);
    }
    if(end){
      const {arrived}=track;
      track=null;movingSea=view.sea;
      rings.visible=true;travelling(container,null);beacon.visible=false;piece.rotation.x=0;
      stand();if(!manual)frameView();
      arrived?.(time);
      onBusy(false);dirty=true;
    }
  }
  function draw(time){
    if(disposed)return;
    frame=requestAnimationFrame(draw);
    if(!view||container.clientHeight<2||(time-lastTime<(track?12:29)&&!dirty))return;
    const dt=min(.061,(time-lastTime)/1000);lastTime=time;
    clock.value=reduce?0:time*.001;
    if(track)progress(time);
    if(closeUpUntil&&time>=closeUpUntil){
      closeUpUntil=0;movingSea=view.sea;
      if(!manual)frameView();
    }
    motion.tick(time);
    if(!reduce)for(const [i,a] of artists.entries()){
      if(!track||track.player!==i)a.animate(time*.001,0);
      if(!track?.sea||track.player!==i)a.ship.rotation.x=sin(time*.0018+i)*.058;
      a.ship.position.y=.055+.024*sin(i+time*.0022);
    }
    if(landing)place(time);
    if(!cameraState.equals(goal)){
      const d=nowPos.set(cameraState.x-goal.x,cameraState.y-goal.y,cameraState.z-goal.z).lengthSq();
      if(reduce||d<.000001)cameraState.copy(goal);
      else cameraState.lerp(goal,1-Math.exp(-dt*(track?13:6.5)));
      dirty=true;
    }
    if(dirty)renderCamera();
    gl.render(scene,camera);
  }
  // Keep the rider in frame on the first fork, where the initial camera
  // includes both paths to B. Wheel and touch zoom use the gesture centre.
  function zoom(factor,anchor){
    const was=userZoom;
    userZoom=clamp(userZoom*factor,.49,3.75);
    if(anchor&&!track){
      if(!manual)goal.copy(cameraState);
      manual=true;
      const scale=goal.z*(1/was-1/userZoom)/W;
      goal.x+=scale*(anchor.x-W/2);
      goal.y+=scale*(anchor.y-H/2)/sin(goal.w);
      cameraState.copy(goal);
    }else if(!track&&!manual&&!wide&&view&&coords[view.focus]){
      const [x,z]=coords[view.focus];
      const scale=min(1,was)/was-min(1,userZoom)/userZoom;
      const original=goal.clone();frameView();
      goal.x=original.x+(x-goal.x)*scale;
      goal.y=original.y+(z-.24-goal.y)*scale;
      cameraState.copy(goal);
    }
    dirty=true;
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(clamp(-e.deltaY*.00124,-.27,.27)),{x:e.offsetX,y:e.offsetY});
  },{signal,passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||contacts.size>1)return;
    contacts.set(e.pointerId,new Vector2(e.offsetX,e.offsetY));
    canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    const drag=contacts.get(e.pointerId);
    if(!drag)return;
    if(contacts.size===2){
      const other=[...contacts.values()].find(point=>point!==drag);
      const oldDistance=other.distanceTo(drag);
      drag.set(e.offsetX,e.offsetY);
      if(oldDistance>8)zoom(other.distanceTo(drag)/oldDistance,other.clone().lerp(drag,.5));
      return;
    }
    if(!manual)goal.copy(cameraState);
    manual=true;
    const scale=goal.z/(userZoom*W);
    goal.x=clamp(goal.x-(e.offsetX-drag.x)*scale,-2,27);
    goal.y=clamp(goal.y-(e.offsetY-drag.y)*scale/sin(goal.w),-1,40);
    drag.set(e.offsetX,e.offsetY);cameraState.copy(goal);dirty=true;
  },{signal});
  canvas.addEventListener('lostpointercapture',e=>{
    contacts.delete(e.pointerId);if(!contacts.size)canvas.style.cursor='grab';
  },{signal});
  function follow(){
    if(!view)return;
    closeUpUntil=0;movingSea=view.sea;
    wide=false;manual=false;userZoom=1;frameView();dirty=true;
  }
  function overview(){
    if(!view)return;
    closeUpUntil=0;movingSea=view.sea;
    wide=true;manual=false;userZoom=1;frameView();dirty=true;
  }
  function dispose(){
    disposed=true;controller.abort();cancelAnimationFrame(frame);sizeObserver.disconnect();
    travelling(container,null);
    motion.dispose();
    scene.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      else if(o.isMesh){
        o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
      }
    });
    trail.geometry.dispose();trail.material.dispose();
    kit.dispose();ringGeom.dispose();ringMat.dispose();circle.dispose();shadeMat.dispose();gl.dispose();canvas.remove();
  }
  frame=requestAnimationFrame(draw);
  return {update,follow,overview,zoom,dispose,preview,celebrate};
}
