import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {build} from 'esbuild';
import {tileSVG} from './tile-art.mjs';
import {mapSVG} from './map-art.mjs';
import {privateTiles} from './actions.js';
import {cards} from './engine.js';

process.chdir(path.dirname(fileURLToPath(import.meta.url)));
// Build only from the original illustrations here. No local caches or external files.
const asImage=buf=>'data:image/webp;base64,'+buf.toString('base64');
const art={cover:asImage(await fs.readFile('art/cover.webp'))};
const render=async(svg,width)=>asImage(await sharp(Buffer.from(svg)).resize(width).webp({quality:91}).toBuffer());
art.map='data:image/svg+xml;base64,'+Buffer.from(mapSVG()).toString('base64');
for(const id of [...'ABCDEFGH','B2','C2','G2','H2',...Object.keys(privateTiles),
  'shepherd','craftsman','sailor','shearer','rock','flood']){
  art[id]=await render(tileSVG(id),212);
}
const atlas=sharp('art/flock.png');
const meta=await atlas.metadata(),w=meta.width/4,h=meta.height/4;
const faces=['Shropshire','English Leicester','Merino','Southdown','Dorset Horn','Lincoln',
  'Corriedale','Hampshire','Ryeland','Suffolk','Romney','Bonus3','Bonus7','Sheepdog','Kotare','Ferry'];
for(const [i,id] of faces.entries()){
 const crop={left:Math.round((i%4)*w)+3,top:Math.round(Math.floor(i/4)*h)+3,width:Math.floor(w)-6,height:Math.floor(h)-6};
 art[id]=asImage(await atlas.clone().extract(crop).resize(320).webp({quality:91}).toBuffer());
}
function contract(c,id){
 const name=c.immediate;
 const colors=['#2e654e','#8a5231','#306273','#8d623b','#484d76'];
 const accent=colors[Number(id.match(/\d+/)[0])%colors.length];
 const seals=Array.from({length:c.points},(_,i)=>`<path transform="translate(${106+(i-(c.points-1)/2)*23} 114)" d="M0 -9L3 -3L10 0L3 3L0 9L-3 3L-10 0L-3 -3Z"/>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 212 160" width="212" height="160">
 <rect width="212" height="160" fill="${accent}"/><circle cx="107" cy="84" r="66" stroke="#ffe8a9" stroke-width="1" opacity=".6" fill="none"/>
 <path d="M14 39L27 18H185L198 39V121L185 142H27L14 121Z" fill="none" stroke="#f6d886"/>
 <g fill="#fff4d6" text-anchor="middle" font-family="Georgia,serif">
 <text x="106" y="57" font-size="14" letter-spacing="1">OBJECTIVE</text>
 <text x="106" y="87" font-size="23">${name}</text></g>
 <g fill="#ffcf7f">${seals}</g></svg>`;
}
for(const [id,c] of Object.entries(cards))if(c.type==='objective')art[id]=await render(contract(c,id),320);
Object.assign(art,{Bonus1:art.Ferry,Bonus2:art.Kotare,Bonus4:art.A,Bonus5:art.Ferry,Bonus6:art.D});
for(const id of Object.keys(cards))if(!art[id])throw Error('Missing card '+id);
// Bundle in memory so copying an old cache into this directory cannot affect the release.
const result=await build({entryPoints:['client.js'],bundle:true,write:false,format:'iife',
  plugins:[{name:'original-illustrations',setup(b){
    b.onResolve({filter:/^\.\/\.art\.json$/},()=>({path:'art',namespace:'illustrations'}));
    b.onLoad({filter:/.*/,namespace:'illustrations'},()=>({loader:'json',contents:JSON.stringify(art)}));
  }}],target:'es2021',minify:true,legalComments:'eof',charset:'utf8'});
const styles=(await Promise.all(['style.css','tutorial.css','portraits.css','handbook.css','motion.css','station.css','collection.css','markets.css','shipping.css','playback.css','strategy.css','journey.css','token-guide.css','live.css','player-view.css','open-game.css','score-preview.css','compare.css','strategy-play.css'].map(n=>fs.readFile(n,'utf8')))).join('\n');
const app=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Great Western Trail · New Zealand</title><style>'+styles+'</style></head><body><div id="app"></div><div id="dialog"></div><div id="notice" role="status"></div><script>'+app+'</script></body></html>';
const notices=await fs.readFile('THIRD_PARTY_NOTICES.txt','utf8');
await fs.writeFile('index.html',html+'\n<!--\n'+notices+'\n-->\n');
console.log('Built index.html with '+Object.keys(art).length+' illustrations, '+(Buffer.byteLength(html)/1e6).toFixed(2)+' MB');
