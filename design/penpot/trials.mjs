// Draws the two Trial tabs as a real Penpot file, with Penpot's own library. Pictures, words
// and verdicts come from src/mechanics/trials/, so the design shows what the app will say.
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanic, mechanics } from "../../src/mechanics/list.ts";
import { TRAITS } from "../../src/mechanics/build.ts";
import { trialGlyphs } from "../../src/mechanics/trials/glyphs.ts";
import { lanes, rank } from "../../src/mechanics/trials/choice.ts";
import { CHAOS_TRAITS, PENALTIES, ROMAN, isBossRound, penalty, stepNow, weigh } from "../../src/mechanics/trials/chaos.ts";
import { AFFLICTIONS, BOONS, SEKHEMAS_TRAITS, cureFor, weighAffliction } from "../../src/mechanics/trials/afflictions.ts";
import { count, GOOD_WAY, laneOfRoom, LINKS, MAP, MISTAKE_WAY, ROOMS, taken as walked } from "../../src/mechanics/trials/path.ts";

const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",ok:"#8fbf7a",warn:"#e0a54a",avoid:"#e07a62" };
const file = penpot.createBuildContext();
/* While `dry` is on nothing is drawn, so a drawer can be measured before it is drawn. */
let dry=false;
const p=Object.fromEntries(["addFile","addPage","addBoard","addLibraryColor","addRect","addCircle","addPath","addText","addGroup","closeGroup","closeBoard","closePage","closeFile"].map(k=>[k,(...a)=>dry?undefined:file[k](...a)]));
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,st}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,st):[]});
const circle=(name,cx,cy,r,f,{s,sw=1,o=1}={})=>p.addCircle({name,x:cx-r,y:cy-r,width:2*r,height:2*r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw):[]});
const svg=(name,d,{f,fo=1,s,sw=1.5,st}={})=>p.addPath({name,content:d,fills:f?fill(f,fo):[],strokes:s?stroke(s,sw,st):[]});
const move=(d,x,y,k)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,a,b)=>`${(x+a*k).toFixed(2)},${(y+b*k).toFixed(2)}`).replace(/ (?=[-\d])/g," ");
const all={...glyphs,...trialGlyphs};
const glyph=(name,x,y,size,color,{fo=.28,sw=1.5}={})=>{const g=all[name],k=size/32;p.addGroup({name:`Picture: ${name}`});
  svg("Fill",move(g.fill,x,y,k),{f:color,fo});svg("Line",move(g.line,x,y,k),{s:color,sw});p.closeGroup();};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.35,lines=1}={})=>{
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  p.addText({name:t.slice(0,40),x,y,width:w,height:Math.ceil(size*lh*lines),growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});};
const wide=(t,size=13)=>t.length*size*.5;
const drawer=(x,y,w,h,title,help)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});if(help)text(help,x+16,y+38,w-32,{size:13,color:C.text2});};
const LANE={good:C.ok,fine:C.text2,bad:C.avoid};
/* Shape as well as colour: dot, bar, diamond. */
const mark=(lane,x,y,c=LANE[lane])=>lane==="good"?circle("Good",x,y,5,c):lane==="fine"?rect("Careful",x-6,y-2,12,4,c,{r:2}):svg("Avoid",`M${x},${y-7}L${x+7},${y}L${x},${y+7}L${x-7},${y}Z`,{f:c});

function chips(items,on,x,y,w){let cx=x,cy=y;for(const t of items){const tw=wide(t)+26;if(cx+tw>x+w){cx=x;cy+=36;}const s=on.includes(t);
  rect("Build chip",cx,cy,tw,28,s?C.label:C.wood3,{r:14,s:s?C.edge:C.grainS});text(t,cx,cy+5,tw,{size:13,weight:s?700:400,color:s?C.ink:C.text,align:"center"});cx+=tw+8;}return cy+28;}

