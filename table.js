import art from './.art.json';
import {boardTrace as map} from './board.js';
import {travel,journey,travelling} from './world.js';

const cap=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=n=>{const t=cap(n);return t*t*(3-2*t)};
const gold='#fed681',ivory='#fff4cd',dark='#492c23';
// Keep the medallions sharp at any map scale. The player colour is inherited
// by the jacket, the pennant and the lacquer around the wooden edge.
function stamp(sea){
 const art=sea?`
    <path d="M32 10v32M17 42h34" stroke="#533729" stroke-width="2.5"/>
    <path d="M30 16Q15 26 14 36Q25 32 30 38Z" fill="#f1cd82"/>
    <path d="M35 17Q48 25 51 36Q41 33 35 38Z" fill="#fff7dc"/>
    <path d="M31 10L17 12l5 3-5 3 14-1Z" fill="currentColor"/>
    <path d="M12 39h42l-9 10H21Z" fill="#79492b"/>
    <path d="M12 40h41l-2 3H15Z" fill="currentColor"/>
    <path d="M11 47q5 5 11 0 5 5 10 0 6 5 11 0 5 4 10 0M24 53q8 3 16 0" stroke="#fff7d8" fill="none" stroke-width="2"/>`:`
    <path d="M16 36Q7 34 9 46Q15 41 18 42L23 48 20 53H26L29 43 36 42 40 48 45 48 42 45 42 37Z" fill="${dark}"/>
    <path d="M17 39Q12 30 23 30L35 31Q38 26 42 21L48 19 47 24 54 30Q55 35 49 34L44 32Q46 39 40 41H23L19 51H14Z" fill="#b3602d" stroke="${dark}" stroke-width="1.4"/>
    <path d="M35 30Q35 22 45 21L43 25 39 31Z" fill="${dark}"/>
    <path d="M24 31H35V38H24Z" fill="currentColor" stroke="${gold}"/>
    <circle cx="30" cy="17" r="5" fill="#f4b87d"/>
    <path d="M24 21H31L34 26 40 27 39 30 31 28 33 32 23 30Z" fill="currentColor" stroke="${dark}"/>
    <path d="M23 31H33L35 39H31L29 34H23Z" fill="#412e29"/>
    <path d="M20 16L25 14 26 10H33L34 14 39 15V17H21Z" fill="currentColor" stroke="${dark}"/>
    <circle cx="47" cy="27" r="1" fill="${dark}"/><path d="M44 32Q45 36 38 28" stroke="#513329" fill="none"/>`;
 return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="currentColor" stroke="${dark}" stroke-width="1.5"/>
   <circle cx="32" cy="32" r="27" fill="${sea?'#48858e':ivory}" stroke="${gold}" stroke-width="3"/>
   <circle cx="32" cy="32" r="25" stroke="#5d442e" stroke-width="1.4" fill="none"/>
   <g class="jr-stamp">${art}</g></svg>`;
}

// Overhead reference for devices without WebGL 2. Motion uses the same
// route, bends, timing and accepted moves as the perspective camera.
export function createTable(host,{onProject=()=>{},onBusy=()=>{}}={}){
 const board=document.createElement('div'),token=document.createElement('button');
 board.className='flat';
 board.innerHTML='<img draggable="false" alt="Game board" src="'+art.map+'">'+
    '<svg class="flat-route" aria-hidden="true" viewBox="0 0 2592 3887"><path class="jr-shadow"/><path class="jr-path"/><path class="jr-crossed" pathLength="1"/></svg>';
 token.type='button';token.className='jr-token';
 host.replaceChildren(board,token);
 const guide=board.querySelector('.flat-route'),ink=guide.querySelector('.jr-crossed');
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 let view,route=null,cam=null,zoom=1,dx=0,dy=0,drag=null,wide=false,lastMove=null,frame=0,disposed=false;
 let shift=null,drop=0,atSea,mark,wave,direction=1;
 const observer=new ResizeObserver(()=>{shift=null;requestDraw()});observer.observe(host);
 function requestDraw(){if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
 function trace(curve){
   guide.style.display=curve?'block':'none';
   if(!curve)return;
   const path=curve.getPoints(Math.ceil(curve.getLength()*9)).map(({x,y},i)=>
     (i?'L':'M')+(x*100).toFixed(1)+' '+(y*100).toFixed(1)).join('');
   for(const el of guide.children)el.setAttribute('d',path);
   ink.style.strokeDashoffset='1';
 }
 function preview(path){
   if(route)return;
   const curve=path?.length>1&&travel(path);
   trace(curve?.curves?.length?curve:null);
 }
 function frameAt(w,h,points){
   const list=[view.focus,...(view.targets||[])].map(id=>points[id]).filter(Boolean);
   const X=list.map(p=>p[0]),Y=list.map(p=>p[1]);
   const [l,r,t,b]=wide||!X.length?(view.sea?[0,2592,0,1300]:[0,2592,1300,3887]):
     [Math.min(...X)-340,Math.max(...X)+340,Math.min(...Y)-360,Math.max(...Y)+360];
   return {cx:(l+r)/2,cy:(t+b)/2,k:Math.min(w/(r-l),h/(b-t))};
 }
 function blend(a,b,t){
   return {cx:mix(a.cx,b.cx,t),cy:mix(a.cy,b.cy,t),k:mix(a.k,b.k,t)};
 }
 function setStamp(sea,i){
   const colour=view.players[i]?.color||'#9c482d';
   if(sea!==atSea){
     token.innerHTML='<i class="jr-wave"></i>'+stamp(sea);
     wave=token.querySelector('.jr-wave');mark=token.querySelector('.jr-stamp');
     token.dataset.do='learn:'+(sea?'ship':'rider');
     atSea=sea;
   }
   const label=(view.players[i]?.name||'Player')+' · '+(sea?'Ship · Learn about sailing':'Rider · Learn about movement');
   token.title=label;token.setAttribute('aria-label',label);
   token.style.setProperty('--jr-color',colour);guide.style.setProperty('--jr-color',colour);
   token.disabled=!!route;
 }
 function draw(now=performance.now()){
   if(disposed||!view)return;
   cancelAnimationFrame(frame);frame=0;
   const w=host.clientWidth,h=host.clientHeight;
   const points=view.sea?map.water:map.land;
   const moving=route?.at(now);
   let goal=frameAt(w,h,points),position=points[view.focus],lift=0,tilt=0,ripple=0;
   if(moving){
     const {point,ahead,behind,u,leave,arrive,moving:speed}=moving;
     position=[100*point.x,100*point.y];
     const follow={cx:position[0]+(ahead.x-point.x)*100,cy:position[1]+(ahead.y-point.y)*100,
                   k:Math.min(w/775,h/575)};
     goal=blend(route.origin,follow,smooth((now-route.time)/350));
     if(route.sea===view.sea&&view.focus===route.dest)goal=blend(goal,frameAt(w,h,points),arrive);
     ink.style.strokeDashoffset=String(1-u);
     const dist=route.length*u;
     if(Math.abs(ahead.x-behind.x)>.12)direction=ahead.x>behind.x?1:-1;
     lift=route.sea?2*Math.sin(dist*2.15)*speed:5*Math.abs(Math.sin(dist*3.25))*speed;
     tilt=(route.sea?7*Math.sin(dist*2):4*Math.sin(dist*3.25))*speed;
     lift+=6*Math.sin(leave*Math.PI);
     ripple=arrive;
   }else if(drop){
      const t=cap((now-drop)/610);
      lift=33*(1-smooth(t/.6))+4*Math.sin(Math.PI*smooth((t-.6)/.4));
      tilt=-8*(1-t);ripple=smooth((t-.5)/.5);
      if(t>=1)drop=0;
   }
   if(shift){
     const u=smooth((now-shift.time)/380);
     goal=blend(shift.from,goal,u);
     if(u>=1)shift=null;
   }
   cam=goal;
   const k=goal.k*zoom;
   // At coastal sites, leave breathing room for the pawn without devoting
   // half the screen to the felt beyond the edge of the map.
   const align=(size,total,focus,pad)=>total*k<=size?(size-total*k)/2:
     cap(size/2-focus*k,size-total*k-pad,pad);
   const x=align(w,2592,goal.cx,Math.max(0,45-60*k))+dx;
   const y=align(h,3887,goal.cy,Math.max(0,72-69*k))+dy;
   Object.assign(board.style,{width:2592*k+'px',height:3887*k+'px',transform:'translate3d('+x+'px,'+y+'px,0)'});
   const visible={},same=!moving||route.sea===view.sea;
   for(const [id,[a,b]] of Object.entries(points)){
     const u=a*k+x,v=b*k+y-(same&&id===view.focus?14:0);
     visible[id]={x:u,y:v,visible:same&&u>0&&u<w&&v>0&&v<h};
   }
   onProject(visible);
   token.hidden=!position;
   if(position){
     const tx=x+k*position[0],ty=y+k*position[1]+12-lift;
     token.style.transform='translate3d('+tx+'px,'+ty+'px,0) translate(-50%,-50%) rotate('+tilt+'deg)';
     mark.style.transform='scaleX('+direction+')';
     wave.style.opacity=String(Math.sin(Math.PI*ripple)*.85);
     wave.style.transform='scale('+(1+ripple*.56)+')';
   }
   if(moving?.end){
     route=null;travelling(host,null);trace(null);
     setStamp(!!view.sea,view.active);
     if(!view.fast)shift={time:now,from:cam};
     requestDraw();onBusy(false);return;
   }
   if(route||shift||drop)requestDraw();
 }
 function reset(){wide=false;dx=dy=0;zoom=1;drag=null}
 function follow(){
   reset();
   if(cam&&!view.fast&&!route)shift={from:cam,time:performance.now()};
   draw();
 }
 function scale(n){zoom=cap(zoom*n,.6,5);draw()}
 board.onpointerdown=e=>{if(route)return;drag=[e.clientX-dx,e.clientY-dy];board.setPointerCapture(e.pointerId)};
 board.onpointermove=e=>{if(drag){dx=e.clientX-drag[0];dy=e.clientY-drag[1];draw()}};
 board.onlostpointercapture=()=>drag=null;
 board.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.86:1.16)};
 function update(v){
   const previous=view,change=v.focus!==previous?.focus||v.sea!==previous?.sea;
   const fast=v.fast??quiet.matches,move=!fast&&v.move;
   view={...v,fast};
   const curve=move&&move!==lastMove&&move.path?.length>1&&travel(move.path);
   const now=performance.now(),wasBusy=!!route;
   let interrupted=false;
   if(curve?.curves?.length){
     reset();shift=null;drop=0;
     route={...journey(curve,!!move.sea,now),origin:cam||frameAt(host.clientWidth,host.clientHeight,v.sea?map.water:map.land),
            player:move.player,dest:move.path.at(-1)};
     trace(curve);travelling(host,move.player);
     if(!wasBusy)onBusy(true);
   }else if(fast||!route){
     interrupted=wasBusy;route=null;trace(null);travelling(host,null);
     if(change)reset();
     shift=!fast&&change&&cam?{from:cam,time:now}:null;
     drop=!fast&&change&&previous?.sea===v.sea?now:0;
     direction=v.sea?-1:1;
   }
   lastMove=move;
   setStamp(route?.sea??!!view.sea,route?.player??view.active);
   draw(now);
   if(interrupted)onBusy(false);
 }
 return {update,zoom:scale,follow,preview,overview(){follow();wide=true;draw()},
   dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();travelling(host,null);board.remove();token.remove()}};
}
