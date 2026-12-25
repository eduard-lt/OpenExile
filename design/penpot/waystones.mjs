// Draws the Waystones and Tablets page as a .penpot file: node design/penpot/waystones.mjs waystones.penpot
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",warn:"#e0a54a" };
const M={waystones:"#7fa8a0",breach:"#b08ac9",delirium:"#8d9fbe",ritual:"#b9637a",abyss:"#86b06a",expedition:"#7fb0b5",temple:"#c98f55",bosses:"#b98f86",irradiated:"#cdbb7c"};
const p = penpot.createBuildContext();
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,style="solid"}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,style):[]});
const circle=(name,cx,cy,r,f,{s,sw=1}={})=>p.addCircle({name,x:cx-r,y:cy-r,width:2*r,height:2*r,fills:f?fill(f):[],strokes:s?stroke(s,sw):[]});
const rawPath=(name,content,{f,o=1,s,sw=1.6,style="solid"}={})=>p.addPath({name,content,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,style):[]});
const line=(name,pts,s,sw=1.5)=>rawPath(name,pts.map(([x,y],i)=>({command:i?"line-to":"move-to",params:{x,y}})),{s,sw});
const parse=(d,ox,oy,k)=>{const t=d.match(/[MLCZ]|-?[\d.]+/g),out=[];let i=0,c;const X=()=>ox+k*+t[i++],Y=()=>oy+k*+t[i++];
  while(i<t.length){if(/[MLCZ]/.test(t[i]))c=t[i++];if(c==="Z"){out.push({command:"close-path",params:{}});continue;}
    if(c==="C"){const c1x=X(),c1y=Y(),c2x=X(),c2y=Y(),x=X(),y=Y();out.push({command:"curve-to",params:{x,y,c1x,c1y,c2x,c2y}});}
    else{const x=X(),y=Y();out.push({command:c==="M"?"move-to":"line-to",params:{x,y}});}}return out;};
const art=(n,x,y,size,color)=>{const k=size/32,g=glyphs[n];p.addGroup({name:n});rawPath("fill",parse(g.fill,x,y,k),{f:color,o:.28});rawPath("line",parse(g.line,x,y,k),{s:color});p.closeGroup();};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.4,h}={})=>{
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  return p.addText({name:t.slice(0,40),x,y,width:w,height:h??Math.ceil(size*lh),growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:t.split("\n").map(l=>({type:"paragraph",...a,children:[{...a,text:l}]}))}]}});};
const drawer=(x,y,w,h,title,help)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});if(help)text(help,x+16,y+38,w-32,{size:13,color:C.text2,h:36});};
const HEART="M16 28C8 22 4 17 4 11C4 7 7 5 10 5C13 5 15 7 16 9C17 7 19 5 22 5C25 5 28 7 28 11C28 17 24 22 16 28Z";
const heart=(x,y,s,state,color)=>rawPath(state==="on"?"Revive":state==="maybe"?"Revive, guides disagree":"Revive lost",parse(HEART,x,y,s/32),{f:state==="off"?null:color,o:state==="maybe"?.28:1,s:state==="off"?C.grainS:color,sw:1.3,style:"solid"});
const TAB="M8 4L24 4L24 28L8 28Z";
const tab=(x,y,s,state,color)=>rawPath(state==="on"?"Tablet slot":state==="maybe"?"Tablet slot, guides disagree":"Slot closed",parse(TAB,x,y,s/32),{f:state==="off"?null:color,o:state==="maybe"?.28:1,s:state==="off"?C.grainS:color,sw:1.3,style:"solid"});

const REV=[5,5,4,3,2,1,0], SLOT=[1,1,1,2,2,2,3];
const T={breach:["Breach","breach",M.breach],delirium:["Delirium","delirium",M.delirium],ritual:["Ritual","ritual",M.ritual],abyss:["Abyss","abyss",M.abyss],expedition:["Expedition","expedition",M.expedition],temple:["Temple","temple",M.temple],overseer:["Overseer","bosses",M.bosses],irradiated:["Irradiated","irradiated",M.irradiated]};
const chip=(t,x,y,on)=>{const w=t.length*6.9+24;rect("Chip",x,y,w,28,on?C.label:C.wood3,{r:14,s:on?C.edge:C.grainS});text(t,x,y+5,w,{size:13,weight:on?700:400,color:on?C.ink:C.text,align:"center"});return w+8;};