/* What is on offer, best first. */
const WORD={good:"Take this",fine:"Careful",bad:"Avoid"};
function offers(verdicts,x,y,w,narrow,took){const n=narrow?1:3,g=12,cw=(w-(n-1)*g)/n,h=narrow?(took?118:92):took?164:132;const done=verdicts.length>1;
  for(let i=0;i<3;i++){const cx=x+(narrow?0:i*(cw+g)),cy=y+(narrow?i*(h+8):0),v=verdicts[i];
    if(!v){rect("Empty place",cx,cy,cw,h,null,{r:8,s:C.grainS,st:"dashed"});text(i===verdicts.length?"Click one below":"",cx,cy+h/2-9,cw,{size:13,color:C.text3,align:"center"});continue;}
    const best=i===0&&done&&v.lane!=="bad",ink=best?C.ink:C.text,ink2=best?C.ink2:C.text2;
    rect(best?"Best choice":"Choice",cx,cy,cw,h,best?C.label:C.wood3,{r:8,s:best?C.edge:C.grain});
    glyph(v.choice.art,cx+12,cy+12,36,ink,{sw:1.8});
    text(v.choice.name,cx+58,cy+10,cw-90,{weight:700,color:ink});text(v.choice.effect,cx+58,cy+30,cw-66,{size:13,color:ink2});
    mark(v.lane,cx+20,cy+(narrow?68:70),best?C.ink:LANE[v.lane]);text(best?"Take this":v.lane==="good"?"Fine too":WORD[v.lane],cx+34,cy+(narrow?59:61),70,{size:13,weight:700,color:best?C.ink:LANE[v.lane]});
    text(v.reason,narrow?cx+104:cx+16,cy+(narrow?59:82),narrow?cw-110:cw-28,{size:13,color:ink,lines:2});
    if(took){const bw=78,bx=narrow?cx+cw-bw-10:cx+12,by=cy+h-(narrow?34:38);rect("I took it",bx,by,bw,26,best?C.label:C.wood4,{r:5,s:best?C.ink2:C.grainS});text("I took it",bx,by+4,bw,{size:13,color:ink,align:"center"});}
    svg("Take back",`M${cx+cw-20},${cy+14}L${cx+cw-12},${cy+22}M${cx+cw-12},${cy+14}L${cx+cw-20},${cy+22}`,{s:ink2});}
  let end=y+(narrow?3*(h+8)-8:h);if(took&&verdicts.length===3&&verdicts.every(v=>v.lane==="bad")){rect("All bad",x,end+10,w,34,"#33250f",{r:5,s:"#6b5226"});text("All three hurt you. You can still leave with your loot.",x+12,end+18,w-20,{size:13,color:C.warn});end+=44;}return end;}

/* Everything that can be offered, in three lanes that follow the build. */
const HEAD={good:"Take",fine:"Careful",bad:"Avoid"};
function laneList(sorted,x,y,w,narrow,chosen,step){const n=narrow?1:3,g=12,cw=(w-(n-1)*g)/n;let top=y,max=y;["good","fine","bad"].forEach((lane,i)=>{const lx=narrow?x:x+i*(cw+g);let ly=narrow?top:y;
  rect("Lane edge",lx,ly,cw,3,LANE[lane]);mark(lane,lx+8,ly+20);text(HEAD[lane],lx+22,ly+11,cw,{weight:700,color:LANE[lane]});ly+=36;
  const per=narrow?2:1,tw=(cw-(per-1)*6)/per;sorted[lane].forEach((v,j)=>{const tx=lx+(j%per)*(tw+6),ty=ly+Math.floor(j/per)*46,on=chosen.includes(v.choice.id);
    rect("Penalty",tx,ty,tw,40,on?C.label:C.wood3,{r:5,s:on?C.edge:undefined});glyph(v.choice.art,tx+8,ty+8,24,on?C.ink:C.text2,{sw:1.4});
    const s=step?.(v.choice);text(v.choice.name+(s>1?` ${ROMAN[s-1]}`:""),tx+40,ty+(narrow?11:3),tw-44,{size:narrow?12:14,weight:700,color:on?C.ink:C.text});if(!narrow)text(v.choice.effect,tx+40,ty+21,tw-44,{size:12,color:on?C.ink2:C.text2});});
  const end=ly+Math.ceil(sorted[lane].length/per)*46;if(narrow)top=end+8;max=Math.max(max,end);});return narrow?top:max;}
const search=(x,y,w,t)=>{rect("Filter",x,y,w,32,C.wood0,{r:5,s:C.grainS});circle("Search",x+16,y+15,5,null,{s:C.text3,sw:1.5});text(t,x+32,y+7,w-40,{size:13,color:C.text3});};

