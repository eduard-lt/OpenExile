// Draws the Bosses and Keys and the Atlas Masters tabs as a .penpot file, with the app's own
// data and answers: node design/penpot/atlas.mjs atlas.penpot
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanic, mechanics } from "../../src/mechanics/list.ts";
import { cost, dearestDrops, missing, progress, shelves, wholeKey } from "../../src/mechanics/bosses/bosses.ts";
import { goalOf, goals, later, masterOf, masters, picks, ROWS } from "../../src/mechanics/masters/masters.ts";
const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",ok:"#8fbf7a" };
const file = penpot.createBuildContext();
/* While `dry` is on nothing is drawn, so a drawer can be measured before it is drawn. */
let dry=false;
const p=Object.fromEntries(["addFile","addPage","addBoard","addLibraryColor","addRect","addCircle","addPath","addText","addGroup","closeGroup","closeBoard","closePage","closeFile"].map(k=>[k,(...a)=>dry?undefined:file[k](...a)]));
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,st="solid"}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,st):[]});
const circle=(name,cx,cy,r,f,{s,sw=1}={})=>p.addCircle({name,x:cx-r,y:cy-r,width:2*r,height:2*r,fills:f?fill(f):[],strokes:s?stroke(s,sw):[]});
const move=(d,x,y,k)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,a,b)=>`${(x+a*k).toFixed(2)},${(y+b*k).toFixed(2)}`).replace(/ (?=[-\d])/g," ");
const svg=(name,d,{f,fo=1,s,sw=1.5,st}={})=>p.addPath({name,content:d,fills:f?fill(f,fo):[],strokes:s?stroke(s,sw,st):[]});
const art=(n,x,y,size,color)=>{const k=size/32,g=glyphs[n];p.addGroup({name:`Picture: ${n}`});svg("Fill",move(g.fill,x,y,k),{f:color,fo:.28});svg("Line",move(g.line,x,y,k),{s:color,sw:1.6});p.closeGroup();};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.35,lines=1}={})=>{
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  p.addText({name:t.slice(0,40)||"Text",x,y,width:w,height:Math.ceil(size*lh*lines),growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});};
const fits=(t,w,size=13)=>Math.max(1,Math.ceil(t.length*size*.47/w));
const drawer=(x,y,w,h,title)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});};
/* Measure, then draw the frame, then the content. */
const group=(x,y,w,title,body)=>{const was=dry;dry=true;const h=body(y+46)+16-y;dry=was;drawer(x,y,w,h,title);body(y+46);return h;};
const chev=(x,y,c=C.text3)=>svg("Open",`M${x},${y}L${x+4},${y+4}L${x+8},${y}`,{s:c});
const colourOf=b=>mechanic(b.mechanic??"bosses").colour;

/* Shared parts of the frame -------------------------------------------------------------- */
function steps(x,y,w,list,N){return group(x,y,w,"Do this",top=>{const cw=N?w-32:(w-56)/2;let cy=top,row=0;list.forEach((t,i)=>{const l=fits(t,cw-34,14),cx=N?x+16:x+16+(i%2)*(cw+24);circle("Step",cx+11,cy+11,11,C.wood4);text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(t,cx+34,cy+1,cw-34,{lines:l});row=Math.max(row,l);if(N||i%2||i===list.length-1){cy+=row*19+11;row=0;}});return cy-6;});}
function nums(x,y,w,list,N){const h=N?list.length*34+16:68;rect("Numbers",x,y,w,h,C.wood2,{r:8,s:C.grain});list.forEach(([a,b],i)=>{if(N){text(a,x+16,y+10+i*34,84,{size:16,weight:700});text(b,x+104,y+13+i*34,w-120,{size:12,color:C.text2});}else{const cx=x+16+i*(w-32)/list.length;text(a,cx,y+8,200,{size:20,weight:700,lh:1.3});text(b,cx,y+38,270,{size:12,color:C.text2});}});return h;}
function flow(x,y,w,S,c,N){const h=N?4*72+8:160;drawer(x,y,w,h);S.forEach(({glyph:g,name:a,text:b},i)=>{if(N){const cy=y+12+i*72;rect("Ground",x+16,cy,48,48,c,{r:8,o:.13});art(g,x+24,cy+8,32,c);text(a,x+76,cy+4,w-90,{weight:700});text(b,x+76,cy+24,w-90,{size:13,color:C.text2});}
  else{const cw=(w-32)/4,cx=x+16+i*cw;rect("Ground",cx+cw/2-34,y+18,68,68,c,{r:12,o:.13});art(g,cx+cw/2-22,y+30,44,c);text(a,cx,y+98,cw,{weight:700,align:"center"});text(b,cx,y+119,cw,{size:13,color:C.text2,align:"center"});if(i<3)svg("Next",`M${cx+cw-3},${y+47}L${cx+cw+2},${y+52}L${cx+cw-3},${y+57}`,{s:C.text3});}});return h;}