function flow(x,y,w,N){const S=[["waystones","Waystone","Opens a map"],["bar","Modifiers","More reward, fewer revives"],["tablet","Tablets","Add encounters, 10 uses"],["bosses","Powerful boss","Can drop the next tier"]];
  const h=N?4*72+16:160;drawer(x,y,w,h);S.forEach(([g,a,b],i)=>{if(N){const cy=y+12+i*72;rect("Ground",x+16,cy,48,48,M.waystones,{r:8,o:.13});art(g,x+24,cy+8,32,M.waystones);text(a,x+76,cy+4,w-90,{weight:700});text(b,x+76,cy+24,w-90,{size:13,color:C.text2});}
    else{const cw=(w-32)/4,cx=x+16+i*cw;rect("Ground",cx+cw/2-34,y+18,68,68,M.waystones,{r:12,o:.13});art(g,cx+cw/2-22,y+30,44,M.waystones);text(a,cx,y+98,cw,{weight:700,align:"center"});text(b,cx,y+119,cw,{size:13,color:C.text2,align:"center"});if(i<3)line("Next",[[cx+cw-3,y+47],[cx+cw+2,y+52],[cx+cw-3,y+57]],C.text3);}});return h;}
const STEPS=["Use Tablets of the mechanic you farm.","Add an Overseer Tablet to climb tiers.","Three Waystones of a tier make one of the next.","Dying a lot? Stop at five modifiers."];
function steps(x,y,w,N){const h=N?48+4*32+8:48+2*32+8;drawer(x,y,w,h,"Do this");STEPS.forEach((t,i)=>{const cw=N?w-32:(w-56)/2,cx=N?x+16:x+16+(i%2)*(cw+24),cy=y+48+(N?i:Math.floor(i/2))*32;circle("Step",cx+11,cy+11,11,C.wood4);text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(t,cx+34,cy+1,cw-34);});return h;}
const NUM=[["10-25%","more Waystones from each modifier"],["+1","area level for each tier, from 65"],["T16","only by corrupting a T15"]];
function nums(x,y,w,N){const h=N?120:68;rect("Numbers",x,y,w,h,C.wood2,{r:8,s:C.grain});NUM.forEach(([a,b],i)=>{if(N){text(a,x+16,y+10+i*34,84,{size:16,weight:700});text(b,x+104,y+13+i*34,w-120,{size:12,color:C.text2});}else{const cx=x+16+i*(w-32)/3;text(a,cx,y+8,250,{size:20,weight:700,lh:1.3});text(b,cx,y+38,270,{size:12,color:C.text2});}});return h;}

function ladder(x,y,w,sel,N,extraLife){const lab=N?0:92,cw=(w-lab)/7,H=N?172:180;
  if(!N){text("Modifiers",x,y+12,lab,{size:13,color:C.text2});text("Revives",x,y+68,lab,{size:13,color:C.text2});text("Tablet slots",x,y+136,lab,{size:13,color:C.text2});}
  for(let i=0;i<7;i++){const cx=x+lab+i*cw,on=i===sel,c=on?C.ink:M.waystones,dim=on?C.edge:C.grainS;
    rect(on?"Chosen modifiers":"Modifiers",cx+3,y,cw-6,H,on?C.label:C.wood3,{r:5,s:on?C.edge:C.grain});
    text(String(i),cx,y+8,cw,{size:20,weight:700,lh:1.2,align:"center",color:on?C.ink:C.text});
    const hs=N?15:18,rows=5+(extraLife?1:0);
    for(let j=0;j<5;j++){const st=j<REV[i]?(i===1&&j===4?"maybe":"on"):"off";const col=j%3,row=Math.floor(j/3),n=row?2:3;heart(cx+cw/2-(n*hs)/2+col*hs,y+52+row*(hs+4),hs,st,st==="off"?dim:c);}
    text(REV[i]===0?"none":i===1?"5 or 4":String(REV[i]),cx,y+(N?92:98),cw,{size:12,align:"center",color:on?C.ink:C.text2,weight:REV[i]===0?700:400});
    const ts=N?17:22;for(let j=0;j<3;j++){const st=j<SLOT[i]?(i===0?"maybe":"on"):"off";tab(cx+cw/2-1.5*ts*.72+j*ts*.72-ts*.14,y+(N?124:128),ts,st,st==="off"?dim:c);}
    text(i===0?"0 or 1":String(SLOT[i]),cx,y+(N?146:154),cw,{size:12,align:"center",color:on?C.ink:C.text2});
  }
  text(N?"Hearts: revives. Blocks: Tablet slots. “Or”: guides disagree.":"“Or”: guides disagree.",x+lab+3,y+H+8,w-lab,{size:12,color:C.text3});return H+32;}

