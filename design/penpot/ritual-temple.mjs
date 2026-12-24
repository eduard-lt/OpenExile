// Draws the Ritual tab and the Temple picture as a .penpot file, with the app's own answers:
// npm install --no-save @penpot/library svgpath
// node design/penpot/ritual-temple.mjs ritual-temple.penpot
import * as penpot from "@penpot/library";
import svgpath from "svgpath";
import { readFileSync, writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { ALTARS } from "../../src/mechanics/ritual/altars.ts";
import { advise, along, feeShare, reach, upTo } from "../../src/mechanics/ritual/spend.ts";
import { HALF, layout, SCENES } from "../../src/mechanics/temple/scenes.ts";
import { ROOM, ROMAN } from "../../src/temple/rules.ts";
const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",ok:"#8fbf7a",okF:"#1d2a17",avoid:"#e07a62" };
const R="#b9637a", T="#c98f55";
const WING={barracks:"#7f9bb8",forge:"#c28752",flesh:"#c47b8c",arcane:"#9c87cf",power:"#67aba1",special:"#a99f8c"};
const ICON=Object.fromEntries([...readFileSync(new URL("../../src/pages/temple/RoomIcon.vue",import.meta.url),"utf8").matchAll(/^  (\w+): "(M[^"]+)"/gm)].map(m=>[m[1],m[2]]));
const p = penpot.createBuildContext();
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,style="solid"}={})=>width>0&&p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,style):[]});
const circle=(name,cx,cy,r,f,{s,sw=1,o=1}={})=>p.addCircle({name,x:cx-r,y:cy-r,width:2*r,height:2*r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw):[]});
const raw=(name,content,{f,o=1,s,sw=1.6,style="solid"}={})=>p.addPath({name,content,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,style):[]});
const poly=(name,pts,o,close)=>raw(name,[...pts.map(([x,y],i)=>({command:i?"line-to":"move-to",params:{x,y}})),...(close?[{command:"close-path",params:{}}]:[])],o);
const parse=(d,ox,oy,k)=>{const t=d.match(/[MLCZ]|-?(?:\d*\.)?\d+/g),out=[];let i=0,c;const X=()=>ox+k*+t[i++],Y=()=>oy+k*+t[i++];
  while(i<t.length){if(/[MLCZ]/.test(t[i]))c=t[i++];if(c==="Z"){out.push({command:"close-path",params:{}});continue;}
    if(c==="C"){const c1x=X(),c1y=Y(),c2x=X(),c2y=Y(),x=X(),y=Y();out.push({command:"curve-to",params:{x,y,c1x,c1y,c2x,c2y}});}
    else{const x=X(),y=Y();out.push({command:c==="M"?"move-to":"line-to",params:{x,y}});}}return out;};
const art=(n,x,y,size,color)=>{const k=size/32,g=glyphs[n];p.addGroup({name:n});raw("fill",parse(g.fill,x,y,k),{f:color,o:.28});raw("line",parse(g.line,x,y,k),{s:color});p.closeGroup();};
const icon=(room,x,y,size,color)=>{let cx=0,cy=0;const d=svgpath(ICON[room]).abs().unarc().unshort().iterate((s,_,x0,y0)=>{if(s[0]==="H")return[["L",s[1],y0]];if(s[0]==="V")return[["L",x0,s[1]]];}).toString();raw(room,parse(d,x,y,size/16),{s:color,sw:1.5});};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.4,h}={})=>{
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  return p.addText({name:t.slice(0,40),x,y,width:w,height:h??Math.ceil(size*lh),growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});};
const drawer=(x,y,w,h,title,help)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});if(help)text(help,x+16,y+38,w-32,{size:13,color:C.text2,h:36});};
const chip=(t,x,y,on)=>{const w=t.length*6.9+24;rect("Chip",x,y,w,28,on?C.label:C.wood3,{r:14,s:on?C.edge:C.grainS});text(t,x,y+5,w,{size:13,weight:on?700:400,color:on?C.ink:C.text,align:"center"});return w+8;};

