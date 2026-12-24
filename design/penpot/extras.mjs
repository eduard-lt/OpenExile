// Draws the six map extras as a real Penpot file, with Penpot's own library. Pictures, words and
// verdicts come from src/mechanics/, so the design shows what the app will say.
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { mechanic, mechanics } from "../../src/mechanics/list.ts";
import { extraGlyphs } from "../../src/mechanics/extras/glyphs.ts";
import { ADVICE, essenceName, fitsFor, FOUND, PLACES, SLOTS, VAAL } from "../../src/mechanics/extras/essences.ts";
import { ATLAS, BOX_LANES, CHASES, chaseStops, NAMED_BOXES, reopenCosts, SHRINE_LANES, shortGold, SPIRITS, VENTOR, GILDED } from "../../src/mechanics/extras/boards.ts";

const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",ok:"#8fbf7a",avoid:"#e07a62",magic:"#8f9cff",rare:"#e9d66b",unique:"#d58a4b" };
const file = penpot.createBuildContext();
/* While `dry` is on nothing is drawn, so a drawer or board can be measured before it is drawn. */
let dry=false,outer=false;
const p=Object.fromEntries(["addFile","addPage","addBoard","addLibraryColor","addRect","addCircle","addPath","addText","addGroup","closeGroup","closeBoard","closePage","closeFile"].map(k=>[k,(...a)=>dry?undefined:file[k](...a)]));
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,st}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,st):[]});
const circle=(name,cx,cy,r,f,{s,sw=1,o=1,st}={})=>p.addCircle({name,x:cx-r,y:cy-r,width:2*r,height:2*r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,st):[]});
const svg=(name,d,{f,fo=1,s,sw=1.5}={})=>p.addPath({name,content:d,fills:f?fill(f,fo):[],strokes:s?stroke(s,sw):[]});
const move=(d,x,y,k)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,a,b)=>`${(x+a*k).toFixed(2)},${(y+b*k).toFixed(2)}`).replace(/ (?=[-\d])/g," ");
const glyph=(name,x,y,size,color,{fo=.28,sw=1.5}={})=>{const g=extraGlyphs[name],k=size/32;p.addGroup({name:`Picture: ${name}`});svg("Fill",move(g.fill,x,y,k),{f:color,fo});svg("Line",move(g.line,x,y,k),{s:color,sw});p.closeGroup();};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.35,lines=1}={})=>{
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  p.addText({name:t.slice(0,40),x,y,width:w,height:Math.ceil(size*lh*lines),growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});};
const wide=(t,size=13)=>t.length*size*.5;
const rows=(t,w,size=13)=>Math.max(1,Math.ceil(wide(t,size)*.97/w));
/* A drawer as tall as what `body(x,y,w)` draws; `body` returns where it ended. */
function drawer(x,y,w,title,help,body){const top=y+(help?66:46);dry=true;const end=body(x+16,top,w-32);dry=outer;const h=end+14-y;
  rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});text(title,x+16,y+13,w-32,{size:16,weight:700});if(help)text(help,x+16,y+37,w-32,{size:13,color:C.text2});body(x+16,top,w-32);return y+h+16;}
const seg=(x,y,items,on)=>{const ws=items.map(t=>wide(t)+28);let cx=x+2;rect("Segments",x,y,ws.reduce((a,b)=>a+b,4),32,C.wood0,{r:5,s:C.grainS});items.forEach((t,i)=>{if(i===on)rect("Chosen",cx,y+2,ws[i],28,C.label,{r:4,s:C.edge});text(t,cx,y+7,ws[i],{size:13,weight:i===on?700:400,color:i===on?C.ink:C.text2,align:"center"});cx+=ws[i];});};
const arrow=(x,y,down=false)=>svg("Next",down?`M${x-5},${y-3}L${x},${y+3}L${x+5},${y-3}`:`M${x-3},${y-5}L${x+3},${y}L${x-3},${y+5}`,{s:C.text3,sw:1.8});