/* How far a key goes: stages on top, one bar for each key. */
function track(x,y,w,narrow,colour,title,stages,bars,after){const n=stages.length,h=66+(narrow?66:70)+bars.length*(narrow?44:36)+(after?(narrow?106:60):0);drawer(x,y,w,h,title);const cw=(w-32)/n,ty=y+50;
  rect("Line",x+16+cw/2,ty+21,w-32-cw,2,C.grainS);
  stages.forEach((s,i)=>{const cx=x+16+cw*(i+.5);if(s.boss){circle("Boss",cx,ty+22,narrow&&n>5?17:22,C.wood3,{s:colour,sw:1.5});glyph("bosses",cx-(narrow&&n>5?11:14),ty+22-(narrow&&n>5?11:14),narrow&&n>5?22:28,colour);}else{circle("Round",cx,ty+22,narrow?12:14,C.wood3,{s:C.grainS});}
    if(!s.boss)text(String(i+1),cx-20,ty+13,40,{size:13,weight:700,align:"center"});else text(s.name??String(i+1),cx-cw/2,ty+47,cw,{size:12,weight:700,align:"center"});});
  let by=ty+(narrow?70:76);for(const b of bars){const bw=cw*b.to-6;rect("Key",x+16+3,by,bw,narrow?38:30,C.wood3,{r:5});rect("Key end",x+16+3,by,3,narrow?38:30,colour,{r:1});
    text(b.key,x+30,by+(narrow?3:6),bw-10,{size:13,weight:700});text(b.gives,narrow?x+30:x+30+wide(b.key,14)+10,by+(narrow?19:7),bw-20,{size:12,color:C.text2});by+=narrow?44:36;}
  after?.(x+16,by+4,w-32);return h;}
const FATES=[["Uxmal","Cowardly Fate"],["Bahlak","Deadly Fate"],["Chetza","Victorious Fate"]];
const fates=(colour,narrow)=>(x,y,w)=>{const cw=narrow?(w-16)/3:(w-3*28)/4;FATES.forEach(([a,b],i)=>{const cx=x+i*(cw+(narrow?8:28));rect("Fate",cx,y,cw,48,C.wood3,{r:5});text(a,cx+10,y+6,cw,{size:13,weight:700});text(b,cx+10,y+25,cw,{size:12,color:C.text2});if(!narrow)text(i<2?"+":"=",cx+cw,y+13,28,{size:16,color:C.text3,align:"center"});});
  const cx=narrow?x:x+3*(cw+28),cy=narrow?y+54:y;rect("Trialmaster",cx,cy,narrow?w:cw,narrow?38:48,C.wood3,{r:5,s:colour});glyph("door",cx+8,cy+(narrow?5:10),28,colour);text("The Trialmaster",cx+44,cy+(narrow?3:6),cw,{size:13,weight:700});text("Points 7 and 8",cx+44,cy+(narrow?19:25),cw,{size:12,color:C.text2});};

const steps=(m,x,y,w,narrow,list)=>{const cw=narrow?w-32:(w-32-24)/2,h=48+(narrow?list.length:Math.ceil(list.length/2))*34+10;drawer(x,y,w,h,"Do this");list.forEach((s,i)=>{const cx=narrow?x+16:x+16+(i%2)*(cw+24),cy=y+48+(narrow?i:Math.floor(i/2))*34;circle("Step",cx+11,cy+11,11,C.wood4);text(String(i+1),cx,cy+2,22,{size:12,weight:700,align:"center"});text(s,cx+34,cy+1,cw-34);});return h;};

function runBar(taken,x,y,w,narrow){const round=taken.length+1,boss=isBossRound(round);text(`Round ${round}`,x,y+4,80,{weight:700});if(boss)text("Boss round",x+68,y+4,90,{weight:700,color:C.warn});
  const names=[...new Set(taken)];let cx=narrow?x:x+160,cy=narrow?y+30:y;for(const id of names){const c=penalty(id),n=taken.filter(t=>t===id).length,t=c.name+(c.steps>1?` ${ROMAN[n-1]}`:""),tw=wide(t,12)+40;if(cx+tw>x+w-(narrow?0:150)){cx=narrow?x:x+160;cy+=32;}rect("Taken",cx,cy,tw,26,C.wood3,{r:5});glyph(c.art,cx+6,cy+4,18,C.text2,{sw:1.2});text(t,cx+28,cy+5,tw,{size:12});cx+=tw+6;}
  [["Undo",0],["New run",62]].forEach(([t,o])=>{const bw=t==="Undo"?56:76;rect("Button",x+w-138+o,y-2,bw,28,C.wood3,{r:5,s:C.grainS});text(t,x+w-138+o,y+3,bw,{size:13,align:"center"});});return cy+26;}

