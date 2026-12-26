import art from './.art.json';
import {boardTrace as map} from './board.js';
// Lightweight overhead reference for devices without WebGL 2. Same game state and actions.
export function createTable(host,{onProject}){
  const board=document.createElement('div');
  board.className='flat';
  board.innerHTML='<img draggable="false" alt="Game board" src="'+art.map+'">';
  host.replaceChildren(board);
  let view,zoom=1,dx=0,dy=0,drag=null,wide=false;
  const observer=new ResizeObserver(draw);
  observer.observe(host);
  function draw(){
    if(!view)return;
    const points=view.sea?map.water:map.land;
    const list=[view.focus,...view.targets].map(id=>points[id]).filter(Boolean);
    const X=list.map(x=>x[0]),Y=list.map(x=>x[1]);
    const bounds=wide||!X.length?(view.sea?[0,2592,0,1300]:[0,2592,1300,3887]):[Math.min(...X)-340,Math.max(...X)+340,Math.min(...Y)-360,Math.max(...Y)+360];
    const [l,r,t,b]=bounds,w=host.clientWidth,h=host.clientHeight;
    const k=Math.min(w/(r-l),h/(b-t))*zoom;
    const x=w/2-(l+r)*.5*k+dx,y=h/2-(t+b)*.5*k+dy;
    Object.assign(board.style,{width:2592*k+'px',height:3887*k+'px',left:x+'px',top:y+'px'});
    const visible={};
    for(const [id,[a,b]] of Object.entries(points)){
      const u=a*k+x,v=b*k+y;
      visible[id]={x:u,y:v,visible:u>0&&u<w&&v>0&&v<h};
    }
    onProject(visible);
  }
  function follow(){wide=false;dx=dy=0;zoom=1;draw()}
  function scale(n){zoom=Math.max(.6,Math.min(5,zoom*n));draw()}
  board.onpointerdown=e=>{drag=[e.clientX-dx,e.clientY-dy];board.setPointerCapture(e.pointerId)};
  board.onpointermove=e=>{if(drag){dx=e.clientX-drag[0];dy=e.clientY-drag[1];draw()}};
  board.onlostpointercapture=()=>drag=null;
  board.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.86:1.16)};
  return {update(v){const change=v.focus!==view?.focus||v.sea!==view?.sea;view=v;if(change)follow();else draw()},
    zoom:scale,follow,overview(){follow();wide=true;draw()},dispose(){observer.disconnect();board.remove()}};
}