const picturePath=(m,x,y,w,N)=>{const n=m.picture.length,h=N?n*72+4:158;rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});m.picture.forEach((s,i)=>{const cw=(w-32)/n;
  if(N){const cy=y+14+i*72;rect("Ground",x+16,cy,48,48,m.colour,{r:8,o:.13});glyph(s.glyph,x+24,cy+8,32,m.colour);text(s.name,x+76,cy+4,w-90,{weight:700});text(s.text,x+76,cy+24,w-90,{size:13,color:C.text2});if(i<n-1)arrow(x+40,cy+60,true);}
  else{const cx=x+16+cw*(i+.5);rect("Ground",cx-34,y+18,68,68,m.colour,{r:12,o:.13});glyph(s.glyph,cx-22,y+30,44,m.colour,{sw:1.7});text(s.name,cx-cw/2,y+96,cw,{weight:700,align:"center"});text(s.text,cx-cw/2+4,y+116,cw-8,{size:13,color:C.text2,align:"center",lines:2});if(i<n-1)arrow(cx+cw/2,y+52);}});return y+h+16;};
const steps=(m,x,y,w,N)=>drawer(x,y,w,"Do this","",(x,y,w)=>{const c=N?1:2,cw=(w-(c-1)*24)/c;let cy=y;for(let i=0;i<m.steps.length;i+=c){let tall=1;for(let j=0;j<c&&m.steps[i+j];j++){const s=m.steps[i+j],cx=x+j*(cw+24),l=rows(s,cw-34,14);tall=Math.max(tall,l);circle("Step",cx+11,cy+11,11,C.wood4);text(String(i+j+1),cx,cy+2,22,{size:12,weight:700,align:"center"});text(s,cx+34,cy+1,cw-34,{lines:l});}cy+=tall*19+13;}return cy-6;});

/* One kind of thing: picture, name, what it does. */
const tile=(k,x,y,w,h,color=C.text2)=>{rect("Kind",x,y,w,h,C.wood3,{r:5});glyph(k.art,x+10,y+h/2-13,26,color,{sw:1.4});text(k.name,x+46,y+h/2-18,w-50,{weight:700});text(k.gives,x+46,y+h/2+1,w-50,{size:12,color:C.text2});};
const TONE={ok:C.ok,avoid:C.avoid};
const laneHead=(l,x,y,w)=>{const c=TONE[l.tone]??C.text2;rect("Lane edge",x,y,w,3,c);glyph(l.art,x,y+10,20,c,{sw:1.3});text(l.name,x+28,y+11,w,{weight:700,color:c});return y+40;};
const board=(lanes,shares,cols,N)=>(x,y,w)=>{let cx=x,cy=y,max=y;const g=14;lanes.forEach((l,i)=>{const lw=N?w:(w-g*(lanes.length-1))*shares[i];let ly=laneHead(l,cx,cy,lw);const c=N?1:cols[i],tw=(lw-(c-1)*6)/c;l.kinds.forEach((k,j)=>tile(k,cx+(j%c)*(tw+6),ly+Math.floor(j/c)*54,tw,48));ly+=Math.ceil(l.kinds.length/c)*54;max=Math.max(max,ly);if(N)cy=ly+10;else cx+=lw+g;});return N?cy-10:max;};

const atlas=(id,colour,x,y,w,N)=>drawer(x,y,w,"On your Atlas","The picks that change it most.",(x,y,w)=>{const n=N?1:3,cw=(w-(n-1)*10)/n;let cy=y;ATLAS[id].forEach((k,i)=>{const cx=x+(N?0:i*(cw+10)),h=N?76:104;if(N&&i)cy+=84;rect("Atlas pick",cx,cy,cw,h,C.wood3,{r:8});rect("Ground",cx+10,cy+12,38,38,colour,{r:8,o:.13});glyph(k.art,cx+16,cy+18,26,colour,{sw:1.4});text(k.name,cx+58,cy+11,cw-64,{weight:700});text((k.choose?"Choose: ":"")+k.gives,cx+58,cy+31,cw-68,{size:13,color:C.text2,lines:3});if(k.level)text(`From level ${k.level} areas`,cx+cw-134,cy+h-21,126,{size:12,color:C.text3,align:"right"});});return cy+(N?76:104);});