const ADD={breach:n=>[`${n} Breach${n>1?"es":""}`,"One for each Tablet"],overseer:()=>["Powerful map boss","Can drop the next Waystone tier"]};
function planner(x,y,w,st,N){const {mods,tabs,preset,h}=st;drawer(x,y,w,h,"Plan a map");
  let cx=x+16,cy=y+46;const P=["Climb tiers","Farm, but safer","Farm at full risk"];
  P.forEach((t,i)=>{cx+=chip(t,cx,cy,i===preset);});cy+=46;
  text("How many modifiers on the Waystone?",x+16,cy,w-32,{weight:700});cy+=28;
  cy+=ladder(x+16,cy,w-32,mods,N)+8;
  const slots=SLOT[mods];
  const left=N?w-32:(w-32-24)*.58,rx=N?x+16:x+16+left+24,rw=N?w-32:(w-32-24)*.42;const top=cy;
  text("Which Tablets?",x+16,cy,left,{weight:700});cy+=28;
  const sw=(left-16)/3;for(let i=0;i<3;i++){const sx=x+16+i*(sw+8),t=tabs[i];
    if(i<slots&&t){const [n,g,c]=T[t];rect("Tablet in slot",sx,cy,sw,76,C.label,{r:8,s:C.edge});art(g,sx+sw/2-16,cy+10,32,C.ink);text(n,sx,cy+48,sw,{size:13,weight:700,color:C.ink,align:"center"});line("Take out",[[sx+sw-17,cy+9],[sx+sw-9,cy+17]],C.ink2);line("Take out",[[sx+sw-9,cy+9],[sx+sw-17,cy+17]],C.ink2);}
    else if(i<slots){rect("Open slot",sx,cy,sw,76,C.wood0,{r:8,s:C.text3,style:"dashed"});text("Empty",sx,cy+28,sw,{size:13,color:C.text2,align:"center"});}
    else{rect("Closed slot",sx,cy,sw,76,null,{r:8,s:C.grain});text(i===1?"Opens at 3":"Opens at 6",sx,cy+28,sw,{size:13,color:C.text3,align:"center"});}}
  cy+=88;const cols=4,bw=(left-(cols-1)*8)/cols;Object.values(T).forEach(([n,g,c],i)=>{const bx=x+16+(i%cols)*(bw+8),by=cy+Math.floor(i/cols)*68;rect("Add Tablet",bx,by,bw,60,C.wood3,{r:5,s:C.grainS});art(g,bx+bw/2-13,by+7,26,c);text(n,bx,by+37,bw,{size:12,align:"center"});});cy+=136+4;
  text("Unlocked on your Atlas?",x+16,cy,left,{size:13,color:C.text2});cy+=24;let tx=x+16;tx+=chip("City map: +1 slot",tx,cy,false);chip("Doryani: +1 revive",tx,cy,false);cy+=28;
  let ry=N?cy+20:top;const rh=N?262:cy-top;rect("Your map",rx,ry,rw,rh,C.wood1,{r:8,s:C.grain});text("Your map",rx+16,ry+12,rw-32,{weight:700});
  const r=REV[mods];for(let i=0;i<5;i++)heart(rx+15+i*28,ry+42,26,i<r?"on":"off",i<r?M.waystones:C.grainS);
  text(r?`${r} revives`:"No revives",rx+164,ry+44,rw-170,{size:16,weight:700,color:r?C.text:C.warn});
  text(r?`Death number ${r+1} loses the map.`:"One death loses the map.",rx+16,ry+74,rw-32,{size:13,color:C.text2});
  let ly=ry+104;line("Divider",[[rx+16,ly],[rx+rw-16,ly]],C.grain,1);ly+=12;
  const cnt={};tabs.slice(0,slots).forEach(t=>cnt[t]=(cnt[t]??0)+1);
  for(const [t,n] of Object.entries(cnt)){const [a,b]=ADD[t](n);rect("Ground",rx+16,ly,36,36,T[t][2],{r:8,o:.13});art(T[t][1],rx+21,ly+5,26,T[t][2]);text(a,rx+62,ly-1,rw-74,{weight:700});text(b,rx+62,ly+18,rw-74,{size:12,color:C.text2});ly+=46;}
  const empty=slots-tabs.length;rect("Ground",rx+16,ly,36,36,C.wood3,{r:8});art(empty?"map":"shield",rx+21,ly+5,26,C.text2);text(empty?"Random encounters too":"No other leagues",rx+62,ly-1,rw-74,{weight:700});text(empty?`${empty} empty slot lets them in`:"Every slot is full",rx+62,ly+18,rw-74,{size:12,color:C.text2});
  console.log("planner needs",Math.max(cy,ry+rh)+16-y,"has",h);return h;}