/* Bosses and Keys ------------------------------------------------------------------------ */
const PRICES={"Ancient Crisis Fragment":450,"Faded Crisis Fragment":380,"Weathered Crisis Fragment":520,"Origin Spark":700,"Origin Cradle":640,"Sevira's First Signet":1038,"Sevira's Second Signet":1260,"Sevira's Third Signet":1100,"Breachlord Sac":1747,"Raven's Reflection":1574,"An Audience with the King":455,"Call of the Shadows":95,"Kulemak's Invitation":1347,"The Triskelion Reforged":610,"Cowardly Fate":120,"Deadly Fate":90,"Victorious Fate":140,
  "Sacred Flame":5200,"The Adorned":3900,"Ingenuity":380,"Split Personality":2100,"Controlled Metamorphosis":1450,"Periphery":990,"Pragmatism":800};
const money=v=>v==null?"No price":v>=412?`${+(v/412).toFixed(2)} div`:`${Math.round(v)} ex`;
function slot(x,y,w,h,piece,have,c,wide){const full=have>=piece.count,ink=full?C.ink:C.text,ink2=full?C.ink2:C.text2;
  rect(full?"Piece you have":"Piece",x,y,w,h,full?C.label:C.wood3,{r:5,s:full?C.edge:C.grainS});
  if(wide){art(piece.glyph,x+12,y+h/2-14,28,full?C.ink:c);text(piece.short,x+52,y+h/2-20,w-60,{weight:700,color:ink});text(piece.from,x+52,y+h/2+1,w-60,{size:12,color:ink2});
    if(piece.count>1)for(let i=0;i<piece.count;i++)rect(i<have?"Have":"Still needed",x+w-16-(piece.count-i)*17,y+h/2-9,13,18,i<have?(full?C.ink:C.label):null,{r:2,s:i<have?C.edge:C.text3});}
  else{art(piece.glyph,x+w/2-12,y+7,24,full?C.ink:c);text(piece.short,x,y+34,w,{size:13,weight:700,color:ink,align:"center"});text(piece.from,x,y+52,w,{size:12,color:ink2,align:"center"});}}
