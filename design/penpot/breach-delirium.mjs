// Draws the Breach and Delirium tabs as a .penpot file, with the texts from src/mechanics:
// node design/penpot/breach-delirium.mjs breach-delirium.penpot
import * as penpot from "@penpot/library";
import { readFileSync, writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanic } from "../../src/mechanics/list.ts";
import { byPrice, LEVELS, verdict, WOMBS } from "../../src/mechanics/breach/wombs.ts";
import { costOf, effectOf, emotion, EMOTIONS, findPassives, IDEAS, POTENT, upgrade } from "../../src/mechanics/delirium/emotions.ts";
import { advice, mapsTo, now } from "../../src/mechanics/delirium/fog.ts";
const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",warn:"#e0a54a",ok:"#8fbf7a",avoid:"#e07a62" };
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
const chip=(t,x,y,on)=>{const w=t.length*6.9+24;rect("Chip",x,y,w,28,on?C.label:C.wood3,{r:14,s:on?C.edge:C.grainS});text(t,x,y+5,w,{size:13,weight:on?700:400,color:on?C.ink:C.text,align:"center"});return w+8;};
const segments=(names,on,x,y)=>{const ws=names.map(t=>t.length*6.9+24);rect("Segments",x,y,ws.reduce((a,b)=>a+b,4),34,C.wood0,{r:5,s:C.grainS});let cx=x+2;names.forEach((t,i)=>{if(i===on)rect("Chosen",cx,y+2,ws[i],30,C.label,{r:4,s:C.edge});text(t,cx,y+8,ws[i],{size:13,weight:i===on?700:400,color:i===on?C.ink:C.text2,align:"center"});cx+=ws[i];});};
const button=(t,x,y,main)=>{const w=t.length*7.2+26;rect("Button",x,y,w,32,main?C.label:C.wood3,{r:5,s:main?C.edge:C.grainS});text(t,x,y+7,w,{size:14,weight:main?700:400,color:main?C.ink:C.text,align:"center"});return w+8;};
const arrow=(x1,y1,x2,y2,c)=>{line("Arrow",[[x1,y1],[x2,y2]],c,2);const a=Math.atan2(y2-y1,x2-x1);line("Arrow head",[[x2-7*Math.cos(a-.6),y2-7*Math.sin(a-.6)],[x2,y2],[x2-7*Math.cos(a+.6),y2-7*Math.sin(a+.6)]],c,2);};
// Sample prices in Exalted Orbs, read from PoE2DB on 2026-12-24.
const P=new Map([...EMOTIONS.map((e,i)=>[e.name,[.9,2.1,4.6,7,15,22,64,225,631,1704][i]]),...POTENT.map((e,i)=>[e.name,[16.4,9,310][i]]),
  ["Divine Orb",225],["Orb of Annulment",96],["Perfect Exalted Orb",70],["Perfect Chaos Orb",140],["Chaos Orb",11],["Vaal Orb",1.1],
  ...["Flesh","Neural","Carapace","Adaptive","Reaver","Sibilant","Skittering","Necrotic","Xoph's","Tul's","Esh's","Uul-Netol's","Chayula's"].map((n,i)=>[n+" Catalyst",[6,1.2,2.2,3,4.1,9,7.5,2,1.4,1.3,1.6,1.1,2.4][i]])]);
const price=v=>v==null?"No price":v>=225?`${+(v/225).toFixed(1)} div`:`${+v.toFixed(1)} ex`;
const steps=(m,x,y,w,N)=>{const h=N?48+m.steps.length*42:48+Math.ceil(m.steps.length/2)*32+8;drawer(x,y,w,h,"Do this");m.steps.forEach((t,i)=>{const cw=N?w-32:(w-56)/2,cx=N?x+16:x+16+(i%2)*(cw+24),cy=y+48+(N?i*42:Math.floor(i/2)*32);circle("Step",cx+11,cy+11,11,C.wood4);text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(t,cx+34,cy+1,cw-34,{h:40});});return h;};
const nums=(m,x,y,w,N)=>{const h=N?120:68;rect("Numbers",x,y,w,h,C.wood2,{r:8,s:C.grain});m.numbers.forEach(([a,b],i)=>{if(N){text(a,x+16,y+10+i*34,84,{size:16,weight:700});text(b,x+104,y+13+i*34,w-120,{size:12,color:C.text2});}else{const cx=x+16+i*(w-32)/3;text(a,cx,y+8,250,{size:20,weight:700,lh:1.3});text(b,cx,y+38,270,{size:12,color:C.text2});}});return h;};