const DOUBT=["Patch 1.0.1. From patch notes, game data and player guides, not yet checked in the game.","Guides disagree on two spots: revives with one modifier (5 or 4), and whether a Waystone with none opens a slot.","How much a second Abyss or Temple Tablet adds is not known."];
function page(name,x0,w,st,N,H){p.addBoard({name,x:x0,y:0,width:w,height:H,fills:fill(C.wood1)});
  const x=x0+(N?16:256),cw=N?w-32:w-288;let y=N?64:32;
  if(!N){rect("Rail",x0,0,224,H,C.wood0);text("OpenExile",x0+20,14,180,{weight:700});rect("Open page",x0+12,80,200,32,C.label,{r:5});text("Start",x0+48,54,120,{color:C.text2});text("Mechanics",x0+48,86,120,{weight:700,color:C.ink});}
  else{rect("Top bar",x0,0,w,48,C.wood0);text("OpenExile",x+0,14,200,{weight:700});}
  const ids=["expedition","breach","delirium","ritual","abyss","temple","conquerors","essences","azmeri","strongboxes","shrines","exiles","circles","sekhemas","chaos","waystones","masters","bosses"];
  let sx=x,sy=y;ids.forEach(n=>{if(sx+34>x+cw){sx=x;sy+=38;}const on=n==="waystones";if(on)rect("Current",sx,sy,34,34,C.label,{r:5,s:C.edge});art(n,sx+7,sy+7,20,on?C.ink:C.text2);sx+=37;});y=sy+54;
  rect("Ground",x,y,56,56,M.waystones,{r:10,o:.13});art("waystones",x+10,y+10,36,M.waystones);text("Waystones and Tablets",x+70,y+4,cw-70,{size:20,weight:700,lh:1.2});text("More modifiers, fewer revives",x+70,y+31,cw-70,{color:C.text2});y+=76;
  line("Fold",[[x+4,y+9],[x+8,y+13],[x+12,y+9]],C.text3);text("How it works",x+24,y,200,{size:16,weight:700});y+=32;
  y+=flow(x,y,cw,N)+16;y+=steps(x,y,cw,N)+16;y+=nums(x,y,cw,N)+16;y+=planner(x,y,cw,st,N)+16;
  text("Also in OpenExile",x,y+6,120,{size:13,color:C.text2});rect("Button",x+116,y,122,28,C.wood3,{r:5,s:C.grainS});text("Waystone search",x+116,y+5,122,{size:13,align:"center"});rect("Button",x+246,y,104,28,C.wood3,{r:5,s:C.grainS});text("Tablet search",x+246,y+5,104,{size:13,align:"center"});y+=48;
  text("Patch and doubts",x,y,cw,{size:13,weight:700,color:C.text2});y+=22;for(const d of DOUBT){text(d,x,y,cw,{size:13,color:C.text3,h:N?38:19});y+=N?40:22;}
  console.log(name,"needs",y+24,"has",H);p.closeBoard();}
p.addFile({name:"OpenExile - Waystones and Tablets page"});
for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
p.addPage({name:"Waystones and Tablets"});
page("Wide - Climb tiers",0,1180,{mods:3,tabs:["overseer"],preset:0,h:676},false,1442);
page("Wide - Full risk",1280,1180,{mods:6,tabs:["breach","breach","overseer"],preset:2,h:676},false,1442);
page("Narrow 480",2560,480,{mods:6,tabs:["breach","breach","overseer"],preset:2,h:950},true,2104);
p.closePage();p.closeFile();
writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(p)));