function card(boss,x,y,w,owned,open,draw=true){const c=colourOf(boss),left=missing(boss,owned),begun=left.length<boss.pieces.length||left[0].count<boss.pieces[0].count;const n=boss.pieces.length,sh=n===1?50:74;let h=98+sh;
  const lines=boss.how.map(t=>fits(t,w-46));if(open)h+=lines.reduce((s,l)=>s+l*18+4,0)+30+boss.drops.length*22;if(!draw)return h;
  rect("Boss",x,y,w,h,C.wood1,{r:8,s:left.length?C.grain:C.edge});rect("Ground",x+12,y+12,36,36,c,{r:8,o:.13});art(boss.glyph,x+17,y+17,26,c);
  text(boss.name,x+58,y+10,w-170,{weight:700});text(boss.points?`${boss.points} Atlas points`:"",x+58,y+29,w-170,{size:12,color:C.text2});
  text(!left.length?"Ready":money(cost(left,PRICES)),x+w-132,y+10,120,{weight:700,align:"right"});text(!left.length?"":begun?"for the rest":"whole key",x+w-132,y+29,120,{size:12,color:C.text2,align:"right"});
  const sw=(w-24-(n-1)*8)/n;boss.pieces.forEach((piece,i)=>slot(x+12+i*(sw+8),y+58,sw,sh,piece,Math.min(owned[piece.name]??0,piece.count),c,n===1));
  const fy=y+69+sh;art("door",x+12,fy,18,C.text2);text(boss.place,x+36,fy,w-150,{size:13,color:C.text2});text("How and drops",x+w-126,fy,94,{size:13,color:C.text2,align:"right"});chev(x+w-23,fy+7,C.text2);
  if(open){let ly=fy+29;boss.how.forEach((t,i)=>{circle("Step",x+20,ly+9,8,C.wood4);text(String(i+1),x+12,ly+2,16,{size:11,weight:700,align:"center"});text(t,x+36,ly,w-46,{size:13,lines:lines[i]});ly+=lines[i]*18+4;});ly+=4;text("Only from this boss",x+12,ly,w-24,{size:12,weight:700,color:C.text2});ly+=20;boss.drops.forEach(d=>{text(d,x+12,ly,w-120,{size:13});text(PRICES[d]?money(PRICES[d]):"",x+w-112,ly,100,{size:13,weight:700,align:"right"});ly+=22;});}
  return h;}
function keys(x,y,w,owned,openId,N){return group(x,y,w,"Your boss keys",top=>{let cy=top-8;const ix=x+16,iw=w-32;text("Tap the pieces you own.",ix,cy,iw,{size:13,color:C.text2});cy+=26;
  const {ready,begun}=progress(owned);
  if(ready.length||begun.length){const rows=[...ready.map(b=>["ready",b]),...begun.map(b=>["begun",b])],rh=N?58:44;rect("What you can fight",ix,cy,iw,rows.length*rh+8,C.wood0,{r:8,s:C.grain});rows.forEach(([k,b],i)=>{const ry=cy+4+i*rh+(N?4:8);
    if(k==="ready"){rect("Ready",ix+10,ry,62,24,C.label,{r:4});text("Ready",ix+10,ry+4,62,{size:12,weight:700,color:C.ink,align:"center"});text(b.name,ix+84,ry+2,220,{weight:700});text(`At ${b.place}`,N?ix+84:ix+220,ry+(N?22:3),260,{size:13,color:C.text2});rect("Key used",ix+iw-88,ry-1,78,28,C.wood3,{r:5,s:C.grainS});text("Key used",ix+iw-88,ry+4,78,{size:13,align:"center"});}
    else{const left=missing(b,owned);text("Needs",ix+10,ry+4,62,{size:12,color:C.text2,align:"center"});text(b.name,ix+84,ry+2,220,{weight:700});text(left.map(({piece,count})=>`${count>1?`${count} `:""}${piece.short} from ${piece.from}`).join(", "),N?ix+84:ix+220,ry+(N?22:3),N?iw-90:420,{size:13,color:C.text2});text(money(cost(left,PRICES)),ix+iw-110,ry+2,100,{weight:700,align:"right"});}});cy+=rows.length*rh+20;}
  for(const shelf of shelves){text(shelf.name,ix,cy,iw,{size:13,weight:700,color:C.text2});cy+=26;const n=N?1:2,cw=(iw-(n-1)*12)/n;for(let i=0;i<shelf.bosses.length;i+=n){const row=shelf.bosses.slice(i,i+n);let rh=0;row.forEach((b,j)=>{rh=Math.max(rh,card(b,ix+j*(cw+12),cy,cw,owned,b.id===openId));});cy+=rh+12;}cy+=6;}
  text("No key to collect",ix,cy+5,130,{size:13,color:C.text2});let bx=N?ix:ix+122;if(N)cy+=28;[["Zarokh: Sekhemas",130],["Atziri: Temple",112]].forEach(([t,bw])=>{rect("Button",bx,cy,bw,28,C.wood3,{r:5,s:C.grainS});text(t,bx,cy+5,bw,{size:13,align:"center"});bx+=bw+8;});return cy+28;});}