/* Essences ---------------------------------------------------------------------------- */
const advise=(place,found,N)=>(x,y,w)=>{seg(x,y,PLACES.map(o=>o.name),place==="crystal"?0:1);let cy=y+46;text(place==="crystal"?"What does the crystal show?":"Which one do you have?",x,cy,w,{weight:700});cy+=26;
  const lw=N?w:w*.44,n=3,cw=(lw-16)/n;FOUND.forEach((f,i)=>{const on=f.id===found,cx=x+i*(cw+8);rect("Found",cx,cy,cw,96,on?C.label:C.wood3,{r:8,s:on?C.edge:C.grainS});glyph(f.art,cx+cw/2-18,cy+10,36,on?C.ink:mechanic("essences").colour,{sw:1.6});text(f.name,cx+4,cy+52,cw-8,{size:13,weight:700,align:"center",color:on?C.ink:C.text,lines:2});});
  const a=ADVICE[place][found],ax=N?x:x+lw+20,ay=N?cy+108:cy,aw=N?w:w-lw-20;rect("Answer",ax,ay,aw,96,C.wood1,{r:8,s:C.grain});glyph(a.art,ax+16,ay+24,48,C.text,{sw:1.8});text(a.title,ax+80,ay+(a.item?12:24),aw-90,{size:16,weight:700});text(a.why,ax+80,ay+(a.item?36:50),aw-90,{size:13,color:C.text2});
  if(a.item){const c=a.item==="magic"?C.magic:C.rare;rect("Item",ax+80,ay+62,aw>330?92:88,24,null,{r:4,s:c});text(a.item==="magic"?"Magic item":"Rare item",ax+80,ay+65,90,{size:12,color:c,align:"center"});arrow(ax+184,ay+74);rect("Item",ax+196,ay+62,aw-210,24,null,{r:4,s:C.rare});text(a.item==="magic"?"Rare, +1 modifier":"One modifier swapped",ax+196,ay+65,aw-210,{size:12,color:C.rare,align:"center"});}
  cy=ay+112;
  if(place==="crystal"){text("What a Vaal Orb does to the monster",x,cy,w,{weight:700});cy+=28;let bx=x;const T={good:C.ok,fine:C.text3,bad:C.avoid};VAAL.forEach(v=>{const bw=w*v.share/100;rect(v.name,bx+1,cy,Math.max(3,bw-2),22,T[v.tone],{r:3,o:.75});if(v.share>9)text(`${v.share}%`,bx,cy+3,bw,{size:12,weight:700,color:C.wood0,align:"center"});bx+=bw;});cy+=32;
    const c=N?1:5,vw=w/c;VAAL.forEach((v,i)=>{const vx=x+(i%c)*vw,vy=cy+Math.floor(i/c)*28;glyph(v.art,vx,vy,20,T[v.tone],{sw:1.3});text(`${v.name}, ${v.share}%`,vx+28,vy+1,vw-28,{size:13,color:C.text2});});cy+=Math.ceil(5/c)*28;}
  return cy;};
const finder=(slot,N)=>(x,y,w)=>{const ids=Object.keys(SLOTS),c=N?6:9,cw=(w-(c-1)*6)/c;ids.forEach((id,i)=>{const on=id===slot,cx=x+(i%c)*(cw+6),cy=y+Math.floor(i/c)*62;rect("Item",cx,cy,cw,56,on?C.label:C.wood3,{r:5,s:on?C.edge:C.grainS});glyph(SLOTS[id].art,cx+cw/2-14,cy+6,26,on?C.ink:C.text2,{sw:1.4});text(SLOTS[id].name,cx,cy+36,cw,{size:N?11:12,weight:on?700:400,align:"center",color:on?C.ink:C.text});});
  let cy=y+Math.ceil(ids.length/c)*62+12,max=cy;const f=fitsFor(slot),full=w;[["Use on a magic item",C.magic,f.magic],["Use on a rare item",C.rare,f.rare]].forEach(([t,col,list],i)=>{const lw=N?full:(full-14)*(i?.35:.65),lx=N?x:x+(i?(full-14)*.65+14:0),c2=N||i?1:2,tw=(lw-(c2-1)*6)/c2;let ly=N?max+(i?8:0):cy;rect("Lane edge",lx,ly,lw,3,col);text(t,lx,ly+10,lw,{weight:700,color:col});ly+=38;if(!list.length){text("None for this item.",lx,ly,lw,{color:C.text2});ly+=30;}list.forEach((row,j)=>{const fx=lx+(j%c2)*(tw+6),fy=ly+Math.floor(j/c2)*48;rect("Fit",fx,fy,tw,42,C.wood3,{r:5});text(row.effect,fx+10,fy+4,tw-16,{size:tw<300?13:14,weight:700});text(essenceName(row),fx+10,fy+23,tw-16,{size:12,color:C.text2});});ly+=Math.ceil(list.length/c2)*48;max=Math.max(max,ly);});return max;};