/* Breach ------------------------------------------------------------------------------- */
function rings(x,y,w,N,col){const pw=N?w-32:(w-56)/2,ph=N?150:158,h=(N?2*ph+12:ph)+32+52;drawer(x,y,w,h);
  const A=[["Unstable Breach",["The ring grows. Kill to hold it open.","Bar full: Rares come to the centre,","sometimes with Vruun."]],["Breach Hive",["Run through the walls to Ailith.","Waves run at Ailith from every side.","Keep Ailith alive until it closes."]]];
  A.forEach(([t,ls],k)=>{const px=N?x+16:x+16+k*(pw+24),py=N?y+16+k*(ph+12):y+16,cx=px+76,cy=py+68;
    p.addCircle({name:"Ring",x:cx-62,y:cy-62,width:124,height:124,fills:fill(col,k?.4:.15),strokes:stroke(col,2)});
    circle("Inside",cx,cy,k?46:60,C.wood1);
    if(k===0){for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;arrow(cx+30*Math.cos(a),cy+30*Math.sin(a),cx+50*Math.cos(a),cy+50*Math.sin(a),col);}
      for(let i=0;i<8;i++){const a=i*Math.PI/4;circle("Monster",cx+50*Math.cos(a),cy+50*Math.sin(a),4,C.text);}art("hand",cx-16,cy-16,32,C.text);
      rect("Bar",cx-50,py+138,100,8,C.wood4,{r:4});rect("Bar filled",cx-50,py+138,72,8,C.label,{r:4});}
    else{for(let i=0;i<4;i++){const a=i*Math.PI/2;arrow(cx+40*Math.cos(a),cy+40*Math.sin(a),cx+22*Math.cos(a),cy+22*Math.sin(a),C.text);}
      for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;circle("Monster",cx+38*Math.cos(a),cy+38*Math.sin(a),4,C.text);}art("shield",cx-15,cy-15,30,C.ok);}
    text(t,px+160,py+16,pw-164,{size:16,weight:700});ls.forEach((l,i)=>text(l,px+160,py+46+i*22,pw-160,{size:N?13:14,color:C.text2}));});
  const by=y+h-52;line("Divider",[[x+16,by],[x+w-16,by]],C.grain,1);art("tree",x+20,by+10,32,col);text(N?"Both feed the Genesis Tree":"Both feed the Genesis Tree: Hiveblood, Wombgifts and Splinters",x+64,by+8,w-90,{weight:700});text("Monastery of the Keepers, south on the Atlas",x+64,by+27,w-90,{size:12,color:C.text2});return h;}