/* Ritual ------------------------------------------------------------------------------ */
function altar(a,x,y,s){const k=s/96;circle("Circle",x+s/2,y+s/2,s/2-2,R,{o:.1,s:R,sw:2});a.dots.forEach(d=>{const own=d.from===ALTARS.indexOf(a);circle(own?"Monster":"Monster again",x+d.x*k,y+d.y*k,5.5*k,own?R:null,{s:R,sw:1.6});});}
function ritualPicture(x,y,w,N){const h=N?5*92+16:218;drawer(x,y,w,h);const cells=5,cw=(w-32)/cells;
  ALTARS.forEach((a,i)=>{if(N){const cy=y+12+i*92;altar(a,x+16,cy,76);text(a.name,x+108,cy+6,w-120,{weight:700});text(a.text,x+108,cy+26,w-120,{size:13,color:C.text2});rect("Tribute",x+108,cy+52,a.tribute*90,10,R,{r:3});}
    else{const cx=x+16+i*cw;altar(a,cx+cw/2-50,y+16,100);rect("Tribute",cx+cw/2-a.tribute*32,y+128,a.tribute*64,10,R,{r:3});text(a.name,cx,y+150,cw,{weight:700,align:"center"});text(a.text,cx,y+171,cw,{size:13,color:C.text2,align:"center"});}});
  [["cards","Favours","Now spend your Tribute"],["crown","The King","He takes the rest"]].forEach(([g,a,b],j)=>{const i=3+j;if(N){const cy=y+12+i*92;rect("Ground",x+22,cy+4,64,64,R,{r:12,o:.13});art(g,x+34,cy+16,40,R);text(a,x+108,cy+14,w-120,{weight:700});text(b,x+108,cy+34,w-120,{size:13,color:C.text2});}
    else{const cx=x+16+i*cw;rect("Ground",cx+cw/2-34,y+32,68,68,R,{r:12,o:.13});art(g,cx+cw/2-22,y+44,44,R);text(a,cx,y+150,cw,{weight:700,align:"center"});text(b,cx,y+171,cw,{size:13,color:C.text2,align:"center"});}});
  if(!N)for(let i=1;i<5;i++){const cx=x+16+i*cw;poly("Next",[[cx-3,y+61],[cx+2,y+66],[cx-3,y+71]],{s:C.text3});}
  return h;}
function bar(x,y,w,label,tribute,share,cost){const r=reach(tribute,share),X=v=>x+w*along(v)/100;
  text(label,x,y,w,{size:13,weight:700});text(`Buy ${upTo(r.buy)} · Defer ${upTo(r.defer)}`,x,y,w,{size:13,color:C.text2,align:"right"});
  const by=y+24;rect("Out of reach",x,by,w,22,C.wood0,{r:4,s:C.grainS});rect("Maybe",X(r.defer),by,X(r.maybe)-X(r.defer),22,R,{o:.14});rect("Defer",X(r.buy),by,X(r.defer)-X(r.buy),22,R,{o:.4});rect("Buy",x,by,X(r.buy)-x,22,R,{r:4});
  if(cost){const cx=X(cost);rect("This Favour",cx-1.5,by-5,3,32,C.label);}return 58;}