/* Azmeri Spirits ---------------------------------------------------------------------- */
const chase=(mode,colour,N)=>(x,y,w)=>{const c=CHASES[mode];seg(x,y,["Good chase","Common mistake"],mode==="good"?0:1);let cy=y+46;const n=5,cw=w/n,R=N?26:34,names=["Wisp","Pack","Pack","Pack","Rare"],base=cy+2*R+(N?142:140);
  for(let i=0;i<n;i++){const cx=x+cw*(i+.5),pack=i>0&&i<4,hit=!pack||i<=c.packs;if(i<n-1)rect("Path",cx+R+4,cy+R-1,cw-2*R-8,2,hit&&(i<c.packs||i===3)?colour:C.grainS);
    circle(names[i],cx,cy+R,R,hit?colour:C.wood3,{o:hit?.15:1,s:hit?colour:C.grainS,st:hit?undefined:"dashed"});glyph(i===0?"azmeri":pack?"pack":"crown",cx-R*.6,cy+R*.4,R*1.2,hit?colour:C.text3,{sw:1.6});
    if(pack&&hit){circle("Killed",cx+R*.75,cy+R*.3,10,c.killed?C.ok:C.avoid);c.killed?svg("Tick",`M${cx+R*.75-4},${cy+R*.3}L${cx+R*.75-1},${cy+R*.3+3}L${cx+R*.75+4},${cy+R*.3-4}`,{s:C.wood0,sw:2}):text("!",cx+R*.75-5,cy+R*.3-9,10,{size:13,weight:700,color:C.wood0,align:"center"});}
    text(names[i],cx-cw/2,cy+2*R+6,cw,{size:13,weight:700,align:"center",color:hit?C.text:C.text3});text(i===0?"Steer it":pack?(hit?(c.killed?"Kill it":"Still alive"):"Missed"):"Kill it last",cx-cw/2,cy+2*R+24,cw,{size:12,align:"center",color:C.text2});
    const lvl=chaseStops(mode)[i].loot;rect("Loot",cx-cw*.3,base-lvl*.9,cw*.6,lvl*.9,colour,{r:3,o:i===4?1:.4});}
  rect("Ground line",x,base,w,1,C.grainS);cy=base+12;text("Bars: extra loot",x+w-110,cy,110,{size:12,color:C.text3,align:"right"});text(c.title,x,cy,w,{weight:700});text(c.why,x,cy+20,w,{size:13,color:C.text2,lines:N?2:1});return cy+(N?56:40);};
const spirits=(colour,N)=>(x,y,w)=>{const n=N?1:4,cw=(w-(n-1)*10)/n;SPIRITS.forEach((s,i)=>{const cx=x+(N?0:i*(cw+10)),cy=y+(N?i*84:0),h=N?76:170;rect("Kind of spirit",cx,cy,cw,h,C.wood3,{r:8});const gs=N?44:56;glyph(s.art,N?cx+12:cx+cw/2-28,cy+(N?16:12),gs,colour,{sw:1.8});const tx=N?cx+70:cx,tw=N?cw-76:cw,al=N?"left":"center",ty=cy+(N?8:74);text(s.family,tx,ty,tw,{size:16,weight:700,align:al});text(s.animals,N?tx+70:tx,ty+(N?3:23),tw,{size:13,color:C.text2,align:al});text(s.danger,tx,ty+(N?24:46),tw,{size:13,color:C.avoid,align:al});text(s.drops,N?tx+88:tx,ty+(N?24:66),tw,{size:13,color:C.ok,align:al});});return y+(N?4*84-8:170);};