function wombs(x,y,w,st,N,col,h){const womb=WOMBS.find(o=>o.id===st.womb),goal=womb.goals.find(g=>g.id===st.goal);drawer(x,y,w,h,"What do I do with this Wombgift?");
  let cy=y+48;const n=5,g=N?5:8,bw=(w-32-(n-1)*g)/n,mid=i=>x+16+i*(bw+g)+bw/2;
  line("Branch",[[mid(0),cy+7],[mid(4),cy+7]],col,3);WOMBS.forEach((o,i)=>{const on=o===womb,bx=mid(i)-bw/2;line("Stem",[[mid(i),cy+7],[mid(i),cy+20]],col,3);rect(on?"Chosen Wombgift":"Wombgift",bx,cy+20,bw,84,on?C.label:C.wood3,{r:12,s:on?C.edge:C.grainS});art(o.glyph,mid(i)-15,cy+28,30,on?C.ink:col);text(o.name,bx,cy+60,bw,{size:N?12:14,weight:700,align:"center",color:on?C.ink:C.text});text(o.grows,bx,cy+80,bw,{size:12,align:"center",color:on?C.ink2:C.text2});});
  cy+=122;text("What do you want from it?",x+16,cy,300,{weight:700});let cx=x+16;womb.goals.forEach(o=>{cx+=chip(o.name,cx,cy+26,o===goal);});
  if(goal.level){const lx=N?x+16:x+16+w/2,ly=N?cy+70:cy;text("Its level?",lx,ly,300,{weight:700});segments(LEVELS.map(l=>l.name),LEVELS.findIndex(l=>l.id===st.level),lx,ly+24);if(N)cy+=70;}
  cy+=74;const v=verdict(goal,st.level),lw=N?w-32:(w-56)*.52,rx=N?x+16:x+40+lw,rw=N?w-32:(w-56)*.48;
  rect("Verdict",x+16,cy,w-32,58,C.wood1,{r:8,s:v.grow?C.ok:C.warn});circle("Mark",x+38,cy+29,9,v.grow?C.ok:null,{s:v.grow?C.ok:C.warn,sw:2});text(v.title,x+60,cy+9,w-90,{weight:700,size:16,color:v.grow?C.ok:C.warn});text(v.text,x+60,cy+32,w-90,{size:13,color:C.text2});cy+=74;
  if(goal.passives.length){text("Take on the tree",x+16,cy,lw,{weight:700});goal.passives.forEach((t,i)=>{const ry=cy+28+i*50;rect("Passive",x+16,ry,lw,44,C.wood3,{r:5});text(t.strength,x+16,ry+11,72,{weight:700,size:16,align:"center"});text(t.name,x+96,ry+4,lw-90,{weight:700});text(t.does,x+96,ry+23,lw-90,{size:12,color:C.text2});});}
  const ry=N&&goal.passives.length?cy+44+goal.passives.length*50:cy;text("What can grow",rx,ry,rw,{weight:700});
  if(goal.makes){const list=byPrice(goal,P),two=list.length>8,max=list[0].price??1;list.forEach((o,i)=>{const cw=two?(rw-12)/2:rw,rows=Math.ceil(list.length/2),ax=two?rx+Math.floor(i/rows)*(cw+12):rx,ay=ry+28+(two?i%rows:i)*28;text(two?`${o.item.replace(" Catalyst","")} (${o.use})`:o.item,ax,ay,cw-60,{size:13,weight:i<3?700:400});text(price(o.price),ax+cw-70,ay,70,{size:13,align:"right",color:o.price==null?C.text3:C.text,weight:i<3?700:400});});}
  else text(goal.result,rx,ry+28,rw,{size:14,color:C.text2,h:60});
  text("Every Wombgift also opens 3 to 5 passives on its tree. Moving points is free.",x+16,y+h-32,w-32,{size:12,color:C.text3,h:N?34:17});}