function chaosTool(x,y,w,narrow,build,offer,taken){const names=build.map(t=>TRAITS[t]),iw=w-32;const vs=PENALTIES.map(c=>weigh(c,build,taken)),best=rank(vs.filter(v=>offer.includes(v.choice.id)));
  p.addGroup({name:"Which penalty to take"});const bg={h:0};let cy=y+66;const start=cy;
  const draw=()=>{cy=start;text("Which penalty to take",x+16,y+14,w-32,{size:16,weight:700});text("Tick your build, then click the three on offer.",x+16,y+38,w-32,{size:13,color:C.text2});
    cy=chips(CHAOS_TRAITS.map(t=>TRAITS[t]),names,x+16,cy,iw)+16;cy=runBar(taken,x+16,cy,iw,narrow)+12;cy=offers(best,x+16,cy,iw,narrow,true)+16;search(x+16,cy,iw,"Find a penalty");cy+=44;
    cy=laneList(lanes(vs),x+16,cy,iw,narrow,offer,c=>stepNow(c,taken));};
  /* The drawer's height is known only after its contents: measure by drawing order. */
  const h=measure(draw,()=>cy)+12-y;rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});draw();p.closeGroup();return h;}
function measure(draw,end){dry=true;draw();dry=false;return end();}

/* Undo an affliction: what cancels what. */
function boonCards(x,y,w,narrow,have){const n=narrow?1:3,g=8,cw=(w-(n-1)*g)/n;BOONS.forEach((b,i)=>{const cx=x+(i%n)*(cw+g),cy=y+Math.floor(i/n)*56,on=have.includes(b.id),ink=on?C.ink:C.text,i2=on?C.ink2:C.text2;rect("Boon",cx,cy,cw,50,on?C.label:C.wood3,{r:5,s:on?C.edge:C.grainS});glyph(b.art,cx+9,cy+12,26,ink,{sw:1.4});text(b.name,cx+44,cy+6,cw-50,{size:13,weight:700,color:ink});
  const u=b.undoes==="next"?"the next one":b.undoes==="minor"?"every minor one":b.id==="all-seeing-eye"?"every Smoke, Veiled Sight":b.undoes.map(id=>AFFLICTIONS.find(a=>a.id===id).name).join(", ");text("undoes "+u,cx+44,cy+25,cw-48,{size:12,color:i2});});return y+Math.ceil(BOONS.length/n)*56-6;}
function seg(x,y,items,on){let cx=x+2;const ws=items.map(t=>wide(t)+26);rect("Segments",x,y,ws.reduce((a,b)=>a+b,4),32,C.wood0,{r:5,s:C.grainS});items.forEach((t,i)=>{if(i===on)rect("Chosen",cx,y+2,ws[i],28,C.label,{r:4,s:C.edge});text(t,cx,y+7,ws[i],{size:13,weight:i===on?700:400,color:i===on?C.ink:C.text2,align:"center"});cx+=ws[i];});return cx;}
function sekTool(x,y,w,narrow,build,offer,have,late){const iw=w-32,vs=AFFLICTIONS.map(a=>weighAffliction(a,build,have,late)),best=rank(vs.filter(v=>offer.includes(v.choice.id)));let cy;
  const draw=()=>{text("Which affliction to take",x+16,y+14,w-32,{size:16,weight:700});text("Click the ones on your next rooms. The least harmful comes first.",x+16,y+38,w-32,{size:13,color:C.text2});cy=y+66;
    cy=chips(SEKHEMAS_TRAITS.map(t=>TRAITS[t]),build.map(t=>TRAITS[t]),x+16,cy,iw)+12;seg(x+16,cy,["Early in the run","Last rooms"],late?1:0);cy+=48;
    cy=offers(best,x+16,cy,iw,narrow,false)+16;search(x+16,cy,iw,"Find an affliction");cy+=44;cy=laneList(lanes(vs),x+16,cy,iw,narrow,offer);};
  const h=measure(draw,()=>cy)+12-y;rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});draw();return h;}