/* Strongboxes ------------------------------------------------------------------------- */
const upgrade=(colour,N)=>(x,y,w)=>{const lw=N?w:w*.46,s=N?44:50;let cy=y;text("Six modifiers on a good box",x,cy,lw,{weight:700});cy+=28;for(let i=0;i<6;i++){const cx=x+i*(s+8)+(i>3?14:0);rect("Modifier",cx,cy,s,s,colour,{r:8,o:i<4?.55:.22,s:colour});glyph(i<4?"star":"plus",cx+s/2-12,cy+s/2-12,24,C.text,{sw:1.4});}
  text("Orb of Alchemy: 4 at once",x,cy+s+8,4*(s+8),{size:13,color:C.text2});text("2 Exalted Orbs",x+4*(s+8)+14,cy+s+8,130,{size:13,color:C.text2});text("Already magic? Use a Regal Orb first, then Exalted Orbs.",x,cy+s+32,lw,{size:13,color:C.text2});
  let bx=N?x:x+lw+24,by=N?cy+s+70:y,bw=N?w:w-lw-24;text("Ventor's Contraption: gold for each opening",bx,by,bw,{weight:700});by+=28;const cost=reopenCosts(VENTOR),mx=cost[3];cost.forEach((g,i)=>{const len=Math.max(4,(bw-110)*g/mx);text(["1st","2nd","3rd","4th"][i],bx,by+1,30,{size:13,color:C.text2});rect("Gold",bx+36,by+1,len,18,i<2?C.ok:C.avoid,{r:3,o:.75});text(shortGold(g),bx+44+len,by+1,60,{size:13,weight:700});by+=26;});text(`Gilded Contraption is cheaper: ${reopenCosts(GILDED).map(shortGold).join(", ")}.`,bx,by+4,bw,{size:13,color:C.text2});return Math.max(cy+s+54,by+26);};
const named=(colour,N)=>(x,y,w)=>{const n=N?1:4,cw=(w-(n-1)*10)/n,h=N?84:182;NAMED_BOXES.forEach((b,i)=>{const cx=x+(N?0:i*(cw+10)),cy=y+(N?i*(h+8):0);rect("Named box",cx,cy,cw,h,C.wood3,{r:8});glyph(b.art,N?cx+12:cx+12,cy+12,N?44:44,C.unique,{sw:1.7});const tx=N?cx+70:cx+12,ty=N?cy+8:cy+64,tw=N?cw-78:cw-20;text(b.name,tx,ty,tw,{weight:700,color:C.unique});text(b.gives,tx,ty+20,tw,{size:13,color:C.text2,lines:3});text(b.todo,tx,N?ty+(rows(b.gives,tw)>1?54:42):cy+h-44,tw,{size:13,weight:700,lines:N?1:2});});return y+(N?4*(h+8)-8:h);};