function worth(x,y,w){return group(x,y,w,"Worth money",top=>{let cy=top;text("Dearest boss drops today",x+16,cy,w-32,{size:12,weight:700,color:C.text3});cy+=24;for(const {name,boss,price} of dearestDrops(PRICES)){art(boss.glyph,x+16,cy,22,colourOf(boss));text(name,x+50,cy+2,190);text(boss.name,x+230,cy+3,w-360,{size:13,color:C.text2});text(money(price),x+w-116,cy+2,100,{weight:700,align:"right"});cy+=30;}text("poe2scout, 4 minutes ago.",x+16,cy,w-32,{size:12,color:C.text3});return cy+14;});}

/* Atlas Masters -------------------------------------------------------------------------- */
function meet(x,y,w,c,N){const h=N?320:224;drawer(x,y,w,h);const cx=x+w/2,cy=y+(N?160:122);
  const at={jado:[cx,y+44],hilda:N?[x+70,y+226]:[x+w*.36,y+178],doryani:N?[x+w-70,y+226]:[x+w*.64,y+178]};
  for(const [mx,my] of Object.values(at))svg("Way",`M${cx},${cy}L${mx},${my}`,{s:C.grainS,sw:2,st:"dashed"});
  circle("Start",cx,cy,26,C.wood3,{s:C.text3});text("Start",cx-26,cy-9,52,{size:13,weight:700,align:"center"});
  for(const m of masters){const [mx,my]=at[m.id];rect("Ground back",mx-28,my-28,56,56,C.wood2,{r:12});rect("Ground",mx-28,my-28,56,56,c,{r:12,o:.13});art(m.glyph,mx-18,my-18,36,c);
    if(m.id==="jado"||!N){const left=m.id==="hilda",tx=left?mx-28-12-230:mx+40,al=left?"right":"left";text(m.name,tx,my-28,230,{weight:700,align:al});text(m.meet,tx,my-9,230,{size:13,align:al});text(m.good,tx,my+9,230,{size:13,color:C.text2,align:al});}
    else{const tw=w/2-20,tx=m.id==="hilda"?x+12:x+w/2+8,al=m.id==="hilda"?"left":"right";text(m.name,tx,my+34,tw,{weight:700,align:al});text(m.meet,tx,my+53,tw,{size:12,align:al});text(m.good,tx,my+70,tw,{size:12,color:C.text2,align:al});}}
  return h;}