/* Delirium ----------------------------------------------------------------------------- */
const SHARD={rare:"#a58bd0",boss:"#d39a55",mire:"#c0615a"};
function track(x,y,w,N,col){const h=N?404:262;drawer(x,y,w,h);const tx=x+16,tw=w-32,ty=y+16,th=112;rect("Map",tx,ty,tw,th,C.wood0,{r:8,s:C.grain});
  const X=f=>tx+f*tw,my=ty+th/2;line("Way",[[X(.06),my],[X(.94),my]],C.grainS,2);
  [[.2,.12],[.26,.2],[.33,.28]].forEach(([f,o])=>rect("Fog",X(f),ty+8,tw*(.72-f),th-16,col,{r:44,o}));
  art("delirium",X(.05)-16,my-20,40,col);art("bosses",X(.95)-26,my-22,44,C.text);
  [[.29,7],[.4,9],[.6,12]].forEach(([f,s],i)=>art("monster",X(f)-s,my-34-s/2+i%2*50,s*2.1,C.text));
  circle("You",X(.48),my,8,C.label,{s:C.edge});arrow(X(.48)+14,my,X(.48)+(N?34:52),my,C.label);
  [[.55,SHARD.rare],[.66,SHARD.boss],[.78,SHARD.mire]].forEach(([f,c],i)=>art("shard",X(f)-11,my-(i%2?-10:36),22,c));
  const L=[["delirium",col,"1. Mirror","Walk through to start"],["fog",col,"2. Stay in the fog","4 to 5 seconds outside ends it"],["monster",col,"3. Go far","Further is harder and pays more"],["bosses",col,"4. Map boss","Kill it in the fog: it can leave a Grand Mirror"]];
  const cols=N?1:4,cw=tw/cols;L.forEach(([g,c,a,b],i)=>{const lx=tx+(i%cols)*cw,ly=ty+th+14+Math.floor(i/cols)*42;text(a,lx,ly,cw-10,{weight:700});text(b,lx,ly+20,cw-14,{size:12,color:C.text2,h:N?17:34});});
  const sy=ty+th+(N?190:82);line("Divider",[[tx,sy-8],[tx+tw,sy-8]],C.grain,1);
  [[SHARD.rare,"Purple, teal: more Rares"],[SHARD.boss,"Orange: Kosis or Omniphobia"],[SHARD.mire,"Red: a side area with an amulet"]].forEach(([c,t],i)=>{const sx=N?tx:tx+i*tw/3,ay=sy+(N?i*24:0);art("shard",sx,ay,20,c);text(t,sx+28,ay+1,tw/3+(N?200:0)-30,{size:13});});return h;}
function fog(x,y,w,readings,N){const h=N?330:236;drawer(x,y,w,h,"Your fog bank");const bx=x+16,bw=w-32,by=y+72,v=now(readings),a=advice(v);
  text("0",bx,by-22,20,{size:12,color:C.text3});text(N?"100%: Simulacrum":"100%: a Simulacrum opens",bx+bw/2-90,by-22,180,{size:12,color:C.text2,align:"center"});text(N?"200%":"200%: thickest",bx+bw-100,by-22,100,{size:12,color:C.text2,align:"right"});
  rect("Bank",bx,by,bw,28,C.wood0,{r:6,s:C.grainS});rect("Thick so far",bx,by,bw*v/200,28,M.delirium,{r:6,o:.75});line("100%",[[bx+bw/2,by-3],[bx+bw/2,by+31]],C.text,2);
  readings.forEach((r,i)=>i&&circle("Map done",bx+bw*r/200,by+14,4,C.label));
  const left=N?bw:bw*.5,ry=N?by+150:by+48,rx=N?bx:bx+left+24;
  text("What does it say after this map?",bx,by+46,left,{weight:700});rect("Percent",bx,by+72,84,32,C.wood0,{r:5,s:C.grainS});text("%",bx+56,by+79,20,{color:C.text3});let cx=bx+92;cx+=button("Map done",cx,by+72,true);cx+=button("Undo",cx,by+72);button("New bank",cx,by+72);
  text(`${readings.length-1} maps so far. The game shows the number on the foggy maps.`,bx,by+114,left,{size:12,color:C.text3});
  rect("Now",rx,ry,N?bw:bw-left-24,86,C.wood1,{r:8,s:C.grain});text(`${v}%`,rx+14,ry+12,80,{size:24,weight:700,lh:1.2});const m=mapsTo(readings,v<100?100:200);if(m)text(`${m} more map${m>1?"s":""}\nto ${v<100?100:200}%`,rx+14,ry+42,80,{size:12,color:C.text2,h:36});text(a.title,rx+96,ry+11,N?bw-104:bw-left-130,{weight:700});text(a.text,rx+96,ry+33,N?bw-108:bw-left-134,{size:13,color:C.text2,h:40});return h;}