function boonGroup(x,y,w,narrow,have){const n=narrow?1:3,h=66+Math.ceil(BOONS.length/n)*56+10;drawer(x,y,w,h,"Boons that undo an affliction","Click the ones you have. The list above follows.");boonCards(x+16,y+66,w-32,narrow,have);return h;}
/* The trial map: two ways through the same floor. */
function mapGroup(x,y,w,narrow,mode,colour){const mw=narrow?w-32:w-32-260,k=mw/MAP.width,mh=MAP.height*k,h=narrow?110+mh+150:110+mh+18;drawer(x,y,w,h,"Choose your path","Hover a room on the trial map: it shows its reward and its affliction.");seg(x+16,y+66,["Good path","Common mistake"],mode);
  const ox=x+16,oy=y+110,X=i=>ox+ROOMS[i].at[0]*k,Y=i=>oy+ROOMS[i].at[1]*k,way=mode?MISTAKE_WAY:GOOD_WAY;rect("Trial map",ox,oy,mw,mh,C.wood0,{r:8,s:C.grain});
  LINKS.forEach(([a,b])=>{const on=walked(way,a,b);svg("Path",`M${X(a)},${Y(a)}L${X(b)},${Y(b)}`,{s:on?C.edge:C.grain,sw:on?3:1.5});});
  ROOMS.forEach((o,i)=>{const on=way.includes(i),R=narrow?15:20;circle("Room",X(i),Y(i),R,on?C.label:C.wood3,{s:on?C.edge:C.grainS});const s=narrow?18:24;glyph(o.art,X(i)-s/2,Y(i)-s/2,s,on?C.ink:C.text2,{sw:1.4});
    if(o.name&&!narrow)text(o.name,X(i)-55,Y(i)+R+2,110,{size:12,weight:on?700:400,color:on?C.text:C.text3,align:"center"});
    if(o.affliction){const hid=mode&&o.column>1,L=laneOfRoom(o);const tx=X(i)+R*.8,ty=Y(i)-R*.8;hid?text("?",tx-6,ty-10,14,{size:15,weight:700,color:C.warn,align:"center"}):mark(L,tx,ty);if(!hid&&(!narrow||on))text(o.affliction,X(i)-60,Y(i)-R-(narrow?19:23),120,{size:12,color:LANE[L],align:"center"});}});
  const px=narrow?x+16:ox+mw+16,py=narrow?oy+mh+12:oy,pw=narrow?mw:244,sw=(pw-8)/2;[["bad",count(way,"bad"),"harmful"],["good",count(way,"good"),"harmless"]].forEach(([l,n,t],i)=>{const sx=px+i*(sw+8);rect("Score",sx,py,sw,56,C.wood3,{r:5});mark(l,sx+16,py+20);text(String(n),sx+30,py+6,40,{size:20,weight:700,color:n?LANE[l]:C.text});text(t,sx+10,py+34,sw,{size:12,color:C.text2});});
  const [a,b]=mode?["The first key cost you the map","Purple Smoke hides what every later room does to you."]:["Water, then the merchant","It buys boons early, and they help in every room after."];text(a,px,py+68,pw,{weight:700});text(b,px,py+90,pw,{size:13,color:C.text2,lines:3});return h;}
function honour(x,y,w,narrow,colour){const h=narrow?200:170;drawer(x,y,w,h,"Why Honour resistance comes first");const r=[["1,000",1,"a fire hit"],["250",.25,"after 75% fire resistance"],["63",.063,"after 75% Honour resistance"]],bw=w-32-190;r.forEach(([n,f,t],i)=>{const by=y+50+i*(narrow?46:38);rect("Honour lost",x+16,by,Math.max(8,bw*f),24,i===2?colour:C.wood4,{r:4,s:colour});const tx=x+16+Math.max(8,bw*f)+10;text(n,tx,by+3,60,{weight:700});text(t,tx+wide(n,16)+8,by+4,190,{size:13,color:C.text2});});return h;}

const CHAOS_STEPS=["Tick your build below, then compare the three on offer.","Taking the same penalty again makes it stronger.","All three bad? Leave with your loot.","Rounds 4, 7 and 10 are bosses: keep them simple."];
const SEK_STEPS=["Relics first: 75% Honour resistance, then more Honour.","Pick rooms by affliction first, then by reward.","Spend Sacred Water on boons early.","Kill Hadi and Rafiq on floor 2 together."];