function picker(x,y,w,goalId,openRows,N,c){const goal=goalOf(goalId),master=masterOf(goal.master),taken=picks(goal,openRows);return group(x,y,w,"What do you farm?",top=>{let cy=top;const ix=x+16,iw=w-32,n=N?2:5,gw=(iw-(n-1)*8)/n;
  goals.forEach((g,i)=>{const gx=ix+(i%n)*(gw+8),gy=cy+Math.floor(i/n)*(N?48:80),on=g.id===goalId;rect(on?"Chosen goal":"Goal",gx,gy,gw,N?42:72,on?C.label:C.wood3,{r:5,s:on?C.edge:C.grainS});if(N){art(g.glyph,gx+8,gy+9,24,on?C.ink:C.text2);text(g.name,gx+40,gy+12,gw-44,{size:13,weight:on?700:400,color:on?C.ink:C.text});}else{art(g.glyph,gx+gw/2-15,gy+9,30,on?C.ink:C.text2);text(g.name,gx,gy+46,gw,{size:13,weight:on?700:400,color:on?C.ink:C.text,align:"center"});}});
  cy+=(N?5*48:2*80)+12;
  const lw=N?iw:(iw-20)*.42,rx=N?ix:ix+lw+20,rw=N?iw:(iw-20)*.58;let ly=cy;
  rect("Ground",ix,ly,40,40,c,{r:8,o:.13});art(master.glyph,ix+6,ly+6,28,c);text(`Use ${master.name}`,ix+52,ly,lw-60,{size:16,weight:700});text(master.good,ix+52,ly+21,lw-60,{size:13,color:C.text2});ly+=52;
  for(const o of taken){const l=fits(o.effect,lw-24,13);const oh=36+l*18;rect("Take",ix,ly,lw,oh,C.wood3,{r:5});text(o.name,ix+12,ly+7,lw-70,{weight:700});text(`Row ${o.row}`,ix+lw-62,ly+8,50,{size:12,color:C.text2,align:"right"});text(o.effect,ix+12,ly+27,lw-24,{size:13,color:C.text2,lines:l});ly+=oh+6;}
  for(const o of later(goal,openRows)){rect("Later",ix,ly,lw,32,null,{r:5,s:C.grainS,st:"dashed"});text(o.name,ix+12,ly+7,lw-110,{size:13,color:C.text2});text(`Later, row ${o.row}`,ix+lw-102,ly+7,90,{size:12,color:C.text2,align:"right"});ly+=38;}
  const tl=fits(goal.tip,lw-28);svg("Info",`M${ix+7},${ly+8}L${ix+7},${ly+15}M${ix+7},${ly+4}L${ix+7},${ly+5}`,{s:C.text2});text(goal.tip,ix+22,ly+1,lw-22,{size:13,color:C.text2,lines:tl});ly+=tl*18+4;
  let ry=N?ly+16:cy;const tabW=rw/3;rect("Masters",rx,ry,rw,34,C.wood0,{r:5,s:C.grainS});masters.forEach((m,i)=>{const on=m===master;if(on)rect("Shown",rx+i*tabW+2,ry+2,tabW-4,30,C.label,{r:4});text(m.name,rx+i*tabW,ry+8,tabW,{size:13,weight:on?700:400,color:on?C.ink:C.text2,align:"center"});});ry+=44;
  text("Tap the last row you have opened.",rx,ry,rw,{size:13,color:C.text2});ry+=26;
  const hw=N?96:112,ow=(rw-hw-18)/3;for(const row of ROWS){const isOpen=row<=openRows,last=row===openRows;rect(last?"Last open row":"Row",rx,ry,hw,58,isOpen?C.wood4:null,{r:5,s:last?C.edge:C.grainS});text(isOpen?`Row ${row}`:`Row ${row}, closed`,rx+8,ry+6,hw-12,{size:13,weight:700,color:isOpen?C.text:C.text2});text(master.tasks[row-1],rx+8,ry+24,hw-12,{size:12,color:C.text2,lines:2,lh:1.2});
    master.options.filter(o=>o.row===row).forEach((o,i)=>{const ox=rx+hw+6+i*(ow+6),on=taken.includes(o);rect(on?"Take":"Option",ox,ry,ow,58,on?C.label:isOpen?C.wood3:null,{r:5,s:on?C.edge:C.grain});const l=Math.max(o.name.length>ow/6.4?2:1,1);text(o.name,ox+3,ry+(l===2?13:21),ow-6,{size:12,weight:on?700:400,color:on?C.ink:isOpen?C.text:C.text3,align:"center",lines:2});});ry+=64;}
  const say=openRows<4?master.hint:"Tap an option to read what it does.",sl=fits(say,rw-24);rect("What it does",rx,ry+2,rw,26+sl*18,C.wood0,{r:5,s:C.grain});text(say,rx+12,ry+15,rw-24,{size:13,color:C.text2,lines:sl});ry+=28+sl*18;return Math.max(ly,ry);});}