const seg=(x,y,items,on)=>{let cx=x+2;const ws=items.map(t=>t.length*7+24);rect("Segments",x,y,ws.reduce((a,b)=>a+b,4),32,C.wood0,{r:5,s:C.grainS});items.forEach((t,i)=>{if(i===on)rect("Chosen",cx,y+2,ws[i],28,C.label,{r:4,s:C.edge});text(t,cx,y+7,ws[i],{size:13,weight:i===on?700:400,color:i===on?C.ink:C.text2,align:"center"});cx+=ws[i];});};
const GLYPH={buy:"coin",defer:"sekhemas",try:"sekhemas",short:"door",reroll:"cards",king:"crown"};
function helper(x,y,w,s,N){const h=N?664:426;drawer(x,y,w,h,"Buy, defer or reroll?");const share=feeShare(s),a=advise(s);const ix=x+16,iw=N?w-32:300;let iy=y+52;
  const field=(l,v)=>{text(l,ix,iy+6,130,{size:14});rect("Field",ix+iw-140,iy,140,32,C.wood0,{r:5,s:C.grainS});text(v,ix+iw-130,iy+6,120,{});iy+=42;};
  field("Your Tribute",s.tribute.toLocaleString("en-US"));
  text("Do you want it?",ix,iy+6,130);seg(ix+iw-140,iy,["Yes","No"],s.want?0:1);iy+=42;
  if(s.want)field("It costs",s.cost.toLocaleString("en-US"));
  text("Rerolls left",ix,iy+6,130);["−",String(s.rerolls),"+"].forEach((t,i)=>{if(i!==1)rect("Step",ix+iw-140+i*46,iy,40,32,C.wood3,{r:5,s:C.grainS});text(t,ix+iw-140+i*46,iy+6,40,{align:"center",weight:700});});iy+=42;
  const vx=N?ix:ix+iw+24,vy=N?iy+8:y+52,vw=N?iw:w-32-iw-24,vh=158;rect("Answer",vx,vy,vw,vh,C.label,{r:8,s:C.edge});art(GLYPH[a.act],vx+20,vy+vh/2-32,64,C.ink);
  text(a.title,vx+108,vy+34,vw-120,{size:26,weight:700,color:C.ink,lh:1.2});text(a.why,vx+108,vy+72,vw-124,{size:15,color:C.ink2,h:64});
  let by=N?vy+vh+20:y+232;by+=bar(ix,by,w-32,"Now",s.tribute,share,s.want?s.cost:null);by+=bar(ix,by,w-32,"After a reroll",s.tribute-s.rerollCost,share,s.want?s.cost:null);
  {let kx=ix;for(const [t,o] of [["Buy",1],["Defer",.4],["Maybe: guides disagree",.14],["This Favour",0]]){if(o)rect("Key",kx,by+3,12,12,R,{o,r:2});else rect("Key",kx+5,by+1,3,16,C.label);text(t,kx+18,by,190,{size:12,color:C.text2});kx+=30+t.length*6.1;}by+=30;}
  text("Cheaper deferring?",ix,by+5,130,{size:13,color:C.text2});if(N){by+=26;}let cx=N?ix:ix+136;cx+=chip("Patient Devotion",cx,by,s.devotion);if(N){by+=36;cx=ix;}chip(`Ritual Tablets: ${s.tablets}`,cx,by,false);console.log("helper needs",by+44-y,"has",h);return h;}
const RSTEPS=["Finish every altar before you spend.","Buy or defer what you want, then reroll.","Defer a returning Favour again, or it gets dearer and leaves.","Keep 1,000 Tribute after the last reroll.","Give the rest to the King before you leave."];
const TSTEPS=["Choose one goal: loot rooms, or a straight road to Atziri.","Copy your board and cards into the planner below.","Protect your best room with a Medallion.","Kill the Architect in one run, Atziri in the next.","Take Atziri's Medallion: it opens her vault."];
function steps(x,y,w,S,N){const rows=N?S.length:Math.ceil(S.length/2),h=48+rows*(N?44:32)+8;drawer(x,y,w,h,"Do this");S.forEach((t,i)=>{const cw=N?w-32:(w-56)/2,cx=N?x+16:x+16+(i%2)*(cw+24),cy=y+48+(N?i*44:Math.floor(i/2)*32);circle("Step",cx+11,cy+11,11,C.wood4);text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(t,cx+34,cy+1,cw-34,{h:N?40:20});});return h;}

/* Temple ------------------------------------------------------------------------------ */
function scene(s,x,y,w,h){const ox=x+w/2,oy=y+h/2,tiles=layout(s),d=HALF-2;
  tiles.forEach(t=>{const cx=ox+t.x,cy=oy+t.y,road=t.kind==="path"||t.kind==="entrance",wing=ROOM.get(t.room)?WING[ROOM.get(t.room).wing]:road?C.text3:T;
    poly(t.lost?"Lost room":t.kind,[[cx,cy-d],[cx+d,cy],[cx,cy+d],[cx-d,cy]],{f:t.lost?C.wood0:road?C.wood4:wing,o:t.lost||road?1:.3,s:t.main?C.label:t.lost?C.text3:wing,sw:t.main?2.5:1.3,style:t.lost?"dashed":"solid"},true);
    if(t.kind==="entrance")text("In",cx-20,cy-9,40,{size:13,weight:700,align:"center"});
    t.arms.forEach(([ax,ay])=>poly("Corridor",[[cx,cy],[cx+ax*.8,cy+ay*.8]],{s:C.text2,sw:3}));
    if(t.room==="architect"||t.room==="atziri")art(t.room==="atziri"?"bosses":"skull",cx-11,cy-12,22,T);else if(t.room)icon(t.room,cx-9,cy-(t.tier?15:9),18,t.lost?C.text3:C.text);
    if(t.tier)text(ROMAN[t.tier-1],cx-15,cy+4,30,{size:12,weight:700,align:"center"});
    if(t.lost)poly("Lost",[[cx-12,cy+12],[cx+12,cy-12]],{s:C.avoid,sw:2.5});});
  tiles.forEach((t,i)=>{const bx=ox+t.x+(t.x<0?-20:20),by=oy+t.y-20;
    if(t.kept){circle("Protected",bx-40,by,11,C.label);art("shield",bx-47,by-7,14,C.ink);}
    if(t.step){circle("Run",bx,by,11,C.label);text(String(t.step),bx-11,by-9,22,{size:12,weight:700,color:C.ink,align:"center"});}
    if(s.gives?.includes(i)){rect("Gives",bx-14,by-9,28,18,C.okF,{r:9,s:C.ok});text("+1",bx-14,by-9,28,{size:12,weight:700,color:C.ok,align:"center"});}});}