/* Rogue Exiles ------------------------------------------------------------------------ */
const GEAR=["helmet","amulet","sword","body","ring","boots"];
const exile=(win,colour,N)=>(x,y,w)=>{seg(x,y,["You win","It wins"],win?0:1);const cy=y+48,pw=N?w:Math.min(w*.56,480),s=N?60:72,ph=3*s+24;rect("Fight",x,cy,pw,ph+24,C.wood0,{r:8,s:C.grain});const mx=x+pw/2;
  circle("Exile",mx,cy+12+ph/2,N?58:70,win?C.wood3:colour,{o:win?1:.15,s:win?C.grainS:colour});glyph(win?"exiles":"portal",mx-(N?36:44),cy+12+ph/2-(N?36:44),N?72:88,win?C.text3:colour,{sw:1.8});
  GEAR.forEach((g,i)=>{const gx=i<3?x+(N?24:36):x+pw-(N?24:36)-s,gy=cy+12+(i%3)*(s+12),uq=g==="sword"||g==="ring";rect(uq?"Unique":"Other gear",gx,gy,s,s,win?(uq?C.unique:C.text2):null,{r:8,o:.14,s:win?(uq?C.unique:C.text2):C.grainS,sw:1.5,st:win?undefined:"dashed"});glyph(g,gx+s/2-18,gy+s/2-18,36,win?(uq?C.unique:C.text2):C.grainS,{sw:1.7});});
  const tx=N?x:x+pw+24,ty=N?cy+ph+38:cy+30,tw=N?w:w-pw-24;text(win?"All of it drops":"It leaves, with all of it",tx,ty,tw,{size:20,weight:700});text(win?"A full set of gear, with every unique it fought with.":"Die once and it steps through a portal. No second try.",tx,ty+32,tw,{color:C.text2,lines:2});
  if(win){[["Unique",C.unique],["Other gear",C.text2]].forEach(([t,c],i)=>{rect("Key",tx+i*90,ty+84,14,14,c,{r:3,o:.3,s:c});text(t,tx+22+i*90,ty+81,60,{size:13,color:C.text2});});}return N?ty+(win?108:74):cy+ph+24;};

/* Summoning Circles ------------------------------------------------------------------- */
const rune=(n,colour,N)=>(x,y,w)=>{seg(x,y,["1 circle","2 circles","3 circles"],n-1);const cy=y+48,s=N?w:300,ph=240;rect("Map",x,cy,s,ph,C.wood0,{r:8,s:C.grain});const mx=x+s/2,my=cy+ph/2;circle("Glow",mx,my,64,colour,{o:.12});glyph("circles",mx-52,my-52,104,colour,{sw:2});
  [[-1,-.62],[1,.62]].forEach(([a,b],i)=>{const on=i<n-1,rx=mx+a*(s/2-44),ry=my+b*110;if(on)svg("Leads back",`M${rx-a*24},${ry-b*24}L${mx+a*62},${my+b*62}`,{s:colour,sw:2});rect("Rune",rx-20,ry-20,40,40,on?colour:null,{r:8,o:.2,s:on?colour:C.grainS,st:on?undefined:"dashed"});glyph("stele",rx-13,ry-13,26,on?colour:C.grainS,{sw:1.5});});
  const tx=N?x:x+s+28,ty=N?cy+ph+16:cy+16,tw=N?w:w-s-28;text(n===1?"One boss":`${n} bosses, one after the other`,tx,ty,tw,{size:20,weight:700});for(let i=0;i<3;i++){const bx=tx+i*(N?104:116),on=i<n,b=N?84:92;rect("Boss",bx,ty+40,b,b,on?colour:null,{r:12,o:.15,s:on?colour:C.grainS,st:on?undefined:"dashed"});glyph("bosses",bx+b/2-26,ty+40+b/2-26,52,on?colour:C.grainS,{sw:1.8});if(i<2)arrow(bx+b+12,ty+40+b/2);}
  text(n===1?"No runes on this map: one fight, and it is over.":`You see one circle and ${n===2?"a rune":"two runes"}. Each rune starts the circle again.`,tx,ty+(N?136:146),tw,{color:C.text2,lines:2});return N?ty+180:cy+ph;};