function page(name,x0,w,id,N,body,H){p.addBoard({name,x:x0,y:0,width:w,height:H,fills:fill(C.wood1)});const m=mechanic(id),x=x0+(N?16:256),cw=N?w-32:w-288;let y=N?64:32;
  if(!N){rect("Rail",x0,0,224,H,C.wood0);text("OpenExile",x0+20,14,180,{weight:700});rect("Open page",x0+12,80,200,32,C.label,{r:5});text("Start",x0+48,54,120,{color:C.text2});text("Mechanics",x0+48,86,120,{weight:700,color:C.ink});}else{rect("Top bar",x0,0,w,48,C.wood0);text("OpenExile",x+0,14,200,{weight:700});}
  let sx=x;mechanics.forEach(({id:n})=>{if(sx+34>x+cw){sx=x;y+=38;}const on=n===id;if(on)rect("Current",sx,y,34,34,C.label,{r:5,s:C.edge});art(n,sx+7,y+7,20,on?C.ink:C.text2);sx+=37;});y+=54;
  rect("Ground",x,y,56,56,m.colour,{r:10,o:.13});art(id,x+10,y+10,36,m.colour);text(m.name,x+70,y+4,cw-70,{size:20,weight:700,lh:1.2});text(m.line,x+70,y+31,cw-70,{color:C.text2});y+=76;
  chev(x+4,y+9);text("How it works",x+24,y,200,{size:16,weight:700});y+=32;y=body(x,y,cw,m);
  text("Patch and doubts",x,y,cw,{size:13,weight:700,color:C.text2});y+=22;for(const d of ["Patch 1.0.1. From player guides, not yet checked in the game.",...(m.doubts??[])]){const l=fits(d,cw);text(d,x,y,cw,{size:13,color:C.text3,lines:l});y+=l*18+4;}
  console.log(name,"needs",Math.round(y+24),"has",H);p.closeBoard();return y+24;}
const both=(name,x0,w,id,N,body)=>{dry=true;const H=Math.round(page(name,x0,w,id,N,body,100));dry=false;page(name,x0,w,id,N,body,H);};
const bossBody=(owned,open,N)=>(x,y,w,m)=>{y+=flow(x,y,w,m.picture,m.colour,N)+16;y+=steps(x,y,w,m.steps,N)+16;y+=nums(x,y,w,m.numbers,N)+16;y+=keys(x,y,w,owned,open,N)+16;return y+worth(x,y,w)+20;};
const masterBody=(goal,rows,N)=>(x,y,w,m)=>{y+=meet(x,y,w,m.colour,N)+16;y+=steps(x,y,w,m.steps,N)+16;y+=nums(x,y,w,m.numbers,N)+16;return y+picker(x,y,w,goal,rows,N,m.colour)+20;};

p.addFile({name:"OpenExile - Bosses and Keys, Atlas Masters"});
for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
const some={"Ancient Crisis Fragment":1,"Faded Crisis Fragment":1,"Breachlord Sac":1,"Call of the Shadows":3};
p.addPage({name:"Bosses and Keys"});
both("Bosses wide - some keys",0,1180,"bosses",false,bossBody(some,null,false));
both("Bosses wide - Xesht open",1280,1180,"bosses",false,bossBody({},"xesht",false));
both("Bosses narrow 480",2560,480,"bosses",true,bossBody(some,"ash",true));
both("Masters wide - three same Tablets",3140,1180,"masters",false,masterBody("tablets",4,false));
both("Masters wide - two rows open",4420,1180,"masters",false,masterBody("citadels",2,false));
both("Masters narrow 480",5700,480,"masters",true,masterBody("spirits",4,true));
p.closePage();p.closeFile();
writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(file)));