const VERD={reforge:["Reforge",C.ok],sell:["Sell",C.text],even:["Same",C.text2]};
function emotions(x,y,w,use,N,col){const h=N?878:716;drawer(x,y,w,h,"Liquid Emotions");
  text("Use it on",x+16,y+48,70,{size:13,color:C.text2});segments(["Waystone","Ruby","Sapphire","Emerald"],["waystone","ruby","sapphire","emerald"].indexOf(use),x+80,y+40);
  const rh=N?54:42;let cy=y+88;const pr=x+w-16-(N?86:210);if(!N){text("Price",pr-90,cy,80,{size:12,color:C.text3,align:"right"});text("Three into the next",pr+20,cy,190,{size:12,color:C.text3});}else text("Price, and three into the next",x+w-216,cy,200,{size:12,color:C.text3,align:"right"});cy+=22;
  EMOTIONS.forEach((e,i)=>{const u=upgrade(i,P);if(i)line("Row",[[x+16,cy],[x+w-16,cy]],C.grain,1);art("drop",x+16,cy+rh/2-13,26,col);text(e.short,x+52,cy+(N?6:11),110,{weight:700});
    const eff=use==="waystone"?`${e.delirious}% Delirious${e.map?", "+e.map:""}`:effectOf(e,use);text(eff,N?x+52:x+160,cy+(N?27:11),N?w-170:pr-90-x-160,{size:13,color:C.text2});
    if(N){text(price(P.get(e.name)),x+w-106,cy+6,90,{align:"right",weight:700});if(u)text(`${VERD[u.verdict][0]}: ${Math.abs(u.gain)}% ${u.gain<0?"less":"more"}`,x+w-146,cy+28,130,{size:12,align:"right",color:u.verdict==="reforge"?C.ok:C.text2});}
    else{text(price(P.get(e.name)),pr-90,cy+11,80,{align:"right",weight:700});if(u){text(VERD[u.verdict][0],pr+20,cy+11,70,{weight:700,color:VERD[u.verdict][1]});text(`${EMOTIONS[i+1].short}: ${Math.abs(u.gain)}% ${u.gain<0?"less":"more"}`,pr+90,cy+12,120,{size:13,color:C.text2});}}cy+=rh;});
  cy+=14;text("Potent: rare drops from Uniques in the fog",x+16,cy,w-32,{weight:700});cy+=26;POTENT.forEach(e=>{art("drop",x+16,cy+rh/2-13,26,SHARD.boss);text(e.short,x+52,cy+(N?4:9),110,{weight:700});text(use==="waystone"?`${e.delirious}% Delirious. From ${e.from}`:effectOf(e,use),N?x+52:x+160,cy+(N?25:11),N?w-170:w-330,{size:13,color:C.text2});text(price(P.get(e.name)),x+w-106,cy+(N?6:11),90,{align:"right",weight:700});cy+=N?46:36;});
  console.log("emotions needs",cy+12-y,"has",h);return h;}
const passives=JSON.parse(readFileSync(new URL("../../src/mechanics/delirium/instil.json",import.meta.url))).passives;
function instil(x,y,w,q,N,col){const found=findPassives(passives,q,P),shown=found.slice(0,4),h=N?596:404;drawer(x,y,w,h,"Put a passive on an amulet");
  rect("Search",x+16,y+46,N?w-32:380,32,C.wood0,{r:5,s:C.grainS});circle("Search",x+32,y+61,5,null,{s:C.text3,sw:1.5});text(q||"Name, or what it should do",x+48,y+53,300,{color:q?C.text:C.text3});
  let cx=x+16,cy=y+90;IDEAS.forEach(({name:t,query})=>{const tw=t.length*6.9+24;if(cx+tw>x+w-16){cx=x+16;cy+=36;}cx+=chip(t,cx,cy,query===q);});cy+=44;
  text(`${found.length} found, cheapest first`,x+16,cy,w,{size:12,color:C.text3});cy+=22;
  shown.forEach(([n,r,e])=>{const rh=N?82:46;line("Row",[[x+16,cy],[x+w-16,cy]],C.grain,1);text(n,x+16,cy+4,280,{weight:700});text(e,x+16,cy+24,N?w-32:w-440,{size:12,color:C.text2});let ex=N?x+16:x+w-398;const ey=N?cy+48:cy+10;[...r].forEach((l,i)=>{const s=emotion(l).short;rect("Emotion",ex,ey,92,26,C.wood3,{r:5});art("drop",ex+5,ey+5,16,col);text(s,ex+26,ey+4,66,{size:12});ex+=100;});text(price(costOf(r,P)),x+w-96,N?cy+4:cy+13,80,{align:"right",weight:700});cy+=rh;});
  text("At the Withered Willow, in this order.",x+16,y+h-30,w-32,{size:12,color:C.text3});return h;}