const RAIL=["Price check","Economy","Exchange routes","My listings"];
function page(name,X,W,H,id,narrow,draw){const m=mechanic(id);p.addBoard({name,x:X,y:0,width:W,height:H,fills:fill(C.wood1)});let x=X+24,y=56,w=W-48;
  if(narrow){rect("Top bar",X,0,W,40,C.wood0);text("OpenExile",X+16,11,200,{weight:700});}
  else{rect("Rail",X,0,224,H,C.wood0);text("OpenExile",X+20,14,180,{weight:700});rect("Open page",X+12,84,200,32,C.label,{r:5,s:C.edge});text("Mechanics",X+44,91,150,{weight:700,color:C.ink});RAIL.forEach((t,i)=>text(t,X+44,160+i*32,150,{color:C.text2}));x=X+256;w=W-288;}
  const n=mechanics.length,cell=Math.min(44,w/n);mechanics.forEach((o,i)=>{if(o.id===id)rect("Open tab",x+i*cell,y-6,cell-2,36,C.label,{r:5});glyph(o.id,x+i*cell+cell/2-11,y+1,20,o.id===id?C.ink:C.text2,{sw:1.2});});y+=52;
  rect("Picture ground",x,y,56,56,m.colour,{r:10,o:.13});glyph(id,x+10,y+10,36,m.colour);text(m.name,x+70,y+4,w-70,{size:20,weight:700});text(m.line,x+70,y+32,w-70,{color:C.text2});y+=76;
  text("How it works",x+18,y,200,{size:16,weight:700});svg("Fold",`M${x+2},${y+8}L${x+7},${y+13}L${x+12},${y+8}`,{s:C.text3});y+=34;
  y=draw(x,y,w,m)+8;text("Patch and doubts",x,y,w,{size:13,weight:700,color:C.text2});text("Patch 1.0.1. From guides and the game's data, not yet checked in the game.",x,y+20,w,{size:13,color:C.text3,lines:2});console.log(name,"needs",y+64,"has",H);p.closeBoard();}
const rounds=Array.from({length:10},(_,i)=>({boss:isBossRound(i+1)}));
const chaosPage=(narrow,b,o,t)=>(x,y,w,m)=>{y+=track(x,y,w,narrow,m.colour,"How far a key goes",rounds,[{to:4,key:"Key 39 to 59",gives:"4 rounds"},{to:7,key:"Key 60 to 74",gives:"7 rounds"},{to:10,key:"Key 75 and up",gives:"10 rounds, points 5 and 6"}],fates(m.colour,narrow))+16;y+=steps(m,x,y,w,narrow,CHAOS_STEPS)+16;return y+chaosTool(x,y,w,narrow,b,o,t)+16;};
const FLOORS=[{boss:true,name:"Rattlecage"},{boss:true,name:"Hadi and Rafiq"},{boss:true,name:"Ashar"},{boss:true,name:"Zarokh"}];
const sekPage=(narrow,mode,b,o,have,late)=>(x,y,w,m)=>{y+=mapGroup(x,y,w,narrow,mode,m.colour)+16;y+=track(x,y,w,narrow,m.colour,"How far a key goes",FLOORS,[{to:1,key:"Key 24 to 44",gives:"1 floor"},{to:2,key:"Key 45 to 59",gives:"2 floors"},{to:3,key:"Key 60 to 74",gives:"3 floors, points 5 and 6"},{to:4,key:"Key 75 and up",gives:"4 floors, points 7 and 8"}])+16;y+=honour(x,y,w,narrow,m.colour)+16;y+=steps(m,x,y,w,narrow,SEK_STEPS)+16;y+=sekTool(x,y,w,narrow,b,o,have,late)+16;return y+boonGroup(x,y,w,narrow,have)+16;};

p.addFile({name:"OpenExile - Trials"});for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});p.addPage({name:"Trials"});
const only=process.argv[3];
const B=[["Chaos wide - nothing picked",1180,2200,"chaos",false,chaosPage(false,[],[],[])],
 ["Chaos wide - round 4, three on offer",1180,2160,"chaos",false,chaosPage(false,["ranged","low-res"],["toxic","speed","globules"],["shielding","paradox","shielding"])],
 ["Chaos narrow",480,2870,"chaos",true,chaosPage(true,["energy-shield"],["defences","statues","volatile"],["prismatic"])],
 ["Sekhemas wide - good path",1180,3150,"sekhemas",false,sekPage(false,0,["energy-shield"],["honed-claws","golden-smoke","spiked-exit"],[],false)],
 ["Sekhemas wide - mistake, boons ticked",1180,3012,"sekhemas",false,sekPage(false,1,[],["blunt-sword","purple-smoke"],["ornate-dagger","imperial-seal"],false)],
 ["Sekhemas narrow",480,4145,"sekhemas",true,sekPage(true,0,["evasion"],["iron-manacles","low-rivers","hungry-fangs"],["hare-foot"],true)]];
let X=0;for(const [n,w,h,id,nar,d] of B){page(n,X,w,h,id,nar,d);X+=w+100;}
p.closePage();p.closeFile();writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(file)));