const RAIL=["Price check","Economy","Exchange routes","My listings"];
function page(name,X,id,N,draw){const m=mechanic(id),W=N?480:1180;const go=H=>{p.addBoard({name,x:X,y:0,width:W,height:H,fills:fill(C.wood1)});let x=X+(N?16:256),y=N?56:32,w=N?W-32:W-288;
  if(N){rect("Top bar",X,0,W,40,C.wood0);text("OpenExile",X+16,11,200,{weight:700});}else{rect("Rail",X,0,224,H,C.wood0);text("OpenExile",X+20,14,180,{weight:700});rect("Open page",X+12,84,200,32,C.label,{r:5,s:C.edge});text("Mechanics",X+44,91,150,{weight:700,color:C.ink});RAIL.forEach((t,i)=>text(t,X+44,160+i*32,150,{color:C.text2}));}
  const cell=Math.min(44,w/mechanics.length);mechanics.forEach((o,i)=>{if(o.id===id)rect("Open tab",x+i*cell,y-6,cell-2,34,C.label,{r:5});glyph(o.id,x+i*cell+cell/2-11,y,20,o.id===id?C.ink:C.text2,{sw:1.2});});y+=46;
  rect("Picture ground",x,y,56,56,m.colour,{r:10,o:.13});glyph(id,x+10,y+10,36,m.colour);text(m.name,x+70,y+4,w-70,{size:20,weight:700});text(m.line,x+70,y+32,w-70,{color:C.text2});y+=76;
  text("How it works",x+18,y,200,{size:16,weight:700});svg("Fold",`M${x+2},${y+8}L${x+7},${y+13}L${x+12},${y+8}`,{s:C.text3});y+=34;
  y=draw(x,y,w,m);y=atlas(id,m.colour,x,y,w,N)+6;text("Patch and doubts",x,y,w,{size:13,weight:700,color:C.text2});y+=20;for(const d of ["Patch 1.0.1. From guides and the game's data, not yet checked in the game.",...m.doubts]){const l=rows(d,w);text(d,x,y,w,{size:13,color:C.text3,lines:l});y+=l*18+4;}p.closeBoard();return y+28;};
  dry=outer=true;const H=go(100);dry=outer=false;go(H);return W+100;}
const D={
 essences:(place,found,slot,N)=>(x,y,w,m)=>{y=picturePath(m,x,y,w,N);y=steps(m,x,y,w,N);y=drawer(x,y,w,"Use, sell or corrupt?","",advise(place,found,N));return drawer(x,y,w,"Which one fits your item?","Pick the item. You see what each Essence is sure to add.",finder(slot,N));},
 azmeri:(mode,N)=>(x,y,w,m)=>{y=drawer(x,y,w,"The chase","",chase(mode,m.colour,N));y=steps(m,x,y,w,N);return drawer(x,y,w,"What the Rare turns into","",spirits(m.colour,N));},
 strongboxes:N=>(x,y,w,m)=>{y=picturePath(m,x,y,w,N);y=steps(m,x,y,w,N);y=drawer(x,y,w,"Which box is it?","",board(BOX_LANES,[.34,.66],[1,2],N));y=drawer(x,y,w,"Where to stop spending","",upgrade(m.colour,N));return drawer(x,y,w,"Boxes with a name","",named(m.colour,N));},
 shrines:N=>(x,y,w,m)=>{y=picturePath(m,x,y,w,N);y=steps(m,x,y,w,N);return drawer(x,y,w,"Now or later?","",board(SHRINE_LANES,[1/3,1/3,1/3],[1,1,1],N));},
 exiles:(win,N)=>(x,y,w,m)=>{y=drawer(x,y,w,"One fight, two endings","",exile(win,m.colour,N));return steps(m,x,y,w,N);},
 circles:(n,N)=>(x,y,w,m)=>{y=drawer(x,y,w,"How many circles does the map have?","",rune(n,m.colour,N));return steps(m,x,y,w,N);},
};
p.addFile({name:"OpenExile - Map extras"});for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});p.addPage({name:"Map extras"});
let X=0;for(const [n,id,N,d] of [
 ["Essences wide","essences",false,D.essences("crystal","low","gloves",false)],["Essences narrow, in the bag","essences",true,D.essences("bag","top","ring",true)],
 ["Azmeri wide","azmeri",false,D.azmeri("good",false)],["Azmeri narrow, mistake","azmeri",true,D.azmeri("mistake",true)],
 ["Strongboxes wide","strongboxes",false,D.strongboxes(false)],["Strongboxes narrow","strongboxes",true,D.strongboxes(true)],
 ["Shrines wide","shrines",false,D.shrines(false)],["Shrines narrow","shrines",true,D.shrines(true)],
 ["Exiles wide","exiles",false,D.exiles(true,false)],["Exiles narrow, it wins","exiles",true,D.exiles(false,true)],
 ["Circles wide","circles",false,D.circles(3,false)],["Circles narrow","circles",true,D.circles(2,true)]])X+=page(n,X,id,N,d);
p.closePage();p.closeFile();writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(file)));