function templePicture(x,y,w,N){const h=N?3*244+8:286;drawer(x,y,w,h);SCENES.forEach((s,i)=>{const cw=N?w-32:(w-32)/3,cx=N?x+16:x+16+i*cw,cy=N?y+8+i*244:y+8;scene(s,cx,cy,cw,N?180:200);text(s.title,cx+8,cy+(N?184:208),cw-16,{weight:700,align:"center"});text(s.text,cx+8,cy+(N?205:229),cw-16,{size:13,color:C.text2,align:"center",h:38});});return h;}

const NUM={ritual:[["1,000","Tribute for a reroll"],["10-15%","of its price to defer a Favour"],["6-10%","cheaper when it comes back"]],temple:[["6","crystals a run"],["60","crystals you can store"],["75","temple level for Royal Access"]]};
function nums(x,y,w,L,N){const h=N?120:68;rect("Numbers",x,y,w,h,C.wood2,{r:8,s:C.grain});L.forEach(([a,b],i)=>{if(N){text(a,x+16,y+10+i*34,84,{size:16,weight:700});text(b,x+104,y+13+i*34,w-120,{size:12,color:C.text2});}else{const cx=x+16+i*(w-32)/3;text(a,cx,y+8,250,{size:20,weight:700,lh:1.3});text(b,cx,y+38,270,{size:12,color:C.text2});}});return h;}
function page(name,x0,w,kind,st,N,H){p.addBoard({name,x:x0,y:0,width:w,height:H,fills:fill(C.wood1)});const col=kind==="ritual"?R:T;
  const x=x0+(N?16:256),cw=N?w-32:w-288;let y=N?64:32;
  if(!N){rect("Rail",x0,0,224,H,C.wood0);text("OpenExile",x0+20,14,180,{weight:700});rect("Open page",x0+12,80,200,32,C.label,{r:5});text("Mechanics",x0+48,86,120,{weight:700,color:C.ink});}else{rect("Top bar",x0,0,w,48,C.wood0);text("OpenExile",x,14,200,{weight:700});}
  rect("Ground",x,y,56,56,col,{r:10,o:.13});art(kind,x+10,y+10,36,col);text(kind==="ritual"?"Ritual":"Temple",x+70,y+4,cw-70,{size:20,weight:700,lh:1.2});text(kind==="ritual"?"Earn Tribute, then spend it well":"Lay out rooms, then run them",x+70,y+31,cw-70,{color:C.text2});y+=76;
  text("How it works",x,y,200,{size:16,weight:700});y+=32;
  y+=(kind==="ritual"?ritualPicture:templePicture)(x,y,cw,N)+16;y+=steps(x,y,cw,kind==="ritual"?RSTEPS:TSTEPS,N)+16;y+=nums(x,y,cw,NUM[kind],N)+16;
  if(kind==="ritual")y+=helper(x,y,cw,st,N)+16;
  text(kind==="ritual"?"Highlight price, watch list and prices follow, as today.":"The planner follows, as today.",x,y,cw,{size:13,color:C.text3});
  console.log(name,"needs",y+40,"has",H);p.closeBoard();}
p.addFile({name:"OpenExile - Ritual and Temple"});
for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
p.addPage({name:"Ritual and Temple"});
const base={tribute:4200,cost:12000,want:true,rerolls:1,rerollCost:1000,devotion:false,tablets:0};
page("Ritual wide - defer",0,1180,"ritual",base,false,1112);
page("Ritual wide - reroll",1240,1180,"ritual",{...base,want:false},false,1112);
page("Ritual narrow",2480,480,"ritual",base,true,1820);
page("Temple wide",3020,1180,"temple",null,false,740);
page("Temple narrow",4260,480,"temple",null,true,1400);
p.closePage();p.closeFile();
writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(p)));