const M={breach:mechanic("breach").colour,delirium:mechanic("delirium").colour};
function page(name,id,x0,w,H,N,tools,picture){const m=mechanic(id),col=M[id];p.addBoard({name,x:x0,y:0,width:w,height:H,fills:fill(C.wood1)});const x=x0+(N?16:256),cw=N?w-32:w-288;let y=N?64:32;
  if(!N){rect("Rail",x0,0,224,H,C.wood0);text("OpenExile",x0+20,14,180,{weight:700});rect("Open page",x0+12,80,200,32,C.label,{r:5});text("Start",x0+48,54,120,{color:C.text2});text("Mechanics",x0+48,86,120,{weight:700,color:C.ink});}else{rect("Top bar",x0,0,w,48,C.wood0);text("OpenExile",x,14,200,{weight:700});}
  const ids=["expedition","breach","delirium","ritual","abyss","temple","conquerors","essences","azmeri","strongboxes","shrines","exiles","circles","sekhemas","chaos","waystones","masters","bosses"];let sx=x,sy=y;ids.forEach(n=>{if(sx+34>x+cw){sx=x;sy+=38;}const on=n===id;if(on)rect("Current",sx,sy,34,34,C.label,{r:5,s:C.edge});art(n,sx+7,sy+7,20,on?C.ink:C.text2);sx+=37;});y=sy+54;
  rect("Ground",x,y,56,56,col,{r:10,o:.13});art(id,x+10,y+10,36,col);text(m.name,x+70,y+4,cw-70,{size:20,weight:700,lh:1.2});text(m.line,x+70,y+31,cw-70,{color:C.text2});y+=76;
  line("Fold",[[x+4,y+9],[x+8,y+13],[x+12,y+9]],C.text3);text("How it works",x+24,y,200,{size:16,weight:700});y+=32;
  y+=picture(x,y,cw,N,col)+16;y+=steps(m,x,y,cw,N)+16;y+=nums(m,x,y,cw,N)+16;for(const t of tools){y+=t(x,y,cw,N,col)+16;}
  text("Then Worth money, and Patch and doubts, as on every tab.",x,y,cw,{size:13,color:C.text3});console.log(name,"needs",y+36,"has",H);p.closeBoard();}
p.addFile({name:"OpenExile - Breach and Delirium"});for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
p.addPage({name:"Breach and Delirium"});
const womb=(st,h)=>(x,y,w,N,col)=>{wombs(x,y,w,st,N,col,h);return h;};
page("Breach wide - Catalysts","breach",0,1180,1310,false,[womb({womb:"lavish",goal:"catalysts",level:"mid"},574)],rings);
page("Breach wide - Ring, too low","breach",1280,1180,1310,false,[womb({womb:"signet",goal:"caster",level:"mid"},574)],rings);
page("Breach narrow","breach",2560,480,1860,true,[womb({womb:"lavish",goal:"catalysts",level:"mid"},750)],rings);
const delirium=(r,use,q)=>[(x,y,w,N)=>fog(x,y,w,r,N),(x,y,w,N,col)=>emotions(x,y,w,use,N,col),(x,y,w,N,col)=>instil(x,y,w,q,N,col)];
page("Delirium wide - Waystone","delirium",3140,1180,2140,false,delirium([10,35,60],"waystone","Critical Hit Chance"),track);
page("Delirium wide - Ruby, 130%","delirium",4420,1180,2140,false,delirium([10,60,130],"ruby","increased Movement Speed"),track);
page("Delirium narrow","delirium",5700,480,2960,true,delirium([10,60,130],"waystone","increased Movement Speed"),track);
p.closePage();p.closeFile();
writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(p)));
